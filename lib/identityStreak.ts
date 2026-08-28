/**
 * The Identity Streak — how many days in a row the whole flow was completed.
 *
 * ── Derived, never stored ───────────────────────────────────────────────────
 *
 * There is no streak counter anywhere. The number is computed from the day
 * records that already exist — `todayFlow/{localDate}` documents whose step
 * reached "complete" — and that single decision satisfies most of the rules for
 * free:
 *
 *   • Persists across restarts, sign-outs and updates, because the records do.
 *   • Cannot count a day twice: the records are keyed BY local date, so a
 *     second completion on the same day writes to the same key.
 *   • Reopening or repeating the day changes nothing, for the same reason.
 *
 * A stored counter would have to be defended against every one of those
 * separately, and would drift the first time a write failed.
 *
 * ── Timezones ───────────────────────────────────────────────────────────────
 *
 * Keys are local calendar dates ("2026-08-27"), not instants. All arithmetic
 * below treats them as calendar dates and never converts through a timezone, so
 * flying between zones cannot award a day twice or silently skip one. A person
 * who crosses the date line gets whatever their device calls today — which is
 * the honest answer, and the same one the rest of the app uses.
 */

/** A local date key, YYYY-MM-DD. */
export type DayKey = string;

export type StreakSummary = {
  /** Days in an unbroken run ending today, or ending yesterday if today is
   *  not finished yet — an unfinished today does not break a live streak. */
  current: number;
  /** The longest run ever recorded. Never decreases. */
  longest: number;
  /** True once today's own flow is complete. */
  completedToday: boolean;
  /** Seven days ending today, oldest first. */
  week: WeekDay[];
};

export type WeekDay = {
  date: DayKey;
  /** Single letter for the column header, in the device's locale. */
  label: string;
  completed: boolean;
  isToday: boolean;
};

/** Calendar-date arithmetic, deliberately free of timezone conversion. */
function toParts(key: DayKey): [number, number, number] {
  const [y, m, d] = key.split("-").map(Number);
  return [y, m, d];
}

/** Days between two calendar dates. Uses UTC only as a stable counting frame —
 *  no local time is involved, so DST cannot shift the result. */
export function daysBetween(a: DayKey, b: DayKey): number {
  const [ay, am, ad] = toParts(a);
  const [by, bm, bd] = toParts(b);
  const ms = Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad);
  return Math.round(ms / 86_400_000);
}

/** The calendar day `offset` days from `key`. */
export function shiftDay(key: DayKey, offset: number): DayKey {
  const [y, m, d] = toParts(key);
  const t = new Date(Date.UTC(y, m - 1, d + offset));
  return [
    t.getUTCFullYear(),
    String(t.getUTCMonth() + 1).padStart(2, "0"),
    String(t.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

/** The longest run of consecutive calendar days in a set. */
function longestRun(sorted: DayKey[]): number {
  let best = 0, run = 0;
  for (let i = 0; i < sorted.length; i++) {
    run = i > 0 && daysBetween(sorted[i - 1], sorted[i]) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}

const WEEKDAY = ["S", "M", "T", "W", "T", "F", "S"];

function weekdayLabel(key: DayKey): string {
  const [y, m, d] = toParts(key);
  return WEEKDAY[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] ?? "";
}

/**
 * Build the summary from the dates whose flow was completed.
 *
 * @param completedDates Local date keys, in any order, duplicates tolerated.
 * @param today The device's local date key.
 */
export function summariseStreak(completedDates: readonly DayKey[], today: DayKey): StreakSummary {
  // Deduplicated on the way in, so a day recorded twice can never count twice.
  const done = new Set(completedDates.filter(Boolean));
  const sorted = [...done].sort();

  const completedToday = done.has(today);

  // Count back from today when it is done, and from yesterday when it is not —
  // a streak is not broken until a day is actually MISSED, and today is still
  // in progress until midnight.
  let anchor: DayKey | null = null;
  if (completedToday) anchor = today;
  else if (done.has(shiftDay(today, -1))) anchor = shiftDay(today, -1);

  let current = 0;
  if (anchor) {
    let cursor = anchor;
    while (done.has(cursor)) {
      current += 1;
      cursor = shiftDay(cursor, -1);
    }
  }

  const week: WeekDay[] = [];
  for (let i = 6; i >= 0; i--) {
    const date = shiftDay(today, -i);
    week.push({ date, label: weekdayLabel(date), completed: done.has(date), isToday: i === 0 });
  }

  return {
    current,
    // The longest can never be less than what is running right now.
    longest: Math.max(longestRun(sorted), current),
    completedToday,
    week,
  };
}

/**
 * The encouraging line under the number.
 *
 * Motivational, never competitive: it reports what the person has done and
 * says nothing about anyone else, and there is no target being chased.
 */
export function streakMessage(summary: StreakSummary, identity?: string | null): string {
  const word = identity?.trim();
  const n = summary.current;

  if (n === 0) {
    return word
      ? `Complete today's flow to start your streak as ${word}.`
      : "Complete today's flow to start your streak.";
  }
  if (n === 1) {
    return summary.completedToday
      ? "You've chosen who you're becoming today. That's day one."
      : "You've chosen who you're becoming. Finish today to make it two.";
  }
  const days = `${n} day${n === 1 ? "" : "s"} straight`;
  return `You've chosen who you're becoming for ${days}.`;
}
