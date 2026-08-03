import { useEffect, useState } from "react";
import { collection, doc, getDoc, onSnapshot, runTransaction, setDoc, updateDoc } from "../trackedListeners";
import { db } from "../firebase";
import type { GameSession, PlayGameType } from "../../context/GameSessionContext";
import type { SGStroke } from "../sketchGuess";
import { PLAY_GAME_META } from "../playTogetherGames";
import { pickDrawModifier, drawCategoryName, pickDrawTopic, DRAW_RANDOM_CATEGORY_ID } from "../../constants/drawPrompts";
import { saveGameHistory } from "../gameHistoryService";
import { recordPlayTogetherCompletion } from "../playTogetherStatsService";
import {
  DrawTogetherState, DrawRound, DrawReactionId, createInitialState, beginTurnState, endTurnState, markReadyState,
  chooseCategoryState, isTurnExpired, canBeginTurn, canEndTurn, canMarkReady, DT_TOTAL_TURNS, DT_TOTAL_ROUNDS,
} from "./model";

// ─────────────────────────────────────────────────────────────────────────────
// Draw Together — Firestore service. Turn transitions run in transactions (race-
// safe, re-read + re-check), so both partners can never double-advance and the
// timer can never get stuck (auto-advance on expiry works from EITHER device — it
// needs no secret/ownership). Stroke commits use plain writes (like the sketch
// canvas) for speed; only the active player's client writes them (their canvas is
// enabled, the watcher's is disabled), and the transactional turn guards keep the
// phase authoritative. Lives on gameSessions/{id}.drawTogether → one listener.
// ─────────────────────────────────────────────────────────────────────────────

