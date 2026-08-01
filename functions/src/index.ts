/**
 * Import function triggers from their respective submodules:
 *
 * import {onCall} from "firebase-functions/v2/https";
 * import {onDocumentWritten} from "firebase-functions/v2/firestore";
 *
 * See a full list of supported triggers at https://firebase.google.com/docs/functions
 */

import {setGlobalOptions} from "firebase-functions";
import {onCall, HttpsError} from "firebase-functions/https";
import {onDocumentUpdated, onDocumentCreated}
  from "firebase-functions/firestore";
import {defineSecret} from "firebase-functions/params";
import * as logger from "firebase-functions/logger";
import * as admin from "firebase-admin";
import Anthropic from "@anthropic-ai/sdk";
import {
  resolveEvents, copyFor, gameLabel, PRESENCE_TTL_MS,
  type SessionData, type ResolvedEvent,
} from "./gameEvents";

if (!admin.apps.length) admin.initializeApp();

// Start writing functions
// https://firebase.google.com/docs/functions/typescript

// For cost control, you can set the maximum number of containers that can be
// running at the same time. This helps mitigate the impact of unexpected
// traffic spikes by instead downgrading performance. This limit is a
// per-function limit. You can override the limit for each function using the
// `maxInstances` option in the function's options, e.g.
// `onRequest({ maxInstances: 5 }, (req, res) => { ... })`.
// NOTE: setGlobalOptions does not apply to functions using the v1 API. V1
// functions should each use functions.runWith({ maxInstances: 10 }) instead.
// In the v1 API, each function can only serve one request per container, so
// this will be the maximum concurrent request count.
setGlobalOptions({maxInstances: 10});

// Read from Firebase Secret Manager — set via:
//   firebase functions:secrets:set ANTHROPIC_API_KEY
const anthropicApiKey = defineSecret("ANTHROPIC_API_KEY");

const DEFAULT_MODEL = "claude-haiku-4-5-20251001";
const MAX_TOKENS_CEILING = 4096;

type ClaudeContentBlock =
  | { type: "text"; text: string }
  | {
      type: "image";
      source: { type: "base64"; media_type: string; data: string };
    };

interface CallClaudeRequest {
  prompt: string | ClaudeContentBlock[];
  system?: string;
  model?: string;
  maxTokens?: number;
}

interface CallClaudeResponse {
  text: string;
}

/**
 * Reusable Claude proxy. Accepts a prompt (plain text or content blocks,
 * e.g. for image input) plus optional system/model/maxTokens, and returns
 * only the model's text response. The Anthropic API key never leaves this
 * function — it is read from Secret Manager and used only server-side.
 */
export const callClaude = onCall<
  CallClaudeRequest,
  Promise<CallClaudeResponse>
>(
  {secrets: [anthropicApiKey], maxInstances: 10},
  async (request) => {
    // Without this check, anyone with the (non-secret) client Firebase config
    // could call this function directly with no Firebase session at all,
    // consuming the Secret-Manager-backed Anthropic budget for free. The app
    // already provisions an anonymous session for effectively every install
    // (see lib/firebase.ts's ensureAnonymousAuth), so this never blocks a
    // real user — it only blocks a caller with no Firebase ID token at all.
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Sign-in required.");
    }

    const data = request.data;

    if (
      !data ||
      (typeof data.prompt !== "string" && !Array.isArray(data.prompt)) ||
      (typeof data.prompt === "string" && data.prompt.trim().length === 0) ||
      (Array.isArray(data.prompt) && data.prompt.length === 0)
    ) {
      throw new HttpsError(
        "invalid-argument",
        "`prompt` is required and must be a non-empty string " +
          "or content-block array.",
      );
    }

    const maxTokens = Math.min(
      Math.max(1, Math.floor(data.maxTokens ?? 1024)),
      MAX_TOKENS_CEILING,
    );

    const client = new Anthropic({apiKey: anthropicApiKey.value()});

    try {
      const response = await client.messages.create({
        model: data.model?.trim() || DEFAULT_MODEL,
        max_tokens: maxTokens,
        ...(data.system ? {system: data.system} : {}),
        messages: [{role: "user", content: data.prompt as never}],
      });

      const textBlock = response.content.find(
        (block): block is Anthropic.TextBlock => block.type === "text",
      );

      return {text: textBlock?.text ?? ""};
    } catch (err) {
      logger.error("[callClaude] Anthropic API request failed", err);
      throw new HttpsError(
        "internal",
        "Failed to generate a response from Claude.",
      );
    }
  },
);

