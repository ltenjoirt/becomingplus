import { type DayKey, daysBetween } from "./identityStreak";

// ─────────────────────────────────────────────────────────────────────────────
// The completion history, as a month grid.
//
// Presentation only. Whether a day counts is decided by isDayComplete and
// summariseStreak, exactly as before — this takes the same set of completed
// dates and arranges them into calendar squares. Nothing here can make a day
// count that did not, which is why the streak numbers and the grid cannot
// disagree: they are built from one list.
//
// ── Why a pure module ────────────────────────────────────────────────────────
//
// A month grid is fiddly — leading blanks, month lengths, leap years, the
// boundary between "not done yet" and "missed" — and all of it is arithmetic
// that a screen should not be carrying. Kept apart, it can be checked directly
// against February 2028 and a Sunday-start month without rendering anything.
//
// UTC is used as a counting frame only, matching lib/identityStreak, so a day
// cannot shift under DST. No local clock is read here; `today` is passed in.
// ─────────────────────────────────────────────────────────────────────────────

/** What a square says about its day. */
export type DayState =
  /** The whole flow was finished. The only state that fills. */
  | "complete"
  /** A past day that was not finished. */
  | "missed"
  /** Today, still open — not missed, simply not done yet. */
  | "today"
  /** Later this month. Nothing has been decided about it. */
  | "future";

export type CalendarCell =
  /** Padding before the 1st, so the columns line up with weekdays. */
  | { kind: "blank"; key: string }
  | {
      kind: "day"; key: DayKey; day: number; state: DayState;
      /**
       * The evening reflection was also written that day.
       *
       * A marker on top of a completed square, never a state of its own — the
       * streak counts the morning flow, so a reflected day and an unreflected
       * one are equally complete. This only says which of them also closed.
       */
      reflected: boolean;
    };

export type MonthGrid = {
  /** "August 2026" — what the header shows. */
  label: string;
  /** Sunday-first weekday initials, aligned with the columns. */
  weekdays: readonly string[];
  cells: CalendarCell[];
  /** Days completed in this month. */
  completed: number;
  /** True when this grid contains today — there is no later month to show. */
  isCurrentMonth: boolean;
};

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

/** Sunday first, matching the grid's column order. */
export const WEEKDAY_INITIALS = ["S", "M", "T", "W", "T", "F", "S"] as const;

const parts = (key: DayKey) => key.split("-").map(Number) as [number, number, number];
const pad = (n: number) => String(n).padStart(2, "0");
const dayKey = (y: number, m: number, d: number): DayKey => `${y}-${pad(m)}-${pad(d)}`;

/** Days in a month, leap years included. */
export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** The month `offset` months from the one containing `key`. 0 is that month. */
export function shiftMonth(key: DayKey, offset: number): { year: number; month: number } {
  const [y, m] = parts(key);
  const t = new Date(Date.UTC(y, m - 1 + offset, 1));
  return { year: t.getUTCFullYear(), month: t.getUTCMonth() + 1 };
}

/**
 * One month of squares.
 *
 * @param completed Dates whose whole flow was finished. Order and duplicates
 *                  do not matter — it is read as a set.
 * @param today     The device's local date key.
 * @param offset    Months back from today's month. 0 is this month; negative
 *                  is earlier. Positive is allowed but yields a grid of
 *                  future days, which the screen does not offer.
 * @param reflected Dates whose evening reflection was finished. Marks a
 *                  completed square; never makes one complete on its own.
 */
export function monthGrid(
  completed: readonly DayKey[],
  today: DayKey,
  offset = 0,
  reflected: readonly DayKey[] = [],
): MonthGrid {
  const done = new Set(completed);
  const wrote = new Set(reflected);
  const { year, month } = shiftMonth(today, offset);
  const total = daysInMonth(year, month);
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();

  const cells: CalendarCell[] = [];
  for (let i = 0; i < firstWeekday; i++) cells.push({ kind: "blank", key: `blank-${i}` });

  let completedCount = 0;
  for (let d = 1; d <= total; d++) {
    const key = dayKey(year, month, d);
    // Relative to today, not to the month: the same square is "future" in a
    // month ahead and "missed" in one behind, and only one day is ever "today".
    const delta = daysBetween(today, key);
    let state: DayState;
    if (done.has(key))    { state = "complete"; completedCount++; }
    else if (delta === 0) { state = "today"; }
    else if (delta > 0)   { state = "future"; }
    else                  { state = "missed"; }
    cells.push({ kind: "day", key, day: d, state, reflected: wrote.has(key) });
  }

  const [ty, tm] = parts(today);
  return {
    label: `${MONTHS[month - 1]} ${year}`,
    weekdays: WEEKDAY_INITIALS,
    cells,
    completed: completedCount,
    isCurrentMonth: ty === year && tm === month,
  };
}

/**
 * How far back the history goes, as a count of months the user can page to.
 *
 * Bounded by the earliest day they actually have, so paging stops at the
 * beginning of their record rather than scrolling into empty years. Always at
 * least 1 — this month is always available, even on the first day.
 */
export function monthsAvailable(earliest: DayKey | null, today: DayKey): number {
  if (!earliest) return 1;
  const [ey, em] = parts(earliest);
  const [ty, tm] = parts(today);
  return Math.max(1, (ty - ey) * 12 + (tm - em) + 1);
}
