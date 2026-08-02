/**
 * Finish the Sentence — turn-based round model (Phase 2).
 * Exercises the PURE state machine end-to-end: init, draw, choose, respond,
 * reveal, react, advance/role-swap, prompt de-duplication, rule predicates, and
 * view derivation for both partners. No Firestore/React — pure logic in isolation.
 */
import {
  createInitialState, advanceState, applyDraw, applyChoose, applyResponse, applyReaction,
  drawCardOptions, availablePromptIds, hasEnoughPromptsToDraw, allPromptIds,
  canDraw, canChoose, canRespond, canAdvance, deriveView, getCurrentRound, completedRounds,
  isGameOver, isFinalRound, PROMPTS_PER_CARD, FTS_TOTAL_ROUNDS,
} from "../lib/finishSentence/model";
import {
  FINISH_SENTENCE_PROMPTS, FINISH_SENTENCE_CATEGORIES, promptIdsByCategory,
} from "../lib/playTogetherContent/finishTheSentencePrompts";

const A = "AAAA"; // selector first
const B = "BBBB"; // responder first
const NOW = "2026-01-01T00:00:00.000Z";

function freshOrder() { return allPromptIds(); } // deterministic "shuffle"

describe("prompt library", () => {
  it("has 300+ prompts with unique ids and unique text", () => {
    expect(FINISH_SENTENCE_PROMPTS.length).toBeGreaterThanOrEqual(300);
    expect(new Set(FINISH_SENTENCE_PROMPTS.map(p => p.id)).size).toBe(FINISH_SENTENCE_PROMPTS.length);
    expect(new Set(FINISH_SENTENCE_PROMPTS.map(p => p.text)).size).toBe(FINISH_SENTENCE_PROMPTS.length);
  });

  it("every prompt is unfinished (ends with …) and validly categorized", () => {
    FINISH_SENTENCE_PROMPTS.forEach(p => {
      expect(p.text.endsWith("…")).toBe(true);
      expect(FINISH_SENTENCE_CATEGORIES).toContain(p.category);
    });
  });

  it("every category has at least 10 prompts", () => {
    FINISH_SENTENCE_CATEGORIES.forEach(c => {
      expect(promptIdsByCategory(c).length).toBeGreaterThanOrEqual(10);
    });
  });
});

describe("Finish the Sentence model — initial state", () => {
  it("starts with round 1, active = starter, no used prompts", () => {
    const s = createInitialState(A, B, "r1", NOW);
    expect(s.activePlayerId).toBe(A);
    expect(s.currentRoundNumber).toBe(1);
    expect(s.usedPromptIds).toEqual([]);
    expect(s.rounds).toHaveLength(1);
    const r = getCurrentRound(s)!;
    expect(r.selectorUserId).toBe(A);
    expect(r.responderUserId).toBe(B);
    expect(r.status).toBe("waiting_to_draw");
    expect(r.promptOptions).toEqual([]);
  });
});

describe("card drawing", () => {
  it("draws exactly two available, distinct prompts", () => {
    const opts = drawCardOptions([], freshOrder());
    expect(opts).toHaveLength(PROMPTS_PER_CARD);
    expect(opts[0].id).not.toBe(opts[1].id);
    expect(opts[0].text.length).toBeGreaterThan(0);
  });

  it("never draws a prompt already used", () => {
    const used = allPromptIds().slice(0, 3);
    const opts = drawCardOptions(used, freshOrder());
    opts.forEach(o => expect(used).not.toContain(o.id));
  });

  it("reports when too few prompts remain to draw", () => {
    const nearlyAll = allPromptIds().slice(0, allPromptIds().length - 1);
    expect(hasEnoughPromptsToDraw(nearlyAll)).toBe(false);
    expect(hasEnoughPromptsToDraw([])).toBe(true);
  });
});

describe("full round flow + role swap", () => {
  it("draw → choose → respond → advance switches selector/responder", () => {
    let s = createInitialState(A, B, "r1", NOW);

    // A draws
    expect(canDraw(s, A)).toBe(true);
    expect(canDraw(s, B)).toBe(false);
    s = applyDraw(s, drawCardOptions(s.usedPromptIds, freshOrder()));
    expect(getCurrentRound(s)!.status).toBe("choosing_prompt");
    expect(getCurrentRound(s)!.promptOptions).toHaveLength(2);

    // A chooses the first option for B
    const chosen = getCurrentRound(s)!.promptOptions[0];
    expect(canChoose(s, A, chosen.id)).toBe(true);
    expect(canChoose(s, B, chosen.id)).toBe(false);
    s = applyChoose(s, chosen.id, NOW);
    const r = getCurrentRound(s)!;
    expect(r.status).toBe("waiting_for_response");
    expect(r.selectedPromptId).toBe(chosen.id);
    expect(r.selectedPromptText).toBe(chosen.text);
    expect(s.usedPromptIds).toContain(chosen.id); // consumed → never reused

    // B responds
    expect(canRespond(s, B)).toBe(true);
    expect(canRespond(s, A)).toBe(false);
    s = applyResponse(s, "everything you do for us.", NOW);
    expect(getCurrentRound(s)!.status).toBe("round_reveal");
    expect(getCurrentRound(s)!.response).toBe("everything you do for us.");

    // Only the responder (B) advances; B becomes next selector
    expect(canAdvance(s, B)).toBe(true);
    expect(canAdvance(s, A)).toBe(false);
    s = advanceState(s, "r2", NOW);
    expect(s.activePlayerId).toBe(B);
    expect(s.currentRoundNumber).toBe(2);
    const r2 = getCurrentRound(s)!;
    expect(r2.selectorUserId).toBe(B);
    expect(r2.responderUserId).toBe(A);
    expect(r2.status).toBe("waiting_to_draw");
    // round 1 archived
    expect(s.rounds.find(x => x.roundNumber === 1)!.status).toBe("completed");
    expect(completedRounds(s)).toHaveLength(1);
  });

  it("does not reuse prompts across several rounds", () => {
    let s = createInitialState(A, B, "r1", NOW);
    const chosenIds: string[] = [];
    for (let i = 0; i < 4; i++) {
      s = applyDraw(s, drawCardOptions(s.usedPromptIds, freshOrder()));
      const opt = getCurrentRound(s)!.promptOptions[0];
      s = applyChoose(s, opt.id, NOW);
      chosenIds.push(opt.id);
      s = applyResponse(s, `answer ${i}`, NOW);
      s = advanceState(s, `r${i + 2}`, NOW);
    }
    expect(new Set(chosenIds).size).toBe(chosenIds.length); // all distinct
    chosenIds.forEach(id => expect(s.usedPromptIds).toContain(id));
  });
});