const DRAW: PlayGameType = "draw_together";
const nowIso = () => new Date().toISOString();
const genId = (p: string) => `${p}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
const log = (...a: any[]) => { if (__DEV__) console.log("[DrawTogether]", ...a); };

export type DrawTogetherActionResult = { ok: boolean; reason?: string };

export function buildDrawTogetherSession(opts: { myCode: string; partnerCode?: string | null; coupleId?: string | null }): GameSession {
  const id = genId("gs_draw");
  const playerIds = opts.partnerCode ? [opts.myCode, opts.partnerCode] : [opts.myCode];
  return {
    id, gameType: DRAW, title: PLAY_GAME_META[DRAW].label, mode: "separate",
    coupleId: opts.coupleId ?? opts.myCode, questionIds: [], totalRounds: DT_TOTAL_ROUNDS,
    createdBy: opts.myCode, participantIds: playerIds, completedBy: [], status: "in_progress", createdAt: nowIso(),
    // No topic yet — the host chooses a category + topic first (status "category_select").
    drawTogether: createInitialState(playerIds, pickDrawModifier(), nowIso(), opts.myCode),
  };
}

export async function createDrawTogetherSession(opts: { myCode: string; partnerCode?: string | null; coupleId?: string | null }): Promise<string | null> {
  try {
    const s = buildDrawTogetherSession(opts);
    await setDoc(doc(db, "gameSessions", s.id), s);
    return s.id;
  } catch (e) { log("create failed", e); return null; }
}

// Lazily initialize drawTogether on a session that lacks it (race-safe).
export async function ensureDrawTogetherInitialized(sessionId: string): Promise<void> {
  try {
    await runTransaction(db, async tx => {
      const ref = doc(db, "gameSessions", sessionId);
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const s = snap.data() as GameSession;
      if (s.drawTogether) return;
      const playerIds = s.participantIds ?? [s.createdBy];
      tx.update(ref, { drawTogether: createInitialState(playerIds, pickDrawModifier(), nowIso(), s.createdBy) });
    });
  } catch (e) { log("ensureInitialized failed", e); }
}

// Commit the current drawing's strokes (active player only; their canvas is the
// one enabled, so no write contention). Writes the whole `rounds` array — the
// caller passes the full array with the current round's strokes replaced.
export async function commitDrawStrokes(sessionId: string, rounds: DrawRound[]): Promise<void> {
  await updateDoc(doc(db, "gameSessions", sessionId), { "drawTogether.rounds": rounds, "drawTogether.liveStroke": null, updatedAt: nowIso() }).catch(() => {});
}

// Throttled live in-progress stroke → the watcher sees it grow in real time.
export async function streamDrawStroke(sessionId: string, stroke: SGStroke | null): Promise<void> {
  await updateDoc(doc(db, "gameSessions", sessionId), { "drawTogether.liveStroke": stroke ?? null }).catch(() => {});
}

// HOST-ONLY: lock in the chosen category + topic and advance to the ready gate.
// A single transaction is the ONLY writer of the category/topic — it verifies the
// caller is the host, we're still choosing, and both a category and topic were
// picked — so the two devices can never set conflicting categories/topics, and a
// double-tap can't advance twice (status is no longer "category_select").
// HOST-ONLY: lock in the chosen CATEGORY and advance straight to the ready gate.
// No prompt is picked here — the app auto-picks ONE shared prompt from this
// category once BOTH players are ready (see setDrawReady). A single host-verified
// transaction is the ONLY writer, so partners can never set a conflicting category.
export async function chooseDrawCategory(
  sessionId: string, code: string | null, categoryId: string,
): Promise<DrawTogetherActionResult> {
  return mutate(sessionId, (st) => {
    const host = st.hostId ?? st.playerIds?.[0];
    if (!code || code !== host) return null;                 // only the host may choose
    return chooseCategoryState(st, drawCategoryName(categoryId), categoryId); // null unless status "category_select"
  }, "chooseCategory");
}

// Two-player ready gate: mark a player ready. When BOTH are ready, the model
// moves into turn 1's countdown automatically — no extra tap needed. Race-safe.
export async function setDrawReady(sessionId: string, code: string): Promise<DrawTogetherActionResult> {
  return mutate(sessionId, st => {
    if (!canMarkReady(st, code)) return null;
    const next = markReadyState(st, code, nowIso());
    // The moment BOTH are ready (status flips to "drawing"), auto-pick the ONE
    // shared prompt from the chosen category — committed once in THIS transaction,
    // so both partners read the identical prompt.
    if (next.status === "drawing" && (next.rounds?.length ?? 0) === 0) {
      const prompt = pickDrawTopic(next.categoryId ?? DRAW_RANDOM_CATEGORY_ID);
      return { ...next, rounds: [{ prompt, strokes: [] }] };
    }
    return next;
  }, "setReady");
}

// Start the current turn's clock (turn 1 after the countdown, or after a handoff).
// Either device may call it, so a turn can never hang waiting on one player.
export async function beginDrawTurn(sessionId: string): Promise<DrawTogetherActionResult> {
  return mutate(sessionId, st => (canBeginTurn(st) ? beginTurnState(st, nowIso()) : null), "beginTurn");
}

// End the current turn. Auto (timer up): callable by EITHER device — requires the
// turn to actually be expired. Early "Done": callable by the ACTIVE player only.
export async function endDrawTurn(sessionId: string, code: string, opts?: { force?: boolean }): Promise<DrawTogetherActionResult> {
  return mutate(sessionId, st => {
    if (!canEndTurn(st)) return null;
    if (opts?.force) { if (st.activePlayerId !== code) return null; }   // only the artist may end early
    else if (!isTurnExpired(st)) return null;                            // auto: only once truly expired
    return endTurnState(st, nowIso());
  }, "endTurn");
}

// React to one of the finished drawings (only on the completed reveal). Each
// partner can react to each drawing; reactions are changeable.
export async function reactToDrawing(sessionId: string, code: string, round: number, reaction: DrawReactionId): Promise<DrawTogetherActionResult> {
  return mutate(sessionId, st => {
    if (st.status !== "completed") return null;
    const key = String(round);
    return { ...st, reactions: { ...st.reactions, [key]: { ...(st.reactions[key] ?? {}), [code]: reaction } } };
  }, "react");
}

// Toggle a drawing as a saved favorite (shared — either partner can save). The
// durable copy lands in the gallery via saveDrawingToGallery.
export async function toggleDrawFavorite(sessionId: string, round: number): Promise<DrawTogetherActionResult> {
  return mutate(sessionId, st => {
    if (st.status !== "completed") return null;
    const key = String(round);
    const has = st.favorites.includes(key);
    return { ...st, favorites: has ? st.favorites.filter(f => f !== key) : [...st.favorites, key] };
  }, "favorite");
}

async function mutate(
  sessionId: string,
  apply: (state: DrawTogetherState, session: GameSession) => DrawTogetherState | null,
  label: string,
): Promise<DrawTogetherActionResult> {
  try {
    let result: DrawTogetherActionResult = { ok: false, reason: "unknown" };
    await runTransaction(db, async tx => {
      const ref = doc(db, "gameSessions", sessionId);
      const snap = await tx.get(ref);
      if (!snap.exists()) { result = { ok: false, reason: "missing" }; return; }
      const s = snap.data() as GameSession;
      if (s.abandoned) { result = { ok: false, reason: "terminated" }; return; }
      if (!s.drawTogether) { result = { ok: false, reason: "uninitialized" }; return; }
      const next = apply(s.drawTogether, s);
      if (!next) { result = { ok: false, reason: "invalid_action" }; return; }
      // Completing the collaborative drawing marks the shared session complete so
      // it leaves Continue Playing (but the reveal/rating screen still renders it).
      const patch: any = { drawTogether: next };
      if (next.status === "completed" && s.status !== "completed") { patch.status = "completed"; patch.completedAt = nowIso(); }
      tx.update(ref, patch);
      result = { ok: true };
    });
    if (!result.ok) log(`${label} rejected:`, result.reason);
    return result;
  } catch (e) { log(`${label} failed`, e); return { ok: false, reason: "error" }; }
}

export function subscribeToDrawTogether(sessionId: string, onChange: (s: GameSession | null) => void): () => void {
  return onSnapshot(
    doc(db, "gameSessions", sessionId),
    snap => onChange(snap.exists() ? (snap.data() as GameSession) : null),
    err => { log("subscribe error", err?.message); onChange(null); },
  );
}

// ── Saved-favorite drawing persistence ────────────────────────────────────────
// Each finished drawing can be saved to the couple-scoped gallery on the reveal.
// One durable doc per (session, drawing), keyed deterministically by
// `${sessionId}_r${round}`, so both partners saving the same drawing converge on
// the exact same doc (never duplicates) and it survives Play Again / app restarts.

export type DrawTogetherArtwork = {
  id:             string;      // `${sessionId}_r${round}` (deterministic → no dupes)
  sessionId:      string;
  roundNumber:    number;      // 1 or 2 — which of the two drawings
  coupleId:       string;
  participantIds: string[];    // both partners' invite codes
  createdBy:      string;
  prompt:         string;      // this drawing's prompt
  category:       string | null;
  modifier:       string | null;
  strokes:        SGStroke[];  // every stroke on this drawing (with per-stroke `by`)
  status:         "completed";
  createdAt:      string;      // when the game began
  completedAt:    string;      // when the game finished
  savedAt:        string;
};

function galleryRef(coupleId: string, id: string) {
  return doc(db, "couples", coupleId, "drawTogetherGallery", id);
}

// Build one drawing's artwork document from a completed session (pure/testable).
export function buildDrawingArtwork(session: GameSession, roundIndex: number, savedAtIso: string): DrawTogetherArtwork | null {
  const dt = session.drawTogether;
  const r = dt?.rounds?.[roundIndex];
  if (!dt || !r) return null;
  return {
    id:             `${session.id}_r${roundIndex + 1}`,
    sessionId:      session.id,
    roundNumber:    roundIndex + 1,
    coupleId:       session.coupleId,
    participantIds: session.participantIds ?? dt.playerIds ?? [],
    createdBy:      session.createdBy,
    prompt:         r.prompt,
    category:       dt.category ?? null,
    modifier:       dt.modifier ?? null,
    strokes:        r.strokes ?? [],
    status:         "completed",
    createdAt:      dt.startedAt,
    completedAt:    session.completedAt ?? savedAtIso,
    savedAt:        savedAtIso,
  };
}

// Persist one favorited drawing. Idempotent (deterministic id + full overwrite).
export async function saveDrawingToGallery(session: GameSession, roundIndex: number): Promise<boolean> {
  if (!session.coupleId || !session.drawTogether) return false;
  try {
    const artwork = buildDrawingArtwork(session, roundIndex, nowIso());
    if (!artwork) return false;
    await setDoc(galleryRef(session.coupleId, artwork.id), artwork);
    return true;
  } catch (e) { log("artwork save failed", e); return false; }
}

// Transactionally claim the once-only completion side effects (play-together
// stats), so the non-idempotent stats increment runs exactly once even when both
// partners' devices complete at the same instant. Returns true to the winner.
async function claimDrawCompletionRecording(sessionId: string): Promise<boolean> {
  try {
    let won = false;
    await runTransaction(db, async tx => {
      const ref = doc(db, "gameSessions", sessionId);
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const s = snap.data() as GameSession;
      if (s.drawTogether?.completionRecorded) { won = false; return; }
      tx.update(ref, { "drawTogether.completionRecorded": true });
      won = true;
    });
    return won;
  } catch { return false; }
}

// Finalize a completed game: add it to the shared Play History (deterministic id
// → no duplicate cards) and record play stats exactly once. The two finished
// drawings live on the session; saving them to the gallery is the couple's
// explicit choice on the reveal (per-drawing "Save"), so it's not forced here.
export async function finalizeDrawTogether(
  session: GameSession, opts: { p1Name: string; p2Name: string },
): Promise<{ ok: boolean }> {
  const dt = session.drawTogether;
  if (!session.coupleId || !dt) return { ok: false };

  const prompts = (dt.rounds ?? []).map(r => r.prompt).filter(Boolean);
  const summary = prompts.length >= 2 ? `You drew "${prompts[0]}" & "${prompts[1]}" together`
    : prompts.length === 1 ? `You drew "${prompts[0]}" together` : "You drew together";

  let historySaved = false;
  try {
    await saveGameHistory(
      session.coupleId,
      {
        gameType: DRAW, title: session.title, completedAt: session.completedAt ?? nowIso(),
        resultSummary: summary,
        players: { p1Name: opts.p1Name, p2Name: opts.p2Name }, sessionId: session.id,
      },
      `${DRAW}_${session.id}`, // deterministic → both devices collapse to one card
    );
    historySaved = true;
  } catch (e) { log("history save failed", e); }

  // Stats: run exactly once (non-idempotent increment) via the transactional claim.
  if (historySaved && await claimDrawCompletionRecording(session.id)) {
    recordPlayTogetherCompletion(session.coupleId, DRAW, dt.startedAt, DT_TOTAL_TURNS).catch(() => {});
  }

  return { ok: historySaved };
}

// Live listener over the couple's saved Draw Together artworks (newest first).
export function useDrawTogetherGallery(coupleId: string | null): { entries: DrawTogetherArtwork[]; loading: boolean } {
  const [entries, setEntries] = useState<DrawTogetherArtwork[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!coupleId) { setEntries([]); setLoading(false); return; }
    setLoading(true);
    let unsub: (() => void) | undefined;
    try {
      unsub = onSnapshot(
        collection(db, "couples", coupleId, "drawTogetherGallery"),
        snap => {
          const list = snap.docs
            .map(d => d.data() as DrawTogetherArtwork)
            .sort((a, b) => (b.completedAt ?? b.savedAt ?? "").localeCompare(a.completedAt ?? a.savedAt ?? ""));
          setEntries(list); setLoading(false);
        },
        () => setLoading(false),
      );
    } catch { setLoading(false); }
    return () => unsub?.();
  }, [coupleId]);
  return { entries, loading };
}

export async function restoreDrawTogether(sessionId: string): Promise<GameSession | null> {
  await ensureDrawTogetherInitialized(sessionId);
  const snap = await getDoc(doc(db, "gameSessions", sessionId)).catch(() => null);
  return snap?.exists() ? (snap.data() as GameSession) : null;
}
