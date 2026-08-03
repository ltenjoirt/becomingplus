/**
 * Step Showdown — pure model: challenge window math, acceptance, winner rules.
 */
import {
  computeEndMs, isWithinWindow, bothAccepted, isLiveStatus, resolveStepWinner, formatWindowLocal,
  sanitizeStepTotal, nextStepTotal, shouldSyncNow, isSyncableStatus, STEP_MAX_REASONABLE,
  firstName, stepsToDistanceKm, formatDistanceKm, percentComplete, leaderSummary, isEnded, formatRemaining,
  STEP_MODES, modeMeta, modeDurationMs, modeDurationPreset, computeWeekendWindow,
  shouldFinalize, combinedProgress, formatSyncedAgo, StepChallenge,
} from "../lib/stepShowdown/model";

const DAY = 86_400_000;

describe("computeEndMs", () => {
  it("'today' runs to the next local midnight", () => {
    const start = new Date(2026, 7, 10, 14, 30, 0).getTime(); // Aug 10, 2:30pm local
    const end = computeEndMs(start, "today", 0);
    const e = new Date(end);
    expect(e.getFullYear()).toBe(2026);
    expect(e.getMonth()).toBe(7);
    expect(e.getDate()).toBe(11);   // next day
    expect(e.getHours()).toBe(0);
    expect(e.getMinutes()).toBe(0);
  });
  it("fixed presets are start + durationMs", () => {
    const start = 1_000_000_000_000;
    expect(computeEndMs(start, "24h", DAY)).toBe(start + DAY);
    expect(computeEndMs(start, "7d", 7 * DAY)).toBe(start + 7 * DAY);
    expect(computeEndMs(start, "custom", 2 * DAY)).toBe(start + 2 * DAY);
  });
});

describe("isWithinWindow — exact window, excludes before/after", () => {
  const start = 1000, end = 2000;
  it("counts inside, excludes before start and at/after end", () => {
    expect(isWithinWindow(1500, start, end)).toBe(true);
    expect(isWithinWindow(1000, start, end)).toBe(true);   // inclusive start
    expect(isWithinWindow(999, start, end)).toBe(false);   // before
    expect(isWithinWindow(2000, start, end)).toBe(false);  // exclusive end
    expect(isWithinWindow(2500, start, end)).toBe(false);  // after
  });
  it("null window → not counted", () => {
    expect(isWithinWindow(1500, null, end)).toBe(false);
    expect(isWithinWindow(1500, start, null)).toBe(false);
  });
});

describe("bothAccepted / isLiveStatus", () => {
  it("bothAccepted requires every participant", () => {
    expect(bothAccepted({ participantIds: ["A", "B"], acceptedBy: ["A"] })).toBe(false);
    expect(bothAccepted({ participantIds: ["A", "B"], acceptedBy: ["A", "B"] })).toBe(true);
  });
  it("isLiveStatus covers non-terminal states", () => {
    expect(isLiveStatus("pending")).toBe(true);
    expect(isLiveStatus("active")).toBe(true);
    expect(isLiveStatus("awaiting_final_sync")).toBe(true);
    expect(isLiveStatus("completed")).toBe(false);
    expect(isLiveStatus("declined")).toBe(false);
    expect(isLiveStatus("expired_incomplete")).toBe(false);
  });
});

describe("resolveStepWinner", () => {
  it("highest_total: higher total wins, equal is a tie", () => {
    expect(resolveStepWinner({ id: "A", total: 8000 }, { id: "B", total: 6000 }, "highest_total", null)).toBe("A");
    expect(resolveStepWinner({ id: "A", total: 5000 }, { id: "B", total: 5000 }, "highest_total", null)).toBe("tie");
  });
  it("first_to_goal: the one who cleared the goal wins", () => {
    expect(resolveStepWinner({ id: "A", total: 10000 }, { id: "B", total: 9000 }, "first_to_goal", 10000)).toBe("A");
    expect(resolveStepWinner({ id: "A", total: 4000 }, { id: "B", total: 11000 }, "first_to_goal", 10000)).toBe("B");
    // both cleared → tie-break by total
    expect(resolveStepWinner({ id: "A", total: 12000 }, { id: "B", total: 11000 }, "first_to_goal", 10000)).toBe("A");
  });
});

