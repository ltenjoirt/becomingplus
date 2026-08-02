import { doc, getDoc, onSnapshot, runTransaction, setDoc, updateDoc } from "../trackedListeners";
import { db } from "../firebase";
import type { GameSession, PlayGameType } from "../../context/GameSessionContext";
import { PLAY_GAME_META } from "../playTogetherGames";
import { pickRankItCategoryIds, isValidRankItOrder } from "../../constants/rankItCategories";
import {
  RankItState, createInitialState, advanceState, applyRanking, getCurrentRound,
  canSubmit, canAdvance, isFinalRound, RANK_IT_TOTAL_ROUNDS,
} from "./model";

// ─────────────────────────────────────────────────────────────────────────────
// Rank It — Firestore service (mirrors the Finish the Sentence pattern)
//
// Every mutation runs in a transaction that re-reads the live doc and re-checks
// the model's rule predicates, so it's race- and double-tap-safe. The whole model
// lives on gameSessions/{id}.rankIt → one listener syncs both partners and
// reconnection restores exact state. Start Over / Delete / Continue Playing all
// go through the shared game-management system (restartGameSession is FTS/Rank-It
// aware via startSession; deleteGameSession soft-deletes).
// ─────────────────────────────────────────────────────────────────────────────

const RANK_IT: PlayGameType = "rank_it";
const nowIso = () => new Date().toISOString();
const genId = (p: string) => `${p}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
const log = (...a: any[]) => { if (__DEV__) console.log("[RankIt]", ...a); };

export type RankItActionResult = { ok: boolean; reason?: string };

// Build a ready-to-play Rank It session doc (also see startSession, which
// initializes the same `rankIt` state for the shared launch/restart path).
export function buildRankItSession(opts: {
  myCode: string; partnerCode?: string | null; coupleId?: string | null;
}): GameSession {
  const id = genId("gs_rank");
  const playerIds = opts.partnerCode ? [opts.myCode, opts.partnerCode] : [opts.myCode];
  const categoryIds = pickRankItCategoryIds(RANK_IT_TOTAL_ROUNDS);
  return {
    id,
    gameType: RANK_IT,
    title: PLAY_GAME_META[RANK_IT].label,
    mode: "separate",
    coupleId: opts.coupleId ?? opts.myCode,
    questionIds: [],
    totalRounds: RANK_IT_TOTAL_ROUNDS,
    createdBy: opts.myCode,
    participantIds: playerIds,
    completedBy: [],
    status: "in_progress",
    createdAt: nowIso(),
    rankIt: createInitialState(playerIds, categoryIds, nowIso()),
  };
}

export async function createRankItSession(opts: {
  myCode: string; partnerCode?: string | null; coupleId?: string | null;
}): Promise<string | null> {
  try {
    const s = buildRankItSession(opts);
    await setDoc(doc(db, "gameSessions", s.id), s);
    log("created", s.id);
    return s.id;
  } catch (e) { log("create failed", e); return null; }
}

// Lazily initialize rankIt on a session that lacks it (race-safe).
export async function ensureRankItInitialized(sessionId: string): Promise<void> {
  try {
    await runTransaction(db, async tx => {
      const ref = doc(db, "gameSessions", sessionId);
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const s = snap.data() as GameSession;
      if (s.rankIt) return;
      const playerIds = s.participantIds ?? [s.createdBy];
      tx.update(ref, { rankIt: createInitialState(playerIds, pickRankItCategoryIds(RANK_IT_TOTAL_ROUNDS), nowIso()) });
      log("lazily initialized", sessionId);
    });
  } catch (e) { log("ensureInitialized failed", e); }
}

async function mutate(
  sessionId: string,
  apply: (state: RankItState, session: GameSession) => RankItState | null,
  label: string,
): Promise<RankItActionResult> {
  try {
    let result: RankItActionResult = { ok: false, reason: "unknown" };
    await runTransaction(db, async tx => {
      const ref = doc(db, "gameSessions", sessionId);
      const snap = await tx.get(ref);
      if (!snap.exists()) { result = { ok: false, reason: "missing" }; return; }
      const s = snap.data() as GameSession;
      if (s.status === "completed" || s.abandoned) { result = { ok: false, reason: "terminated" }; return; }
      if (!s.rankIt) { result = { ok: false, reason: "uninitialized" }; return; }
      const next = apply(s.rankIt, s);
      if (!next) { result = { ok: false, reason: "invalid_action" }; return; }
      tx.update(ref, { rankIt: next });
      result = { ok: true };
    });
    if (!result.ok) log(`${label} rejected:`, result.reason);
    return result;
  } catch (e) { log(`${label} failed`, e); return { ok: false, reason: "error" }; }
}

// Submit one partner's ranking (validated as a full permutation of the category).
export function submitRankItRanking(sessionId: string, myCode: string, orderedIds: string[]): Promise<RankItActionResult> {
  return mutate(sessionId, (st) => {
    if (!canSubmit(st, myCode)) return null;
    const r = getCurrentRound(st);
    if (!r || !isValidRankItOrder(r.categoryId, orderedIds)) return null;
    return applyRanking(st, myCode, orderedIds, nowIso());
  }, "submit");
}

// Advance to the next round, or END the game after the final round (marks the
// session completed → drops from Continue Playing).
export async function advanceRankItRound(sessionId: string, myCode: string): Promise<RankItActionResult> {
  try {
    let result: RankItActionResult = { ok: false, reason: "unknown" };
    await runTransaction(db, async tx => {
      const ref = doc(db, "gameSessions", sessionId);
      const snap = await tx.get(ref);
      if (!snap.exists()) { result = { ok: false, reason: "missing" }; return; }
      const s = snap.data() as GameSession;
      if (s.status === "completed" || s.abandoned) { result = { ok: false, reason: "terminated" }; return; }
      const st = s.rankIt;
      if (!st) { result = { ok: false, reason: "uninitialized" }; return; }
      if (!canAdvance(st, myCode)) { result = { ok: false, reason: "invalid_action" }; return; }
      const final = isFinalRound(st);
      const next = advanceState(st, nowIso());
      if (final) {
        tx.update(ref, { rankIt: next, status: "completed", completedAt: nowIso() });
        log("game completed", sessionId);
      } else {
        tx.update(ref, { rankIt: next });
      }
      result = { ok: true };
    });
    if (!result.ok) log("advance rejected:", result.reason);
    return result;
  } catch (e) { log("advance failed", e); return { ok: false, reason: "error" }; }
}

export function subscribeToRankItSession(sessionId: string, onChange: (s: GameSession | null) => void): () => void {
  return onSnapshot(
    doc(db, "gameSessions", sessionId),
    snap => onChange(snap.exists() ? (snap.data() as GameSession) : null),
    err => { log("subscribe error", err?.message); onChange(null); },
  );
}

export async function restoreRankItSession(sessionId: string): Promise<GameSession | null> {
  await ensureRankItInitialized(sessionId);
  const snap = await getDoc(doc(db, "gameSessions", sessionId)).catch(() => null);
  return snap?.exists() ? (snap.data() as GameSession) : null;
}