// ───────────────────────────────────────────────────────────────────────────
//  Multiplayer game notifications — one reusable, server-side framework.
//
//  A single Firestore trigger on gameSessions/{sessionId} reacts to every
//  multiplayer game. resolveEvents() turns the doc change into standardized
//  events; this orchestration applies the shared guards (recipient != actor,
//  recipient is a member, not viewing that session, not already processed),
//  sends the push to the recipient's Expo token(s), records the send for
//  dedup, and prunes dead tokens. Clients only write game state — never push.
//  Runs with Admin privileges; notificationLog is server-only.
// ───────────────────────────────────────────────────────────────────────────

interface PresenceRecord {
  gameType?: string;
  sessionId?: string;
  isActive?: boolean;
  updatedAt?: FirebaseFirestore.Timestamp;
}

/**
 * Whether the recipient is actively viewing THIS exact session right now.
 * A presence record older than PRESENCE_TTL_MS is treated as stale.
 * @param {PresenceRecord | undefined} p Recipient's activeGameScreen.
 * @param {string} gameType The session's game type.
 * @param {string} sessionId The session id.
 * @return {boolean} True if actively viewing this session.
 */
function isViewing(
  p: PresenceRecord | undefined, gameType: string, sessionId: string,
): boolean {
  if (!p || p.isActive !== true) return false;
  if (p.gameType !== gameType || p.sessionId !== sessionId) return false;
  const ms = p.updatedAt?.toMillis ? p.updatedAt.toMillis() : 0;
  return Date.now() - ms < PRESENCE_TTL_MS;
}

/**
 * All valid Expo tokens for a user: the pushTokens[] array plus the legacy
 * single expoPushToken field, de-duplicated.
 * @param {FirebaseFirestore.DocumentData} user The user doc data.
 * @return {string[]} Valid Expo push tokens.
 */
function collectTokens(user: FirebaseFirestore.DocumentData): string[] {
  const arr: unknown[] = Array.isArray(user.pushTokens) ? user.pushTokens : [];
  const legacy: unknown[] =
    typeof user.expoPushToken === "string" ? [user.expoPushToken] : [];
  return [...new Set([...arr, ...legacy])].filter(
    (t): t is string =>
      typeof t === "string" && t.startsWith("ExponentPushToken"),
  );
}

/**
 * Send one message to N tokens; return tokens Expo reports as unregistered.
 * @param {string[]} tokens Recipient tokens.
 * @param {string} title Notification title.
 * @param {string} body Notification body.
 * @param {Record<string, string>} data Deep-link data payload.
 * @return {Promise<string[]>} Invalid (DeviceNotRegistered) tokens.
 */
async function sendExpoPush(
  tokens: string[], title: string, body: string,
  data: Record<string, string>,
): Promise<string[]> {
  const messages = tokens.map(
    (to) => ({to, title, body, sound: "default", data}),
  );
  const invalid: string[] = [];
  try {
    const res = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: JSON.stringify(messages),
    });
    const json = await res.json() as {
      data?: Array<{status?: string; details?: {error?: string}}>;
    };
    const results = Array.isArray(json?.data) ? json.data : [];
    results.forEach((r, i) => {
      if (r?.status === "error" &&
          r?.details?.error === "DeviceNotRegistered") {
        invalid.push(tokens[i]);
      }
    });
  } catch (err) {
    logger.error("[gameNotify] Expo push request failed", err);
  }
  return invalid;
}

/**
 * Apply guards, dedup, and send for a single resolved event.
 * @param {FirebaseFirestore.Firestore} db Admin Firestore.
 * @param {string} sessionId The session id.
 * @param {string} gameType The session's game type.
 * @param {SessionData} session The after-state session data.
 * @param {ResolvedEvent} ev The resolved event to process.
 * @return {Promise<void>} Resolves when processing completes.
 */
