import { MissionStatus } from "./model";

// ── Living Your Faith — Phase 5 pure helpers (countdown, messages, reminders) ──
// All pure + deterministic (given a Date/args) so they're testable and behave the
// same on both partners' devices. Nothing here touches Firebase or the OS.
// ──────────────────────────────────────────────────────────────────────────────

export function daysInMonth(year: number, monthOneBased: number): number {
  return new Date(year, monthOneBased, 0).getDate(); // day 0 of next month = last day of this one
}

// Whole days from `now` until the 1st of next month (when the next mission opens).
export function daysUntilNextMission(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.round((next.getTime() - startOfToday.getTime()) / 86_400_000));
}

// Friendly countdown label for the current month's remaining time.
export function nextMissionCountdownLabel(now: Date): string {
  const d = daysUntilNextMission(now);
  if (d <= 1) return "Next month's mission unlocks tomorrow.";
  return `Next month's mission unlocks in ${d} days.`;
}

// A rotating, encouraging completion message (deterministic by seed, e.g. month).
const COMPLETION_MESSAGES = [
  "You just lived out your faith together.",
  "Faith in action — beautifully done, together.",
  "Another step of faith, taken hand in hand.",
  "You turned faith into something real this month.",
  "Love in action. This is what faith looks like.",
];
export function completionMessage(seed: number): string {
  const i = ((Math.trunc(seed) % COMPLETION_MESSAGES.length) + COMPLETION_MESSAGES.length) % COMPLETION_MESSAGES.length;
  return COMPLETION_MESSAGES[i];
}

// ── Encouraging reminders (never guilt-based, never over-notifying) ────────────
// Returns at most one reminder for a given day, with a stable `key` so the caller
// fires each window only once. At most two per month: a gentle mid-month nudge and
// a warm end-of-month nudge. Completed months never remind.
export type MissionReminder = { key: string; title: string; body: string };

export function missionReminder(
  status: MissionStatus, day: number, dim: number, monthKey: string,
): MissionReminder | null {
  if (status === "completed") return null;

  // End-of-month (last 3 days): warm "still time" nudge.
  if (day >= dim - 2) {
    return {
      key: `finish_${monthKey}`,
      title: "Live Your Faith",
      body: "There's still time to complete this month's Live Your Faith mission.",
    };
  }
  // Mid-month (day 14+): a single gentle nudge tailored to progress.
  if (day >= 14) {
    if (status === "not_started") {
      return { key: `start_${monthKey}`, title: "Monthly Mission", body: "This month's mission is ready whenever you are." };
    }
    return { key: `progress_${monthKey}`, title: "Monthly Mission", body: "You started this month's mission together. Add your reflection when you're finished." };
  }
  return null;
}
