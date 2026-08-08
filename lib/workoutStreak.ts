// ─────────────────────────────────────────────────────────────────────────────
// Workout Streak — shared calendar math (single source of truth).
//
// A Workout Streak challenge asks each partner to complete at least one verified
// workout on CONSECUTIVE LOCAL CALENDAR DAYS. The winner is the first to reach
// `targetDays` in a row. All day math here is in the device's LOCAL timezone and
// keyed by the local calendar date ("YYYY-MM-DD") — never "24 hours since the
// last workout" and never UTC — so a workout at 11pm and one at 6am the next
// morning correctly count as two consecutive days.
//
// Used by BOTH context/ChallengesContext.tsx (the authoritative submit/complete
// transaction) and app/fitness-challenge.tsx (display), so the two never diverge.
// ─────────────────────────────────────────────────────────────────────────────

export const MIN_STREAK_DAYS = 2;
export const MAX_STREAK_DAYS = 30;

// One participant's streak state (keyed by invite code on challenge.streakProgress).
export type StreakSlot = {
  currentStreak:     number;        // consecutive-day count as of lastCompletedDate
  lastCompletedDate: string | null; // local "YYYY-MM-DD" of the most recent counted day
  completedDates:    string[];      // every local day that counted (dedup, for same-day guard)
};

export const EMPTY_SLOT: StreakSlot = { currentStreak: 0, lastCompletedDate: null, completedDates: [] };

// Local calendar day key "YYYY-MM-DD" in the device's own timezone.
export function localDayKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// Whole-day difference between two local day keys (toKey - fromKey), DST-safe
// (built from local midnights, rounded). Positive when toKey is later.
export function dayDiff(fromKey: string, toKey: string): number {
  const [fy, fm, fd] = fromKey.split("-").map(Number);
  const [ty, tm, td] = toKey.split("-").map(Number);
  const from = new Date(fy, fm - 1, fd).getTime();
  const to   = new Date(ty, tm - 1, td).getTime();
  return Math.round((to - from) / 86_400_000);
}

// True when todayKey is the calendar day immediately after prevKey.
export function isNextDay(prevKey: string, todayKey: string): boolean {
  return dayDiff(prevKey, todayKey) === 1;
}

// The streak as it stands for DISPLAY given today's date — honest about a break:
//   • completed today                → currentStreak
//   • last completed yesterday       → currentStreak (alive; can extend today)
//   • last completed 2+ days ago     → 0 (broken; the next workout starts a new streak)
export function effectiveStreak(slot: StreakSlot | undefined, todayKey: string = localDayKey()): number {
  if (!slot || !slot.lastCompletedDate) return 0;
  const diff = dayDiff(slot.lastCompletedDate, todayKey);
  if (diff <= 0) return slot.currentStreak;   // today (0) or clock skew (<0)
  if (diff === 1) return slot.currentStreak;  // yesterday — streak still alive
  return 0;                                   // a full day was missed — reset
}

// Whether a counted workout already exists for todayKey (same-day guard).
export function completedToday(slot: StreakSlot | undefined, todayKey: string = localDayKey()): boolean {
  return !!slot?.completedDates?.includes(todayKey);
}

// Compute the next slot after a NEW counted day (caller must have already ruled
// out a same-day duplicate). Consecutive with the last day → extend; otherwise a
// missed day reset it → start a fresh streak at 1.
export function advanceSlot(slot: StreakSlot | undefined, todayKey: string = localDayKey()): StreakSlot {
  const prev = slot ?? EMPTY_SLOT;
  const consecutive = prev.lastCompletedDate ? isNextDay(prev.lastCompletedDate, todayKey) : false;
  const currentStreak = consecutive ? prev.currentStreak + 1 : 1;
  const completedDates = [...(prev.completedDates ?? []), todayKey].slice(-90); // cap history
  return { currentStreak, lastCompletedDate: todayKey, completedDates };
}
