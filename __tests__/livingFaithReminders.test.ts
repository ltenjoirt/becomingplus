/**
 * Living Your Faith — Phase 5 pure helpers: next-mission countdown, rotating
 * completion messages, and the encouraging (non-guilt, non-spammy) reminder logic.
 */
import {
  daysInMonth, daysUntilNextMission, nextMissionCountdownLabel,
  completionMessage, missionReminder,
} from "../lib/livingFaith/reminders";

describe("daysInMonth", () => {
  it("handles leap/non-leap February and 30/31-day months", () => {
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2025, 2)).toBe(28);
    expect(daysInMonth(2026, 8)).toBe(31);
    expect(daysInMonth(2026, 4)).toBe(30);
  });
});

describe("countdown to next mission", () => {
  it("counts days to the 1st of next month", () => {
    expect(daysUntilNextMission(new Date(2026, 7, 15))).toBe(17); // Aug 15 → Sep 1
    expect(daysUntilNextMission(new Date(2026, 7, 31))).toBe(1);  // Aug 31 → Sep 1
    expect(daysUntilNextMission(new Date(2026, 1, 1))).toBe(28);  // Feb 1 2026 → Mar 1
  });
  it("labels the countdown warmly", () => {
    expect(nextMissionCountdownLabel(new Date(2026, 7, 31))).toBe("Next month's mission unlocks tomorrow.");
    expect(nextMissionCountdownLabel(new Date(2026, 7, 15))).toBe("Next month's mission unlocks in 17 days.");
  });
});

describe("completionMessage", () => {
  it("is deterministic and always returns a non-empty message", () => {
    for (let m = 1; m <= 12; m++) expect(completionMessage(m).length).toBeGreaterThan(0);
    expect(completionMessage(3)).toBe(completionMessage(3));
    expect(completionMessage(-1).length).toBeGreaterThan(0); // negative seed doesn't crash
  });
});

describe("missionReminder (encouraging, never over-notifying)", () => {
  const DIM = 31; // August

  it("never reminds for a completed mission", () => {
    expect(missionReminder("completed", 15, DIM, "2026-08")).toBeNull();
    expect(missionReminder("completed", 30, DIM, "2026-08")).toBeNull();
  });

  it("is quiet before mid-month", () => {
    expect(missionReminder("not_started", 5, DIM, "2026-08")).toBeNull();
    expect(missionReminder("in_progress", 13, DIM, "2026-08")).toBeNull();
  });

  it("mid-month nudge tailored to progress", () => {
    expect(missionReminder("not_started", 14, DIM, "2026-08")).toMatchObject({
      key: "start_2026-08", body: "This month's mission is ready whenever you are.",
    });
    expect(missionReminder("in_progress", 16, DIM, "2026-08")?.key).toBe("progress_2026-08");
    expect(missionReminder("ready_to_complete", 16, DIM, "2026-08")?.key).toBe("progress_2026-08");
  });

  it("end-of-month warm nudge for any non-completed status", () => {
    const r = missionReminder("in_progress", 29, DIM, "2026-08");
    expect(r).toMatchObject({ key: "finish_2026-08", body: "There's still time to complete this month's Live Your Faith mission." });
    expect(missionReminder("not_started", 31, DIM, "2026-08")?.key).toBe("finish_2026-08");
  });

  it("keys are stable per month/window so each fires at most once", () => {
    // same window + month → identical key (caller dedupes on it)
    expect(missionReminder("not_started", 14, DIM, "2026-08")?.key)
      .toBe(missionReminder("not_started", 20, DIM, "2026-08")?.key);
    // different month → different key
    expect(missionReminder("not_started", 14, 30, "2026-09")?.key).toBe("start_2026-09");
  });
});
