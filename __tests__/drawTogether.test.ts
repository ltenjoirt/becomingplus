/**
 * Draw Together — pure model: host category/topic → ready gate → TWO drawings,
 * 2 turns each (P1→P2→P2→P1), then completed. No scoring.
 */
import {
  createInitialState, markReadyState, beginTurnState, endTurnState, deriveView, chooseTopicState,
  isTurnExpired, isHandoff, canDraw, canBeginTurn, canMarkReady, activeForTurn,
  DT_TOTAL_ROUNDS, DT_TOTAL_TURNS, DT_TURN_SECONDS, DrawRound,
} from "../lib/drawTogether/model";

const A = "AAAA", B = "BBBB", NOW = "2026-01-01T00:00:00.000Z";
const expired = () => new Date(Date.now() - (DT_TURN_SECONDS + 5) * 1000).toISOString();
const rounds = (): DrawRound[] => [{ prompt: "A dragon", strokes: [] }, { prompt: "A castle", strokes: [] }];

const toIntro = () => chooseTopicState(createInitialState([A, B], null, NOW), "Fantasy", rounds())!; // A is host
const toDrawing = () => markReadyState(markReadyState(toIntro(), A, NOW), B, NOW);

describe("host category + topic gate", () => {
  it("starts on the host's category screen; the partner waits", () => {
    const s = createInitialState([A, B], null, NOW);
    expect(s.status).toBe("category_select");
    expect(s.hostId).toBe(A);
    expect(deriveView(s, A).state).toBe("category_select");
    expect(deriveView(s, B).state).toBe("waiting_host");
  });

  it("chooseTopicState requires a category + BOTH rounds' prompts", () => {
    const s = createInitialState([A, B], null, NOW);
    expect(chooseTopicState(s, "", rounds())).toBeNull();
    expect(chooseTopicState(s, "Fantasy", [{ prompt: "only one", strokes: [] }])).toBeNull(); // needs 2
    const ok = chooseTopicState(s, "Fantasy", rounds())!;
    expect(ok.status).toBe("intro");
    expect(ok.rounds).toHaveLength(DT_TOTAL_ROUNDS);
    expect(ok.rounds[0].prompt).toBe("A dragon");
    expect(deriveView(ok, A).prompt).toBe("");        // no current round until drawing starts
  });
});

describe("turn ownership", () => {
  it("round 1 starts with P1, round 2 with P2 (roles switch)", () => {
    expect(activeForTurn([A, B], 1, 1)).toBe(A); // R1 starter
    expect(activeForTurn([A, B], 1, 2)).toBe(B); // R1 finisher
    expect(activeForTurn([A, B], 2, 1)).toBe(B); // R2 starter
    expect(activeForTurn([A, B], 2, 2)).toBe(A); // R2 finisher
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
    expect(v.state).toBe("handoff");
    expect(v.prompt).toBe("A dragon");               // current drawing's prompt
  });
});

describe("two drawings, 2 turns each (P1 → P2 → P2 → P1)", () => {
  it("plays exactly 4 turns in the right order, then completes", () => {
    let s = beginTurnState(toDrawing(), NOW);
    const drawers: string[] = [];
    const prompts: string[] = [];
    for (let i = 0; i < DT_TOTAL_TURNS; i++) {
      drawers.push(s.activePlayerId);
      prompts.push(s.rounds[s.currentRound - 1].prompt);
      s = endTurnState(s, NOW);
      if (s.status !== "completed") s = beginTurnState(s, NOW);
    }
    expect(drawers).toEqual([A, B, B, A]);           // P1, P2, P2, P1 — no extra swaps
    expect(drawers.filter(d => d === A)).toHaveLength(2);
    expect(drawers.filter(d => d === B)).toHaveLength(2);
    expect(prompts).toEqual(["A dragon", "A dragon", "A castle", "A castle"]); // 2 turns per drawing
    expect(s.status).toBe("completed");
    expect(s.rounds).toHaveLength(2);
    expect(deriveView(s, A).state).toBe("completed");
  });

  it("the starter and finisher swap correctly at the round boundary", () => {
    let s = beginTurnState(toDrawing(), NOW);        // R1 T1 = A (starter)
    expect(canDraw(s, A)).toBe(true); expect(canDraw(s, B)).toBe(false);
    s = beginTurnState(endTurnState(s, NOW), NOW);   // R1 T2 = B (finisher)
    expect(s.currentRound).toBe(1); expect(s.turnInRound).toBe(2); expect(s.activePlayerId).toBe(B);
    s = beginTurnState(endTurnState(s, NOW), NOW);   // R2 T1 = B (starter of drawing 2)
    expect(s.currentRound).toBe(2); expect(s.turnInRound).toBe(1); expect(s.activePlayerId).toBe(B);
    s = beginTurnState(endTurnState(s, NOW), NOW);   // R2 T2 = A (finisher)
    expect(s.currentRound).toBe(2); expect(s.turnInRound).toBe(2); expect(s.activePlayerId).toBe(A);
  });

  it("isTurnExpired only while a turn's clock is running", () => {
    const s = beginTurnState(toDrawing(), new Date().toISOString());
    expect(isTurnExpired(s)).toBe(false);
    expect(isTurnExpired({ ...s, turnStartedAt: expired() })).toBe(true);
    expect(canBeginTurn(s)).toBe(false);             // clock already running
  });
});
