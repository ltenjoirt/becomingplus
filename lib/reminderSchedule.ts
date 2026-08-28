/**
 * When today's identity reminders fire.
 *
 * Pure: it takes the current time and returns the instants to schedule, so
 * every edge in the spec — too late for two, too late for any, a preferred
 * time that has already passed — is decidable without a device.
 *
 * All arithmetic is on a local Date. The reminders belong to the day the person
 * is actually living, so the device's own clock is the right authority; nothing
 * here converts through UTC or a fixed offset.
 */

/** Nothing is scheduled at or after this hour. */
export const LATEST_HOUR = 21;          // 9pm
/** The evening reminder, when there is room for one. */
export const EVENING_HOUR = 19;         // 7pm
/** How long after finishing the flow the first reminder lands. */
export const FIRST_GAP_MIN_HOURS = 2;
export const FIRST_GAP_MAX_HOURS = 3;
/** A reminder must be at least this far out to be worth scheduling. */
const MIN_LEAD_MINUTES = 10;

export type ReminderPlanInput = {
  /** Local time the flow was completed. */
  now: Date;
  /** How many the user wants: 1, 2 or 3. */
  count?: 1 | 2 | 3;
  /** Preferred hours, when the user has set them in Settings. */
  preferredHours?: readonly number[];
};

export type PlannedReminder = { at: Date; slot: "first" | "evening" | "extra" };

function at(now: Date, hour: number, minute = 0): Date {
  const d = new Date(now);
  d.setHours(hour, minute, 0, 0);
  return d;
}

function isSameLocalDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear()
      && a.getMonth() === b.getMonth()
      && a.getDate() === b.getDate();
}

function isUsable(candidate: Date, now: Date): boolean {
  // Same calendar day, checked FIRST. Completing at 22:00 puts "two and a half
  // hours from now" at 00:30 tomorrow, whose hour is 0 — which slips past an
  // hour-only cutoff and schedules a reminder for a day that has not started.
  if (!isSameLocalDay(candidate, now)) return false;
  if (candidate.getHours() >= LATEST_HOUR) return false;          // never at or after 9pm
  const leadMs = candidate.getTime() - now.getTime();
  return leadMs >= MIN_LEAD_MINUTES * 60_000;                     // never in the past
}

/**
 * The times to schedule today.
 *
 * Returns an empty list when it is too late for anything, which is a valid
 * outcome rather than an error — after 9pm the honest answer is that today has
 * no room left for a reminder.
 */
export function planReminders(input: ReminderPlanInput): PlannedReminder[] {
  const { now } = input;
  const count = input.count ?? 2;

  // A user-set schedule replaces the defaults entirely; the same two rules
  // still apply to it, because they are about the day rather than the setting.
  if (input.preferredHours?.length) {
    return input.preferredHours
      .slice()
      .sort((a, b) => a - b)
      .map((h) => ({ at: at(now, h), slot: "extra" as const }))
      .filter((r) => isUsable(r.at, now))
      .slice(0, count);
  }

  const out: PlannedReminder[] = [];

  // First: two and a half hours out — the midpoint of the 2–3 hour window, so
  // it is not so soon that it repeats the screen they just closed.
  const firstHours = (FIRST_GAP_MIN_HOURS + FIRST_GAP_MAX_HOURS) / 2;
  const first = new Date(now.getTime() + firstHours * 3_600_000);
  first.setSeconds(0, 0);
  if (isUsable(first, now)) out.push({ at: first, slot: "first" });

  // Evening: 7pm, unless that has passed or is too close to the first one.
  const evening = at(now, EVENING_HOUR);
  const clashes = out.some((r) => Math.abs(r.at.getTime() - evening.getTime()) < 45 * 60_000);
  if (isUsable(evening, now) && !clashes) out.push({ at: evening, slot: "evening" });

  // A third, only when asked for and only if it fits between the other two.
  if (count >= 3) {
    const mid = new Date(now.getTime() + 5 * 3_600_000);
    mid.setSeconds(0, 0);
    const near = out.some((r) => Math.abs(r.at.getTime() - mid.getTime()) < 45 * 60_000);
    if (isUsable(mid, now) && !near) out.push({ at: mid, slot: "extra" });
  }

  return out
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, count);
}

/** True when today has no room left for any reminder. */
export function isTooLateForReminders(now: Date): boolean {
  return planReminders({ now }).length === 0;
}