describe("formatWindowLocal", () => {
  it("empty when window missing; non-empty otherwise", () => {
    expect(formatWindowLocal(null, null)).toBe("");
    expect(formatWindowLocal(Date.now(), Date.now() + DAY).length).toBeGreaterThan(0);
  });
});

describe("sanitizeStepTotal — never trust a raw total, never fabricate 0", () => {
  it("floors + clamps a real number to a non-negative int", () => {
    expect(sanitizeStepTotal(8123.7)).toBe(8123);
    expect(sanitizeStepTotal(-50)).toBe(0);
    expect(sanitizeStepTotal(0)).toBe(0);
  });
  it("caps absurd values", () => {
    expect(sanitizeStepTotal(9_999_999)).toBe(STEP_MAX_REASONABLE);
  });
  it("returns null (not 0) for unknown/garbage input", () => {
    expect(sanitizeStepTotal(NaN)).toBeNull();
    expect(sanitizeStepTotal(undefined)).toBeNull();
    expect(sanitizeStepTotal("5000" as any)).toBeNull();
    expect(sanitizeStepTotal(Infinity)).toBeNull();
  });
});

describe("nextStepTotal — totals never decrease", () => {
  it("first write takes the measured value", () => {
    expect(nextStepTotal(null, 3000)).toBe(3000);
    expect(nextStepTotal(undefined, 3000)).toBe(3000);
  });
  it("keeps the larger of stored vs measured", () => {
    expect(nextStepTotal(5000, 8000)).toBe(8000);   // grew
    expect(nextStepTotal(8000, 5000)).toBe(8000);   // never decreases
    expect(nextStepTotal(8000, 8000)).toBe(8000);
  });
});

describe("shouldSyncNow — throttle", () => {
  it("always allowed with no prior sync", () => {
    expect(shouldSyncNow(null, 1_000_000, 60_000)).toBe(true);
  });
  it("blocks inside the interval, allows after", () => {
    expect(shouldSyncNow(1_000_000, 1_030_000, 60_000)).toBe(false); // 30s < 60s
    expect(shouldSyncNow(1_000_000, 1_060_000, 60_000)).toBe(true);  // exactly 60s
    expect(shouldSyncNow(1_000_000, 1_120_000, 60_000)).toBe(true);
  });
});

describe("isSyncableStatus", () => {
  it("only active / awaiting_final_sync are syncable", () => {
    expect(isSyncableStatus("active")).toBe(true);
    expect(isSyncableStatus("awaiting_final_sync")).toBe(true);
    expect(isSyncableStatus("pending")).toBe(false);
    expect(isSyncableStatus("completed")).toBe(false);
    expect(isSyncableStatus("expired_incomplete")).toBe(false);
    expect(isSyncableStatus("declined")).toBe(false);
  });
});

describe("live display helpers", () => {
  it("firstName takes the first token, falls back to Partner", () => {
    expect(firstName("Alex Morgan")).toBe("Alex");
    expect(firstName("  Bo  ")).toBe("Bo");
    expect(firstName("")).toBe("Partner");
    expect(firstName(null)).toBe("Partner");
  });
  it("stepsToDistanceKm / formatDistanceKm", () => {
    expect(stepsToDistanceKm(0)).toBe(0);
    expect(Math.round((stepsToDistanceKm(10000) as number) * 100)).toBe(762); // 7.62 km
    expect(stepsToDistanceKm(null)).toBeNull();
    expect(formatDistanceKm(7.62)).toBe("7.6 km");
    expect(formatDistanceKm(12.4)).toBe("12 km");
    expect(formatDistanceKm(null)).toBe("");
  });
  it("percentComplete: vs goal, and vs leader when no goal", () => {
    expect(percentComplete(5000, 10000, null)).toBeCloseTo(0.5);
    expect(percentComplete(15000, 10000, null)).toBe(1);        // capped
    expect(percentComplete(null, 10000, null)).toBe(0);
    expect(percentComplete(4000, null, 8000)).toBeCloseTo(0.5); // half of the leader
    expect(percentComplete(8000, null, 8000)).toBe(1);
  });
});

