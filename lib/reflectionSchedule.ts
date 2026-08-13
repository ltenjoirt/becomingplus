// ─────────────────────────────────────────────────────────────────────────────
// Weekly Reflection / Monthly Growth Check periods.
//
// Pure period arithmetic — no storage, no React — so it stays testable without
// a React Native environment. Persistence lives in lib/reflectionScheduleStore.
//
// Not to be confused with lib/reflectionTime, which decides when the NIGHTLY
// Reflect Tonight card appears. These are different rhythms: this file answers
// "is this week's reflection still outstanding", that one answers "has the
// user's chosen evening moment arrived today".
// ─────────────────────────────────────────────────────────────────────────────

export type ReflectionPeriods = {
  /** ISO week key of the last completed weekly reflection, e.g. "2026-W32". */
  lastWeeklyKey?:  string;
  /** Month key of the last completed growth check, e.g. "2026-08". */
  lastMonthlyKey?: string;
};

/**
 * ISO-8601 week key.
 *
 * Weeks roll over on MONDAY, and the year belongs to the week's Thursday — so
 * the days either side of New Year land in one key rather than splitting a week
 * in half. Mirrored by `isoWeekKey` in lib/growthAttention.
 */
export function weekKey(d: Date = new Date()): string {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = (t.getUTCDay() + 6) % 7;
  t.setUTCDate(t.getUTCDate() - day + 3);
  const firstThursday = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
  const fDay = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - fDay + 3);
  const week = 1 + Math.round((t.getTime() - firstThursday.getTime()) / (7 * 86_400_000));
  return `${t.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

/** "2026-01". Local month, zero-padded. */
export function monthKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** Due whenever this period's has not been recorded — including for a new user. */
export function isWeeklyDue(p: ReflectionPeriods | null | undefined, now: Date = new Date()): boolean {
  return p?.lastWeeklyKey !== weekKey(now);
}

export function isMonthlyDue(p: ReflectionPeriods | null | undefined, now: Date = new Date()): boolean {
  return p?.lastMonthlyKey !== monthKey(now);
}

/** Records completion. Weekly and monthly are tracked independently. */
export function markWeeklyDone(
  p: ReflectionPeriods | null | undefined, now: Date = new Date(),
): ReflectionPeriods {
  return { ...(p ?? {}), lastWeeklyKey: weekKey(now) };
}

export function markMonthlyDone(
  p: ReflectionPeriods | null | undefined, now: Date = new Date(),
): ReflectionPeriods {
  return { ...(p ?? {}), lastMonthlyKey: monthKey(now) };
}
