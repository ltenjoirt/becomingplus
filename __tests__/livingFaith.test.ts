/**
 * Living Your Faith — pure model + monthly mission content. Verifies the mission
 * for a month is deterministic (same on both devices), status derivation, and
 * that all twelve missions are complete and emoji-free (product rule).
 */
import {
  monthKeyOf, parseMonthKey, monthLabelOf, statusOf, statusLabel,
  missionForMonthKey, newStartedRecord,
  emptyDraft, draftFromRecord, hasDraftContent, deriveDraftStatus,
  hasRequiredForComplete, draftPatch, completePatch, MissionDraft,
  memoryIdFor, fmtCompletionLabel, buildMemoryDoc, memoryEditPatch,
  badgeCollectionForYear, yearsWithBadges, isCompleted, LivingFaithRecord,
} from "../lib/livingFaith/model";
import { MISSIONS, missionForMonth, missionById, YEARLY_BADGE } from "../lib/livingFaith/missions";

describe("month key math", () => {
  it("formats a Date as YYYY-MM (local calendar)", () => {
    expect(monthKeyOf(new Date(2026, 7, 15))).toBe("2026-08"); // month is 0-based → August
    expect(monthKeyOf(new Date(2026, 0, 1))).toBe("2026-01");
    expect(monthKeyOf(new Date(2026, 11, 31))).toBe("2026-12");
  });
  it("parses a month key back to year + month", () => {
    expect(parseMonthKey("2026-08")).toEqual({ year: 2026, month: 8 });
    expect(parseMonthKey("2026-01")).toEqual({ year: 2026, month: 1 });
  });
  it("labels months", () => {
    expect(monthLabelOf(8)).toBe("August");
    expect(monthLabelOf(1)).toBe("January");
    expect(monthLabelOf(12)).toBe("December");
  });
});

describe("mission selection is deterministic", () => {
  it("returns the same mission for a given month on every call (no per-device drift)", () => {
    expect(missionForMonth(8).title).toBe("Financial Generosity");
    expect(missionForMonth(1).title).toBe("Declutter & Donate");
    // called twice → identical (pure)
    expect(missionForMonthKey("2026-08").id).toBe(missionForMonthKey("2025-08").id);
    expect(missionForMonthKey("2026-08").id).toBe("lyf-08");
  });
  it("maps every month key to that month's mission", () => {
    for (let m = 1; m <= 12; m++) {
      const key = `2026-${String(m).padStart(2, "0")}`;
      expect(missionForMonthKey(key).month).toBe(m);
    }
  });
});

describe("mission content is complete + emoji-free", () => {
  const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2190}-\u{21FF}\u{2B00}-\u{2BFF}️]/u;
  it("has exactly twelve missions, one per month, with unique ids/badges", () => {
    expect(MISSIONS).toHaveLength(12);
    expect(MISSIONS.map(m => m.month).sort((a, b) => a - b)).toEqual([1,2,3,4,5,6,7,8,9,10,11,12]);
    expect(new Set(MISSIONS.map(m => m.id)).size).toBe(12);
    expect(new Set(MISSIONS.map(m => m.badgeId)).size).toBe(12);
  });
  it("every mission has all required fields populated", () => {
    for (const m of MISSIONS) {
      expect(m.title).toBeTruthy();
      expect(m.description).toBeTruthy();
      expect(m.whyItMatters).toBeTruthy();
      expect(m.practicalIdeas.length).toBeGreaterThanOrEqual(3);
      expect(m.estimatedTime).toBeTruthy();
      expect(m.scripture.reference).toBeTruthy();
      expect(m.scripture.text).toBeTruthy();
      expect(m.badgeName).toBeTruthy();
      expect(m.icon).toBeTruthy();
    }
  });
  it("contains no emojis anywhere (product rule)", () => {
    for (const m of MISSIONS) {
      const blob = [m.title, m.description, m.whyItMatters, ...m.practicalIdeas, m.estimatedTime, m.scripture.text, m.badgeName].join(" ");
      expect(EMOJI.test(blob)).toBe(false);
    }
  });
  it("badge names match the Phase 4 list", () => {
    expect(missionForMonth(1).badgeName).toBe("Generous Heart");
    expect(missionForMonth(8).badgeName).toBe("Faithful Steward");
    expect(missionForMonth(12).badgeName).toBe("Light of the World");
  });
  it("missionById resolves and misses cleanly", () => {
    expect(missionById("lyf-08")?.title).toBe("Financial Generosity");
    expect(missionById("nope")).toBeUndefined();
  });
});

describe("status", () => {
  it("no record → Not Started", () => {
    expect(statusOf(null)).toBe("not_started");
    expect(statusOf(undefined)).toBe("not_started");
  });
  it("reads the record's status", () => {
    const rec = newStartedRecord("2026-08", missionForMonth(8), "2026-08-02T00:00:00.000Z", "AAAA");
    expect(statusOf(rec)).toBe("in_progress");
  });
  it("labels each status", () => {
    expect(statusLabel("not_started")).toBe("Not Started");
    expect(statusLabel("in_progress")).toBe("In Progress");
    expect(statusLabel("ready_to_complete")).toBe("Ready to Complete");
    expect(statusLabel("completed")).toBe("Completed");
  });
});

