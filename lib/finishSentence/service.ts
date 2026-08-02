import { doc, getDoc, onSnapshot, runTransaction, setDoc, updateDoc } from "../trackedListeners";
import { db } from "../firebase";
import type { GameSession, PlayGameType } from "../../context/GameSessionContext";
import { PLAY_GAME_META } from "../playTogetherGames";
import {
  FinishSentenceState, createInitialState, advanceState,
  applyDraw, applyChoose, applyResponse, applyReaction,
  drawCardOptions, allPromptIds, getCurrentRound,
  canDraw, canChoose, canRespond, canAdvance, isFinalRound, FTS_RESPONSE_MAX,
} from "./model";

// ─────────────────────────────────────────────────────────────────────────────
// Finish the Sentence — Firestore service (Phase 3)
//
// Every mutation runs inside a Firestore transaction that RE-READS the live
// session doc and re-checks the rule predicates from lib/finishSentence/model
// against that authoritative state — never trusting the caller's local snapshot.
// That is what makes the game race- and double-tap-safe: if two devices act at
// once, Firestore serializes the transactions and the second one sees the first's
// write and is rejected by the guard, rather than both mutating stale state.
//
// The whole model lives on gameSessions/{id}.finishSentence, so a single doc
// listener (subscribeToFinishSentenceSession) syncs both partners in real time
// and reconnection restores exact state for free.
// ─────────────────────────────────────────────────────────────────────────────

const FTS: PlayGameType = "finish_sentence";

