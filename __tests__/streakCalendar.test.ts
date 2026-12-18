import {
  monthGrid, monthsAvailable, shiftMonth, daysInMonth, WEEKDAY_INITIALS,
} from "../lib/streakCalendar";
import { summariseStreak } from "../lib/identityStreak";

/**
 * The contribution grid on "Your Journey".
 *
 * It is presentation over a decision made elsewhere: isDayComplete says whether
 * a day counted, and this arranges those days into squares. So the property
 * that matters most is agreement — the grid and the streak numbers read the
 * same list, and a square can never claim a day the streak does not.
 */

const TODAY = "2026-08-29";           // a Saturday
const days = (g: ReturnType<typeof monthGrid>) =>
  g.cells.filter((c): c is Extract<typeof c, { kind: "day" }> => c.kind === "day");

describe("the month grid", () => {
  it("names the month it is showing", () => {
    expect(monthGrid([], TODAY, 0).label).toBe("August 2026");
    expect(monthGrid([], TODAY, -1).label).toBe("July 2026");
    expect(monthGrid([], TODAY, -8).label).toBe("December 2025");
  });

  it("has one square per day, and the right number of them", () => {
    expect(days(monthGrid([], TODAY, 0))).toHaveLength(31);      // August
    expect(days(monthGrid([], TODAY, -1))).toHaveLength(31);     // July
    expect(days(monthGrid([], TODAY, -6))).toHaveLength(28);     // February 2026
    // Leap year, which a hand-rolled month length gets wrong.
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(days(monthGrid([], "2028-02-10", 0))).toHaveLength(29);
  });

  it("pads the start so the 1st lands under its weekday", () => {
    // 1 August 2026 is a Saturday — six blanks before it.
    const g = monthGrid([], TODAY, 0);
    const blanks = g.cells.filter(c => c.kind === "blank");
    expect(blanks).toHaveLength(6);
    expect(g.cells[6]).toMatchObject({ kind: "day", day: 1 });
    expect(g.weekdays).toEqual(WEEKDAY_INITIALS);
    expect(g.weekdays).toHaveLength(7);
  });

  it("fills only the days whose whole flow was finished", () => {
    const g = monthGrid(["2026-08-01", "2026-08-02", "2026-08-05"], TODAY, 0);
    const complete = days(g).filter(d => d.state === "complete").map(d => d.day);
    expect(complete).toEqual([1, 2, 5]);
    expect(g.completed).toBe(3);
  });

  it("distinguishes today, missed, and days that have not arrived", () => {
    const g = monthGrid(["2026-08-01"], TODAY, 0);
    const byDay = Object.fromEntries(days(g).map(d => [d.day, d.state]));
    expect(byDay[1]).toBe("complete");
    expect(byDay[2]).toBe("missed");     // past, not done
    expect(byDay[29]).toBe("today");     // open, not missed
    expect(byDay[30]).toBe("future");
    expect(byDay[31]).toBe("future");
  });

  it("shows today as complete once it is, rather than as still open", () => {
    const g = monthGrid([TODAY], TODAY, 0);
    expect(days(g).find(d => d.day === 29)!.state).toBe("complete");
  });

  it("has exactly one 'today', and only in the month containing it", () => {
    const now = days(monthGrid([], TODAY, 0)).filter(d => d.state === "today");
    expect(now).toHaveLength(1);
    for (const offset of [-1, -2, -12]) {
      expect(days(monthGrid([], TODAY, offset)).some(d => d.state === "today")).toBe(false);
    }
  });

  it("treats every day of an earlier month as decided, never future", () => {
    const past = days(monthGrid(["2026-07-04"], TODAY, -1));
    expect(past.some(d => d.state === "future")).toBe(false);
    expect(past.filter(d => d.state === "complete").map(d => d.day)).toEqual([4]);
  });

  it("knows which grid is the current month", () => {
    expect(monthGrid([], TODAY, 0).isCurrentMonth).toBe(true);
    expect(monthGrid([], TODAY, -1).isCurrentMonth).toBe(false);
  });

  it("ignores duplicates and order in the completed list", () => {
    const a = monthGrid(["2026-08-05", "2026-08-01"], TODAY, 0);
    const b = monthGrid(["2026-08-01", "2026-08-05", "2026-08-01"], TODAY, 0);
    expect(days(a).map(d => d.state)).toEqual(days(b).map(d => d.state));
  });

  it("crosses a year boundary correctly", () => {
    expect(shiftMonth("2026-01-15", -1)).toEqual({ year: 2025, month: 12 });
    expect(monthGrid([], "2026-01-15", -1).label).toBe("December 2025");
  });
});

describe("how far back the history goes", () => {
  it("offers this month even with no history at all", () => {
    expect(monthsAvailable(null, TODAY)).toBe(1);
  });

  it("counts inclusive months back to the earliest record", () => {
    expect(monthsAvailable("2026-08-01", TODAY)).toBe(1);
    expect(monthsAvailable("2026-07-31", TODAY)).toBe(2);
    expect(monthsAvailable("2025-08-01", TODAY)).toBe(13);
  });
});

describe("the grid and the streak cannot disagree", () => {
  it("fills exactly the days the streak counted", () => {
    // Both read one list, which is the point: a square that filled without the
    // streak moving would mean the screen was deciding something.
    const completed = ["2026-08-25", "2026-08-26", "2026-08-27", "2026-08-28"];
    const summary = summariseStreak(completed, TODAY);
    const grid = monthGrid(completed, TODAY, 0);
    const filled = days(grid).filter(d => d.state === "complete").map(d => d.key);
    expect(filled).toEqual(completed);
    // Four days finished, today still open — the streak stands at four.
    expect(summary.current).toBe(4);
    expect(summary.completedToday).toBe(false);
    expect(days(grid).find(d => d.key === TODAY)!.state).toBe("today");
  });

  it("never fills a day the streak has not counted", () => {
    const completed = ["2026-08-10"];
    const grid = monthGrid(completed, TODAY, 0);
    const filled = days(grid).filter(d => d.state === "complete").map(d => d.key);
    expect(filled).toEqual(completed);
    expect(summariseStreak(completed, TODAY).current).toBe(0);   // run ended long ago
  });
});
