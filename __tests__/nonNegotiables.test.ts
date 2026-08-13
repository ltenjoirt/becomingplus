import {
  NN_CATEGORIES, NN_EXAMPLES, NN_EXAMPLES_LABEL, NN_EXAMPLES_NOTE,
  NN_EDUCATION, NN_EMPTY, NN_KEEP_INTENTIONAL, NN_SOFT_CAP, NN_CHALLENGE,
  NN_MIRROR_HEADING, NN_MIRROR_NOTE, NN_TEXT_MAX, NN_WHY_MAX,
  SAFETY_HEADING, SAFETY_BODY, SAFETY_ITEMS, SAFETY_CLOSING, SAFETY_INLINE_NOTE,
  NN_SERIOUS_HEADING, NN_SERIOUS_BODY, NN_SERIOUS_NOTE,
} from "../constants/nonNegotiablesContent";
import {
  createNonNegotiable, canSaveNonNegotiable, withEdits, withWhy, withMirrorNote,
  withChallengeAnswer, needsChallenge, hasWhy,
  sortNonNegotiables, nextOrder, withMoved, withoutItem,
  standardLevelForAnswer, toStandard,
  mirrorQuestionForNonNegotiable, awaitingMirror,
  looksLikeSafetyConcern, shouldSuggestIntentional, countWithoutWhy,
  wasEdited, establishedOn,
  type NonNegotiable,
} from "../lib/nonNegotiables";
import { STANDARD_LEVELS, MIRROR_FALLBACK } from "../constants/datingToolkitContent";
import { USER_SUBCOLLECTIONS } from "../constants/userSubcollections";

const NOW = new Date(2026, 7, 9, 12, 0);
const nn = (text = "Shares my core faith convictions.", over: Partial<NonNegotiable> = {}, i = 0): NonNegotiable =>
  ({ ...createNonNegotiable({ text }, `n${i}`, i, NOW)!, ...over });

// ═══════════════════════════════════════════════════════════════════════════
describe("first-time education", () => {
  it("states what a non-negotiable is and isn't", () => {
    expect(NN_EDUCATION.lead).toBe("A non-negotiable isn't simply something you prefer.");
    expect(NN_EDUCATION.body.toLowerCase()).toContain("conviction");
    expect(NN_EDUCATION.body.toLowerCase()).toContain("must be present");
    expect(NN_EDUCATION.cta).toBe("Define My Non-Negotiables");
  });

  it("warns against turning every preference into a requirement", () => {
    expect(NN_EDUCATION.caution.toLowerCase()).toContain("preference");
    expect(NN_EDUCATION.caution.toLowerCase()).toContain("requirement");
  });

  it("has a non-depressing empty state with the briefed copy", () => {
    expect(NN_EMPTY.body).toBe("Decide what truly matters before emotions make the decision for you.");
    expect(NN_EMPTY.cta).toBe("Define Mine");
  });
});