describe("leaderSummary", () => {
  it("names the leader and the margin", () => {
    const r = leaderSummary({ id: "A", name: "Al Smith", total: 8000 }, { id: "B", name: "Bo", total: 6000 });
    expect(r.leaderId).toBe("A");
    expect(r.tie).toBe(false);
    expect(r.diff).toBe(2000);
    expect(r.text).toBe("Al winning by 2,000 steps");
  });
  it("tie when equal", () => {
    const r = leaderSummary({ id: "A", name: "Al", total: 5000 }, { id: "B", name: "Bo", total: 5000 });
    expect(r.tie).toBe(true);
    expect(r.text).toBe("Tie");
  });
  it("blank when a total is missing (not comparable)", () => {
    const r = leaderSummary({ id: "A", name: "Al", total: null }, { id: "B", name: "Bo", total: 5000 });
    expect(r.leaderId).toBeNull();
    expect(r.text).toBe("");
  });
  it("singular step", () => {
    expect(leaderSummary({ id: "A", name: "Al", total: 101 }, { id: "B", name: "Bo", total: 100 }).text).toBe("Al winning by 1 step");
  });
});

describe("challenge modes", () => {
  it("exposes all five modes with correct kinds", () => {
    expect(STEP_MODES.map(m => m.key)).toEqual(["first_to_goal", "most_today", "weekend", "seven_day", "walk_together"]);
    expect(modeMeta("walk_together").kind).toBe("coop");
    ["first_to_goal", "most_today", "weekend", "seven_day"].forEach(k => expect(modeMeta(k as any).kind).toBe("versus"));
  });
  it("goal requirements per mode", () => {
    expect(modeMeta("first_to_goal").needsGoal).toBe(true);
    expect(modeMeta("walk_together").needsGoal).toBe(true);
    expect(modeMeta("most_today").needsGoal).toBe(false);
    expect(modeMeta("seven_day").needsGoal).toBe(false);
    expect(modeMeta("weekend").needsGoal).toBe(false);
  });
  it("winner rule per mode", () => {
    expect(modeMeta("first_to_goal").winnerRule).toBe("first_to_goal");
    expect(modeMeta("most_today").winnerRule).toBe("highest_total");
  });
  it("durations: today→0/midnight preset, seven_day→7d, walk_together custom, weekend fixed", () => {
    expect(modeDurationPreset("most_today")).toBe("today");
    expect(modeDurationPreset("seven_day")).toBe("custom");
    expect(modeDurationMs("most_today")).toBe(0);
    expect(modeDurationMs("seven_day")).toBe(7 * DAY);
    expect(modeDurationMs("first_to_goal")).toBe(7 * DAY);
    expect(modeDurationMs("walk_together", 3 * DAY)).toBe(3 * DAY);
    expect(modeDurationMs("walk_together")).toBe(7 * DAY);           // default
  });
  it("computeWeekendWindow gives Fri 00:00 → Mon 00:00 (3 days)", () => {
    const wed = new Date(2026, 7, 12, 9, 0, 0).getTime(); // Wed Aug 12 2026
    const w = computeWeekendWindow(wed);
    const s = new Date(w.startMs), e = new Date(w.endMs);
    expect(s.getDay()).toBe(5);              // Friday
    expect(s.getHours()).toBe(0);
    expect(e.getDay()).toBe(1);              // Monday
    expect(w.endMs - w.startMs).toBe(3 * DAY);
  });
});

const mkC = (over: Partial<StepChallenge>): StepChallenge => ({
  id: "c", coupleId: "X", createdBy: "A", participantIds: ["A", "B"], acceptedBy: ["A", "B"],
  name: "n", mode: "seven_day", kind: "versus", durationPreset: "custom", durationMs: 7 * DAY,
  stepGoal: null, winnerRule: "highest_total", reward: null, consequence: null, wager: null,
  status: "active", startAtMs: 1000, endAtMs: 5000, winnerId: null, ...over,
});

