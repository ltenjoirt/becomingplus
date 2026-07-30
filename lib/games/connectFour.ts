import { TurnGameDefinition, TurnEvaluation, findWinningLine, isFull, linesForGrid } from "../turnGame";

// ── Connect Four — second game on the Turn-Based Engine (Phase 5B) ────────────
// Proof the engine is reusable: this file is the ONLY new rules code. A 6×7 grid
// (row-major, row 0 = top), a gravity move (drop into a column → lowest empty
// row), the standard 4-in-a-row win via the reusable linesForGrid(6,7,4), and a
// full-board draw. No networking / turns / sync / replay / history here — the
// engine owns all of it, exactly as Tic Tac Toe does.
// ──────────────────────────────────────────────────────────────────────────────

export const CF_ROWS = 6, CF_COLS = 7, CF_CONNECT = 4;

export type CFCell = 0 | 1 | null;   // seat 0, seat 1, or empty
export type CFBoard = CFCell[];       // length 42, row-major
export type CFMove = { col: number };

export const CF_LINES = linesForGrid(CF_ROWS, CF_COLS, CF_CONNECT); // all 4-runs: ─ │ ↘ ↗

const at = (r: number, c: number) => r * CF_COLS + c;

// Lowest empty row in a column (gravity), or -1 if the column is full.
export function lowestEmptyRow(board: CFBoard, col: number): number {
  for (let r = CF_ROWS - 1; r >= 0; r--) if (board[at(r, col)] === null) return r;
  return -1;
}

export const connectFour: TurnGameDefinition<CFBoard, CFMove> = {
  gameType: "connect_four",
  label: "Connect Four",
  createBoard: () => Array(CF_ROWS * CF_COLS).fill(null) as CFBoard,
  isLegalMove: (board, move) =>
    Number.isInteger(move.col) && move.col >= 0 && move.col < CF_COLS && lowestEmptyRow(board, move.col) >= 0,
  applyMove: (board, move, seat) => {
    const b = board.slice();
    const r = lowestEmptyRow(board, move.col);
    if (r >= 0) b[at(r, move.col)] = seat;
    return b;
  },
  evaluate: (board): TurnEvaluation => {
    const line = findWinningLine<CFCell>(board, CF_LINES, null);
    if (line) return { status: "win", winnerSeat: board[line[0]] as 0 | 1, line };
    if (isFull<CFCell>(board, null)) return { status: "draw", winnerSeat: null, line: null };
    return { status: "playing" };
  },
};
