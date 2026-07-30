import { PlayGameType, TurnOutcome } from "../context/GameSessionContext";

// ── Turn-Based Game Engine — game-agnostic rules layer (Phase 5A) ─────────────
// A turn-based board game plugs into the engine by implementing TurnGameDefinition
// — ONLY its board shape + rules. Everything multiplayer (shared sessions, turn
// ownership, move sync, race-safe writes, finalize, history) is owned by the
// engine (GameSessionContext.applyTurnMove/initTurnState + useTurnGameFlow), so a
// new game (Connect Four, Dots & Boxes, Checkers, …) needs only a definition here
// + a board UI. This file also holds the reusable win-detection helpers those
// games share. Nothing here touches Firebase, React, or networking.
//
//   B = the board shape (must be JSON-serializable — it lives in the session doc)
//   M = a single move's payload (e.g. { cell: number })
// Seats are 0 / 1 = the index of a player in session.participantIds.
// ──────────────────────────────────────────────────────────────────────────────

export type TurnEvaluation = {
  // "lost" = cooperative loss (both players); a cooperative WIN uses "win" with
  // winnerSeat null (solved together — no single winner). Competitive games use
  // "win" + a winnerSeat and never "lost".
  status:     "playing" | "win" | "draw" | "lost";
  winnerSeat?: 0 | 1 | null;
  line?:      number[] | null;   // winning cell indices (grid games) for the highlight
};

export interface TurnGameDefinition<B, M> {
  gameType: PlayGameType;
  label:    string;
  createBoard(): B;
  // Legal for the player at `seat` on this board? (pure)
  isLegalMove(board: B, move: M, seat: 0 | 1): boolean;
  // Apply a legal move → a NEW board (pure / immutable; never mutate `board`).
  applyMove(board: B, move: M, seat: 0 | 1): B;
  // Outcome after `seat` just moved. (pure)
  evaluate(board: B, seat: 0 | 1): TurnEvaluation;
  // Optional: does the player KEEP their turn after this move? Default (omitted)
  // → the turn passes to the other seat. Dots & Boxes returns true when the move
  // completed a box, giving the extra-turn mechanic without any engine change.
  repeatTurn?(prevBoard: B, nextBoard: B, move: M, seat: 0 | 1): boolean;
  // Optional: game-specific finalize/history summary from the final board +
  // outcome (cooperative games need "Solved WORD together" rather than
  // "X won"). Omitted → the engine uses describeTurnResult (win/draw/lost).
  describeResult?(board: B, outcome: TurnOutcome): string;
}

// ── Reusable win-detection helpers ────────────────────────────────────────────

// The first line whose cells are all the same non-empty value, else null.
// Reusable for any grid game with straight-line wins (Tic Tac Toe, Connect Four…).
export function findWinningLine<T>(cells: T[], lines: number[][], empty: T): number[] | null {
  for (const line of lines) {
    const first = cells[line[0]];
    if (first === empty) continue;
    if (line.every(i => cells[i] === first)) return line;
  }
  return null;
}

// Every cell filled (→ candidate draw when no winning line exists).
export function isFull<T>(cells: T[], empty: T): boolean {
  return cells.every(c => c !== empty);
}

// All straight runs of exactly `k` cells (horizontal, vertical, both diagonals)
// on an `rows`×`cols` board, as flat-index lines. Tic Tac Toe = linesForGrid(3,3,3)
// (the 8 classic lines); Connect Four will reuse linesForGrid(6,7,4).
export function linesForGrid(rows: number, cols: number, k: number): number[][] {
  const idx = (r: number, c: number) => r * cols + c;
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  const lines: number[][] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      for (const [dr, dc] of dirs) {
        const line: number[] = [];
        for (let s = 0; s < k; s++) {
          const rr = r + dr * s, cc = c + dc * s;
          if (rr < 0 || rr >= rows || cc < 0 || cc >= cols) { line.length = 0; break; }
          line.push(idx(rr, cc));
        }
        if (line.length === k) lines.push(line);
      }
    }
  }
  return lines;
}

// A plain-language result line for finalize/history, from the engine's outcome
// and the resolved player names. (The engine calls this; games don't need to.)
export function describeTurnResult(
  label: string, outcome: TurnOutcome, myCode: string, names: { me: string; partner: string },
): string {
  if (outcome.status === "draw") return `${label} — it's a draw.`;
  if (outcome.status === "lost") return `${label} — you didn't make it this time.`;
  if (outcome.status === "win") {
    if (!outcome.winner) return `${label} — solved together!`;   // cooperative win
    return `${outcome.winner === myCode ? names.me : names.partner} won ${label}.`;
  }
  return label;
}
