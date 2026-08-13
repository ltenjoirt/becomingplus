import {
  DATING_QUESTIONS, DATING_STAGES, QUESTION_TOPICS,
} from "../constants/datingQuestions";
import {
  STANDARD_LEVELS, MIRROR_FALLBACK, MIRROR_HEADLINE, FLAG_LEVELS,
  GREEN_FLAGS, RED_FLAGS, FLAGS_CLOSING, BOUNDARY_CATEGORIES, BOUNDARY_STEPS,
  CHECKLIST_TOPICS, PURITY_STEPS, PURITY_INTRO, PURITY_GRACE_NOTE,
  REFLECTION_PROMPTS, NO_SCORE_NOTE, TOOLKIT_TAGLINE, TOOLKIT_PHILOSOPHY,
  STANDARD_MAX,
} from "../constants/datingToolkitContent";
import {
  questionById, questionsForStage, questionsForTopic, topicsWithCounts,
  stageCounts, searchQuestions, suggestedStage,
  isQuestionSaved, withQuestionToggled, savedQuestions,
  createStandard, canSaveStandard, sortStandards, countByLevel,
  shouldCautionDealbreakers, DEALBREAKER_CAUTION_AT,
  mirrorQuestionFor, withMirrorNote, withStandardLevel,
  standardsAwaitingMirror, growthNudgesFor,
  createBoundary, canSaveBoundary, isBoundaryComplete, boundariesByCategory,
  emptyPurityPlan, withPurityField, purityProgress, hasPurityPlan, PURITY_FIELDS,
  createReflection, sortReflections,
  emptyChecklist, withTopicToggled, withTopicNote, checklistProgress,
  checklistComplete, remainingTopics,
  questionsForArea, AREA_TO_TOPICS,
  type Standard,
} from "../lib/datingToolkit";
import { USER_SUBCOLLECTIONS } from "../constants/userSubcollections";

const NOW = new Date(2026, 7, 9, 20, 0);

// ═══════════════════════════════════════════════════════════════════════════
describe("the question library", () => {
  it("has at least 75 questions", () => {
    expect(DATING_QUESTIONS.length).toBeGreaterThanOrEqual(75);
  });

  it("covers all four stages with real depth", () => {
    const counts = stageCounts();
    expect(DATING_STAGES).toHaveLength(4);
    for (const s of DATING_STAGES) expect(counts[s.id]).toBeGreaterThanOrEqual(15);
  });

  it("uses unique ids", () => {
    expect(new Set(DATING_QUESTIONS.map(q => q.id)).size).toBe(DATING_QUESTIONS.length);
  });

  it("tags every question with at least one known topic", () => {
    const valid = new Set(QUESTION_TOPICS.map(t => t.id));
    for (const q of DATING_QUESTIONS) {
      expect(q.topics.length).toBeGreaterThan(0);
      for (const t of q.topics) expect(valid.has(t)).toBe(true);
    }
  });

  it("covers every briefed topic", () => {
    for (const t of QUESTION_TOPICS) {
      expect(questionsForTopic(t.id).length).toBeGreaterThan(0);
    }
    expect(topicsWithCounts()).toHaveLength(QUESTION_TOPICS.length);
  });

  it("gives every question a reason it's worth asking", () => {
    for (const q of DATING_QUESTIONS) {
      expect(q.question.length).toBeGreaterThan(0);
      expect(q.whyThisMatters.length).toBeGreaterThan(20);
    }
  });

  // The Before+ differentiator: you don't get to require what you won't examine.
  it("gives EVERY question an Ask Yourself First", () => {
    for (const q of DATING_QUESTIONS) {
      expect(q.askYourselfFirst).toBeTruthy();
      expect(q.askYourselfFirst.length).toBeGreaterThan(15);
    }
  });

  it("resolves a question by id", () => {
    expect(questionById(DATING_QUESTIONS[0].id)!.question).toBe(DATING_QUESTIONS[0].question);
    expect(questionById("nope")).toBeNull();
  });

  it("finds questions by search across text and topic", () => {
    expect(searchQuestions("conflict").length).toBeGreaterThan(0);
    expect(searchQuestions("money").length).toBeGreaterThan(0);
    expect(searchQuestions("")).toEqual([]);
    expect(searchQuestions("zzzzqqq")).toEqual([]);
  });
});

