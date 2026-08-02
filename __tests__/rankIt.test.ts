/**
 * Rank It — category data + pure model (round state machine, validation,
 * insights). No Firestore/React — pure logic in isolation.
 */
import {
  RANK_IT_CATEGORIES, RANK_IT_ITEMS_PER_CATEGORY, rankItCategoryById,
  isValidRankItOrder, pickRankItCategoryIds,
} from "../constants/rankItCategories";
import {
  createInitialState, applyRanking, advanceState, deriveView, getCurrentRound,
  canSubmit, canAdvance, isFinalRound, isGameOver, buildRankItInsights,
  RANK_IT_TOTAL_ROUNDS,
} from "../lib/rankIt/model";

const A = "AAAA", B = "BBBB", NOW = "2026-01-01T00:00:00.000Z";
const cats = () => pickRankItCategoryIds(RANK_IT_TOTAL_ROUNDS);
const orderOf = (catId: string) => rankItCategoryById(catId)!.items.map(i => i.id);

describe("category library", () => {
  it("has ~30 categories, each with exactly 5 unique items", () => {
    expect(RANK_IT_CATEGORIES.length).toBeGreaterThanOrEqual(30);
    RANK_IT_CATEGORIES.forEach(c => {
      expect(c.items).toHaveLength(RANK_IT_ITEMS_PER_CATEGORY);
      expect(new Set(c.items.map(i => i.id)).size).toBe(5);
      expect(new Set(c.items.map(i => i.label)).size).toBe(5);
    });
    // Unique category ids.
    expect(new Set(RANK_IT_CATEGORIES.map(c => c.id)).size).toBe(RANK_IT_CATEGORIES.length);
  });

  it("validates rankings as full permutations", () => {
    const c = RANK_IT_CATEGORIES[0];
    const ids = c.items.map(i => i.id);
    expect(isValidRankItOrder(c.id, ids)).toBe(true);
    expect(isValidRankItOrder(c.id, [...ids].reverse())).toBe(true);
    expect(isValidRankItOrder(c.id, ids.slice(0, 4))).toBe(false);          // too few
    expect(isValidRankItOrder(c.id, [ids[0], ids[0], ids[1], ids[2], ids[3]])).toBe(false); // dupe
    expect(isValidRankItOrder(c.id, [...ids.slice(0, 4), "bogus"])).toBe(false); // bad id
  });

  it("picks distinct categories", () => {
    const picked = pickRankItCategoryIds(3);
    expect(picked).toHaveLength(3);
    expect(new Set(picked).size).toBe(3);
  });
});

describe("round flow", () => {
  it("both submit → reveal; only then are orders visible", () => {
    const c = cats();
    let s = createInitialState([A, B], c, NOW);
    expect(deriveView(s, A).state).toBe("ranking");
    expect(deriveView(s, B).state).toBe("ranking");

    s = applyRanking(s, A, orderOf(c[0]), NOW);
    expect(deriveView(s, A).state).toBe("waiting_for_partner");
    expect(deriveView(s, B).state).toBe("ranking");     // B still ranking; A's order not exposed as reveal
    expect(deriveView(s, B).partnerOrder).toBeNull();

    s = applyRanking(s, B, [...orderOf(c[0])].reverse(), NOW);
    expect(getCurrentRound(s)!.status).toBe("revealed");
    expect(deriveView(s, A).state).toBe("reveal");
    expect(deriveView(s, A).myOrder).toEqual(orderOf(c[0]));
    expect(deriveView(s, A).partnerOrder).toEqual([...orderOf(c[0])].reverse());
  });

  it("guards: can't submit twice; can advance only when revealed", () => {
    const c = cats();
    let s = createInitialState([A, B], c, NOW);
    expect(canSubmit(s, A)).toBe(true);
    expect(canAdvance(s, A)).toBe(false);
    s = applyRanking(s, A, orderOf(c[0]), NOW);
    expect(canSubmit(s, A)).toBe(false);                // already submitted
    expect(canAdvance(s, A)).toBe(false);               // partner not in yet
    s = applyRanking(s, B, orderOf(c[0]), NOW);
    expect(canAdvance(s, A)).toBe(true);
    expect(canAdvance(s, B)).toBe(true);                // either can advance
  });
});

describe("fixed length (3 rounds)", () => {
  it("default is 3 rounds and ends after the third", () => {
    expect(RANK_IT_TOTAL_ROUNDS).toBe(3);
    const c = cats();
    let s = createInitialState([A, B], c, NOW);
    for (let r = 1; r <= 3; r++) {
      const cur = getCurrentRound(s)!;
      s = applyRanking(s, A, orderOf(cur.categoryId), NOW);
      s = applyRanking(s, B, orderOf(cur.categoryId), NOW);
      if (r < 3) expect(isFinalRound(s)).toBe(false);
      else expect(isFinalRound(s)).toBe(true);
      s = advanceState(s, NOW);
    }
    expect(isGameOver(s)).toBe(true);
    expect(deriveView(s, A).state).toBe("completed");
    expect(s.currentRoundNumber).toBe(3);
    expect(s.rounds).toHaveLength(3);          // no 4th round created
  });
});

describe("insights", () => {
  it("flags total agreement and total difference", () => {
    const c = RANK_IT_CATEGORIES[0];
    const ids = c.items.map(i => i.id);
    const same = buildRankItInsights(ids, ids, c, "You", "Them");
    expect(same.observations.some(o => o.includes("in sync"))).toBe(true);

    const rev = buildRankItInsights(ids, [...ids].reverse(), c, "You", "Them");
    expect(rev.differences.length).toBeGreaterThan(0);
    // top vs bottom swapped → opposite-extreme observation present
    expect(rev.observations.join(" ")).toMatch(/favorite/);
  });
});