async function processEvent(
  db: FirebaseFirestore.Firestore, sessionId: string, gameType: string,
  session: SessionData, ev: ResolvedEvent,
): Promise<void> {
  const tag = `${gameType}/${sessionId}/${ev.eventType}`;

  // Never notify the acting player (incl. their other devices — the recipient
  // is the OTHER player, so this is inherent, but double-checked).
  if (ev.recipient === ev.actor) {
    logger.log(`[gameNotify] skip acting player · ${tag}`);
    return;
  }
  if (!session.participantIds?.includes(ev.recipient)) {
    logger.log(`[gameNotify] skip non-member · ${tag}`);
    return;
  }
  logger.log(
    `[gameNotify] event resolved · ${tag} · ` +
    `recipient=${ev.recipient} actor=${ev.actor}`,
  );

  const recipSnap = await db.doc(`users/${ev.recipient}`).get();
  if (!recipSnap.exists) {
    logger.log(`[gameNotify] skip missing recipient · ${tag}`);
    return;
  }
  const recip = recipSnap.data() as FirebaseFirestore.DocumentData;

  if (isViewing(recip.activeGameScreen, gameType, sessionId)) {
    logger.log(`[gameNotify] skip — recipient viewing session · ${tag}`);
    return;
  }
  logger.log(`[gameNotify] presence: recipient NOT viewing · ${tag}`);

  // Dedup: deterministic id, claimed transactionally so retries never re-send.
  const notifId =
    `${gameType}_${sessionId}_${ev.eventType}_${ev.turnKey}_${ev.recipient}`;
  const logRef = db.doc(`notificationLog/${notifId}`);
  const claimed = await db.runTransaction(async (tx) => {
    const s = await tx.get(logRef);
    if (s.exists) return false;
    tx.set(logRef, {
      gameType,
      sessionId,
      eventType: ev.eventType,
      recipient: ev.recipient,
      sentAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    return true;
  });
  if (!claimed) {
    logger.log(`[gameNotify] duplicate prevented · ${notifId}`);
    return;
  }

  const tokens = collectTokens(recip);
  if (!tokens.length) {
    logger.log(`[gameNotify] skip — no valid token · ${tag}`);
    return;
  }

  let partnerName = "Your partner";
  try {
    const actorSnap = await db.doc(`users/${ev.actor}`).get();
    const data = actorSnap.data() as FirebaseFirestore.DocumentData | undefined;
    const n = actorSnap.exists ? data?.name : undefined;
    if (typeof n === "string" && n.trim()) partnerName = n.trim();
  } catch {
    // fall back to the default name
  }

  const {title, body} = copyFor(ev.eventType, partnerName, gameLabel(gameType));
  const payload = {
    type: ev.eventType,
    eventType: ev.eventType,
    gameType,
    sessionId,
  };

  const invalid = await sendExpoPush(tokens, title, body, payload);
  logger.log(`[gameNotify] sent · ${tag} · tokens=${tokens.length}`);

  if (invalid.length) {
    logger.log(
      `[gameNotify] removing invalid tokens · ${tag} · ` +
      `count=${invalid.length}`,
    );
    const clearLegacy =
      typeof recip.expoPushToken === "string" &&
      invalid.includes(recip.expoPushToken);
    await db.doc(`users/${ev.recipient}`).update({
      pushTokens: admin.firestore.FieldValue.arrayRemove(...invalid),
      ...(clearLegacy ?
        {expoPushToken: admin.firestore.FieldValue.delete()} :
        {}),
    }).catch((e) => logger.error("[gameNotify] token prune failed", e));
  }
}

export const gameSessionNotifications = onDocumentUpdated(
  "gameSessions/{sessionId}",
  async (event) => {
    const after = event.data?.after.data() as SessionData | undefined;
    if (!after) return;
    const before = event.data?.before.data() as SessionData | undefined;
    const gameType = (after.gameType ?? "") as string;
    const sessionId = event.params.sessionId;

    logger.log(`[gameNotify] update detected · ${gameType}/${sessionId}`);
    const events = resolveEvents(before, after);
    if (!events.length) {
      logger.log(`[gameNotify] no events · ${gameType}/${sessionId}`);
      return;
    }

    const db = admin.firestore();
    for (const ev of events) {
      try {
        await processEvent(db, sessionId, gameType, after, ev);
      } catch (err) {
        logger.error(
          `[gameNotify] processEvent failed · ${gameType}/${sessionId}`, err,
        );
      }
    }
  },
);

// ───────────────────────────────────────────────────────────────────────────
//  Sketch & Guess turn notifications (its own sketchGuessMatches collection).
//
//  When a new round begins (status enters "choosing"), the round's Artist must
//  act. If they aren't actively viewing the match (presence heartbeat stale),
//  push "It's your turn!" so they come back. Reuses the shared token helpers;
//  de-duped so Cloud Function retries never double-send.
// ───────────────────────────────────────────────────────────────────────────

interface SketchMatch {
  participants?: string[];
  status?: string;
  round?: number;
  artistCode?: string | null;
  createdBy?: string;
  presence?: Record<string, string>;
  remindSeq?: number;
  remindBy?: string;
}

export const sketchGuessNotifications = onDocumentUpdated(
  "sketchGuessMatches/{matchId}",
  async (event) => {
    const after = event.data?.after.data() as SketchMatch | undefined;
    if (!after) return;
    const before = event.data?.before.data() as SketchMatch | undefined;

    // Only when a NEW round's choosing begins (ignore presence-only updates).
    if (after.status !== "choosing" || before?.status === "choosing") return;
    const artist = after.artistCode;
    if (!artist) return;

    const matchId = event.params.matchId;
    const tag = `sketch_guess/${matchId}/round${after.round}`;
    logger.log(`[sketchNotify] round begin · ${tag} · artist=${artist}`);

    // Skip if the Artist is actively viewing the match (fresh heartbeat).
    const ts = after.presence?.[artist];
    const viewing = !!ts && Date.now() - Date.parse(ts) < PRESENCE_TTL_MS;
    if (viewing) {
      logger.log(`[sketchNotify] skip — artist viewing · ${tag}`);
      return;
    }

    const db = admin.firestore();

    // Dedup: claim a deterministic id so retries never re-send.
    const notifId = `sketch_guess_${matchId}_turn_${after.round}_${artist}`;
    const logRef = db.doc(`notificationLog/${notifId}`);
    const claimed = await db.runTransaction(async (tx) => {
      const s = await tx.get(logRef);
      if (s.exists) return false;
      tx.set(logRef, {
        gameType: "sketch_guess",
        matchId,
        eventType: "your_turn",
        recipient: artist,
        sentAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      return true;
    });
    if (!claimed) {
      logger.log(`[sketchNotify] duplicate prevented · ${notifId}`);
      return;
    }

    const recipSnap = await db.doc(`users/${artist}`).get();
    if (!recipSnap.exists) {
      logger.log(`[sketchNotify] skip missing recipient · ${tag}`);
      return;
    }
    const recip = recipSnap.data() as FirebaseFirestore.DocumentData;
    const tokens = collectTokens(recip);
    if (!tokens.length) {
      logger.log(`[sketchNotify] skip — no valid token · ${tag}`);
      return;
    }

    let partnerName = "Your partner";
    const other = (after.participants ?? []).find((p) => p !== artist);
    if (other) {
      try {
        const os = await db.doc(`users/${other}`).get();
        const n = os.exists ?
          (os.data() as FirebaseFirestore.DocumentData).name : undefined;
        if (typeof n === "string" && n.trim()) partnerName = n.trim();
      } catch {
        // default name
      }
    }

    const payload = {
      type: "sketchGuessTurn",
      eventType: "your_turn",
      gameType: "sketch_guess",
      matchId,
    };
    const title = "It's your turn!";
    const body = `${partnerName} is waiting for your drawing.`;
    const invalid = await sendExpoPush(tokens, title, body, payload);
    logger.log(`[sketchNotify] sent · ${tag} · tokens=${tokens.length}`);

    if (invalid.length) {
      const clearLegacy =
        typeof recip.expoPushToken === "string" &&
        invalid.includes(recip.expoPushToken);
      await db.doc(`users/${artist}`).update({
        pushTokens: admin.firestore.FieldValue.arrayRemove(...invalid),
        ...(clearLegacy ?
          {expoPushToken: admin.firestore.FieldValue.delete()} :
          {}),
      }).catch((e) => logger.error("[sketchNotify] token prune failed", e));
    }
  },
);

// Sketch & Guess lobby: invite Player 2 the instant Player 1 starts.
// Fires on match creation (status "lobby") and pushes the non-creator to join.
// Server-side so it works despite the owner-only users/{code} read rule.
export const sketchGuessLobbyInvite = onDocumentCreated(
  "sketchGuessMatches/{matchId}",
  async (event) => {
    const m = event.data?.data() as SketchMatch | undefined;
    if (!m || m.status !== "lobby") return;

    const matchId = event.params.matchId;
    const recipient = (m.participants ?? []).find((p) => p !== m.createdBy);
    if (!recipient) return;

    const db = admin.firestore();
    const notifId = `sketch_guess_${matchId}_invite`;
    const logRef = db.doc(`notificationLog/${notifId}`);
    const claimed = await db.runTransaction(async (tx) => {
      const s = await tx.get(logRef);
      if (s.exists) return false;
      tx.set(logRef, {
        gameType: "sketch_guess",
        matchId,
        eventType: "lobby_invite",
        recipient,
        sentAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      return true;
    });
    if (!claimed) return;

    const recipSnap = await db.doc(`users/${recipient}`).get();
    if (!recipSnap.exists) return;
    const tokens = collectTokens(
      recipSnap.data() as FirebaseFirestore.DocumentData,
    );
    if (!tokens.length) return;

    const payload = {
      type: "sketchGuessTurn",
      eventType: "lobby_invite",
      gameType: "sketch_guess",
      matchId,
    };
    await sendExpoPush(
      tokens,
      "✏️ Your partner wants to play Sketch & Guess!",
      "Tap to join Round 1.",
      payload,
    );
    logger.log(`[sketchNotify] lobby invite · ${matchId} → ${recipient}`);
  },
);

// Sketch & Guess lobby: "Remind Again" nudges a partner who hasn't joined.
// Fires when the client bumps remindSeq; pushes the OTHER participant.
export const sketchGuessLobbyRemind = onDocumentUpdated(
  "sketchGuessMatches/{matchId}",
  async (event) => {
    const after = event.data?.after.data() as SketchMatch | undefined;
    if (!after) return;
    const before = event.data?.before.data() as SketchMatch | undefined;

    const seq = after.remindSeq;
    if (!seq || seq === before?.remindSeq) return; // fresh remind only
    if (after.status !== "lobby") return;

    const matchId = event.params.matchId;
    const recipient = (after.participants ?? [])
      .find((p) => p !== after.remindBy);
    if (!recipient) return;

    // Skip if they've since joined (fresh presence heartbeat).
    const ts = after.presence?.[recipient];
    if (!!ts && Date.now() - Date.parse(ts) < PRESENCE_TTL_MS) return;

    const db = admin.firestore();
    const notifId = `sketch_guess_${matchId}_remind_${seq}`;
    const logRef = db.doc(`notificationLog/${notifId}`);
    const claimed = await db.runTransaction(async (tx) => {
      const s = await tx.get(logRef);
      if (s.exists) return false;
      tx.set(logRef, {
        gameType: "sketch_guess",
        matchId,
        eventType: "lobby_remind",
        recipient,
        sentAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      return true;
    });
    if (!claimed) return;

    const recipSnap = await db.doc(`users/${recipient}`).get();
    if (!recipSnap.exists) return;
    const tokens = collectTokens(
      recipSnap.data() as FirebaseFirestore.DocumentData,
    );
    if (!tokens.length) return;

    const payload = {
      type: "sketchGuessTurn",
      eventType: "lobby_remind",
      gameType: "sketch_guess",
      matchId,
    };
    await sendExpoPush(
      tokens,
      "🎨 Your partner is waiting!",
      "Join Sketch & Guess and start playing together.",
      payload,
    );
    logger.log(`[sketchNotify] lobby remind · ${matchId} seq=${seq}`);
  },
);
