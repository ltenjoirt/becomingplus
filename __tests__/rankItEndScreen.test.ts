/**
 * Rank It end-of-game screen contract. RankItGame renders its completed-screen
 * buttons straight from RANK_IT_END_ACTIONS, so these guard the required order and
 * destinations: (1) Play Again → one fresh SHARED session, (2) Back to Games →
 * the Play Together game menu, never Home.
 */
import { RANK_IT_END_ACTIONS, PLAY_TOGETHER_ROUTE, HOME_ROUTE, rankItEndView } from "../lib/rankIt/endScreen";

describe("Rank It completed screen actions", () => {
  it("shows exactly two actions, in order: Play Again, then Back to Games", () => {
    expect(RANK_IT_END_ACTIONS.map(a => a.label)).toEqual(["Play Again", "Back to Games"]);
  });

  it("Play Again is a play_again action (creates a fresh session), not a route", () => {
    const playAgain = RANK_IT_END_ACTIONS.find(a => a.label === "Play Again");
    expect(playAgain?.kind).toBe("play_again");
  });

  it("Back to Games navigates to the Play Together game menu (unchanged)", () => {
    const back = RANK_IT_END_ACTIONS.find(a => a.label === "Back to Games");
    expect(back?.kind).toBe("route");
    expect(back && back.kind === "route" ? back.route : null).toBe(PLAY_TOGETHER_ROUTE);
    expect(PLAY_TOGETHER_ROUTE).toBe("/play-together");
  });

  it("no action navigates to Home", () => {
    const routes = RANK_IT_END_ACTIONS.filter(a => a.kind === "route").map(a => (a as any).route);
    expect(routes).not.toContain(HOME_ROUTE);
    expect(routes).not.toContain("/(tabs)");
  });

  it("there is no 'Try Another Game' / 'Exit' option", () => {
    const labels = RANK_IT_END_ACTIONS.map(a => a.label.toLowerCase());
    expect(labels.some(l => l.includes("another game"))).toBe(false);
    expect(labels.some(l => l.includes("exit"))).toBe(false);
  });
});

describe("See Results is the only LOCAL (unsynchronized) transition", () => {
  it("final round revealed, not yet tapped → still the reveal/See-Results screen", () => {
    expect(rankItEndView({ completed: false, isFinalReveal: true, viewedResults: false })).toBe("reveal");
  });

  it("completed but this device hasn't tapped See Results → the local gate", () => {
    expect(rankItEndView({ completed: true, isFinalReveal: false, viewedResults: false })).toBe("see_results_gate");
  });

  it("this device tapped See Results → results (completed or final reveal)", () => {
    expect(rankItEndView({ completed: true, isFinalReveal: false, viewedResults: true })).toBe("results");
    expect(rankItEndView({ completed: false, isFinalReveal: true, viewedResults: true })).toBe("results");
  });

  it("INDEPENDENCE: from the SAME completed game, the viewer sees results while the other stays on the gate", () => {
    // Player A tapped See Results, Player B has not — same shared completed state.
    const playerA = rankItEndView({ completed: true, isFinalReveal: false, viewedResults: true });
    const playerB = rankItEndView({ completed: true, isFinalReveal: false, viewedResults: false });
    expect(playerA).toBe("results");
    expect(playerB).toBe("see_results_gate");   // NOT pulled into results
  });

  it("a non-final reveal is unaffected (normal 'Next Round' flow)", () => {
    expect(rankItEndView({ completed: false, isFinalReveal: false, viewedResults: false })).toBe("reveal");
  });
});
