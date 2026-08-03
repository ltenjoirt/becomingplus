/**
 * Weekly Connection — date idea pool + selection (deterministic opening pick,
 * shuffle to a different idea).
 */
import {
  DATE_IDEAS, dateIdeaById, deterministicIdeaId, shuffleIdeaId,
} from "../lib/weeklyConnection/dateIdeas";

describe("date idea pool", () => {
  it("every idea is complete with a valid location", () => {
    expect(DATE_IDEAS.length).toBeGreaterThanOrEqual(10);
    for (const d of DATE_IDEAS) {
      expect(d.id).toBeTruthy();
      expect(d.title).toBeTruthy();
      expect(d.time).toBeTruthy();
      expect(d.budget).toBeTruthy();
      expect(["Home", "Out"]).toContain(d.location);
      expect(d.description.length).toBeGreaterThan(10);
    }
  });
  it("has unique ids", () => {
    expect(new Set(DATE_IDEAS.map(d => d.id)).size).toBe(DATE_IDEAS.length);
  });
  it("dateIdeaById resolves and misses cleanly", () => {
    expect(dateIdeaById("movie-night")?.title).toBe("Movie Night");
    expect(dateIdeaById("nope")).toBeUndefined();
    expect(dateIdeaById(null)).toBeUndefined();
  });
});

describe("deterministicIdeaId", () => {
  it("is stable per seed and always a real idea (both partners get the same opener)", () => {
    const a = deterministicIdeaId("2026-08-07");
    expect(a).toBe(deterministicIdeaId("2026-08-07"));
    expect(dateIdeaById(a)).toBeDefined();
  });
  it("varies across seeds", () => {
    const ids = new Set(["2026-08-07", "2026-08-14", "2026-08-21", "2026-08-28", "2026-09-04"].map(deterministicIdeaId));
    expect(ids.size).toBeGreaterThan(1);
  });
});

describe("shuffleIdeaId", () => {
  it("returns a different, valid idea", () => {
    const cur = "movie-night";
    const next = shuffleIdeaId(cur, () => 0.5);
    expect(next).not.toBe(cur);
    expect(dateIdeaById(next)).toBeDefined();
  });
  it("never loops forever even if rand keeps landing on the current one", () => {
    // rand always → index 0 (movie-night); guard must break and return something valid
    const next = shuffleIdeaId("movie-night", () => 0);
    expect(dateIdeaById(next)).toBeDefined();
  });
});