// Watching a stranger for warning signs over coffee is the paranoia this
// feature exists to prevent.
describe("stage 1 is not an interrogation", () => {
  it("carries no pay-attention-to list at all", () => {
    for (const q of questionsForStage("getting_to_know")) {
      expect(q.payAttentionTo).toBeUndefined();
    }
  });

  it("still asks the user about themselves first", () => {
    for (const q of questionsForStage("getting_to_know")) {
      expect(q.askYourselfFirst).toBeTruthy();
    }
  });

  it("the deeper stages DO carry both lists where it counts", () => {
    const deep = [...questionsForStage("before_serious"), ...questionsForStage("considering_marriage")];
    expect(deep.filter(q => q.listenFor?.length).length).toBeGreaterThan(deep.length / 2);
    expect(deep.filter(q => q.payAttentionTo?.length).length).toBeGreaterThan(5);
  });
});

describe("browsing", () => {
  it("suggests a starting stage from the user's own onboarding answer", () => {
    expect(suggestedStage("dating")).toBe("intentional");
    expect(suggestedStage("serious")).toBe("before_serious");
    expect(suggestedStage("engaged")).toBe("considering_marriage");
    expect(suggestedStage("single")).toBe("getting_to_know");
    expect(suggestedStage(undefined)).toBe("getting_to_know");
  });

  it("returns only questions for the requested stage", () => {
    for (const s of DATING_STAGES) {
      expect(questionsForStage(s.id).every(q => q.stage === s.id)).toBe(true);
    }
  });

  it("connects a Journey core area to relevant questions", () => {
    expect(questionsForArea("money").length).toBeGreaterThan(0);
    expect(questionsForArea("conflict").every(q => q.topics.includes("conflict"))).toBe(true);
    expect(questionsForArea("nonexistent")).toEqual([]);
    // Every core area maps somewhere.
    for (const topics of Object.values(AREA_TO_TOPICS)) expect(topics.length).toBeGreaterThan(0);
  });

  it("de-duplicates when an area maps to several topics", () => {
    const list = questionsForArea("love_intimacy");
    expect(new Set(list.map(q => q.id)).size).toBe(list.length);
  });
});

