import { TurnGameDefinition, TurnEvaluation, findWinningLine, isFull, linesForGrid } from "../turnGame";

// ── Tic Tac Toe — the first game on the Turn-Based Engine (Phase 5A) ───────────
// Pure rules only: a 9-cell board of seat marks, the 8 classic win lines (built
// from the reusable linesForGrid helper), legal = empty cell, win = any line of
// one seat, draw = full board with no line. No networking / turns / persistence
// here — the engine owns all of that.
// ──────────────────────────────────────────────────────────────────────────────

export type TTTCell = 0 | 1 | null;   // seat 0, seat 1, or empty
export type TTTBoard = TTTCell[];      // length 9, row-major
export type TTTMove = { cell: number };

export const TTT_LINES = linesForGrid(3, 3, 3); // the 8 rows/cols/diagonals

export const ticTacToe: TurnGameDefinition<TTTBoard, TTTMove> = {
  gameType: "tic_tac_toe",
  label: "Tic Tac Toe",
  createBoard: () => Array(9).fill(null) as TTTBoard,
  isLegalMove: (board, move) => Number.isInteger(move.cell) && move.cell >= 0 && move.cell < 9 && board[move.cell] === null,
  applyMove: (board, move, seat) => { const b = board.slice(); b[move.cell] = seat; return b; },
  evaluate: (board): TurnEvaluation => {
    const line = findWinningLine<TTTCell>(board, TTT_LINES, null);
    if (line) return { status: "win", winnerSeat: board[line[0]] as 0 | 1, line };
    if (isFull<TTTCell>(board, null)) return { status: "draw", winnerSeat: null, line: null };
    return { status: "playing" };
  },
};
