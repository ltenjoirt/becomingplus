/**
 * My Life — routines (Phase 2 model).
 *
 * Habits can be added, edited, reordered, paused, scheduled by weekday and
 * removed; days record what was done and whether they were gentle; history
 * counts only what was asked; stored data of any shape reads back safely.
 */
import {
  emptyRoutines, sanitiseRoutines, addHabit, updateHabit, removeHabit, moveHabit, setReminder,
  toggleDone, setGentle, habitsFor, habitLabel, routineDay, routineHistory, weekdayOf, lastDays,
  activeWeekdays, MAX_HABITS, HISTORY_DAYS, ALL_DAYS,
} from "../lib/myLife/routines";

const MON = "2026-12-14";   // a Monday
const TUE = "2026-12-15";

function withTwo() {
  let d = addHabit(emptyRoutines(), "morning", "Stretch", 1, "a");
  d = addHabit(d, "morning", "Pray", 2, "b");
  return d;
}

describe("dates", () => {
  it("knows the weekday of a local date without any timezone shift", () => {
    expect(weekdayOf(MON)).toBe(1);
    expect(weekdayOf("2026-12-13")).toBe(0);
  });
  it("lists days backwards across a month boundary", () => {
    expect(lastDays("2026-12-02", 3)).toEqual(["2026-12-02", "2026-12-01", "2026-11-30"]);
  });
});

describe("editing", () => {
  it("adds habits at the end, trimmed, every day by default", () => {
    const d = withTwo();
    expect(d.morning.habits.map(h => [h.id, h.title])).toEqual([["a", "Stretch"], ["b", "Pray"]]);
    expect(d.morning.habits[0].days).toEqual(ALL_DAYS);
    expect(d.updatedAt).toBe(2);
  });

  it("refuses an empty title and a full routine", () => {
    const d = emptyRoutines();
    expect(addHabit(d, "morning", "   ", 1)).toBe(d);
    let full = d;
    for (let i = 0; i < MAX_HABITS; i++) full = addHabit(full, "evening", `H${i}`, i + 1, `h${i}`);
    expect(addHabit(full, "evening", "One more", 99)).toBe(full);
  });

  it("edits title, lighter version, days and pause", () => {
    let d = updateHabit(withTwo(), "morning", "a", { title: " Walk ", lighter: "Walk to the end of the street", days: [1, 3, 5] }, 5);
    const h = d.morning.habits[0];
    expect(h).toMatchObject({ title: "Walk", lighter: "Walk to the end of the street", days: [1, 3, 5] });
    d = updateHabit(d, "morning", "a", { lighter: "", paused: true }, 6);
    expect(d.morning.habits[0].lighter).toBeUndefined();
    expect(d.morning.habits[0].paused).toBe(true);
  });

  it("never lets an edit blank the title or empty the days", () => {
    const d = updateHabit(withTwo(), "morning", "a", { title: "  ", days: [] }, 5);
    expect(d.morning.habits[0].title).toBe("Stretch");
    expect(d.morning.habits[0].days).toEqual(ALL_DAYS);
  });

  it("reorders, and ignores moves off either end", () => {
    const d = withTwo();
    expect(moveHabit(d, "morning", "b", -1, 3).morning.habits.map(h => h.id)).toEqual(["b", "a"]);
    expect(moveHabit(d, "morning", "a", -1, 3)).toBe(d);
    expect(moveHabit(d, "morning", "b", 1, 3)).toBe(d);
  });

  it("removes a habit but keeps past days' records", () => {
    let d = toggleDone(withTwo(), MON, "a", 3);
    d = removeHabit(d, "morning", "a", 4);
    expect(d.morning.habits.map(h => h.id)).toEqual(["b"]);
    expect(d.days[MON].done).toEqual(["a"]);
  });

  it("sets a reminder within range", () => {
    const d = setReminder(emptyRoutines(), "evening", { enabled: true, hour: 25, minute: -3 }, 9);
    expect(d.evening.reminder).toEqual({ enabled: true, hour: 23, minute: 0 });
  });
});

