import { doc, runTransaction } from "../trackedListeners";
import { db } from "../firebase";
import type { GameSession } from "../../context/GameSessionContext";
import { saveGameHistory } from "../gameHistoryService";
import { recordPlayTogetherCompletion } from "../playTogetherStatsService";
import { buildCaptionRounds } from "./model";
import {
  CaptionThisState, CaptionReactionId, chooseCategoryState, pickCaptionState,
  reactState, nextRoundState, toggleFavoriteState, laughsShared,
} from "./model";
import { captionCategoryName } from "../playTogetherContent/captionThis";
import { CAPTION_BUNDLED_IMAGES } from "./images";
import { loadCaptionImagePool, loadRecentImageKeys, rememberImageKeys, prefetchCaptionImage } from "./imageService";
import { imageKey } from "./images";

// ── Caption This — Firestore service ──────────────────────────────────────────
// Every mutation is a transaction that re-reads the live doc and re-checks the
// pure rules, so two devices can never diverge and a re-render/duplicate tap/
// stale timer can never corrupt or skip a round. State lives on
// gameSessions/{id}.captionThis and syncs to both partners via the one session
// listener.
// ──────────────────────────────────────────────────────────────────────────────

const nowIso = () => new Date().toISOString();
const log = (...a: any[]) => { if (__DEV__) console.log("[CaptionThis]", ...a); };

export type CaptionActionResult = { ok: boolean; reason?: string };

async function mutate(
  sessionId: string,
  apply: (st: CaptionThisState, s: GameSession) => CaptionThisState | null,
  label: string,
): Promise<CaptionActionResult> {
  try {
    let result: CaptionActionResult = { ok: false, reason: "unknown" };
    await runTransaction(db, async tx => {
      const ref = doc(db, "gameSessions", sessionId);
      const snap = await tx.get(ref);
      if (!snap.exists()) { result = { ok: false, reason: "missing" }; return; }
      const s = snap.data() as GameSession;
      if (s.abandoned) { result = { ok: false, reason: "terminated" }; return; }
      if (!s.captionThis) { result = { ok: false, reason: "uninitialized" }; return; }
      const next = apply(s.captionThis, s);
      if (!next) { result = { ok: false, reason: "invalid_action" }; return; }
      const patch: any = { captionThis: next };
      // Reaching the summary marks the shared session complete so it leaves
      // Continue Playing (the summary screen still renders from captionThis).
      if (next.status === "summary" && s.status !== "completed") {
        patch.status = "completed";
        patch.completedAt = nowIso();
        patch.resultSummary = `You shared ${laughsShared(next)} laughs together`;
      }
      tx.update(ref, patch);
      result = { ok: true };
    });
    if (!result.ok) log(`${label} rejected:`, result.reason);
    return result;
  } catch (e) { log(`${label} failed`, e); return { ok: false, reason: "error" }; }
}

// HOST-only: choose the category → build rounds → start playing. Round options are
// generated once here (in the transaction winner) so BOTH devices share the exact
// same images + caption cards.
export async function chooseCaptionCategory(sessionId: string, code: string | null, categoryId: string): Promise<CaptionActionResult> {
  // Load the merged pool (bundled + any remote packs) and recent-image memory
  // BEFORE the transaction — remote loading is time-boxed and failure-safe, so it
  // never blocks the game; on any issue we build from the bundled pack alone.
  const [pool, recent] = await Promise.all([
    loadCaptionImagePool(CAPTION_BUNDLED_IMAGES).catch(() => CAPTION_BUNDLED_IMAGES),
    loadRecentImageKeys().catch(() => [] as string[]),
  ]);
  const rounds = buildCaptionRounds(pool, categoryId, recent);

  const result = await mutate(sessionId, (st) => {
    const host = st.hostId ?? st.playerIds?.[0];
    if (!code || code !== host) return null;               // host only
    if (st.status !== "category_select") return null;      // dedupe double taps
    if (rounds.length === 0) return null;                  // never start with no images
    log("category chosen", { category: captionCategoryName(categoryId), rounds: rounds.length, host: code });
    return chooseCategoryState(st, categoryId, rounds);
  }, "chooseCategory");

  // Remember what we showed (avoid repeats next game) + warm the first images'
  // cache. Best-effort; never affects the game outcome.
  if (result.ok) {
    rememberImageKeys(rounds.map(r => imageKey(r.image))).catch(() => {});
    rounds.slice(0, 2).forEach(r => prefetchCaptionImage(r.image));
  }
  return result;
}

export async function pickCaption(sessionId: string, code: string, round: number, optionIndex: number): Promise<CaptionActionResult> {
  return mutate(sessionId, st => pickCaptionState(st, code, round, optionIndex), "pick");
}

export async function reactCaption(sessionId: string, code: string, round: number, reaction: CaptionReactionId): Promise<CaptionActionResult> {
  return mutate(sessionId, st => reactState(st, code, round, reaction), "react");
}

export async function toggleCaptionFavorite(sessionId: string, round: number): Promise<CaptionActionResult> {
  return mutate(sessionId, st => toggleFavoriteState(st, round), "favorite");
}

// Advance to the next image (or the summary). `fromRound` makes it idempotent +
// stale-safe: a duplicate/late call for an older round is a no-op — never skips.
export async function nextCaptionRound(sessionId: string, fromRound: number, reason: string): Promise<CaptionActionResult> {
  return mutate(sessionId, st => {
    const next = nextRoundState(st, fromRound);
    if (next) log("advance", { fromRound, toRound: next.status === "summary" ? "summary" : next.currentRound, reason });
    return next;
  }, "next");
}

// Record the finished game in the shared Play History exactly once (deterministic
// id → no duplicate cards; a transactional claim guards the non-idempotent stats
// increment). Cooperative — no score, just the shared-laughs summary.
export async function finalizeCaptionThis(session: GameSession, opts: { p1Name: string; p2Name: string }): Promise<{ ok: boolean }> {
  const st = session.captionThis;
  if (!session.coupleId || !st) return { ok: false };

  let claimed = false;
  const claim = await mutate(session.id, (s) => {
    if (s.completionRecorded) return null;                 // already recorded → no-op
    claimed = true;
    return { ...s, completionRecorded: true };
  }, "claimCompletion");
  if (!claim.ok || !claimed) return { ok: claim.reason === "invalid_action" };  // someone else recorded it

  try {
    await saveGameHistory(
      session.coupleId,
      {
        gameType: "caption_this", title: session.title, completedAt: session.completedAt ?? nowIso(),
        resultSummary: `You shared ${laughsShared(st)} laughs together`,
        players: { p1Name: opts.p1Name, p2Name: opts.p2Name }, sessionId: session.id,
      },
      `caption_this_${session.id}`,
    );
    recordPlayTogetherCompletion(session.coupleId, "caption_this", st.startedAt, laughsShared(st)).catch(() => {});
    return { ok: true };
  } catch (e) { log("finalize failed", e); return { ok: false }; }
}