describe("newStartedRecord", () => {
  it("builds a valid In Progress record from a month key", () => {
    const rec = newStartedRecord("2026-08", missionForMonth(8), "2026-08-02T10:00:00.000Z", "AAAA");
    expect(rec).toMatchObject({
      missionId: "lyf-08", monthKey: "2026-08", month: 8, year: 2026,
      status: "in_progress", startedAt: "2026-08-02T10:00:00.000Z", completedAt: null,
      lastUpdatedAt: "2026-08-02T10:00:00.000Z", updatedBy: "AAAA",
    });
  });
});

// ── Phase 2 — documentation draft helpers ──
describe("documentation draft", () => {
  const filled: MissionDraft = { reflection: "We served a family", location: "Local shelter", lesson: "Joy in giving", prayer: "Thank you", photoRefs: ["u1"], completionDate: "2026-08-10" };

  it("emptyDraft is empty content with the given date", () => {
    const d = emptyDraft("2026-08-02");
    expect(hasDraftContent(d)).toBe(false);
    expect(d.completionDate).toBe("2026-08-02");
  });

  it("hydrates from a record, falling back to the given date when absent", () => {
    expect(draftFromRecord(null, "2026-08-02")).toEqual(emptyDraft("2026-08-02"));
    const d = draftFromRecord({ reflection: "hi", photoRefs: ["a"], completionDate: "2026-08-09" } as any, "2026-08-02");
    expect(d.reflection).toBe("hi");
    expect(d.photoRefs).toEqual(["a"]);
    expect(d.completionDate).toBe("2026-08-09");
  });

  it("hasDraftContent is true if any field or photo is present", () => {
    expect(hasDraftContent(emptyDraft("2026-08-02"))).toBe(false);
    expect(hasDraftContent({ ...emptyDraft("2026-08-02"), reflection: "  " })).toBe(false); // whitespace only
    expect(hasDraftContent({ ...emptyDraft("2026-08-02"), reflection: "x" })).toBe(true);
    expect(hasDraftContent({ ...emptyDraft("2026-08-02"), photoRefs: ["u"] })).toBe(true);
  });

  it("deriveDraftStatus → ready_to_complete only when there's content", () => {
    expect(deriveDraftStatus(emptyDraft("2026-08-02"))).toBe("in_progress");
    expect(deriveDraftStatus(filled)).toBe("ready_to_complete");
  });

  it("hasRequiredForComplete needs a non-empty reflection", () => {
    expect(hasRequiredForComplete(emptyDraft("2026-08-02"))).toBe(false);
    expect(hasRequiredForComplete({ ...emptyDraft("2026-08-02"), photoRefs: ["u"] })).toBe(false); // photos alone not enough
    expect(hasRequiredForComplete(filled)).toBe(true);
  });

  it("draftPatch trims fields, derives status, never sets completedAt", () => {
    const p = draftPatch({ ...filled, reflection: "  trimmed  " }, "AAAA", "2026-08-10T00:00:00.000Z");
    expect(p.reflection).toBe("trimmed");
    expect(p.status).toBe("ready_to_complete");
    expect(p.draftUpdatedAt).toBe("2026-08-10T00:00:00.000Z");
    expect("completedAt" in p).toBe(false);
    expect("startedAt" in p).toBe(false);
  });

  it("completePatch marks completed with completedAt, completionDate, and badge", () => {
    const p = completePatch(filled, "faithful_steward", "BBBB", "2026-08-10T12:00:00.000Z");
    expect(p.status).toBe("completed");
    expect(p.completedAt).toBe("2026-08-10T12:00:00.000Z");
    expect(p.completionDate).toBe("2026-08-10");
    expect(p.badgeId).toBe("faithful_steward");
    expect(p.updatedBy).toBe("BBBB");
  });
});