describe("fixed game length", () => {
  it("default is 6 total rounds", () => {
    expect(FTS_TOTAL_ROUNDS).toBe(6);
    expect(createInitialState(A, B, "r1", NOW).totalRounds).toBe(6);
  });

  it("ends the game after the final round — no new round, game over", () => {
    let s = createInitialState(A, B, "r1", NOW, 2); // short 2-round game
    const play = () => {
      s = applyDraw(s, drawCardOptions(s.usedPromptIds, freshOrder()));
      s = applyChoose(s, getCurrentRound(s)!.promptOptions[0].id, NOW);
      s = applyResponse(s, "answer", NOW);
    };
    play();
    expect(isFinalRound(s)).toBe(false);
    s = advanceState(s, "r2", NOW);            // → round 2
    expect(s.currentRoundNumber).toBe(2);
    expect(isFinalRound(s)).toBe(true);
    expect(isGameOver(s)).toBe(false);
    play();
    s = advanceState(s, "r3", NOW);            // final → no new round
    expect(s.currentRoundNumber).toBe(2);      // did not advance to 3
    expect(isGameOver(s)).toBe(true);
    expect(deriveView(s, A).state).toBe("completed");
    expect(deriveView(s, B).state).toBe("completed");
  });
});

describe("reactions", () => {
  it("sets and clears a reactor's reaction on the current round", () => {
    let s = createInitialState(A, B, "r1", NOW);
    s = applyDraw(s, drawCardOptions(s.usedPromptIds, freshOrder()));
    s = applyChoose(s, getCurrentRound(s)!.promptOptions[0].id, NOW);
    s = applyResponse(s, "hi", NOW);
    s = applyReaction(s, A, "love");
    expect(getCurrentRound(s)!.reactions[A]).toBe("love");
    s = applyReaction(s, A, null);
    expect(getCurrentRound(s)!.reactions[A]).toBeUndefined();
  });
});

describe("view derivation", () => {
  it("selector sees draw, responder waits", () => {
    const s = createInitialState(A, B, "r1", NOW);
    expect(deriveView(s, A).state).toBe("waiting_to_draw");
    expect(deriveView(s, A).isMyTurn).toBe(true);
    expect(deriveView(s, B).state).toBe("waiting_for_partner");
    expect(deriveView(s, B).isMyTurn).toBe(false);
  });

  it("responder answers while selector waits", () => {
    let s = createInitialState(A, B, "r1", NOW);
    s = applyDraw(s, drawCardOptions(s.usedPromptIds, freshOrder()));
    s = applyChoose(s, getCurrentRound(s)!.promptOptions[0].id, NOW);
    expect(deriveView(s, B).state).toBe("waiting_for_response");
    expect(deriveView(s, B).isMyTurn).toBe(true);
    expect(deriveView(s, A).state).toBe("waiting_for_partner");
  });

  it("both see reveal; only responder can advance", () => {
    let s = createInitialState(A, B, "r1", NOW);
    s = applyDraw(s, drawCardOptions(s.usedPromptIds, freshOrder()));
    s = applyChoose(s, getCurrentRound(s)!.promptOptions[0].id, NOW);
    s = applyResponse(s, "hi", NOW);
    expect(deriveView(s, A).state).toBe("round_reveal");
    expect(deriveView(s, B).state).toBe("round_reveal");
    expect(deriveView(s, A).isMyTurn).toBe(false);
    expect(deriveView(s, B).isMyTurn).toBe(true);
  });

  it("shows out_of_cards when the bank is exhausted", () => {
    let s = createInitialState(A, B, "r1", NOW);
    // consume all but one prompt
    s = { ...s, usedPromptIds: allPromptIds().slice(0, allPromptIds().length - 1) };
    expect(deriveView(s, A).state).toBe("out_of_cards");
    expect(availablePromptIds(s.usedPromptIds)).toHaveLength(1);
  });
});

describe("rule guards reject out-of-turn / wrong-state actions", () => {
  it("cannot choose before drawing, cannot respond before choosing", () => {
    let s = createInitialState(A, B, "r1", NOW);
    expect(canChoose(s, A, "fts1")).toBe(false); // not drawn yet
    expect(canRespond(s, B)).toBe(false);
    s = applyDraw(s, drawCardOptions(s.usedPromptIds, freshOrder()));
    expect(canRespond(s, B)).toBe(false); // not chosen yet
    expect(canAdvance(s, B)).toBe(false); // not answered yet
  });
});