describe("shouldFinalize", () => {
  it("versus timed: only when the window ends", () => {
    const c = mkC({ mode: "seven_day", kind: "versus", stepGoal: null });
    expect(shouldFinalize(c, { A: 9999, B: 1 }, 4999)).toBe(false);
    expect(shouldFinalize(c, { A: 9999, B: 1 }, 5000)).toBe(true);
  });
  it("first_to_goal: when either reaches the goal, else at time", () => {
    const c = mkC({ mode: "first_to_goal", kind: "versus", stepGoal: 10000 });
    expect(shouldFinalize(c, { A: 9000, B: 9000 }, 1000)).toBe(false);
    expect(shouldFinalize(c, { A: 10000, B: 3000 }, 1000)).toBe(true);
    expect(shouldFinalize(c, { A: 3000, B: 3000 }, 5000)).toBe(true); // time up
  });
  it("walk_together: when the COMBINED total reaches the goal", () => {
    const c = mkC({ mode: "walk_together", kind: "coop", stepGoal: 40000 });
    expect(shouldFinalize(c, { A: 20000, B: 15000 }, 1000)).toBe(false);
    expect(shouldFinalize(c, { A: 25000, B: 15000 }, 1000)).toBe(true); // combined 40k
  });
  it("missing totals count as 0 (no early trigger)", () => {
    const c = mkC({ mode: "first_to_goal", kind: "versus", stepGoal: 10000 });
    expect(shouldFinalize(c, {}, 1000)).toBe(false);
  });
});

describe("combinedProgress", () => {
  it("totals, %, remaining, and each contribution share", () => {
    const c = mkC({ kind: "coop", stepGoal: 40000 });
    const p = combinedProgress(c, { A: 15000, B: 5000 });
    expect(p.combined).toBe(20000);
    expect(p.pct).toBeCloseTo(0.5);
    expect(p.remaining).toBe(20000);
    const shareA = p.contributions.find(x => x.code === "A")!;
    expect(shareA.steps).toBe(15000);
    expect(shareA.share).toBeCloseTo(0.75);
  });
  it("null contributions render as null steps, 0 share when nothing logged", () => {
    const c = mkC({ kind: "coop", stepGoal: 40000 });
    const p = combinedProgress(c, {});
    expect(p.combined).toBe(0);
    expect(p.contributions.every(x => x.steps === null && x.share === 0)).toBe(true);
  });
});

describe("formatSyncedAgo", () => {
  it("labels recency", () => {
    expect(formatSyncedAgo(null, 1000)).toBe("Not synced yet");
    expect(formatSyncedAgo(1000, 1000)).toBe("Synced just now");
    expect(formatSyncedAgo(1000, 1000 + 30_000)).toBe("Synced 30s ago");
    expect(formatSyncedAgo(1000, 1000 + 5 * 60_000)).toBe("Synced 5m ago");
    expect(formatSyncedAgo(1000, 1000 + 3 * 3600_000)).toBe("Synced 3h ago");
    expect(formatSyncedAgo(1000, 1000 + 2 * DAY)).toBe("Synced 2d ago");
  });
});

describe("isEnded / formatRemaining", () => {
  it("isEnded", () => {
    expect(isEnded(1000, 2000)).toBe(false);
    expect(isEnded(2000, 2000)).toBe(true);
    expect(isEnded(3000, 2000)).toBe(true);
    expect(isEnded(3000, null)).toBe(false);
  });
  it("formatRemaining picks the right granularity", () => {
    expect(formatRemaining(0)).toBe("Ended");
    expect(formatRemaining(-5)).toBe("Ended");
    expect(formatRemaining(90_000)).toBe("1m 30s");
    expect(formatRemaining(45_000)).toBe("45s");
    expect(formatRemaining(3 * 3600_000 + 12 * 60_000)).toBe("3h 12m");
    expect(formatRemaining(2 * DAY + 3 * 3600_000)).toBe("2d 3h");
  });
});