// ── Phase 3 — Memory builders ──
describe("memory helpers", () => {
  const filled: MissionDraft = { reflection: "We served a family", location: "Local shelter", lesson: "Joy in giving", prayer: "Thank you", photoRefs: ["u1", "u2"], completionDate: "2026-08-10" };

  it("memoryIdFor is deterministic per couple+month (guarantees one Memory)", () => {
    expect(memoryIdFor("AAAA_BBBB", "2026-08")).toBe("lyf_AAAA_BBBB_2026-08");
    expect(memoryIdFor("AAAA_BBBB", "2026-08")).toBe(memoryIdFor("AAAA_BBBB", "2026-08"));
  });

  it("fmtCompletionLabel formats a date key nicely", () => {
    expect(fmtCompletionLabel("2026-08-10")).toBe("August 10, 2026");
    expect(fmtCompletionLabel("2026-01-01")).toBe("January 1, 2026");
    expect(fmtCompletionLabel("garbage")).toBe("garbage"); // passthrough, no crash
  });

  it("buildMemoryDoc produces a self-contained Living Your Faith memory", () => {
    const doc = buildMemoryDoc("AAAA_BBBB", "2026-08", missionForMonth(8), filled, { p1Name: "Al", p2Name: "Bo" }, "AAAA", "2026-08-10T12:00:00.000Z");
    expect(doc).toMatchObject({
      id: "lyf_AAAA_BBBB_2026-08", accountId: "AAAA_BBBB", source: "living_faith", category: "living_faith",
      emoji: "", title: "Financial Generosity", note: "We served a family",
      photoUrls: ["u1", "u2"], date: "2026-08-10", dateLabel: "August 10, 2026",
      missionId: "lyf-08", month: 8, year: 2026, monthLabel: "August",
      location: "Local shelter", lesson: "Joy in giving", prayer: "Thank you",
      scriptureRef: "2 Corinthians 9:7", badgeId: "faithful_steward", badgeName: "Faithful Steward",
      partnerNames: ["Al", "Bo"], createdBy: "AAAA",
    });
  });

  it("memoryEditPatch carries only the editable content", () => {
    const p = memoryEditPatch({ ...filled, reflection: "  new  " });
    expect(p.note).toBe("new");
    expect(p.reflection).toBe("new");
    expect(p.photoUrls).toEqual(["u1", "u2"]);
    expect("date" in p).toBe(false);        // never changes completion date
    expect("completedAt" in p).toBe(false);
  });
});

// ── Phase 4 — badges (derived from completed records) ──
describe("badge collection", () => {
  const rec = (month: number, year: number, status = "completed"): LivingFaithRecord => ({
    missionId: missionForMonth(month).id, monthKey: `${year}-${String(month).padStart(2, "0")}`,
    month, year, status: status as any, startedAt: null, completedAt: `${year}-${String(month).padStart(2, "0")}-05T00:00:00.000Z`,
    lastUpdatedAt: "", updatedBy: null, completionDate: `${year}-${String(month).padStart(2, "0")}-05`,
  });

  it("gives 12 slots; earned reflect completed months of that year only", () => {
    const c = badgeCollectionForYear([rec(1, 2026), rec(8, 2026), rec(3, 2025)], 2026);
    expect(c.slots).toHaveLength(12);
    expect(c.earnedCount).toBe(2);                       // Jan + Aug 2026 (not the 2025 record)
    expect(c.total).toBe(12);
    expect(c.yearlyEarned).toBe(false);
    const jan = c.slots.find(s => s.month === 1)!;
    expect(jan.earned).toBe(true);
    expect(jan.badgeName).toBe("Generous Heart");
    expect(jan.completionDate).toBe("2026-01-05");
    const feb = c.slots.find(s => s.month === 2)!;
    expect(feb.earned).toBe(false);
    expect(feb.completionDate).toBeNull();
  });

  it("does not count in-progress / non-completed records", () => {
    const c = badgeCollectionForYear([rec(1, 2026, "in_progress"), rec(2, 2026, "ready_to_complete")], 2026);
    expect(c.earnedCount).toBe(0);
  });

  it("all 12 completed in a year → yearlyEarned (Faith in Action)", () => {
    const all = Array.from({ length: 12 }, (_, i) => rec(i + 1, 2026));
    const c = badgeCollectionForYear(all, 2026);
    expect(c.earnedCount).toBe(12);
    expect(c.yearlyEarned).toBe(true);
    expect(YEARLY_BADGE.name).toBe("Faith in Action");
  });

  it("11 of 12 is not the yearly badge", () => {
    const eleven = Array.from({ length: 11 }, (_, i) => rec(i + 1, 2026));
    expect(badgeCollectionForYear(eleven, 2026).yearlyEarned).toBe(false);
  });

  it("badge ids/names line up with the Phase 4 list, each month unique", () => {
    const c = badgeCollectionForYear([], 2026);
    expect(c.slots.map(s => s.badgeName)).toEqual([
      "Generous Heart", "Secret Blessing", "Servant's Heart", "Encourager", "Compassion", "Open Table",
      "Helping Hands", "Faithful Steward", "Prayer Warrior", "Bold Faith", "Thankful Heart", "Light of the World",
    ]);
  });

  it("yearsWithBadges lists completed years newest-first, always incl. current", () => {
    expect(yearsWithBadges([rec(1, 2024), rec(2, 2026)], 2025)).toEqual([2026, 2025, 2024]);
    expect(yearsWithBadges([], 2026)).toEqual([2026]);
  });

  it("isCompleted guard", () => {
    expect(isCompleted(rec(1, 2026))).toBe(true);
    expect(isCompleted(rec(1, 2026, "in_progress"))).toBe(false);
    expect(isCompleted(null)).toBe(false);
  });
});
