/**
 * How Well Do You Know Your Partner? — data + scoring guards.
 * Verifies every question renders cleanly for BOTH roles, the question-set
 * builder is well-formed, roles alternate deterministically, and scoring +
 * category breakdown are correct. Firebase is mocked so the pure logic runs
 * in isolation (no network / app init).
 */
jest.mock("../lib/firebase", () => ({ db: {} }));
jest.mock("../lib/trackedListeners", () => ({
  doc: jest.fn(), setDoc: jest.fn(), onSnapshot: jest.fn(), collection: jest.fn(),
}));
jest.mock("firebase/firestore", () => ({
  getDocs: jest.fn(), query: jest.fn(), where: jest.fn(),
  runTransaction: jest.fn(), updateDoc: jest.fn(),
}));

import {
  PARTNER_QUIZ_QUESTIONS, getPartnerQuizQuestion,
  renderQuizText, buildPartnerQuizSet, discussionForRound,
} from "../constants/partnerQuizQuestions";
import {
  subjectForRound, guesserForRound, outcomeForRound, computeResults,
  PartnerQuizMatch,
} from "../lib/partnerQuiz";

describe("question library", () => {
  it("every question renders cleanly for both roles", () => {
    for (const q of PARTNER_QUIZ_QUESTIONS) {
      const guesser = renderQuizText(q.text, "Alex", false);
      const subject = renderQuizText(q.text, "Alex", true);
      // token fully resolved, both views
      expect(guesser).not.toContain("{p}");
      expect(subject).not.toContain("{p}");
      expect(guesser).toContain("Alex");
      expect(subject).toContain("you");
      // never starts with the token (grammar rule) and reads as a question
      expect(q.text.startsWith("{p}")).toBe(false);
      // 2–4 shared, non-empty options
      expect(q.options.length).toBeGreaterThanOrEqual(2);
      expect(q.options.length).toBeLessThanOrEqual(4);
      expect(q.options.every(o => o.trim().length > 0)).toBe(true);
      expect(discussionForRound(q, 0).length).toBeGreaterThan(0);
    }
  });

  it("builds a 10-question set spanning multiple categories", () => {
    const ids = buildPartnerQuizSet(10);
    expect(ids).toHaveLength(10);
    expect(new Set(ids).size).toBe(10); // no duplicates
    ids.forEach(id => expect(getPartnerQuizQuestion(id)).toBeDefined());
    const cats = new Set(ids.map(id => getPartnerQuizQuestion(id)!.category));
    expect(cats.size).toBeGreaterThanOrEqual(4); // good spread for the breakdown
  });
});

describe("role alternation", () => {
  it("is deterministic regardless of participant order and alternates each round", () => {
    for (let i = 0; i < 10; i++) {
      expect(subjectForRound(["11", "22"], i)).toBe(subjectForRound(["22", "11"], i));
      expect(guesserForRound(["11", "22"], i)).not.toBe(subjectForRound(["11", "22"], i));
    }
    expect(subjectForRound(["11", "22"], 0)).toBe("11");
    expect(subjectForRound(["11", "22"], 1)).toBe("22");
    expect(subjectForRound(["11", "22"], 2)).toBe("11");
  });
});

describe("scoring", () => {
  const match: PartnerQuizMatch = {
    id: "m1", coupleId: "11_22", participants: ["11", "22"], createdBy: "11",
    status: "completed",
    questionIds: ["ev1", "re1", "fa1", "fn1"], // Everyday, Relationship, Faith, Fun
    index: 4,
    answers: {
      0: { "11": 1, "22": 1 }, // subject 11 chose 1, guesser 22 guessed 1 → correct
      1: { "22": 2, "11": 0 }, // subject 22 chose 2, guesser 11 guessed 0 → wrong
      2: { "11": 0, "22": 0 }, // correct
      3: { "22": 3, "11": 3 }, // correct
    },
    presence: {}, createdAt: "t", updatedAt: "t",
  };

  it("scores a correct round against the subject's actual pick", () => {
    const o0 = outcomeForRound(match, 0)!;
    expect(o0.subject).toBe("11");
    expect(o0.guesser).toBe("22");
    expect(o0.subjectPick).toBe(1);
    expect(o0.guessPick).toBe(1);
    expect(o0.correct).toBe(true);
    expect(outcomeForRound(match, 1)!.correct).toBe(false);
  });

  it("computes total, percent and per-category breakdown", () => {
    const r = computeResults(match);
    expect(r.correct).toBe(3);
    expect(r.total).toBe(4);
    expect(r.percent).toBe(75);
    const pct = Object.fromEntries(r.byCategory.map(c => [c.category, c.percent]));
    expect(pct.Everyday).toBe(100);
    expect(pct.Relationship).toBe(0);
    expect(pct.Faith).toBe(100);
    expect(pct.Fun).toBe(100);
  });
});
