import type { TodayState } from "./todayFlow";

/**
 * Whether today's reminder question is still owed, and how to record the answer.
 *
 * ── Why this is shared rather than inlined ──────────────────────────────────
 *
 * Three places complete a day record: the live flow in app/today.tsx, the
 * reflection editor in app/daily-recap.tsx, and the development harness. Only
 * the first should ever ask about reminders — daily-recap edits a day that has
 * already passed, and scheduling a reminder for a finished day is meaningless.
 *
 * Putting the rule here means the three cannot drift into three different
 * answers, and the date check is what keeps the editor out of it rather than a
 * convention someone has to remember.
 */

/**
 * The steps at which the Foundation has been built and the summary is shown.
 *
 * ── Why this is not simply "complete" ───────────────────────────────────────
 *
 * `complete` means the EVENING REFLECTION has been submitted, which is a
 * different event from finishing the Foundation. Gating the prompt on it had
 * two consequences, one visible and one worse:
 *
 *   • A day sitting at `living` — Foundation built, reflection not yet written
 *     — rendered the summary and then nothing at all, because the surrounding
 *     ternary matched none of its branches. The page ended after the verse.
 *   • Reminders are meant to run THROUGH the day, and Phase 2 schedules the
 *     first two to three hours out and the second at 7pm. Offering the question
 *     only after an evening reflection means there is usually no daylight left
 *     to schedule into, and the "too late" path would fire on most days. The
 *     feature would have been technically correct and practically useless.
 *
 * So the question is offered whenever the summary is: from the moment the
 * Foundation is built, through the reflection, and after it. The other three
 * conditions are unchanged.
 */
const SUMMARY_STEPS = ["living", "reflect_review", "reflect_write", "complete"];

/**
 * True when the "Carry it with you" prompt should be shown.
 *
 * All four conditions matter:
 *   • the Foundation has been built — the prompt is its last step
 *   • it is TODAY — a past day cannot be reminded about
 *   • the question has not already been answered
 *   • there is an identity to be reminded of
 */
export function needsReminderChoice(
  state: TodayState | null | undefined,
  todayKey: string,
): boolean {
  if (!state) return false;
  if (!SUMMARY_STEPS.includes(state.step)) return false;
  if (state.date !== todayKey) return false;
  if (state.reminderChoice) return false;
  return !!state.identity?.trim();
}

/** Record the answer on the day's own record. Pure; the caller persists it. */
export function withReminderChoice(
  state: TodayState,
  choice: "reminded" | "declined",
): TodayState {
  return { ...state, reminderChoice: choice };
}

/** True once the question has been answered, either way. */
export function reminderChoiceAnswered(state: TodayState | null | undefined): boolean {
  return !!state?.reminderChoice;
}

/**
 * Why the prompt is or is not being shown.
 *
 * The render condition has four parts, and on a device a silent false is
 * indistinguishable from the feature not being installed. This names the
 * failing one so a log line answers the question outright.
 */
export type ReminderChoiceReason =
  | "show"
  | "no-record" | "foundation-not-built" | "not-today" | "already-answered" | "no-identity";

export function reminderChoiceReason(
  state: TodayState | null | undefined,
  todayKey: string,
): ReminderChoiceReason {
  if (!state) return "no-record";
  if (!SUMMARY_STEPS.includes(state.step)) return "foundation-not-built";
  if (state.date !== todayKey) return "not-today";
  if (state.reminderChoice) return "already-answered";
  if (!state.identity?.trim()) return "no-identity";
  return "show";
}
