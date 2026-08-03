import type { SGStroke } from "../sketchGuess"; // reuse the shared stroke primitive (type only)

// ─────────────────────────────────────────────────────────────────────────────
// Draw Together — "pass the sketch back and forth" model (pure, no Firestore).
//
// A quick collaborative drawing game of TWO separate drawings, 2 turns each:
//   Round 1 (drawing A): Player 1 starts  → Player 2 finishes.
//   Round 2 (drawing B): Player 2 starts  → Player 1 finishes.  ← roles switch
// Each player draws exactly TWICE total (P1: R1-start + R2-finish; P2: R1-finish
// + R2-start), so the drawer sequence is P1 → P2 → P2 → P1. No extra swaps, no
// unlimited turns. When both drawings are done the game ends and shows them
// side-by-side to react to and save. 15s per turn, a brief handoff between turns.
//
// Everything lives on gameSessions/{id}.drawTogether, so one live listener syncs
// both partners and reconnection restores the exact round + turn + both canvases.
// Cooperative — no scoring, no winner. (SGStroke reused only as a drawing shape.)
// ─────────────────────────────────────────────────────────────────────────────

export const DT_TOTAL_ROUNDS = 1;      // ONE shared drawing (one prompt, one canvas)
export const DT_TURNS_PER_ROUND = 4;   // four turns on the SAME canvas: P1, P2, P1, P2
export const DT_TOTAL_TURNS = DT_TOTAL_ROUNDS * DT_TURNS_PER_ROUND; // 4 — two per player
export const DT_TURN_SECONDS = 15;     // fast "pass the pencil" turns
export const DT_HANDOFF_SECONDS = 2;   // brief, smooth "Partner's Turn" transition (≤2s)

export type DrawTogetherStatus = "category_select" | "intro" | "drawing" | "completed";

// One drawing: its own prompt + the strokes both partners added to it.
export type DrawRound = { prompt: string; strokes: SGStroke[] };

export type DrawReactionId = "love" | "laugh" | "wow" | "crying";
export const DRAW_REACTIONS: { id: DrawReactionId; emoji: string; label: string }[] = [
  { id: "love",   emoji: "❤️", label: "Love it" },
  { id: "laugh",  emoji: "😂", label: "So funny" },
  { id: "wow",    emoji: "🤩", label: "Amazing" },
  { id: "crying", emoji: "🤣", label: "I'm crying" },
];

export type DrawTogetherState = {
  hostId:       string;                 // creator — the only one who picks category/topic
  category:     string | null;         // chosen category NAME (saved with the artwork)
  categoryId:   string | null;         // chosen category id — the prompt is drawn from it AFTER both ready
  modifier:     string | null;
  status:       DrawTogetherStatus;
  totalRounds:  number;                 // 2
  currentRound: number;                 // 0 pre-play; 1..2 while drawing
  turnInRound:  number;                 // 0 pre-play; 1 = starter, 2 = finisher
  activePlayerId: string;               // whose turn it is to draw
  playerIds:    string[];               // [P1 (host), P2]
  readyBy:      string[];               // invite codes who've tapped "I'm Ready" (intro gate)
  turnStartedAt: string | null;         // null in intro AND during a handoff between turns
  rounds:       DrawRound[];            // the two drawings (prompt + accumulated strokes)
  liveStroke:   SGStroke | null;        // active player's in-progress stroke (throttled live)
  startedAt:    string;
  reactions:    Record<string, Record<string, DrawReactionId>>; // round(1-based) → code → reaction
  favorites:    string[];               // saved drawing round-keys ("1", "2")
  completionRecorded?: boolean;         // once-only claim flag for history/stats
};

export function createInitialState(
  playerIds: string[], modifier: string | null, nowIso: string, hostId: string = playerIds[0],
): DrawTogetherState {
  return {
    hostId, category: null, categoryId: null, modifier, status: "category_select",
    totalRounds: DT_TOTAL_ROUNDS, currentRound: 0, turnInRound: 0,
    activePlayerId: playerIds[0], playerIds, readyBy: [], turnStartedAt: null,
    rounds: [], liveStroke: null, startedAt: nowIso, reactions: {}, favorites: [],
  };
}

