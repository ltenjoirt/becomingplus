/**
 * Weekly Connection — guided conversation content + deterministic session set.
 */
import {
  CONVERSATION_QUESTIONS, CONVERSATION_PER_SESSION, questionById,
  buildConversationQuestionIds, resolveQuestions,
} from "../lib/weeklyConnection/conversation";

describe("question pool", () => {
  it("every question has an id, category, and text", () => {
    expect(CONVERSATION_QUESTIONS.length).toBeGreaterThanOrEqual(12);
    for (const q of CONVERSATION_QUESTIONS) {
      expect(q.id).toBeTruthy();
      expect(q.category).toBeTruthy();
      expect(q.text.length).toBeGreaterThan(5);
    }
  });
  it("has unique ids", () => {
    expect(new Set(CONVERSATION_QUESTIONS.map(q => q.id)).size).toBe(CONVERSATION_QUESTIONS.length);
  });
  it("questionById resolves and misses cleanly", () => {
    expect(questionById("mar-1")?.category).toBe("Marriage");
    expect(questionById("nope")).toBeUndefined();
  });
});

describe("buildConversationQuestionIds", () => {
  it("returns the session count of real, distinct questions", () => {
    const ids = buildConversationQuestionIds("2026-08-07");
    expect(ids).toHaveLength(CONVERSATION_PER_SESSION);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(questionById(id)).toBeDefined();
  });
  it("is deterministic per week (both partners get the identical set/order)", () => {
    expect(buildConversationQuestionIds("2026-08-07")).toEqual(buildConversationQuestionIds("2026-08-07"));
  });
  it("prefers category variety", () => {
    const qs = resolveQuestions(buildConversationQuestionIds("2026-08-07"));
    const cats = new Set(qs.map(q => q.category));
    expect(cats.size).toBe(qs.length); // all distinct categories (pool has ≥5 categories)
  });
  it("varies across weeks", () => {
    const a = buildConversationQuestionIds("2026-08-07").join(",");
    const b = buildConversationQuestionIds("2026-09-04").join(",");
    expect(a).not.toBe(b);
  });
});

describe("resolveQuestions", () => {
  it("maps ids to questions, dropping unknowns", () => {
    expect(resolveQuestions(["mar-1", "nope", "fun-1"]).map(q => q.id)).toEqual(["mar-1", "fun-1"]);
  });
});
