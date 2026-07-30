import { TurnGameDefinition, TurnEvaluation } from "../turnGame";

// ── Dots & Boxes — third game on the Turn-Based Engine (Phase 5C) ─────────────
// The extra-turn proof. Only rules here; sessions/turns/sync/replay/history all
// come from the engine. A 5×5 grid of boxes has (ROWS+1)×COLS horizontal edges
// and ROWS×(COLS+1) vertical edges (flat arrays — Firestore-safe, no nested
// arrays). A move draws one empty edge; completing a box captures it and (via
// the engine's optional repeatTurn hook) grants another turn. The game ends when
// every edge is drawn; the higher box count wins, equal is a tie (draw).
// ──────────────────────────────────────────────────────────────────────────────

export const DB_ROWS = 5, DB_COLS = 5;
const H_LEN = (DB_ROWS + 1) * DB_COLS;   // 30 horizontal edges
const V_LEN = DB_ROWS * (DB_COLS + 1);   // 30 vertical edges
const B_LEN = DB_ROWS * DB_COLS;         // 25 boxes

export type DBSeat = 0 | 1;
export type DBBoard = { h: (DBSeat | null)[]; v: (DBSeat | null)[]; boxes: (DBSeat | null)[] };
export type DBMove = { kind: "h" | "v"; index: number };

export const hIndex = (r: number, c: number) => r * DB_COLS + c;         // r∈0..ROWS,  c∈0..COLS-1
export const vIndex = (r: number, c: number) => r * (DB_COLS + 1) + c;   // r∈0..ROWS-1, c∈0..COLS
export const bIndex = (r: number, c: number) => r * DB_COLS + c;

// The box(es) a given edge borders (row,col pairs; some may be out of bounds).
function adjacentBoxes(move: DBMove): [number, number][] {
  if (move.kind === "h") {
    const r = Math.floor(move.index / DB_COLS), c = move.index % DB_COLS;
    return [[r - 1, c], [r, c]];       // box above, box below
  }
  const r = Math.floor(move.index / (DB_COLS + 1)), c = move.index % (DB_COLS + 1);
  return [[r, c - 1], [r, c]];         // box left, box right
}

function boxComplete(board: DBBoard, r: number, c: number): boolean {
  return board.h[hIndex(r, c)] != null && board.h[hIndex(r + 1, c)] != null
    && board.v[vIndex(r, c)] != null && board.v[vIndex(r, c + 1)] != null;
}

function capturedCount(board: DBBoard): number {
  return board.boxes.reduce<number>((n, b) => n + (b != null ? 1 : 0), 0);
}

// Live per-seat score (owned boxes). Derived from the board — no separate field.
export function dbScores(board: DBBoard): { s0: number; s1: number } {
  let s0 = 0, s1 = 0;
  for (const b of board.boxes) { if (b === 0) s0++; else if (b === 1) s1++; }
  return { s0, s1 };
}

export const dotsAndBoxes: TurnGameDefinition<DBBoard, DBMove> = {
  gameType: "dots_and_boxes",
  label: "Dots & Boxes",
  createBoard: () => ({ h: Array(H_LEN).fill(null), v: Array(V_LEN).fill(null), boxes: Array(B_LEN).fill(null) }),
  isLegalMove: (board, move) => {
    if (move.kind === "h") return Number.isInteger(move.index) && move.index >= 0 && move.index < H_LEN && board.h[move.index] === null;
    return Number.isInteger(move.index) && move.index >= 0 && move.index < V_LEN && board.v[move.index] === null;
  },
  applyMove: (board, move, seat) => {
    const next: DBBoard = { h: board.h.slice(), v: board.v.slice(), boxes: board.boxes.slice() };
    if (move.kind === "h") next.h[move.index] = seat; else next.v[move.index] = seat;
    for (const [r, c] of adjacentBoxes(move)) {
      if (r >= 0 && r < DB_ROWS && c >= 0 && c < DB_COLS && next.boxes[bIndex(r, c)] === null && boxComplete(next, r, c)) {
        next.boxes[bIndex(r, c)] = seat;   // capture
      }
    }
    return next;
  },
  evaluate: (board): TurnEvaluation => {
    const allDrawn = board.h.every(x => x != null) && board.v.every(x => x != null);
    if (!allDrawn) return { status: "playing" };
    const { s0, s1 } = dbScores(board);
    if (s0 === s1) return { status: "draw", winnerSeat: null, line: null };
    return { status: "win", winnerSeat: s0 > s1 ? 0 : 1, line: null };
  },
  // Extra turn iff this move captured at least one box.
  repeatTurn: (prev, next) => capturedCount(next) > capturedCount(prev),
};
