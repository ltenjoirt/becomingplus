import {
  sortNonNegotiables, nextOrder, withMoved, withoutItem, awaitingMirror,
  shouldSuggestIntentional, countWithoutWhy, looksLikeSafetyConcern,
  canSaveNonNegotiable, createNonNegotiable, establishedOn, wasEdited,
  type NonNegotiable,
} from "../lib/nonNegotiables";
import {
  isQuestionSaved, withQuestionToggled, savedQuestions,
  sortStandards, countByLevel, shouldCautionDealbreakers, standardsAwaitingMirror,
  growthNudgesFor, mirrorQuestionFor,
  boundariesByCategory, sortReflections, createReflection,
  normalizePurityPlan, purityProgress, hasPurityPlan, withPurityField,
  normalizeChecklist, withTopicToggled, withTopicNote,
  checklistProgress, checklistComplete, remainingTopics, emptyChecklist,
  type Standard,
} from "../lib/datingToolkit";

// ─────────────────────────────────────────────────────────────────────────────
// Regression tests for the launch crash:
//
//   "Cannot convert undefined value to object"
//   sortNonNegotiables() → [...list] → DatingToolkitProvider
//
// The provider restored its cache from AsyncStorage by REPLACING state with
// JSON.parse(raw). A cache written by a build that predated `nonNegotiables`
// had no such key, so the field was undefined and spreading it threw.
//
// These tests cover the shapes that actually reach the provider: a cache from
// an older build, a brand-new account, an empty list, a populated list, and a
// Firestore document missing newly-added fields.
// ─────────────────────────────────────────────────────────────────────────────

/** Mirrors normalizeCache() in context/DatingToolkitContext.tsx. */
type Cache = {
  savedIds: string[]; nonNegotiables: NonNegotiable[]; standards: Standard[];
  boundaries: any[]; reflections: any[]; purityPlan: any; checklist: any;
};

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? v as T[] : []);

