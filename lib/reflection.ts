import type { TodayState, DayReflection, DidLiveIt } from "./todayFlow";
import { isFlowComplete, isReflectionComplete } from "./todayFlow";
import { reflectionTimeOrDefault, type ReflectionTime } from "./reflectionTime";
import { reflectQuestionFor } from "../constants/identityReflections";

// ─────────────────────────────────────────────────────────────────────────────
// The evening reflection.
//
// A separate end-of-day experience, connected to the identity chosen that
// morning. It is deliberately NOT part of Receive → Carry → Live: that flow is
// something you do in the morning and finish; this is something you come back
// to, and joining them meant the day could not be closed until the evening.
//
// ── What it does not decide ─────────────────────────────────────────────────
//
// The streak. lib/todayFlow's isFlowComplete owns that, and it reads `livedAt`
// — so a missed reflection cannot erase a day that was genuinely lived. This
// module only says whether the reflection itself is available, started, or
// finished.
//
// ── Where it is stored ──────────────────────────────────────────────────────
//
// On the day's own record, under `reflection`. There is no separate collection:
// the reflection belongs to the day it is about, so opening that date in the
// archive brings it with it, and the existing local-then-sync path carries it
// for guests and signed-in users alike with nothing extra to migrate.
// ─────────────────────────────────────────────────────────────────────────────

/** The three prompts, in the order they are asked. */
export const REFLECT_PROMPTS = [
  {
    id: "didLiveIt" as const,
    question: "Did you live the way you said you would?",
    placeholder: "However it went — honestly",
  },
  {
    id: "memorableMoment" as const,
    question: "What stood out today?",
    placeholder: "A moment, a person, a small thing",
  },
  {
    id: "carryIntoTomorrow" as const,
    question: "What do you want to carry into tomorrow?",
    placeholder: "One thing is enough",
  },
] as const;

export type ReflectPromptId = (typeof REFLECT_PROMPTS)[number]["id"];

/**
 * The three prompts, with the first one written for the day's identity.
 *
 * REFLECT is the Foundation's sixth step, and the spec for it is one meaningful
 * personal question about the identity and the day. The generic wording — "Did
 * you live the way you said you would?" — is fair and identical for every
 * identity, which is exactly what makes it forgettable.
 *
 * Only the WORDING varies. `didLiveIt` remains the stored answer id, so every
 * reflection already written stays readable under the question it answered.
 */
export function reflectPromptsFor(identity?: string | null) {
  return REFLECT_PROMPTS.map((p, i) =>
    i === 0 ? { ...p, question: reflectQuestionFor(identity) } : p);
}

/** Short on purpose. A reflection is a minute, not a journal entry. */
export const REFLECT_MAX_LENGTH = 280;

/** What the entry point on Home should say and do. */
export type ReflectionAvailability =
  /** The morning flow is not finished, so there is nothing to reflect on yet. */
  | { state: "not-yet"; reason: "flow-incomplete" }
  /** Finished, but the chosen reflection time has not arrived. */
  | { state: "waiting"; label: string }
  /** Open now. */
  | { state: "ready"; label: string }
  /** Already written. Reopening edits it. */
  | { state: "done"; label: string };

export const REFLECT_COPY = {
  title:      "Reflect on today",
  waiting:    "Come back tonight",
  ready:      "Reflect on today",
  done:       "Reflection complete.",
  reopen:     "Edit today's reflection",
  cta:        "COMPLETE REFLECTION",
  identity:   (word: string) => `Today I practiced: ${word}`,
  /** The reminder, at the time chosen in Settings. */
  reminder:   "Take a moment to reflect on who you practiced becoming today.",
} as const;

/**
 * Whether tonight's reflection is open yet.
 *
 * `minutesNow` is minutes since local midnight, passed in rather than read, so
 * this stays pure and a test can sit at any hour without touching the clock.
 */
export function reflectionAvailability(o: {
  state: TodayState | null;
  reflectionTime?: ReflectionTime | null;
  minutesNow: number;
}): ReflectionAvailability {
  const s = o.state;
  if (!s || !isFlowComplete(s)) return { state: "not-yet", reason: "flow-incomplete" };
  if (isReflectionComplete(s))  return { state: "done", label: REFLECT_COPY.done };

  const { hour, minute } = reflectionTimeOrDefault(o.reflectionTime ?? undefined);
  const due = hour * 60 + minute;
  // Before the chosen time it is offered but not pressed — the point of
  // choosing an hour is that the app waits until it.
  return o.minutesNow >= due
    ? { state: "ready",   label: REFLECT_COPY.ready }
    : { state: "waiting", label: REFLECT_COPY.waiting };
}

/** Minutes since local midnight, for `reflectionAvailability`. */
export function minutesOfDay(d: Date): number {
  return d.getHours() * 60 + d.getMinutes();
}

export type ReflectionDraft = {
  didLiveItAnswer?: DidLiveIt;
  didLiveItNotes?: string;
  memorableMoment?: string;
  carryIntoTomorrow?: string;
};

/** Today's saved reflection as an editable draft, so reopening resumes it. */
export function draftFrom(state: TodayState | null): ReflectionDraft {
  const r = state?.reflection;
  return {
    didLiveItAnswer:   r?.didLiveItAnswer,
    didLiveItNotes:    r?.didLiveItNotes ?? "",
    memorableMoment:   r?.memorableMoment ?? "",
    carryIntoTomorrow: r?.carryIntoTomorrow ?? "",
  };
}

/** The one required answer — the rest may be left blank. */
export function canSubmit(draft: ReflectionDraft): boolean {
  return !!draft.didLiveItAnswer;
}

/**
 * Write the draft onto the day's record.
 *
 * The step is left exactly where it was. Reflection is no longer the flow's
 * last step, so completing it must not move a pointer the morning flow owns —
 * and `livedAt`, which the streak reads, is never touched here.
 */
export function withReflection(
  state: TodayState,
  draft: ReflectionDraft,
  now: Date,
): TodayState {
  const reflection: DayReflection = {
    ...state.reflection,
    didLiveItAnswer:   draft.didLiveItAnswer,
    didLiveItNotes:    draft.didLiveItNotes?.trim() || undefined,
    memorableMoment:   draft.memorableMoment?.trim() || undefined,
    carryIntoTomorrow: draft.carryIntoTomorrow?.trim() || undefined,
    reflectionCompleted: true,
    completedAt: state.reflection?.completedAt ?? now.toISOString(),
  };
  return { ...state, reflection };
}

/** Past days that have a finished reflection, newest first. */
export function reflectionHistory(days: readonly TodayState[]): TodayState[] {
  return days.filter(isReflectionComplete).sort((a, b) => b.date.localeCompare(a.date));
}