// ── Turn ownership ────────────────────────────────────────────────────────────
// Round 1 starts with P1; round 2 starts with P2 (roles switch). The finisher is
// always the other player. → drawer sequence P1, P2, P2, P1.
export function starterForRound(playerIds: string[], round: number): string {
  return round % 2 === 1 ? playerIds[0] : (playerIds[1] ?? playerIds[0]);
}
export function activeForTurn(playerIds: string[], round: number, turnInRound: number): string {
  const starter = starterForRound(playerIds, round);
  const other = playerIds.find(p => p !== starter) ?? starter;
  // Alternate on the ONE shared canvas: turn 1→starter, 2→other, 3→starter, 4→other.
  return turnInRound % 2 === 1 ? starter : other;
}

// Host-only: lock in the chosen CATEGORY (name + id) and advance straight to the
// ready gate. NO prompt is chosen here — the app auto-picks ONE shared prompt from
// this category once BOTH players are ready (see the service's setDrawReady), so
// there's no manual topic browsing. Pure; the service wraps it in a host-verified
// transaction so only the host can set it.
export function chooseCategoryState(s: DrawTogetherState, category: string, categoryId: string): DrawTogetherState | null {
  if (s.status !== "category_select") return null;
  if (!category || !categoryId) return null;
  return { ...s, category, categoryId, rounds: [], status: "intro" };
}

// Two-player ready gate: mark a player ready. Once BOTH are ready the game moves
// straight into round 1, turn 1's countdown (handoff). `startedAt` is reset here.
export function markReadyState(s: DrawTogetherState, code: string, nowIso: string): DrawTogetherState {
  if (s.status !== "intro") return s;
  const readyBy = s.readyBy.includes(code) ? s.readyBy : [...s.readyBy, code];
  const allReady = s.playerIds.length > 0 && s.playerIds.every(p => readyBy.includes(p));
  if (allReady) {
    return {
      ...s, readyBy, status: "drawing", currentRound: 1, turnInRound: 1,
      activePlayerId: activeForTurn(s.playerIds, 1, 1), turnStartedAt: null, startedAt: nowIso,
    };
  }
  return { ...s, readyBy };
}

// ── Timing / phase helpers (pure) ────────────────────────────────────────────
export function isTurnExpired(s: Pick<DrawTogetherState, "status" | "turnStartedAt">, graceSec = 0): boolean {
  if (s.status !== "drawing" || !s.turnStartedAt) return false;
  return (Date.now() - Date.parse(s.turnStartedAt)) / 1000 >= DT_TURN_SECONDS + graceSec;
}
export function isHandoff(s: Pick<DrawTogetherState, "status" | "turnStartedAt">): boolean {
  return s.status === "drawing" && !s.turnStartedAt;
}

// ── State transitions (pure — service wraps these in transactions) ───────────

// Start the current turn's clock after its countdown (round-1 turn-1 after both
// ready, or after any handoff). Only acts when a turn is waiting to begin.
export function beginTurnState(s: DrawTogetherState, nowIso: string): DrawTogetherState {
  if (s.status === "drawing" && !s.turnStartedAt) return { ...s, turnStartedAt: nowIso };
  return s;
}

// End the current turn (timer up or "Done"):
//   • starter finished  → hand the SAME drawing to the finisher (turnInRound → 2)
//   • finisher finished → the drawing is complete:
//        - more drawings left → start the next round (roles switch, fresh canvas)
//        - last drawing done  → the game is completed
export function endTurnState(s: DrawTogetherState, nowIso: string): DrawTogetherState {
  if (s.status !== "drawing" || !s.turnStartedAt) return s;
  if (s.turnInRound < DT_TURNS_PER_ROUND) {
    const next = s.turnInRound + 1;
    return { ...s, turnInRound: next, activePlayerId: activeForTurn(s.playerIds, s.currentRound, next), turnStartedAt: null, liveStroke: null };
  }
  if (s.currentRound >= s.totalRounds) {
    return { ...s, status: "completed", liveStroke: null, turnStartedAt: null };
  }
  const nextRound = s.currentRound + 1;
  return { ...s, currentRound: nextRound, turnInRound: 1, activePlayerId: activeForTurn(s.playerIds, nextRound, 1), turnStartedAt: null, liveStroke: null };
}