function normalizeCache(raw: unknown): Cache {
  const c = (raw && typeof raw === "object") ? raw as Partial<Cache> : {};
  return {
    savedIds:       arr<string>(c.savedIds),
    nonNegotiables: arr<NonNegotiable>(c.nonNegotiables),
    standards:      arr<Standard>(c.standards),
    boundaries:     arr<any>(c.boundaries),
    reflections:    arr<any>(c.reflections),
    purityPlan:     c.purityPlan ? normalizePurityPlan(c.purityPlan) : null,
    checklist:      c.checklist  ? normalizeChecklist(c.checklist)   : null,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// The exact crash.
// ═══════════════════════════════════════════════════════════════════════════
describe("the crash that was reported", () => {
  it("sortNonNegotiables survives undefined", () => {
    expect(() => sortNonNegotiables(undefined)).not.toThrow();
    expect(sortNonNegotiables(undefined)).toEqual([]);
  });

  it("sortNonNegotiables survives null", () => {
    expect(sortNonNegotiables(null)).toEqual([]);
  });

  it("every other non-negotiables list function survives undefined too", () => {
    expect(() => nextOrder(undefined)).not.toThrow();
    expect(nextOrder(undefined)).toBe(0);
    expect(withMoved(undefined, "x", 1)).toEqual([]);
    expect(withoutItem(undefined, "x")).toEqual([]);
    expect(awaitingMirror(undefined)).toEqual([]);
    expect(shouldSuggestIntentional(undefined)).toBe(false);
    expect(countWithoutWhy(undefined)).toBe(0);
    expect(canSaveNonNegotiable(undefined)).toBe(false);
    expect(looksLikeSafetyConcern(undefined)).toBe(false);
  });

  it("every Dating Toolkit list function survives undefined", () => {
    expect(isQuestionSaved(undefined, "x")).toBe(false);
    expect(withQuestionToggled(undefined, "x")).toEqual(["x"]);
    expect(savedQuestions(undefined)).toEqual([]);
    expect(sortStandards(undefined)).toEqual([]);
    expect(countByLevel(undefined).dealbreaker).toBe(0);
    expect(shouldCautionDealbreakers(undefined)).toBe(false);
    expect(standardsAwaitingMirror(undefined)).toEqual([]);
    expect(growthNudgesFor(undefined)).toEqual([]);
    expect(mirrorQuestionFor(undefined)).toBeTruthy();
    expect(boundariesByCategory(undefined)).toEqual([]);
    expect(sortReflections(undefined)).toEqual([]);
  });

  it("checklist and purity helpers survive undefined", () => {
    expect(purityProgress(undefined)).toEqual({ done: 0, total: 6 });
    expect(hasPurityPlan(undefined)).toBe(false);
    expect(checklistProgress(undefined).done).toBe(0);
    expect(checklistComplete(undefined)).toBe(false);
    expect(remainingTopics(undefined)).toHaveLength(16);
    expect(() => withTopicToggled(undefined, "faith")).not.toThrow();
    expect(withTopicToggled(undefined, "faith").discussed).toEqual(["faith"]);
    expect(() => withPurityField(undefined, "conviction", "x")).not.toThrow();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// The briefed scenarios.
// ═══════════════════════════════════════════════════════════════════════════
describe("cache hydration scenarios", () => {
  // THE ROOT CAUSE: a cache written before non-negotiables existed.
  it("an account created before Dating Toolkit had non-negotiables", () => {
    const old = {
      savedIds: ["g_good_life"],
      standards: [{ id: "s1", text: "Faith", level: "conviction", createdAt: "2026-01-01T00:00:00.000Z" }],
      boundaries: [], reflections: [], purityPlan: null, checklist: null,
      // no `nonNegotiables` key at all — this is what crashed
    };
    const cache = normalizeCache(old);
    expect(cache.nonNegotiables).toEqual([]);
    expect(() => sortNonNegotiables(cache.nonNegotiables)).not.toThrow();
    // …and nothing that WAS there is lost.
    expect(cache.savedIds).toEqual(["g_good_life"]);
    expect(cache.standards).toHaveLength(1);
  });

  it("an account created before the Dating Toolkit existed at all", () => {
    const cache = normalizeCache({});
    expect(cache).toEqual({
      savedIds: [], nonNegotiables: [], standards: [],
      boundaries: [], reflections: [], purityPlan: null, checklist: null,
    });
  });

  it("a brand-new account with no local cache", () => {
    expect(() => normalizeCache(null)).not.toThrow();
    expect(normalizeCache(null).nonNegotiables).toEqual([]);
    expect(normalizeCache(undefined).standards).toEqual([]);
  });

  it("a corrupt or non-object cache degrades to empty rather than crashing", () => {
    for (const junk of ["not json", 42, true, [], "null"]) {
      expect(() => normalizeCache(junk)).not.toThrow();
      expect(normalizeCache(junk).nonNegotiables).toEqual([]);
    }
  });

  it("a field stored as the wrong type is replaced, not trusted", () => {
    const cache = normalizeCache({ nonNegotiables: "corrupted", savedIds: { a: 1 } });
    expect(cache.nonNegotiables).toEqual([]);
    expect(cache.savedIds).toEqual([]);
  });

  it("a user with zero non-negotiables", () => {
    const cache = normalizeCache({ nonNegotiables: [] });
    expect(sortNonNegotiables(cache.nonNegotiables)).toEqual([]);
    expect(nextOrder(cache.nonNegotiables)).toBe(0);
    expect(shouldSuggestIntentional(cache.nonNegotiables)).toBe(false);
  });

  it("a user with saved non-negotiables keeps them, in order", () => {
    const items = [
      createNonNegotiable({ text: "B" }, "n2", 1, new Date(2026, 7, 9))!,
      createNonNegotiable({ text: "A" }, "n1", 0, new Date(2026, 7, 9))!,
    ];
    const cache = normalizeCache({ nonNegotiables: items });
    expect(sortNonNegotiables(cache.nonNegotiables).map(n => n.text)).toEqual(["A", "B"]);
  });

  // An app restart is exactly "write the cache, read it back".
  it("survives a write → JSON round-trip → read, unchanged", () => {
    const items = [createNonNegotiable({ text: "Shared faith", why: "It shapes everything." }, "n1", 0, new Date(2026, 7, 9))!];
    const written = JSON.stringify(normalizeCache({ nonNegotiables: items, savedIds: ["g_good_life"] }));
    const restored = normalizeCache(JSON.parse(written));
    expect(restored.nonNegotiables).toHaveLength(1);
    expect(restored.nonNegotiables[0].text).toBe("Shared faith");
    expect(restored.nonNegotiables[0].why).toBe("It shapes everything.");
    expect(restored.savedIds).toEqual(["g_good_life"]);
  });

  // Sign out clears the cache; sign in starts from empty.
  it("sign out then sign in starts clean and does not crash", () => {
    const signedOut = normalizeCache({});
    expect(signedOut.nonNegotiables).toEqual([]);
    expect(() => sortNonNegotiables(signedOut.nonNegotiables)).not.toThrow();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
describe("Firestore documents missing new fields", () => {
  it("a purity plan document with no fields", () => {
    const plan = normalizePurityPlan({});
    expect(purityProgress(plan)).toEqual({ done: 0, total: 6 });
    expect(hasPurityPlan(plan)).toBe(false);
    expect(plan.updatedAt).toBeTruthy();
  });

  it("a purity plan document missing updatedAt", () => {
    const plan = normalizePurityPlan({ conviction: "Waiting until marriage." });
    expect(plan.conviction).toBe("Waiting until marriage.");
    expect(plan.updatedAt).toBeTruthy();
    expect(purityProgress(plan).done).toBe(1);
  });

  it("a purity plan with a non-string field ignores it rather than crashing", () => {
    const plan = normalizePurityPlan({ conviction: 42 as any, why: "real" });
    expect(plan.conviction).toBeUndefined();
    expect(plan.why).toBe("real");
  });

  // The same class of bug as the crash, one document deeper.
  it("a checklist document with no `discussed` array", () => {
    const state = normalizeChecklist({ updatedAt: "2026-01-01T00:00:00.000Z" } as any);
    expect(state.discussed).toEqual([]);
    expect(state.notes).toEqual({});
    expect(() => checklistProgress(state)).not.toThrow();
    expect(checklistProgress(state).done).toBe(0);
  });

  it("a checklist document with no `notes` object", () => {
    const state = normalizeChecklist({ discussed: ["faith"] } as any);
    expect(state.notes).toEqual({});
    expect(() => withTopicNote(state, "money", "note")).not.toThrow();
    expect(withTopicNote(state, "money", "note").notes.money).toBe("note");
  });

  it("a checklist with wrongly-typed fields", () => {
    const state = normalizeChecklist({ discussed: "faith", notes: "nope" } as any);
    expect(state.discussed).toEqual([]);
    expect(state.notes).toEqual({});
  });

  it("normalizing a real checklist preserves it exactly", () => {
    const real = withTopicNote(withTopicToggled(emptyChecklist(new Date(2026, 7, 9)), "faith"), "money", "Talked it out.");
    const normalized = normalizeChecklist(real);
    expect(normalized.discussed).toEqual(["faith"]);
    expect(normalized.notes.money).toBe("Talked it out.");
  });

  it("a reflection document with no `answers` map", () => {
    const r: any = { id: "r1", date: "2026-08-09", createdAt: "2026-08-09T00:00:00.000Z", notes: "n" };
    // Mirrors the screen: Object.entries(r.answers ?? {})
    expect(() => Object.entries(r.answers ?? {})).not.toThrow();
    expect(Object.entries(r.answers ?? {})).toEqual([]);
    expect(sortReflections([r])).toHaveLength(1);
  });

  it("a reflection document with no createdAt still sorts", () => {
    const a: any = { id: "a", date: "2026-08-01" };
    const b: any = { id: "b", date: "2026-08-09", createdAt: "2026-08-09T00:00:00.000Z" };
    expect(() => sortReflections([a, b])).not.toThrow();
    expect(sortReflections([a, b])[0].id).toBe("b");
  });

  it("a non-negotiable document missing order or createdAt still sorts", () => {
    const partial: any[] = [
      { id: "n2", text: "B" },
      { id: "n1", text: "A", order: 0, createdAt: "2026-08-09T00:00:00.000Z" },
    ];
    expect(() => sortNonNegotiables(partial)).not.toThrow();
    expect(sortNonNegotiables(partial)).toHaveLength(2);
  });

  it("a non-negotiable missing originalText/establishedAt degrades quietly", () => {
    const partial: any = { id: "n1", text: "A", order: 0, createdAt: "2026-08-09T00:00:00.000Z" };
    expect(wasEdited(partial)).toBe(false);              // no false "edited" claim
    expect(establishedOn(partial)).toBe("2026-08-09");   // falls back to createdAt
  });

  it("a standard missing text doesn't break the growth nudges", () => {
    const partial: any[] = [{ id: "s1", level: "value", createdAt: "2026-01-01T00:00:00.000Z" }];
    expect(() => growthNudgesFor(partial)).not.toThrow();
    expect(growthNudgesFor(partial)).toEqual([]);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// Requirement 4: hardening must not discard anything real.
// ═══════════════════════════════════════════════════════════════════════════
describe("no existing data is wiped", () => {
  it("keeps every field of a fully populated cache", () => {
    const full = {
      savedIds: ["g_good_life", "i_stress"],
      nonNegotiables: [createNonNegotiable({ text: "Shared faith" }, "n1", 0, new Date(2026, 7, 9))!],
      standards: [{ id: "s1", text: "Honesty", level: "value", createdAt: "2026-01-01T00:00:00.000Z" }],
      boundaries: [{ id: "b1", category: "time", boundary: "No late nights", createdAt: "x", updatedAt: "x" }],
      reflections: [{ id: "r1", date: "2026-08-09", answers: { myself: "Yes" }, createdAt: "x" }],
      purityPlan: { conviction: "Mine.", updatedAt: "x" },
      checklist: { discussed: ["faith", "money"], notes: { money: "done" }, updatedAt: "x" },
    };
    const cache = normalizeCache(full);
    expect(cache.savedIds).toEqual(full.savedIds);
    expect(cache.nonNegotiables).toHaveLength(1);
    expect(cache.standards).toHaveLength(1);
    expect(cache.boundaries).toHaveLength(1);
    expect(cache.reflections).toHaveLength(1);
    expect(cache.purityPlan.conviction).toBe("Mine.");
    expect(cache.checklist.discussed).toEqual(["faith", "money"]);
    expect(cache.checklist.notes.money).toBe("done");
  });

  it("distinguishes a never-written singleton from an empty one", () => {
    expect(normalizeCache({}).purityPlan).toBeNull();
    expect(normalizeCache({ purityPlan: {} }).purityPlan).not.toBeNull();
    expect(normalizeCache({}).checklist).toBeNull();
    expect(normalizeCache({ checklist: {} }).checklist).not.toBeNull();
  });

  it("a real reflection still round-trips through create and sort", () => {
    const r = createReflection({ feeling: "At ease", answers: { myself: "Yes" }, notes: "Good." }, "r1", new Date(2026, 7, 9))!;
    expect(sortReflections([r])[0].answers.myself).toBe("Yes");
  });
});
