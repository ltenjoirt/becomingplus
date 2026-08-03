/**
 * Draw Together — pure model: host category/topic → ready gate → TWO drawings,
 * 2 turns each (P1→P2→P2→P1), then completed. No scoring.
 */
import {
  createInitialState, markReadyState, beginTurnState, endTurnState, deriveView, chooseCategoryState,
  isTurnExpired, isHandoff, canDraw, canBeginTurn, canMarkReady, activeForTurn,
  DT_TOTAL_ROUNDS, DT_TOTAL_TURNS, DT_TURN_SECONDS, DrawTogetherState,
} from "../lib/drawTogether/model";

const A = "AAAA", B = "BBBB", NOW = "2026-01-01T00:00:00.000Z";
const expired = () => new Date(Date.now() - (DT_TURN_SECONDS + 5) * 1000).toISOString();
// A is host. Category-only now — the prompt is auto-picked (by the service) once
// both are ready; the pure model just carries the category.
const toIntro = () => chooseCategoryState(createInitialState([A, B], null, NOW), "Fantasy", "fantasy")!;
// Both ready → drawing. The service picks the ONE prompt at this moment; we inject
// it here to exercise the pure turn model with a known prompt.
const toDrawing = (): DrawTogetherState =>
  ({ ...markReadyState(markReadyState(toIntro(), A, NOW), B, NOW), rounds: [{ prompt: "A dragon", strokes: [] }] });

describe("host category + topic gate", () => {
  it("starts on the host's category screen; the partner waits", () => {
    const s = createInitialState([A, B], null, NOW);
    expect(s.status).toBe("category_select");
    expect(s.hostId).toBe(A);
    expect(deriveView(s, A).state).toBe("category_select");
    expect(deriveView(s, B).state).toBe("waiting_host");
  });

  it("chooseCategoryState needs a category name + id, and picks NO prompt yet", () => {
    const s = createInitialState([A, B], null, NOW);
    expect(chooseCategoryState(s, "", "fantasy")).toBeNull();   // no category name
    expect(chooseCategoryState(s, "Fantasy", "")).toBeNull();   // no category id
    const ok = chooseCategoryState(s, "Fantasy", "fantasy")!;
    expect(ok.status).toBe("intro");
    expect(ok.category).toBe("Fantasy");
    expect(ok.categoryId).toBe("fantasy");
    expect(ok.rounds).toEqual([]);                             // prompt auto-picked only after both ready
    expect(deriveView(ok, A).prompt).toBe("");
  });
});

describe("turn ownership", () => {
  it("host (P1) draws first, then the active player alternates every turn", () => {
    expect(activeForTurn([A, B], 1, 1)).toBe(A); // turn 1
    expect(activeForTurn([A, B], 1, 2)).toBe(B); // turn 2
    expect(activeForTurn([A, B], 1, 3)).toBe(A); // turn 3
    expect(activeForTurn([A, B], 1, 4)).toBe(B); // turn 4
  });
});

describe("ready gate", () => {
  it("only begins once BOTH are ready → round 1, P1 starts", () => {
    let s = toIntro();
    expect(canMarkReady(s, A)).toBe(true);
    s = markReadyState(s, A, NOW);
    expect(s.status).toBe("intro");                  // still waiting for B
    s = markReadyState(s, B, NOW);
    expect(s.status).toBe("drawing");
    expect(s.currentRound).toBe(1);
    expect(s.turnInRound).toBe(1);
    expect(s.activePlayerId).toBe(A);
    expect(isHandoff(s)).toBe(true);                 // countdown before the clock
    const v = deriveView(s, A);
    expect(v.state).toBe("handoff");                 // reveal/countdown before the clock
    // prompt is picked by the SERVICE at this moment; the pure model has none yet
    expect(v.prompt).toBe("");
  });
});

describe("one shared drawing, 4 turns (P1 → P2 → P1 → P2)", () => {
  it("plays exactly 4 turns in order on ONE prompt, then completes", () => {
    let s = beginTurnState(toDrawing(), NOW);
    const drawers: string[] = [];
    const prompts: string[] = [];
    for (let i = 0; i < DT_TOTAL_TURNS; i++) {
      drawers.push(s.activePlayerId);
      prompts.push(s.rounds[s.currentRound - 1].prompt);
      s = endTurnState(s, NOW);
      if (s.status !== "completed") s = beginTurnState(s, NOW);
    }
    expect(drawers).toEqual([A, B, A, B]);           // each player exactly two turns
    expect(drawers.filter(d => d === A)).toHaveLength(2);
    expect(drawers.filter(d => d === B)).toHaveLength(2);
    expect(prompts).toEqual(["A dragon", "A dragon", "A dragon", "A dragon"]); // ONE prompt all game
    expect(s.status).toBe("completed");
    expect(s.rounds).toHaveLength(1);                // one shared drawing
    expect(deriveView(s, A).state).toBe("completed");
  });

  it("stays on ONE canvas, alternating the active player each turn", () => {
    let s = beginTurnState(toDrawing(), NOW);        // T1 = A
    expect(canDraw(s, A)).toBe(true); expect(canDraw(s, B)).toBe(false);
    s = beginTurnState(endTurnState(s, NOW), NOW);   // T2 = B
    expect(s.currentRound).toBe(1); expect(s.turnInRound).toBe(2); expect(s.activePlayerId).toBe(B);
    s = beginTurnState(endTurnState(s, NOW), NOW);   // T3 = A
    expect(s.currentRound).toBe(1); expect(s.turnInRound).toBe(3); expect(s.activePlayerId).toBe(A);
    s = beginTurnState(endTurnState(s, NOW), NOW);   // T4 = B
    expect(s.currentRound).toBe(1); expect(s.turnInRound).toBe(4); expect(s.activePlayerId).toBe(B);
  });

  it("never clears the canvas between turns — prior strokes are preserved", () => {
    let s = beginTurnState(toDrawing(), NOW);
    // simulate strokes accumulated on the shared canvas
    s = { ...s, rounds: [{ ...s.rounds[0], strokes: [{ points: [], color: "#000", size: 4 } as any] }] };
    const before = s.rounds[0].strokes.length;
    s = endTurnState(s, NOW);                         // hand off to the next player
    expect(s.rounds[0].strokes.length).toBe(before);  // strokes untouched
  });

  it("isTurnExpired only while a turn's clock is running", () => {
    const s = beginTurnState(toDrawing(), new Date().toISOString());
    expect(isTurnExpired(s)).toBe(false);
    expect(isTurnExpired({ ...s, turnStartedAt: expired() })).toBe(true);
    expect(canBeginTurn(s)).toBe(false);             // clock already running
  });
});