describe("a day", () => {
  it("asks only for scheduled, unpaused habits", () => {
    let d = updateHabit(withTwo(), "morning", "a", { days: [2] }, 5);       // Tuesdays only
    expect(habitsFor(d.morning, MON).map(h => h.id)).toEqual(["b"]);
    expect(habitsFor(d.morning, TUE).map(h => h.id)).toEqual(["a", "b"]);
    d = updateHabit(d, "morning", "b", { paused: true }, 6);
    expect(habitsFor(d.morning, MON)).toEqual([]);
  });

  it("ticks and unticks", () => {
    let d = toggleDone(withTwo(), MON, "a", 3);
    expect(routineDay(d, "morning", MON)).toEqual({ done: 1, asked: 2 });
    d = toggleDone(d, MON, "a", 4);
    expect(routineDay(d, "morning", MON)).toEqual({ done: 0, asked: 2 });
  });

  it("shows the lighter version on a gentle day, and records the day as gentle", () => {
    let d = updateHabit(withTwo(), "morning", "a", { lighter: "One stretch" }, 3);
    d = setGentle(d, MON, true, 4);
    expect(d.days[MON].gentle).toBe(true);
    expect(habitLabel(d.morning.habits[0], true)).toBe("One stretch");
    expect(habitLabel(d.morning.habits[1], true)).toBe("Pray");      // no lighter version: unchanged
    expect(habitLabel(d.morning.habits[0], false)).toBe("Stretch");
    expect(setGentle(d, MON, false, 5).days[MON].gentle).toBeUndefined();
  });

  it("history counts what was asked and done, newest first, with no 'missed' state", () => {
    let d = toggleDone(withTwo(), MON, "a", 3);
    d = setGentle(d, TUE, true, 4);
    const h = routineHistory(d, TUE, 2);
    expect(h.map(r => r.date)).toEqual([TUE, MON]);
    expect(h[0]).toEqual({ date: TUE, morning: { done: 0, asked: 2 }, evening: { done: 0, asked: 0 }, gentle: true });
    expect(h[1].morning).toEqual({ done: 1, asked: 2 });
    expect(Object.keys(h[1])).toEqual(["date", "morning", "evening", "gentle"]);
  });

  it("knows which weekdays a routine is active, for its reminder", () => {
    let d = updateHabit(withTwo(), "morning", "a", { days: [1] }, 3);
    d = updateHabit(d, "morning", "b", { days: [3] }, 4);
    expect(activeWeekdays(d.morning)).toEqual([1, 3]);
    expect(activeWeekdays(emptyRoutines().morning)).toEqual([]);
  });
});

describe("stored data", () => {
  it("reads garbage as empty", () => {
    for (const raw of [null, 1, "x", []]) expect(sanitiseRoutines(raw)).toEqual(emptyRoutines());
  });

  it("drops bad habits, duplicate ids, bad dates and clamps reminders", () => {
    const s = sanitiseRoutines({
      morning: { habits: [{ id: "a", title: "Ok", days: [9, 1] }, { id: "a", title: "Dup" }, { title: "no id" }, { id: "c", title: "" }],
                 reminder: { enabled: true, hour: 99, minute: 30 } },
      days: { "2026-12-14": { done: ["a", "a", 3], gentle: true }, "nope": { done: ["a"] } },
      updatedAt: 7,
    });
    expect(s.morning.habits).toEqual([{ id: "a", title: "Ok", days: [1] }]);
    expect(s.morning.reminder).toEqual({ enabled: true, hour: 23, minute: 30 });
    expect(s.days).toEqual({ "2026-12-14": { done: ["a"], gentle: true } });
    expect(s.updatedAt).toBe(7);
  });

  it("keeps history bounded", () => {
    let d = addHabit(emptyRoutines(), "morning", "x", 1, "x");
    const keys = lastDays("2026-12-31", HISTORY_DAYS + 30);
    for (const k of keys) d = toggleDone(d, k, "x", 2);
    expect(Object.keys(d.days).length).toBe(HISTORY_DAYS);
    expect(d.days["2026-12-31"]).toBeDefined();
  });
});