// ── Rule predicates ──────────────────────────────────────────────────────────
export function canDraw(s: DrawTogetherState, code: string): boolean {
  return s.status === "drawing" && !!s.turnStartedAt && s.activePlayerId === code;
}
export function canBeginTurn(s: DrawTogetherState): boolean {
  return s.status === "drawing" && !s.turnStartedAt;
}
export function canMarkReady(s: DrawTogetherState, code: string): boolean {
  return s.status === "intro" && !s.readyBy.includes(code);
}
export function canEndTurn(s: DrawTogetherState): boolean {
  return s.status === "drawing" && !!s.turnStartedAt;
}

// ── View derivation (single mapping the UI reads) ────────────────────────────
export type DrawTogetherViewState =
  | "loading" | "category_select" | "waiting_host" | "intro" | "your_turn" | "watching" | "handoff" | "completed";

export type DrawTogetherView = {
  state:          DrawTogetherViewState;
  roundNumber:    number;
  totalRounds:    number;
  turnInRound:    number;          // 1..4 — which turn on the shared canvas
  totalTurns:     number;          // 4
  isStarter:      boolean;         // turn 1 — the fresh, empty canvas
  isLastTurn:     boolean;         // turn 4 — the final pass that completes the drawing
  prompt:         string;          // the ONE shared prompt
  currentStrokes: SGStroke[];      // the current drawing so far
  category:       string | null;
  modifier:       string | null;
  activePlayerId: string;
  isActive:       boolean;
  isHost:         boolean;
  iAmReady:       boolean;
  partnerReady:   boolean;
};

export function deriveView(s: DrawTogetherState | null | undefined, code: string): DrawTogetherView {
  const readyBy = s?.readyBy ?? [];
  const host = s?.hostId ?? s?.playerIds?.[0] ?? "";
  const curRound = s?.rounds?.[(s?.currentRound ?? 0) - 1];
  const base = {
    roundNumber: s?.currentRound ?? 0,
    totalRounds: s?.totalRounds ?? DT_TOTAL_ROUNDS,
    turnInRound: s?.turnInRound ?? 0,
    totalTurns: DT_TURNS_PER_ROUND,
    isStarter: (s?.turnInRound ?? 0) <= 1,
    isLastTurn: (s?.turnInRound ?? 0) >= DT_TURNS_PER_ROUND,
    prompt: curRound?.prompt ?? "",
    currentStrokes: curRound?.strokes ?? [],
    category: s?.category ?? null,
    modifier: s?.modifier ?? null,
    activePlayerId: s?.activePlayerId ?? "",
    isActive: !!s && s.activePlayerId === code,
    isHost: !!code && host === code,
    iAmReady: readyBy.includes(code),
    partnerReady: (s?.playerIds ?? []).some(p => p !== code && readyBy.includes(p)),
  };
  if (!s) return { ...base, state: "loading" };
  if (s.status === "completed") return { ...base, state: "completed" };
  if (s.status === "category_select") return { ...base, state: host === code ? "category_select" : "waiting_host" };
  if (s.status === "intro") return { ...base, state: "intro" };
  if (isHandoff(s)) return { ...base, state: "handoff" };
  return { ...base, state: s.activePlayerId === code ? "your_turn" : "watching" };
}

// Total elapsed drawing time (ms) — for the end screen.
export function totalDrawTimeMs(s: DrawTogetherState | null | undefined, endIso?: string): number {
  if (!s?.startedAt) return 0;
  const end = endIso ? Date.parse(endIso) : Date.now();
  return Math.max(0, end - Date.parse(s.startedAt));
}