describe("categories and examples", () => {
  it("offers the fifteen briefed categories", () => {
    expect(NN_CATEGORIES).toHaveLength(15);
    for (const required of ["faith", "character", "purity", "family", "children",
                            "money", "lifestyle", "communication", "conflict",
                            "boundaries", "health", "substances", "career", "future", "other"]) {
      expect(NN_CATEGORIES.map(c => c.id)).toContain(required);
    }
  });

  // Before+ can suggest, but the list belongs to the user.
  it("labels examples as examples, not a recommended list", () => {
    expect(NN_EXAMPLES_LABEL.toLowerCase()).toContain("example");
    expect(NN_EXAMPLES_LABEL.toLowerCase()).toContain("not a recommended list");
    expect(NN_EXAMPLES_NOTE.toLowerCase()).toContain("not to tell you what your list should be");
  });

  it("includes the briefed examples, each in a real category", () => {
    const texts = NN_EXAMPLES.map(e => e.text);
    expect(texts).toContain("Shares my core faith convictions.");
    expect(texts).toContain("Wants children.");
    expect(texts).toContain("Is honest even when the truth is uncomfortable.");
    expect(texts).toContain("Does not use recreational drugs.");
    expect(texts).toContain("Is financially honest.");

    const valid = new Set(NN_CATEGORIES.map(c => c.id));
    for (const e of NN_EXAMPLES) expect(valid.has(e.category)).toBe(true);
  });

  // Nothing is adopted without the user's involvement — examples are data the
  // UI prefills from, never items written to the list on their behalf.
  it("stores examples as plain content, not as pre-created list items", () => {
    for (const e of NN_EXAMPLES) {
      expect(Object.keys(e).sort()).toEqual(["category", "text"]);
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════════
describe("creating", () => {
  it("needs text and nothing else", () => {
    expect(canSaveNonNegotiable("  ")).toBe(false);
    expect(createNonNegotiable({ text: "" }, "n1", 0, NOW)).toBeNull();
    const item = createNonNegotiable({ text: "Wants children." }, "n1", 0, NOW)!;
    expect(item.why).toBeUndefined();
    expect(item.category).toBeUndefined();
  });

  it("trims and caps text and why", () => {
    const item = createNonNegotiable(
      { text: "  " + "x".repeat(400), why: "  " + "y".repeat(2000) + "  " }, "n1", 0, NOW)!;
    expect(item.text.length).toBeLessThanOrEqual(NN_TEXT_MAX);
    expect(item.why!.length).toBeLessThanOrEqual(NN_WHY_MAX);
    expect(item.why!.startsWith("y")).toBe(true);
  });

  it("records why it matters when given", () => {
    const item = createNonNegotiable(
      { text: "Shared faith", why: "It shapes how I want to live and raise children." }, "n1", 0, NOW)!;
    expect(hasWhy(item)).toBe(true);
    expect(countWithoutWhy([item])).toBe(0);
    expect(countWithoutWhy([nn()])).toBe(1);
  });

  it("can add a why afterwards", () => {
    const withReason = withWhy(nn(), "  Because it shapes everything.  ");
    expect(withReason.why).toBe("Because it shapes everything.");
    expect(withWhy(withReason, "   ").why).toBeUndefined();
  });
});

describe("editing", () => {
  it("updates text, category, and why", () => {
    const edited = withEdits(nn(), { text: "Wants children.", category: "children", why: "Non-negotiable for me." });
    expect(edited.text).toBe("Wants children.");
    expect(edited.category).toBe("children");
    expect(edited.why).toBe("Non-negotiable for me.");
  });

  it("ignores an empty text edit rather than blanking the item", () => {
    expect(withEdits(nn(), { text: "   " }).text).toBe(nn().text);
  });

  it("clears a category only when explicitly asked", () => {
    const withCat = withEdits(nn(), { category: "faith" });
    expect(withEdits(withCat, { why: "x" }).category).toBe("faith");       // untouched
    expect(withEdits(withCat, { category: undefined }).category).toBeUndefined();
  });

  it("stamps updatedAt but never createdAt", () => {
    const item = nn();
    const later = withEdits(item, { text: "Something else" }, new Date(2026, 8, 1));
    expect(later.createdAt).toBe(item.createdAt);
    expect(later.updatedAt).not.toBe(item.updatedAt);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
describe("non-negotiable or preference?", () => {
  it("asks the walk-away question, not a vague one", () => {
    expect(NN_CHALLENGE.heading).toBe("Is this truly a non-negotiable?");
    expect(NN_CHALLENGE.test).toBe(
      "If an otherwise healthy person didn't meet this, would I genuinely walk away?");
  });

  it("defines both sides", () => {
    expect(NN_CHALLENGE.preferenceBody.toLowerCase()).toContain("i'd really like this");
    expect(NN_CHALLENGE.nonNegotiableBody.toLowerCase()).toContain("conviction");
  });

  it("routes each answer to the briefed destination", () => {
    expect(standardLevelForAnswer("yes")).toBeNull();          // stays put
    expect(standardLevelForAnswer("no")).toBe("preference");
    expect(standardLevelForAnswer("not_sure")).toBe("value");  // parked in My Standards
  });

  it("uses real My Standards levels, so the two features stay compatible", () => {
    const levels = STANDARD_LEVELS.map(l => l.id);
    expect(levels).toContain(standardLevelForAnswer("no"));
    expect(levels).toContain(standardLevelForAnswer("not_sure"));
  });

  // Do not shame either answer.
  it("frames both non-keeping answers without shame", () => {
    const corpus = `${NN_CHALLENGE.noNote} ${NN_CHALLENGE.notSureNote}`.toLowerCase();
    expect(corpus).toContain("not a lesser one");
    for (const banned of ["should", "wrong", "failed", "give up", "settling", "lower your"]) {
      expect(corpus).not.toContain(banned);
    }
  });

  it("records the answer and knows who hasn't been asked", () => {
    const fresh = nn();
    expect(needsChallenge(fresh)).toBe(true);
    expect(needsChallenge(withChallengeAnswer(fresh, "yes"))).toBe(false);
    expect(withChallengeAnswer(fresh, "yes").challenged).toBe("yes");
  });

  it("carries the user's own words across when it becomes a standard", () => {
    const item = withWhy(nn("Financial responsibility"), "I've watched money wreck two marriages.");
    const s = toStandard(item, "preference", "s1", NOW);
    expect(s.text).toBe("Financial responsibility");
    expect(s.level).toBe("preference");
    expect(s.mirrorNote).toBe("I've watched money wreck two marriages.");
  });

  it("prefers an existing mirror note over the why when converting", () => {
    const item = withMirrorNote(withWhy(nn(), "why text"), "mirror text");
    expect(toStandard(item, "value", "s1", NOW).mirrorNote).toBe("mirror text");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
describe("the mirror", () => {
  it("turns the requirement back on the user", () => {
    expect(mirrorQuestionForNonNegotiable(nn("Financial responsibility"))).toContain("financially responsible");
    expect(mirrorQuestionForNonNegotiable(nn("Healthy communication"))).toContain("communicate");
    expect(mirrorQuestionForNonNegotiable(nn("Strong faith"))).toContain("faith");
  });

  it("falls back to a plain question rather than guessing", () => {
    expect(mirrorQuestionForNonNegotiable(nn("Enjoys sailing"))).toBe(MIRROR_FALLBACK);
  });

  it("stores and clears the user's own answer", () => {
    const answered = withMirrorNote(nn(), "  Honestly, not yet.  ");
    expect(answered.mirrorNote).toBe("Honestly, not yet.");
    expect(withMirrorNote(answered, "  ").mirrorNote).toBeUndefined();
  });

  it("knows which items haven't been mirrored", () => {
    const a = nn("Faith", {}, 0);
    const b = withMirrorNote(nn("Money", {}, 1), "Yes");
    expect(awaitingMirror([a, b]).map(x => x.id)).toEqual(["n0"]);
  });

  it("says the principle out loud", () => {
    expect(NN_MIRROR_HEADING).toBe("Am I holding myself to this too?");
    expect(NN_MIRROR_NOTE.toLowerCase()).toContain("who you're becoming");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
describe("reviewing the list", () => {
  const list = () => [nn("A", {}, 0), nn("B", {}, 1), nn("C", {}, 2)];

  it("orders by the user's own ordering", () => {
    const shuffled = [nn("C", {}, 2), nn("A", {}, 0), nn("B", {}, 1)];
    expect(sortNonNegotiables(shuffled).map(x => x.text)).toEqual(["A", "B", "C"]);
  });

  it("appends new items at the end", () => {
    expect(nextOrder([])).toBe(0);
    expect(nextOrder(list())).toBe(3);
  });

  it("moves an item up and down", () => {
    expect(withMoved(list(), "n2", -1).map(x => x.text)).toEqual(["A", "C", "B"]);
    expect(withMoved(list(), "n0", 1).map(x => x.text)).toEqual(["B", "A", "C"]);
  });

  it("does nothing at the ends", () => {
    expect(withMoved(list(), "n0", -1).map(x => x.text)).toEqual(["A", "B", "C"]);
    expect(withMoved(list(), "n2", 1).map(x => x.text)).toEqual(["A", "B", "C"]);
  });

  it("normalises order values after a move, so nothing drifts", () => {
    expect(withMoved(list(), "n2", -1).map(x => x.order)).toEqual([0, 1, 2]);
  });

  it("closes the gap after a removal", () => {
    const after = withoutItem(list(), "n1");
    expect(after.map(x => x.text)).toEqual(["A", "C"]);
    expect(after.map(x => x.order)).toEqual([0, 1]);
  });

  it("ignores a move for an id that isn't there", () => {
    expect(withMoved(list(), "nope", 1).map(x => x.text)).toEqual(["A", "B", "C"]);
  });

  // Do not encourage users to constantly expand the list.
  it("suggests keeping it intentional once it gets long", () => {
    const short = Array.from({ length: NN_SOFT_CAP - 1 }, (_, i) => nn(`x${i}`, {}, i));
    const long  = Array.from({ length: NN_SOFT_CAP }, (_, i) => nn(`x${i}`, {}, i));
    expect(shouldSuggestIntentional(short)).toBe(false);
    expect(shouldSuggestIntentional(long)).toBe(true);
    expect(NN_KEEP_INTENTIONAL).toContain("Not everything important has to be non-negotiable");
  });

  it("never caps the list — it's the user's", () => {
    const many = Array.from({ length: 25 }, (_, i) => nn(`x${i}`, {}, i));
    expect(sortNonNegotiables(many)).toHaveLength(25);
    expect(createNonNegotiable({ text: "One more" }, "nX", 25, NOW)).not.toBeNull();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// §9 — safety is not compatibility.
describe("safety", () => {
  it("is presented separately, with its own framing", () => {
    expect(SAFETY_HEADING).toBe("Some things aren't preferences");
    expect(SAFETY_BODY.toLowerCase()).toContain("safety concerns");
    expect(SAFETY_BODY.toLowerCase()).toContain("isn't about compatibility");
  });

  it("names the briefed behaviours", () => {
    const corpus = SAFETY_ITEMS.join(" ").toLowerCase();
    for (const required of ["violence", "coercion", "threat", "stalking", "controlling"]) {
      expect(corpus).toContain(required);
    }
  });

  it("never asks the user to weigh safety against good qualities", () => {
    const corpus = `${SAFETY_BODY} ${SAFETY_CLOSING} ${SAFETY_INLINE_NOTE}`.toLowerCase();
    expect(corpus).toContain("doesn't belong on a list you weigh");
    for (const banned of ["score", "rate", "percentage", "compatibility score", "how important"]) {
      expect(corpus).not.toContain(banned);
    }
  });

  it("points outward rather than pretending to assess a relationship", () => {
    expect(SAFETY_CLOSING.toLowerCase()).toContain("someone you trust");
    expect(SAFETY_CLOSING.toLowerCase()).toContain("isn't yours to fix");
  });

  it("recognises a safety concern written into the list", () => {
    expect(looksLikeSafetyConcern("Is not abusive")).toBe(true);
    expect(looksLikeSafetyConcern("Never threatens me")).toBe(true);
    expect(looksLikeSafetyConcern("Doesn't try controlling my money")).toBe(true);
    expect(looksLikeSafetyConcern("Wants children")).toBe(false);
  });

  // Surfacing the framing, never blocking the entry.
  it("still lets the user save whatever they wrote", () => {
    const item = createNonNegotiable({ text: "Is not abusive" }, "n1", 0, NOW);
    expect(item).not.toBeNull();
    expect(item!.text).toBe("Is not abusive");
    expect(SAFETY_INLINE_NOTE.toLowerCase()).toContain("it's fine to keep it on your list");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// §8 — shown before serious commitment, with no judgement of another person.
describe("before we get serious", () => {
  it("invites the user to revisit rather than evaluating anyone", () => {
    expect(NN_SERIOUS_HEADING).toBe("Before moving toward serious commitment");
    expect(NN_SERIOUS_BODY.toLowerCase()).toContain("mattered most");
    expect(NN_SERIOUS_NOTE.toLowerCase()).toContain("that's yours to decide");
  });

  it("makes no automatic judgement", () => {
    // Scoped to the FRAMING. The note is allowed to say "won't tell you whether
    // someone meets these" — disclaiming judgement is the opposite of making it.
    const framing = `${NN_SERIOUS_HEADING} ${NN_SERIOUS_BODY}`.toLowerCase();
    for (const banned of ["meets", "passes", "fails", "score", "match", "compatible", "%"]) {
      expect(framing).not.toContain(banned);
    }
    expect(NN_SERIOUS_NOTE.toLowerCase()).toContain("won't tell you whether someone meets these");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// §12 — "when you wrote this, you said this mattered". Data only.
describe("what they said, back then", () => {
  it("preserves the original wording and date across edits", () => {
    const item = nn("Shares my core faith convictions.");
    const later = withEdits(item, { text: "Shares my faith, roughly." }, new Date(2027, 0, 5));
    expect(later.originalText).toBe("Shares my core faith convictions.");
    expect(later.establishedAt).toBe(item.establishedAt);
    expect(wasEdited(later)).toBe(true);
    expect(wasEdited(item)).toBe(false);
  });

  it("exposes the date it was established", () => {
    expect(establishedOn(nn())).toBe("2026-08-09");
  });

  it("builds no automated judgement or alert on top of it", () => {
    // The module exposes data, and deliberately no evaluator.
    const api = require("../lib/nonNegotiables");
    for (const banned of ["evaluate", "judgeDate", "scoreAgainst", "checkPartner",
                          "compatibility", "alert", "matches"]) {
      expect(Object.keys(api)).not.toContain(banned);
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════════
describe("privacy and solo", () => {
  it("carries no partner, sharing, scoring, or account field", () => {
    const json = JSON.stringify(
      withMirrorNote(withChallengeAnswer(withWhy(nn(), "reason"), "yes"), "my answer"),
    ).toLowerCase();
    for (const banned of ["partner", "coupleid", "partneruid", "shared", "sharedwith",
                          "sendto", "invite", "recipient", "public", "score",
                          "percent", "compatib", "rating"]) {
      expect(json).not.toContain(banned);
    }
  });

  it("is swept on account deletion", () => {
    expect(USER_SUBCOLLECTIONS).toContain("datingNonNegotiables");
  });
});
