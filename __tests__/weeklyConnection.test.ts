/**
 * Weekly Connection — pure model: day gating, status derivation, started record.
 */
import {
  DAY_NAMES, DEFAULT_CONNECTION_DAY, DAY_PICKER_ORDER, DEFAULT_SETTINGS,
  dayLabel, isConnectionDay, statusOf, statusLabel, stepOf, newStartedRecord,
  normalizeSettings, formatTime, prayerRequestsOf,
  reflectionOf, connectionMemoryId, fmtDateLabel, buildConnectionMemory,
} from "../lib/weeklyConnection/model";

describe("day helpers", () => {
  it("labels 0–6 as Sunday–Saturday and wraps safely", () => {
    expect(dayLabel(0)).toBe("Sunday");
    expect(dayLabel(5)).toBe("Friday");
    expect(dayLabel(6)).toBe("Saturday");
    expect(DAY_NAMES).toHaveLength(7);
    expect(dayLabel(DEFAULT_CONNECTION_DAY)).toBe("Friday");
  });

  it("isConnectionDay matches the JS weekday", () => {
    // 2026-08-07 is a Friday (getDay() === 5)
    const friday = new Date(2026, 7, 7);
    expect(friday.getDay()).toBe(5);
    expect(isConnectionDay(friday, 5)).toBe(true);
    expect(isConnectionDay(friday, 4)).toBe(false);
    // 2026-08-08 is a Saturday
    expect(isConnectionDay(new Date(2026, 7, 8), 5)).toBe(false);
    expect(isConnectionDay(new Date(2026, 7, 8), 6)).toBe(true);
  });
});

describe("status", () => {
  it("no record → Not Started", () => {
    expect(statusOf(null)).toBe("not_started");
    expect(statusOf(undefined)).toBe("not_started");
  });
  it("labels each status", () => {
    expect(statusLabel("not_started")).toBe("Not Started");
    expect(statusLabel("in_progress")).toBe("In Progress");
    expect(statusLabel("completed")).toBe("Completed");
  });
  it("stepOf defaults to the first step (date) and reads the record", () => {
    expect(stepOf(null)).toBe("date");
    expect(stepOf({ step: "prayer" } as any)).toBe("prayer");
  });
  it("prayerRequestsOf reads the record (empty by default)", () => {
    expect(prayerRequestsOf(null)).toEqual([]);
    expect(prayerRequestsOf({ prayer: { requests: [{ id: "a", text: "t", by: "AAAA" }] } } as any)).toHaveLength(1);
  });
});

describe("reflection + memory (Phase 6)", () => {
  it("reflectionOf defaults to empty maps", () => {
    expect(reflectionOf(null)).toEqual({ connection: {}, favorite: {} });
  });
  it("connectionMemoryId is deterministic per couple+week", () => {
    expect(connectionMemoryId("AAAA_BBBB", "2026-08-07")).toBe("wc_AAAA_BBBB_2026-08-07");
  });
  it("fmtDateLabel formats a date key", () => {
    expect(fmtDateLabel("2026-08-07")).toBe("August 7, 2026");
    expect(fmtDateLabel("bad")).toBe("bad");
  });
  it("buildConnectionMemory is self-contained with favorites as the note", () => {
    const doc = buildConnectionMemory({
      coupleId: "AAAA_BBBB", weekKey: "2026-08-07", dateIdeaTitle: "Picnic",
      reflection: { connection: { AAAA: 5, BBBB: 4 }, favorite: { AAAA: "The walk", BBBB: "Talking" } },
      names: { p1Name: "Al", p2Name: "Bo" }, createdBy: "AAAA", nowIso: "2026-08-07T20:00:00.000Z",
    });
    expect(doc).toMatchObject({
      id: "wc_AAAA_BBBB_2026-08-07", coupleId: "AAAA_BBBB", source: "weekly_connection", category: "weekly_connection",
      emoji: "", title: "Weekly Connection", date: "2026-08-07", dateLabel: "August 7, 2026",
      dateIdeaTitle: "Picnic", connectionRatings: { AAAA: 5, BBBB: 4 }, partnerNames: ["Al", "Bo"],
    });
    expect(doc.note).toContain("The walk");
    expect(doc.note).toContain("Talking");
  });
  it("buildConnectionMemory falls back to a friendly note when no favorites", () => {
    const doc = buildConnectionMemory({
      coupleId: "C", weekKey: "2026-08-07", dateIdeaTitle: "Movie Night",
      reflection: { connection: {}, favorite: {} }, names: { p1Name: "Al", p2Name: "Bo" }, createdBy: null, nowIso: "x",
    });
    expect(doc.note).toContain("Movie Night");
  });
});

describe("newStartedRecord", () => {
  it("builds an In Progress record for the week", () => {
    const r = newStartedRecord("2026-08-07", 5, "2026-08-07T18:00:00.000Z", "AAAA");
    expect(r).toMatchObject({
      weekKey: "2026-08-07", day: 5, status: "in_progress",
      startedAt: "2026-08-07T18:00:00.000Z", completedAt: null,
      lastUpdatedAt: "2026-08-07T18:00:00.000Z", updatedBy: "AAAA",
    });
    expect(statusOf(r)).toBe("in_progress");
  });
});

describe("settings (Phase 2)", () => {
  it("default is Friday 6:00 PM", () => {
    expect(DEFAULT_SETTINGS).toEqual({ day: 5, hour: 18, minute: 0 });
  });
  it("day picker order is Monday-first, covers all 7 days", () => {
    expect(DAY_PICKER_ORDER).toEqual([1, 2, 3, 4, 5, 6, 0]);
    expect([...DAY_PICKER_ORDER].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
  it("normalizeSettings clamps/falls back on bad input", () => {
    expect(normalizeSettings({ day: 2, hour: 9, minute: 30 })).toEqual({ day: 2, hour: 9, minute: 30 });
    expect(normalizeSettings({})).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings({ day: 9, hour: 99, minute: -5 })).toEqual({ day: 2, hour: 23, minute: 0 }); // 9%7=2, hour clamp 23, minute invalid→default 0
    expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS);
  });
  it("formatTime renders 12-hour AM/PM", () => {
    expect(formatTime(18, 0)).toBe("6:00 PM");
    expect(formatTime(0, 5)).toBe("12:05 AM");
    expect(formatTime(12, 0)).toBe("12:00 PM");
    expect(formatTime(9, 30)).toBe("9:30 AM");
  });
});
