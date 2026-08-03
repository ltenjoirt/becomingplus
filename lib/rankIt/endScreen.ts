// ── Rank It end-of-game actions ───────────────────────────────────────────────
// The completed screen shows, in order:
//   1. Play Again   — creates ONE fresh SHARED session (race-safe; both partners
//                     enter the same new game; the completed session is never
//                     reused). This is an async action, not a route.
//   2. Back to Games — returns to the Play Together game menu (never Home).
// RankItGame renders straight from this list, so the contract is unit-tested.

export const PLAY_TOGETHER_ROUTE = "/play-together"; // the Play Together game menu
export const HOME_ROUTE = "/(tabs)";                 // Home — must NOT be an end-screen destination

export type RankItEndAction =
  | { kind: "play_again"; label: string }
  | { kind: "route"; label: string; route: string };

export const RANK_IT_END_ACTIONS: RankItEndAction[] = [
  { kind: "play_again", label: "Play Again" },
  { kind: "route", label: "Back to Games", route: PLAY_TOGETHER_ROUTE },
];

// ── "See Results" is the ONE local (unsynchronized) transition ────────────────
// The game state (rounds, rankings, winner, scores, completion) stays fully
// synchronized. Only the step INTO the results screen is per-device: each player
// taps "See Results" on their own. `viewedResults` is device-local state, never
// written to Firestore, so one player viewing results never moves the other.
export type RankItEndView = "reveal" | "see_results_gate" | "results";

export function rankItEndView(o: { completed: boolean; isFinalReveal: boolean; viewedResults: boolean }): RankItEndView {
  // Once THIS device chooses to see results, show them (the presser only).
  if (o.viewedResults && (o.completed || o.isFinalReveal)) return "results";
  // Game marked completed but this device hasn't tapped See Results yet → gate.
  if (o.completed) return "see_results_gate";
  // Final round revealed (rankings shown) with a local "See Results" button, or a
  // non-final reveal ("Next Round"). Either way, not the results screen yet.
  return "reveal";
}