const nowIso = () => new Date().toISOString();
const genId  = (p: string) => `${p}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

// Dev-only logging — verbose while building/verifying, silent in production.
const log = (...args: any[]) => { if (__DEV__) console.log("[FinishSentence]", ...args); };

function shuffledPromptIds(): string[] {
  const ids = allPromptIds();
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}

export type FinishSentenceActionResult = { ok: boolean; reason?: string };

// Build a complete, ready-to-play Finish the Sentence session doc. Shared by
// direct creation and (conceptually) the app launcher — see startSession, which
// initializes the same `finishSentence` state for the shared launch/restart path.
export function buildFinishSentenceSession(opts: {
  myCode: string; partnerCode?: string | null; coupleId?: string | null;
}): GameSession {
  const id = genId("gs_fts");
  const selector  = opts.myCode;
  const responder = opts.partnerCode || opts.myCode;
  const participantIds = opts.partnerCode ? [opts.myCode, opts.partnerCode] : [opts.myCode];
  return {
    id,
    gameType: FTS,
    title: PLAY_GAME_META[FTS].label,
    mode: "separate",                     // unused by the turn game; kept for shape parity
    coupleId: opts.coupleId ?? opts.myCode,
    questionIds: [],
    totalRounds: 0,
    createdBy: opts.myCode,
    participantIds,
    completedBy: [],
    status: "in_progress",
    createdAt: nowIso(),
    finishSentence: createInitialState(selector, responder, genId("rd"), nowIso()),
  };
}

// createFinishSentenceSession — write a fresh session and return its id.
export async function createFinishSentenceSession(opts: {
  myCode: string; partnerCode?: string | null; coupleId?: string | null;
}): Promise<string | null> {
  try {
    const session = buildFinishSentenceSession(opts);
    await setDoc(doc(db, "gameSessions", session.id), session);
    log("created session", session.id);
    return session.id;
  } catch (e) {
    log("create failed", e);
    return null;
  }
}

// Lazily initialize `finishSentence` on a session that doesn't have it yet
// (e.g. a legacy reveal-model session opened under the new game). Race-safe: two
// devices opening at once can't double-initialize. No-op if already present.
export async function ensureFinishSentenceInitialized(sessionId: string): Promise<void> {
  try {
    await runTransaction(db, async tx => {
      const ref  = doc(db, "gameSessions", sessionId);
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const s = snap.data() as GameSession;
      if (s.finishSentence) return;
      const selector  = s.createdBy;
      const responder = s.participantIds.find(id => id !== selector) ?? selector;
      tx.update(ref, { finishSentence: createInitialState(selector, responder, genId("rd"), nowIso()) });
      log("lazily initialized", sessionId);
    });
  } catch (e) {
    log("ensureInitialized failed", e);
  }
}

// The single transactional mutation runner. `apply` returns the next state, or
// null to reject (guard failed / invalid) — leaving the doc untouched.
async function mutate(
  sessionId: string,
  apply: (state: FinishSentenceState, session: GameSession) => FinishSentenceState | null,
  label: string,
): Promise<FinishSentenceActionResult> {
  try {
    let result: FinishSentenceActionResult = { ok: false, reason: "unknown" };
    await runTransaction(db, async tx => {
      const ref  = doc(db, "gameSessions", sessionId);
      const snap = await tx.get(ref);
      if (!snap.exists()) { result = { ok: false, reason: "missing" }; return; }
      const s = snap.data() as GameSession;
      if (s.status === "completed" || s.abandoned) { result = { ok: false, reason: "terminated" }; return; }
      if (!s.finishSentence) { result = { ok: false, reason: "uninitialized" }; return; }
      const next = apply(s.finishSentence, s);
      if (!next) { result = { ok: false, reason: "invalid_action" }; return; }
      tx.update(ref, { finishSentence: next });
      result = { ok: true };
    });
    if (!result.ok) log(`${label} rejected:`, result.reason);
    return result;
  } catch (e) {
    log(`${label} failed`, e);
    return { ok: false, reason: "error" };
  }
}

// drawFinishSentenceCard — active player draws a card of two unused prompts.
export function drawFinishSentenceCard(sessionId: string, myCode: string): Promise<FinishSentenceActionResult> {
  return mutate(sessionId, (st) => {
    if (!canDraw(st, myCode)) return null;
    const options = drawCardOptions(st.usedPromptIds, shuffledPromptIds());
    if (options.length < 2) return null;
    return applyDraw(st, options);
  }, "draw");
}

// chooseFinishSentencePrompt — active player locks one of the two prompts.
export function chooseFinishSentencePrompt(sessionId: string, myCode: string, promptId: string): Promise<FinishSentenceActionResult> {
  return mutate(sessionId, (st) => {
    if (!canChoose(st, myCode, promptId)) return null;
    return applyChoose(st, promptId, nowIso());
  }, "choose");
}

// submitFinishSentenceResponse — receiving partner finishes the sentence.
export function submitFinishSentenceResponse(sessionId: string, myCode: string, textRaw: string): Promise<FinishSentenceActionResult> {
  const text = (textRaw ?? "").trim().slice(0, FTS_RESPONSE_MAX);
  if (!text) return Promise.resolve({ ok: false, reason: "empty" });
  return mutate(sessionId, (st) => {
    if (!canRespond(st, myCode)) return null;
    return applyResponse(st, text, nowIso());
  }, "submit");
}

// advanceFinishSentenceTurn — the responder takes the next turn (roles swap). On
// the FINAL round this instead ENDS the game: it archives the last round AND marks
// the session "completed" in the same transaction, so it drops out of Continue
// Playing for both partners and the completion screen shows. Never runs forever.
export async function advanceFinishSentenceTurn(sessionId: string, myCode: string): Promise<FinishSentenceActionResult> {
  try {
    let result: FinishSentenceActionResult = { ok: false, reason: "unknown" };
    await runTransaction(db, async tx => {
      const ref  = doc(db, "gameSessions", sessionId);
      const snap = await tx.get(ref);
      if (!snap.exists()) { result = { ok: false, reason: "missing" }; return; }
      const s = snap.data() as GameSession;
      if (s.status === "completed" || s.abandoned) { result = { ok: false, reason: "terminated" }; return; }
      const st = s.finishSentence;
      if (!st) { result = { ok: false, reason: "uninitialized" }; return; }
      if (!canAdvance(st, myCode)) { result = { ok: false, reason: "invalid_action" }; return; }

      const final = isFinalRound(st);
      const next = advanceState(st, final ? "" : genId("rd"), nowIso());
      if (final) {
        // End the game: archive the final round + terminate the session.
        tx.update(ref, { finishSentence: next, status: "completed", completedAt: nowIso() });
        log("game completed (all rounds played)", sessionId);
      } else {
        tx.update(ref, { finishSentence: next });
      }
      result = { ok: true };
    });
    if (!result.ok) log("advance rejected:", result.reason);
    return result;
  } catch (e) {
    log("advance failed", e);
    return { ok: false, reason: "error" };
  }
}

// reactToFinishSentenceRound — either partner reacts on the reveal (null clears).
export function reactToFinishSentenceRound(sessionId: string, myCode: string, reactionId: string | null): Promise<FinishSentenceActionResult> {
  return mutate(sessionId, (st) => {
    const r = getCurrentRound(st);
    if (!r) return null;
    if (r.status !== "round_reveal" && r.status !== "response_submitted" && r.status !== "completed") return null;
    if (myCode !== r.selectorUserId && myCode !== r.responderUserId) return null;
    return applyReaction(st, myCode, reactionId);
  }, "react");
}

// subscribeToFinishSentenceSession — live session listener; returns unsubscribe.
export function subscribeToFinishSentenceSession(
  sessionId: string,
  onChange: (session: GameSession | null) => void,
): () => void {
  return onSnapshot(
    doc(db, "gameSessions", sessionId),
    snap => onChange(snap.exists() ? (snap.data() as GameSession) : null),
    err => { log("subscribe error", err?.message); onChange(null); },
  );
}

// restoreFinishSentenceSession — ensure state exists, then return the latest doc.
export async function restoreFinishSentenceSession(sessionId: string): Promise<GameSession | null> {
  await ensureFinishSentenceInitialized(sessionId);
  const snap = await getDoc(doc(db, "gameSessions", sessionId)).catch(() => null);
  return snap?.exists() ? (snap.data() as GameSession) : null;
}

// restartFinishSentenceSession — discard the old session FIRST (so it can never
// be resumed or recreate itself), then create exactly one fresh session and link
// them. Mirrors the shared Start Over; the in-app button routes through the shared
// restartGameSession (now FTS-aware), this is the standalone/service equivalent.
export async function restartFinishSentenceSession(
  sessionId: string,
  opts: { myCode: string; partnerCode?: string | null; coupleId?: string | null },
): Promise<string | null> {
  try {
    const ref  = doc(db, "gameSessions", sessionId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    await updateDoc(ref, { status: "completed", abandoned: true, completedAt: nowIso() });
    const newId = await createFinishSentenceSession(opts);
    if (!newId) return null;
    await updateDoc(ref, { replacedBy: newId }).catch(() => {});
    log("restarted", sessionId, "->", newId);
    return newId;
  } catch (e) {
    log("restart failed", e);
    return null;
  }
}

// deleteFinishSentenceSession — soft-delete (hard delete is forbidden by rules);
// drops from both partners' Continue Playing. No replacement is created.
export async function deleteFinishSentenceSession(sessionId: string): Promise<boolean> {
  try {
    await updateDoc(doc(db, "gameSessions", sessionId), {
      status: "completed", abandoned: true, replacedBy: null, completedAt: nowIso(),
    });
    log("deleted", sessionId);
    return true;
  } catch (e) {
    log("delete failed", e);
    return false;
  }
}
