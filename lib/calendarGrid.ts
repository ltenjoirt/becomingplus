import { localDateKey } from "./dailyCycle";

// ─────────────────────────────────────────────────────────────────────────────
// Calendar geometry — pure, and deliberately separate from the gesture layer.
//
// Every date here is a LOCAL calendar date. Nothing in this file reads a clock:
// callers pass the day they mean, so the same grid can be rendered for a test,
// for the dev clock, or for the real one.
//
// Keys are the padded `YYYY-MM-DD` form that `users/{accountId}/todayFlow` docs
// are named with, so a cell key IS the lookup key for that day's record. Note
// that Speak Life and Connect use a DIFFERENT, unpadded key of their own; this
// module is only ever the todayFlow form.
// ─────────────────────────────────────────────────────────────────────────────

/** Rows always rendered, so the grid's height never changes between months. */
export const WEEKS_SHOWN = 6;
export const DAYS_IN_WEEK = 7;

export const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** The single letters the collapsed week strip has always used. */
export const WEEKDAY_LETTER = ["S", "M", "T", "W", "T", "F", "S"];

const MONTH_NAME = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export type CalendarCell = {
  /** `YYYY-MM-DD`. */
  key: string;
  day: number;
  /** False for the leading/trailing days of neighbouring months. */
  inMonth: boolean;
};

export function toKey(d: Date): string {
  return localDateKey(d);
}

/** Midnight local on the given key. Invalid input yields an invalid Date. */
export function fromKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

/** Strip the time, so date maths never depends on when it ran. */
export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Sunday-first, matching the strip the app has always shown. */
export function startOfWeek(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay());
}

export function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

/**
 * Month arithmetic that cannot overflow.
 *
 * `new Date(2026, 0, 31)` + 1 month naively gives 3 March, because February has
 * no 31st. Anchoring to the 1st first means "next month" is always next month.
 */
export function addMonths(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + n, 1);
}

export function isSameMonth(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

/**
 * The month label for the header.
 *
 * The year is appended ONLY when it differs from the year the user is actually
 * living in — otherwise "August" is unambiguous and stays quiet, but someone who
 * has paged back to August 2025 is told so.
 */
export function monthLabel(anchor: Date, todayYear?: number): string {
  const name = MONTH_NAME[anchor.getMonth()];
  return todayYear === undefined || anchor.getFullYear() === todayYear
    ? name
    : `${name} ${anchor.getFullYear()}`;
}

/** The seven cells of the week containing `anchor`. */
export function weekRow(anchor: Date): CalendarCell[] {
  const start = startOfWeek(anchor);
  return Array.from({ length: DAYS_IN_WEEK }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    return { key: toKey(d), day: d.getDate(), inMonth: isSameMonth(d, anchor) };
  });
}

/**
 * Six weeks of cells covering `anchor`'s month, Sunday-first.
 *
 * Always 42 cells. A fixed row count is what lets the expanded drawer have one
 * height for every month — paging from a 4-row February to a 6-row March must
 * not resize the sheet under the user's finger.
 */
export function monthGrid(anchor: Date): CalendarCell[] {
  const first = startOfMonth(anchor);
  const start = startOfWeek(first);
  return Array.from({ length: WEEKS_SHOWN * DAYS_IN_WEEK }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    return { key: toKey(d), day: d.getDate(), inMonth: isSameMonth(d, anchor) };
  });
}

/** Which of the six rows holds `key`, or -1 when the month doesn't contain it. */
export function rowIndexOf(grid: CalendarCell[], key: string): number {
  const i = grid.findIndex(c => c.key === key);
  return i < 0 ? -1 : Math.floor(i / DAYS_IN_WEEK);
}

// ── Comparisons ──────────────────────────────────────────────────────────────
// `YYYY-MM-DD` is zero-padded and fixed-width, so lexicographic order IS
// chronological order. No Date objects needed, and no timezone can intervene.

export function compareKeys(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function isFuture(key: string, todayKey: string): boolean {
  return compareKeys(key, todayKey) > 0;
}

export function isPast(key: string, todayKey: string): boolean {
  return compareKeys(key, todayKey) < 0;
}

/** Long form for a day heading, e.g. "Tuesday, August 11". */
export function longDateLabel(key: string): string {
  const d = fromKey(key);
  const weekday = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][d.getDay()];
  return `${weekday}, ${MONTH_NAME[d.getMonth()]} ${d.getDate()}`;
}