describe("saving questions", () => {
  it("toggles on and off", () => {
    let saved: string[] = [];
    saved = withQuestionToggled(saved, "g_good_life");
    expect(isQuestionSaved(saved, "g_good_life")).toBe(true);
    saved = withQuestionToggled(saved, "g_good_life");
    expect(isQuestionSaved(saved, "g_good_life")).toBe(false);
  });

  it("preserves the order they were saved in", () => {
    const saved = ["i_stress", "g_good_life", "s_debt"];
    expect(savedQuestions(saved).map(q => q.id)).toEqual(saved);
  });

  // Only ids are stored, so improving a question improves everyone's saved copy.
  it("drops an id that no longer exists rather than crashing", () => {
    expect(savedQuestions(["g_good_life", "removed_question"])).toHaveLength(1);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
describe("my standards", () => {
  const std = (text: string, level: any = "value", i = 0): Standard =>
    createStandard(text, level, `s${i}`, NOW)!;

  it("offers the five briefed levels with definitions", () => {
    expect(STANDARD_LEVELS.map(l => l.label)).toEqual([
      "Preference", "Value", "Conviction", "Boundary", "Dealbreaker",
    ]);
    for (const l of STANDARD_LEVELS) {
      expect(l.definition.length).toBeGreaterThan(10);
      expect(l.example.length).toBeGreaterThan(0);
    }
  });

  it("requires text, and trims and caps it", () => {
    expect(canSaveStandard("  ")).toBe(false);
    expect(createStandard("", "value", "s1", NOW)).toBeNull();
    expect(std("  " + "x".repeat(400)).text.length).toBeLessThanOrEqual(STANDARD_MAX);
  });

  it("can be re-categorised after the fact", () => {
    const s = std("Shared faith", "preference");
    expect(withStandardLevel(s, "conviction").level).toBe("conviction");
  });

  it("orders most-committed first", () => {
    const list = [std("a", "preference", 1), std("b", "dealbreaker", 2), std("c", "value", 3)];
    expect(sortStandards(list).map(s => s.level)).toEqual(["dealbreaker", "value", "preference"]);
  });

  it("counts by level", () => {
    const list = [std("a", "value", 1), std("b", "value", 2), std("c", "dealbreaker", 3)];
    expect(countByLevel(list).value).toBe(2);
    expect(countByLevel(list).dealbreaker).toBe(1);
    expect(countByLevel(list).preference).toBe(0);
  });

  // Teach users not to turn every preference into a dealbreaker.
  it("gently cautions once several things are dealbreakers", () => {
    const few = [std("a", "dealbreaker", 1), std("b", "dealbreaker", 2)];
    expect(shouldCautionDealbreakers(few)).toBe(false);

    const many = Array.from({ length: DEALBREAKER_CAUTION_AT }, (_, i) => std(`d${i}`, "dealbreaker", i));
    expect(shouldCautionDealbreakers(many)).toBe(true);
  });

  it("cautions but never blocks — the standards belong to the user", () => {
    const many = Array.from({ length: 9 }, (_, i) => std(`d${i}`, "dealbreaker", i));
    // Still creatable, still stored, still sorted. A note, not a gate.
    expect(createStandard("Another one", "dealbreaker", "sX", NOW)).not.toBeNull();
    expect(sortStandards(many)).toHaveLength(9);
  });
});

describe("the mirror question", () => {
  it("turns a standard back on the user by topic", () => {
    expect(mirrorQuestionFor("Financially responsible")).toContain("financially responsible");
    expect(mirrorQuestionFor("Healthy communication")).toContain("communicate");
    expect(mirrorQuestionFor("Strong faith")).toContain("faith");
    expect(mirrorQuestionFor("Discipline")).toContain("disciplined");
  });

  it("matches case-insensitively and inside a sentence", () => {
    expect(mirrorQuestionFor("Someone who handles MONEY well")).toContain("financially responsible");
  });

  it("falls back to a plain question rather than guessing", () => {
    expect(mirrorQuestionFor("Enjoys sailing")).toBe(MIRROR_FALLBACK);
    expect(MIRROR_FALLBACK.toLowerCase()).toContain("do i live this too");
  });

  it("stores and clears the user's own answer", () => {
    const s = createStandard("Financial responsibility", "conviction", "s1", NOW)!;
    expect(s.mirrorNote).toBeUndefined();
    const answered = withMirrorNote(s, "  Not really. I don't budget.  ");
    expect(answered.mirrorNote).toBe("Not really. I don't budget.");
    expect(withMirrorNote(answered, "   ").mirrorNote).toBeUndefined();
  });

  it("knows which standards haven't been mirrored yet", () => {
    const a = createStandard("Faith", "conviction", "a", NOW)!;
    const b = withMirrorNote(createStandard("Money", "value", "b", NOW)!, "Yes");
    expect(standardsAwaitingMirror([a, b]).map(s => s.id)).toEqual(["a"]);
  });

  it("says the thing it's for", () => {
    expect(MIRROR_HEADLINE).toBe("Become what you're looking for.");
  });

  // §17 — the toolkit turning attention back on the user.
  it("produces growth nudges from what the user actually wrote", () => {
    const list = [createStandard("Financial responsibility", "conviction", "a", NOW)!];
    const nudges = growthNudgesFor(list);
    expect(nudges.length).toBeGreaterThan(0);
    expect(nudges[0].toLowerCase()).toContain("your own");
  });

  it("stays silent rather than inventing a nudge", () => {
    expect(growthNudgesFor([createStandard("Likes hiking", "preference", "a", NOW)!])).toEqual([]);
    expect(growthNudgesFor([])).toEqual([]);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
describe("green and red flags", () => {
  // The four-level distinction is the most important content in the section.
  it("teaches difference → concern → pattern → dealbreaker", () => {
    expect(FLAG_LEVELS.map(l => l.label)).toEqual([
      "A difference", "A concern", "A pattern", "A dealbreaker",
    ]);
    for (const l of FLAG_LEVELS) expect(l.body.length).toBeGreaterThan(60);
  });

  it("offers substantial lists on both sides", () => {
    expect(GREEN_FLAGS.length).toBeGreaterThanOrEqual(12);
    expect(RED_FLAGS.length).toBeGreaterThanOrEqual(12);
    for (const f of [...GREEN_FLAGS, ...RED_FLAGS]) {
      expect(f.title.length).toBeGreaterThan(0);
      expect(f.body.length).toBeGreaterThan(20);
    }
  });

  it("describes behaviour, never diagnoses a person", () => {
    const corpus = [...GREEN_FLAGS, ...RED_FLAGS].map(f => `${f.title} ${f.body}`).join(" ").toLowerCase();
    for (const banned of ["narcissist", "sociopath", "psychopath", "abuser is",
                          "toxic person", "he is a", "she is a", "diagnos"]) {
      expect(corpus).not.toContain(banned);
    }
  });

  it("points outward for anything unsafe rather than pretending to assess it", () => {
    expect(FLAGS_CLOSING.toLowerCase()).toContain("someone you trust");
    expect(FLAGS_CLOSING.toLowerCase()).toContain("none of this is a diagnosis");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
describe("dating boundaries", () => {
  const b = (over: any = {}) =>
    createBoundary({ category: "physical", boundary: "No being alone late at their place", ...over }, "b1", NOW)!;

  it("offers the nine briefed categories", () => {
    expect(BOUNDARY_CATEGORIES).toHaveLength(9);
    expect(BOUNDARY_CATEGORIES.map(c => c.id)).toEqual([
      "physical", "sexual", "emotional", "spiritual", "time",
      "communication", "social_media", "friendships", "financial",
    ]);
  });

  it("asks the four questions in the briefed order", () => {
    expect(BOUNDARY_STEPS.map(s => s.key)).toEqual(["boundary", "why", "difficult", "plan"]);
  });

  it("requires only the boundary itself", () => {
    expect(canSaveBoundary("  ")).toBe(false);
    expect(createBoundary({ category: "time", boundary: "" }, "b1", NOW)).toBeNull();
    expect(b().why).toBeUndefined();
  });

  // A boundary without a decided response is a wish.
  it("knows when a boundary is only half-decided", () => {
    expect(isBoundaryComplete(b())).toBe(false);
    expect(isBoundaryComplete(b({ why: "w", difficult: "d" }))).toBe(false);
    expect(isBoundaryComplete(b({ why: "w", difficult: "d", plan: "p" }))).toBe(true);
  });

  it("saves an incomplete boundary anyway rather than nagging", () => {
    expect(b()).not.toBeNull();
  });

  it("groups by category, hiding empty ones", () => {
    const list = [b(), createBoundary({ category: "financial", boundary: "No lending money early on" }, "b2", NOW)!];
    const groups = boundariesByCategory(list);
    expect(groups.map(g => g.id)).toEqual(["physical", "financial"]);
    expect(groups.every(g => g.items.length > 0)).toBe(true);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// Must work identically for someone who has never had sex, someone who has,
// and someone changing course.
describe("purity plan", () => {
  it("has the six briefed fields", () => {
    expect(PURITY_STEPS.map(s => s.key)).toEqual([
      "conviction", "why", "boundaries", "avoid", "communicate", "accountable",
    ]);
    expect(PURITY_FIELDS).toHaveLength(6);
  });

  it("starts empty and every field is optional", () => {
    const plan = emptyPurityPlan(NOW);
    expect(purityProgress(plan)).toEqual({ done: 0, total: 6 });
    expect(hasPurityPlan(plan)).toBe(false);
    expect(hasPurityPlan(null)).toBe(false);
  });

  it("saves, updates, and clears a field", () => {
    let plan = emptyPurityPlan(NOW);
    plan = withPurityField(plan, "conviction", "  Waiting until marriage.  ");
    expect(plan.conviction).toBe("Waiting until marriage.");
    expect(purityProgress(plan).done).toBe(1);

    plan = withPurityField(plan, "conviction", "   ");
    expect(plan.conviction).toBeUndefined();
    expect(purityProgress(plan).done).toBe(0);
  });

  it("never sorts anyone into a category", () => {
    const corpus = [
      PURITY_INTRO, PURITY_GRACE_NOTE,
      ...PURITY_STEPS.flatMap(s => [s.label, s.prompt, s.placeholder]),
    ].join(" ").toLowerCase();
    for (const banned of ["impure", "virgin", "damaged", "ruined", "sinful", "purity ring"]) {
      expect(corpus).not.toContain(banned);
    }
  });

  // Scoped to the PROMPTS: the intro is allowed to say "not a record of your
  // past" — disclaiming history is the opposite of asking about it.
  it("never asks a question about the user's history", () => {
    const prompts = PURITY_STEPS.flatMap(s => [s.prompt, s.placeholder]).join(" ").toLowerCase();
    for (const banned of ["how many", "have you ever", "your past", "in the past",
                          "previously", "before now"]) {
      expect(prompts).not.toContain(banned);
    }
  });

  it("disclaims the past explicitly rather than by omission", () => {
    expect(PURITY_INTRO.toLowerCase()).toContain("not a record of your past");
  });

  it("is forward-looking by construction", () => {
    expect(PURITY_INTRO.toLowerCase()).toContain("from here");
    expect(PURITY_GRACE_NOTE.toLowerCase()).toContain("starting from today");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
describe("after-date reflection", () => {
  it("offers the briefed prompts, all optional", () => {
    expect(REFLECTION_PROMPTS).toHaveLength(8);
    expect(REFLECTION_PROMPTS.map(p => p.key)).toContain("learned_me");
    expect(REFLECTION_PROMPTS.map(p => p.key)).toContain("boundaries");
  });

  it("saves whatever was written, and nothing when nothing was", () => {
    expect(createReflection({}, "r1", NOW)).toBeNull();
    expect(createReflection({ feeling: "", answers: {}, notes: "  " }, "r1", NOW)).toBeNull();
    expect(createReflection({ feeling: "At ease" }, "r1", NOW)).not.toBeNull();
    expect(createReflection({ notes: "Good evening." }, "r1", NOW)).not.toBeNull();
  });

  it("drops empty answers rather than storing blanks", () => {
    const r = createReflection({ answers: { myself: "Yes", respected: "   " }, notes: "x" }, "r1", NOW)!;
    expect(r.answers.myself).toBe("Yes");
    expect(r.answers.respected).toBeUndefined();
  });

  it("keys by local date and orders newest first", () => {
    const a = createReflection({ notes: "a" }, "a", new Date(2026, 7, 1))!;
    const b = createReflection({ notes: "b" }, "b", new Date(2026, 7, 9))!;
    expect(a.date).toBe("2026-08-01");
    expect(sortReflections([a, b]).map(r => r.id)).toEqual(["b", "a"]);
  });

  // No automatic compatibility percentage. Ever.
  it("has no score, rating, or percentage anywhere", () => {
    const r = createReflection({ feeling: "At ease", answers: { myself: "Yes" }, notes: "n" }, "r1", NOW)!;
    const keys = Object.keys(r);
    for (const banned of ["score", "rating", "compatibility", "percent", "match", "rank", "grade"]) {
      expect(keys.join(" ").toLowerCase()).not.toContain(banned);
    }
    expect(NO_SCORE_NOTE.toLowerCase()).toContain("no score");
  });

  // §15 — the user's observations, not a dossier on another person.
  it("records no identity for the other person", () => {
    const r = createReflection({ feeling: "At ease", notes: "n" }, "r1", NOW)!;
    const keys = Object.keys(r).join(" ").toLowerCase();
    for (const banned of ["name", "person", "partner", "photo", "contact", "profile", "age", "phone"]) {
      expect(keys).not.toContain(banned);
    }
  });

  it("keeps most prompts pointed at the user", () => {
    const aboutUser = REFLECTION_PROMPTS.filter(p =>
      /\bi\b|\bmy\b|\bme\b/i.test(p.label));
    expect(aboutUser.length).toBeGreaterThanOrEqual(6);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
describe("before we get serious", () => {
  it("covers the briefed topics", () => {
    expect(CHECKLIST_TOPICS).toHaveLength(16);
    const ids = CHECKLIST_TOPICS.map(t => t.id);
    for (const required of ["faith", "children", "money", "debt", "purity",
                            "intimacy", "conflict", "roles", "goals"]) {
      expect(ids).toContain(required);
    }
  });

  it("toggles a topic and tracks progress", () => {
    let state = emptyChecklist(NOW);
    expect(checklistProgress(state)).toEqual({ done: 0, total: 16 });

    state = withTopicToggled(state, "faith");
    expect(state.discussed).toEqual(["faith"]);
    expect(checklistProgress(state).done).toBe(1);

    state = withTopicToggled(state, "faith");
    expect(state.discussed).toEqual([]);
  });

  it("is complete only when every topic has been discussed", () => {
    let state = emptyChecklist(NOW);
    for (const t of CHECKLIST_TOPICS) state = withTopicToggled(state, t.id);
    expect(checklistComplete(state)).toBe(true);
    expect(remainingTopics(state)).toEqual([]);
  });

  it("lists what's left", () => {
    const state = withTopicToggled(emptyChecklist(NOW), "money");
    expect(remainingTopics(state)).toHaveLength(15);
    expect(remainingTopics(state)).not.toContain("money");
  });

  it("stores and clears a private note per topic", () => {
    let state = withTopicNote(emptyChecklist(NOW), "money", "  We agreed to budget jointly.  ");
    expect(state.notes.money).toBe("We agreed to budget jointly.");
    state = withTopicNote(state, "money", "  ");
    expect(state.notes.money).toBeUndefined();
  });

  // The goal is NOT "agree on everything".
  it("records conversations had, not agreements reached", () => {
    const state = withTopicToggled(emptyChecklist(NOW), "children");
    const keys = Object.keys(state).join(" ").toLowerCase();
    expect(keys).toContain("discussed");
    for (const banned of ["agreed", "compatible", "aligned", "score", "passed"]) {
      expect(keys).not.toContain(banned);
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// Before+ remains solo. The person being dated needs no account, no invitation,
// and never sees any of this.
describe("solo only", () => {
  it("no stored shape carries a partner, pairing, or invitation field", () => {
    const payloads = [
      JSON.stringify(createStandard("Faith", "conviction", "s1", NOW)),
      JSON.stringify(createBoundary({ category: "time", boundary: "x" }, "b1", NOW)),
      JSON.stringify(createReflection({ notes: "n" }, "r1", NOW)),
      JSON.stringify(withPurityField(emptyPurityPlan(NOW), "conviction", "x")),
      JSON.stringify(withTopicToggled(emptyChecklist(NOW), "faith")),
    ].join(" ").toLowerCase();

    for (const banned of ["partneruid", "coupleid", "invite", "invitation",
                          "pairing", "sharedwith", "recipient", "sendto", "public"]) {
      expect(payloads).not.toContain(banned);
    }
  });

  it("every piece is swept on account deletion", () => {
    for (const sub of ["datingToolkit", "datingStandards", "datingBoundaries", "datingReflections"]) {
      expect(USER_SUBCOLLECTIONS).toContain(sub);
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════════
describe("tone", () => {
  const corpus = [
    TOOLKIT_TAGLINE, ...TOOLKIT_PHILOSOPHY,
    ...DATING_QUESTIONS.flatMap(q => [
      q.question, q.whyThisMatters, q.askYourselfFirst,
      ...(q.listenFor ?? []), ...(q.payAttentionTo ?? []),
    ]),
  ].join(" ").toLowerCase();

  it("never instructs the user to interrogate or test someone", () => {
    for (const banned of ["interrogate", "grill them", "test them", "trap",
                          "catch them out", "vet them", "screen them"]) {
      expect(corpus).not.toContain(banned);
    }
  });

  it("never promises certainty or tells the user to leave", () => {
    for (const banned of ["you should end", "break up immediately", "run away",
                          "guaranteed", "always means", "never date someone who"]) {
      expect(corpus).not.toContain(banned);
    }
  });

  it("states the briefed philosophy in order", () => {
    expect(TOOLKIT_PHILOSOPHY).toEqual([
      "Know yourself", "Know your standards", "Ask", "Listen", "Observe", "Reflect",
    ]);
    expect(TOOLKIT_TAGLINE).toBe("Ask better questions. Make wiser decisions.");
  });
});
