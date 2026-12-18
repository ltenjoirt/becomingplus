// ─────────────────────────────────────────────────────────────────────────────
// Today — the morning flow's state machine.
//
//   BECOME → RECEIVE → CARRY → LIVE → (living)
//
// Pure and dependency-free. No React, no Firestore, no clock of its own — every
// function that needs "now" takes it as an argument, so the whole thing is
// testable and can never drift from the app clock.
//
// ── The daily reset is not an operation ──────────────────────────────────────
//
// State is keyed by the LOCAL date. A new day simply has no state yet, so
// `hydrate` returns a fresh day and yesterday's document is left exactly where
// it is. Nothing is ever deleted, and there is no scheduled job, no midnight
// timer, and no "reset" code path that could fire at the wrong moment.
//
// ── `living` is a destination, not a completion ──────────────────────────────
//
// After GO LIVE IT the flow does not restart and does not congratulate. It
// collapses to a quiet summary and stays there for the rest of the day. The
// product rule is that five minutes here is the whole of the app's claim on the
// day, so the terminal state is deliberately uneventful.
// ─────────────────────────────────────────────────────────────────────────────

import type { BecomingAreaId } from "../constants/becomingAreas";

/**
 * The whole day, as one machine.
 *
 *   morning:  become → receive → carry → live
 *   daytime:  living                        ← the quiet state, all day
 *   evening:  reflect_review → reflect_write → complete
 *
 * `living` is not a waiting room between two flows — it IS the day. The evening
 * steps are entered by choice, from a CTA, and never by a timer.
 */
export type TodayStep =
  | "become" | "receive" | "carry" | "live"
  | "living"
  | "reflect_review" | "reflect_write" | "complete";

/**
 * The four guided MORNING steps, in order — what the progress dots count.
 *
 *   BECOME   who do you need to be today
 *   RECEIVE  the Scripture for that
 *   CARRY    one truth from it, held all day
 *   LIVE     one action that practices it
 *
 * The user decides WHO first, and everything after is given to them for that
 * decision. This replaced RECEIVE → CHOOSE → BECOME → LIVE; `carry` is the step
 * `choose` became, and legacy records naming it are migrated on read (see
 * `migrateFlow`).
 */
export const STEP_ORDER: TodayStep[] = ["become", "receive", "carry", "live"];
export const TOTAL_STEPS = STEP_ORDER.length;

/** The flow shape a record was written under. Bumped when the ORDER changes. */
export const FLOW_VERSION = 2;

/** Step names that no longer exist, and what they became. */
export const LEGACY_STEPS: Record<string, TodayStep> = { choose: "carry" };

/** The evening steps. Not counted by the dots; entered from `living`. */
export const REFLECT_STEPS: TodayStep[] = ["reflect_review", "reflect_write"];

// ─────────────────────────────────────────────────────────────────────────────
// The Foundation's own slides.
//
// STEP_ORDER above is the flow's four COMMITTING steps — what the day record is
// built from. These are the pages of the Foundation itself, which is one
// experience the user swipes through rather than four things they complete.
//
//   SCRIPTURE   the passage                         God's word
//   DEVOTIONAL  what it means for the chosen identity what it means
//   SPEAK LIFE  the affirmation, to say not to read   what they declare
//   CARRY       the takeaway to hold all day          what they remember
//   LIVE        the one thing to do today             what they do
//   REFLECT     the one question, that evening        what they consider
//
// Six steps, each adding something the previous one did not. The stored keys
// for CARRY and LIVE are "tip" and "practice" — see below.
//
// ── Why the stored keys are not the labels ───────────────────────────────────
//
// "tip" and "practice" are what the day record and the content bundles call
// these two, and thousands of stored days use those names. The DISPLAYED labels
// became CARRY and ACTION; renaming the keys would orphan every one of those
// records for a word. The step is CARRY, the key is `tip` — the same trade the
// `truth` field makes above.
//
// SPEAK_LIFE was added after those records were written, so any day begun
// before it exists simply has no memory of it — see `resumeFoundationSlide`,
// which resolves an absent or unknown marker to the beginning rather than to
// nothing.
// ─────────────────────────────────────────────────────────────────────────────

export type FoundationSlideKey =
  | "scripture" | "devotional" | "speak_life" | "tip" | "practice" | "reflect";

/**
 * The whole Foundation, in order — including the step that happens at night.
 *
 * REFLECT is the sixth. It is not a slide of the morning feed: the flow's own
 * rule is that a reflection written before the day happened is not a
 * reflection, so it is entered in the evening from its own screen. It IS a step
 * of the Foundation, though, so it is counted here, shown in the progress dots
 * and recorded on the day like every other one.
 */
export const FOUNDATION_SLIDE_ORDER: FoundationSlideKey[] =
  ["scripture", "devotional", "speak_life", "tip", "practice", "reflect"];

/** The five the morning feed actually renders. REFLECT comes back at night. */
export const FOUNDATION_MORNING_SLIDES: FoundationSlideKey[] =
  FOUNDATION_SLIDE_ORDER.filter(k => k !== "reflect");

/** What each step is called on screen. */
export const FOUNDATION_STEP_LABELS: Record<FoundationSlideKey, string> = {
  scripture:  "SCRIPTURE",
  devotional: "DEVOTIONAL",
  speak_life: "SPEAK LIFE",
  tip:        "CARRY",
  practice:   "LIVE",
  reflect:    "REFLECT",
};

/** Where a slide sits in the flow, or -1 for a key this build does not know. */
export function foundationSlideIndex(key: string | null | undefined): number {
  return FOUNDATION_SLIDE_ORDER.indexOf(key as FoundationSlideKey);
}

/**
 * Record how far through the Foundation the user has read.
 *
 * MONOTONIC. Swiping back to re-read the Scripture does not un-progress the
 * day: this is a high-water mark, so closing the app on slide four and
 * reopening it never lands earlier than slide four. An unknown key — a record
 * from a build with slides this one does not have — is ignored rather than
 * stored, so a downgrade cannot write a marker nothing can resolve.
 */
export function withFoundationSlide(
  state: TodayState,
  key: string,
): TodayState {
  const next = foundationSlideIndex(key);
  if (next < 0) return state;
  if (foundationSlideIndex(state.foundationSlide) >= next) return state;
  return { ...state, foundationSlide: FOUNDATION_SLIDE_ORDER[next] };
}

/**
 * Which slide to reopen on, as an index into the slides actually available.
 *
 * `available` is what the day genuinely has content for — the feed drops a
 * slide it has nothing to show for rather than presenting a blank page — so
 * this resolves against that list rather than against the canonical order.
 *
 * Every unresolvable case lands on 0, which is the state the app had before any
 * of this was stored. That is the rule that keeps an older record from trapping
 * anyone: a day begun before SPEAK LIFE existed has no marker, opens at the
 * beginning, and can be swiped through normally.
 */
export function resumeFoundationSlide(
  state: Pick<TodayState, "foundationSlide">,
  available: readonly string[],
): number {
  // REFLECT is not in the morning feed, so a day marked as having reached it
  // reopens on the last slide that IS — the feed is finished either way.
  if (state.foundationSlide === "reflect") return Math.max(0, available.length - 1);
  const marker = state.foundationSlide;
  if (!marker) return 0;

  const exact = available.indexOf(marker);
  if (exact >= 0) return exact;

  // The marked slide is not on offer today — the identity has no content for
  // it, or the build dropped it. Fall back to the last available slide BEFORE
  // it, so progress is respected without pointing at a page that is not there.
  const wanted = foundationSlideIndex(marker);
  if (wanted < 0) return 0;
  let best = 0;
  available.forEach((key, i) => {
    const at = foundationSlideIndex(key);
    if (at >= 0 && at <= wanted) best = i;
  });
  return best;
}

export type TodayState = {
  /** Local YYYY-MM-DD. This is the reset mechanism. */
  date: string;
  step: TodayStep;

  /**
   * Which flow SHAPE this record was written under. Absent on every record
   * written before BECOME moved to the front; `migrateFlow` stamps it.
   */
  flowVersion?: number;

  /** What was received, snapshot so the summary can't change under the user. */
  scriptureId?: string;
  scriptureRef?: string;
  /**
   * The BECOME identity the Scripture was chosen for.
   *
   * RECEIVE now answers "what does God have for the person I said I need to be
   * today", so the two are one decision. Keeping this is what lets the verse be
   * re-chosen if — and only if — the user goes back and changes that answer.
   */
  scriptureIdentity?: string;

  /**
   * CARRY — the one truth held from today's Scripture.
   *
   * Given, not chosen: derived from the identity and the verse (see
   * lib/carryTruths). `truthIdentity` records which BECOME answer it was drawn
   * for, so a change before the day is finished can invalidate it.
   *
   * PERSISTED AS `truth`, deliberately. The step was called CHOOSE when this
   * field was written and thousands of archived days use the name; renaming it
   * would orphan every one of them for a word. The step is CARRY, the field is
   * `truth`, and `withCarryTruth` is how new code says so.
   */
  truth?: string;
  truthIdentity?: string;

  /** BECOME — the kind of person they said they need to be today. */
  identity?: string;

  /**
   * How far through the Foundation's slides the user has read.
   *
   * A high-water mark, not a cursor — see `withFoundationSlide`. Absent on
   * every record written before the Foundation tracked this, which resolves to
   * the first slide.
   */
  foundationSlide?: FoundationSlideKey;

  /**
   * Whether today's "Carry it with you" question has been answered.
   *
   * Absent means it has not been asked yet, which is why closing the app
   * between finishing the reflection and answering does not lose the day: the
   * completion is already saved, and the prompt is simply offered again.
   *
   * Stored on the day record rather than in app state so it is per-day by
   * construction — a new day has no value here, so yesterday's answer cannot
   * suppress today's question.
   */
  reminderChoice?: "reminded" | "declined";

  /**
   * LIVE — the one concrete action, from `constants/becomingActions.ts`.
   *
   * This is the app's ONLY daily action. One Step used to run a parallel
   * library and completion system; it was removed rather than maintained
   * alongside this one.
   */
  actionId?: string;
  actionArea?: BecomingAreaId;
  /**
   * The BECOME identity the action was drawn for.
   *
   * LIVE practices who the user said they need to be, so the two are one
   * decision recorded in two fields. Keeping this is what lets the action be
   * redrawn if — and only if — they go back and change their answer.
   */
  actionIdentity?: string;

  startedAt?: string;
  /** When GO LIVE IT was pressed. Presence of this means the flow is finished. */
  livedAt?: string;

  /**
   * Whether the Becoming Action was done. Only ever set from the quiet state —
   * the pre-LIVE summary is read-only by design, because marking things done
   * before the day has happened is a checklist, not a decision.
   *
   * This is the seam REFLECT (B3) will read. Nothing scores it.
   */
  actionCompleted?: boolean;
  actionCompletedAt?: string;

  /**
   * The evening reflection. Written once, at the end of the day, ALONGSIDE the
   * morning's fields — never over them. A Becoming+ day is one record:
   * scripture → truth → identity → action → completion → reflection.
   */
  reflection?: DayReflection;

  /**
   * Written ONLY by the development menu's history seeder.
   *
   * It exists so "Clear Seeded History" can delete exactly what it created and
   * nothing else — without it, clearing test data would have to guess, and
   * guessing wrong means deleting a real day of someone's life. Absent on every
   * genuine record, and nothing in the app reads it outside the Dev Menu.
   */
  devSeeded?: boolean;
};

/** Screen 1's answer. The one required part of an evening reflection. */
export type DidLiveIt = "yes" | "mostly" | "not_really";

/**
 * The one question Reflection asks.
 *
 * The IDS are unchanged from the first version of this feature — every stored
 * reflection uses them, so relabelling is a wording change and not a migration.
 * The words moved from a verdict ("Yes / Mostly / Not really") to an account of
 * the day, which is what the step is actually for.
 */
export const DID_LIVE_IT_OPTIONS: { id: DidLiveIt; label: string }[] = [
  { id: "yes",        label: "I lived it" },
  { id: "mostly",     label: "I tried" },
  { id: "not_really", label: "I missed it" },
];

export const DID_LIVE_IT_LABEL: Record<DidLiveIt, string> =
  Object.fromEntries(DID_LIVE_IT_OPTIONS.map(o => [o.id, o.label])) as Record<DidLiveIt, string>;

/**
 * The evening reflection, stored on the day's own record.
 *
 * There is no separate reflection collection: this hangs off the same
 * `todayFlow/{date}` document as the formation, which is why a completed
 * reflection shows up when that date is opened in the calendar archive.
 *
 * The last three fields are LEGACY — the gratitude-shaped questions this flow
 * replaced. They are kept because records written before the change still carry
 * them and the archive has to keep rendering those days truthfully.
 */
export type DayReflection = {
  didLiveItAnswer?: DidLiveIt;
  didLiveItNotes?: string;
  memorableMoment?: string;
  carryIntoTomorrow?: string;
  /** True once FINISH REFLECTION was pressed, as opposed to partly answered. */
  reflectionCompleted?: boolean;
  completedAt: string;

  /** @deprecated pre-evening-reflection records only. */
  grateful?: string;
  /** @deprecated pre-evening-reflection records only. */
  better?: string;
  /** @deprecated pre-evening-reflection records only. */
  sawGod?: string;
};

export type EveningAnswers = {
  didLiveItAnswer?: DidLiveIt;
  didLiveItNotes?: string;
  memorableMoment?: string;
  carryIntoTomorrow?: string;
};

/** The reflection can only be finished once its one required answer exists. */
export function canFinishReflection(a: EveningAnswers): boolean {
  return !!a.didLiveItAnswer;
}

// ─────────────────────────────────────────────────────────────────────────────
// The evening questions, in one place.
//
// The questions are asked on three screens, read back on the summary before
// saving, and read back again in the archive months later. All three must show
// the SAME wording, so it is written once here rather than three times in JSX —
// otherwise a past reflection would slowly stop matching the question it was an
// answer to.
//
// Requirements are unchanged: one required answer, three optional ones.
// ─────────────────────────────────────────────────────────────────────────────

export type EveningPromptId = keyof EveningAnswers;

export const EVENING_PROMPTS: {
  id: EveningPromptId;
  question: string;
  /** Only the first is required — see `canFinishReflection`. */
  required?: boolean;
  /**
   * False for prompts the app no longer ASKS but still has to READ.
   *
   * Reflection is one screen now: how the day went, and one optional note.
   * The other two questions belong to reflections already written, and the
   * archive must keep rendering them under the wording they were answered
   * against — so they stay here, unasked.
   */
  asked?: boolean;
}[] = [
  { id: "didLiveItAnswer",   question: "How did you live this today?", required: true, asked: true },
  // Retired, and left where it was: an old record renders in the order it was
  // written rather than being reshuffled by a change made after the fact.
  { id: "didLiveItNotes",    question: "Why?", asked: false },
  { id: "memorableMoment",   question: "What do you want to remember from today?", asked: true },
  { id: "carryIntoTomorrow", question: "What do you want to carry into tomorrow?", asked: false },
];

/** The prompts Reflection actually puts on screen, in order. */
export const ASKED_PROMPTS = EVENING_PROMPTS.filter(p => p.asked);

export type ReflectionRow = {
  id: EveningPromptId;
  question: string;
  /** EXACTLY what the user entered. Never rewritten, shortened or improved. */
  answer: string;
  answered: boolean;
  /** False for a retired prompt — present only because an old record answered it. */
  asked: boolean;
};

/**
 * The reflection as question-and-answer rows.
 *
 * Used by the summary screen before saving and by the archive afterwards, so a
 * day reads the same way tonight and next year. It only ever COPIES what is
 * there — the one transformation is turning the multiple-choice id into the
 * label the user actually tapped, because "mostly" is what they chose and
 * `"mostly"` is only how it is stored.
 */
export function reflectionSummaryRows(
  answers: EveningAnswers | DayReflection | null | undefined,
): ReflectionRow[] {
  if (!answers) return [];
  return EVENING_PROMPTS.map(p => {
    const raw = p.id === "didLiveItAnswer"
      ? (answers.didLiveItAnswer ? DID_LIVE_IT_LABEL[answers.didLiveItAnswer] : "")
      : ((answers as EveningAnswers)[p.id] as string | undefined) ?? "";
    return {
      id: p.id, question: p.question, answer: raw,
      answered: raw.trim().length > 0, asked: !!p.asked,
    };
  });
}

// ── Copy ─────────────────────────────────────────────────────────────────────

/**
 * The three reflection questions. Approximately sixty seconds, all on one
 * screen, none of them required.
 *
 * `faithOnly` gates the third: asking "where did you see God today?" of someone
 * who said they don't want faith content would be a failure of the preference
 * they already expressed. The other two are good questions for anyone.
 */
export type ReflectionFieldId = "grateful" | "better" | "sawGod";

export const REFLECTION_QUESTIONS: {
  id: ReflectionFieldId; question: string; placeholder: string; faithOnly?: boolean;
}[] = [
  { id: "grateful", question: "What are you grateful for today?",
    placeholder: "One thing is enough" },
  { id: "better",   question: "Where can you grow?",
    placeholder: "No need to be hard on yourself" },
  { id: "sawGod",   question: "Where did you see God today?",
    placeholder: "A moment, a person, a small thing", faithOnly: true },
];

/** The questions to actually ask, honouring the user's faith preference. */
export function reflectionQuestions(faithEnabled: boolean) {
  return REFLECTION_QUESTIONS.filter(q => faithEnabled || !q.faithOnly);
}

/** Keep answers short. Reflection is sixty seconds, not a journal. */
export const REFLECTION_MAX_LENGTH = 280;

export function freshDay(date: string, now: Date = new Date()): TodayState {
  return { date, step: STEP_ORDER[0], startedAt: now.toISOString(), flowVersion: FLOW_VERSION };
}

/**
 * Bring a record written under the OLD order into the new one.
 *
 * Only today's record can be affected — yesterday's is never hydrated, and
 * History reads recorded VALUES (scripture, truth, identity, action) rather
 * than the pointer, so archived days keep rendering exactly as they did.
 *
 * The pointer cannot simply be renamed: under the old order `become` meant
 * "third, after receive and choose", and under the new one it means "first". So
 * for a pre-v2 record the step is re-derived from what the user has actually
 * finished — which is the only trustworthy source anyway. Nothing is deleted
 * and no answer is moved.
 */
export function migrateFlow(state: TodayState): TodayState {
  if (state.flowVersion === FLOW_VERSION) return state;

  const step = LEGACY_STEPS[state.step] ?? state.step;
  // Outside the morning flow (living, reflect_*, complete) the pointer means
  // the same thing in both versions and is left alone.
  if (!STEP_ORDER.includes(step)) {
    return { ...state, step, flowVersion: FLOW_VERSION };
  }
  return { ...state, step: resumeStepFor(state), flowVersion: FLOW_VERSION };
}

/** The first morning step this record has not yet produced its answer for. */
export function resumeStepFor(state: TodayState): TodayStep {
  if (!state.identity)     return "become";
  if (!state.scriptureRef) return "receive";
  if (!state.truth)        return "carry";
  return "live";
}

/** True when stored state belongs to a day that has already ended. */
export function isStale(state: TodayState | null | undefined, todayKey: string): boolean {
  return !state || state.date !== todayKey;
}

/**
 * The state to render right now.
 *
 * Yesterday's state is never mutated or migrated — it is simply not today's, so
 * a fresh day is returned instead. That is the whole reset.
 */
export function hydrate(
  stored: TodayState | null | undefined,
  todayKey: string,
  now: Date = new Date(),
): TodayState {
  return isStale(stored, todayKey) ? freshDay(todayKey, now) : migrateFlow(stored!);
}

export function stepIndex(step: TodayStep): number {
  const i = STEP_ORDER.indexOf(step);
  return i === -1 ? TOTAL_STEPS : i;      // `living` sits past the last step
}

/**
 * The step after this one, within the MORNING flow.
 *
 * `live` → `living` and then it stops. The evening steps are deliberately not
 * reachable from here: reflection is entered by choice, via `startReflection`,
 * not by falling off the end of the morning.
 */
export function nextStep(step: TodayStep): TodayStep {
  const i = STEP_ORDER.indexOf(step);
  if (i === -1) return step;
  return STEP_ORDER[i + 1] ?? "living";
}

/** True while the user is still in the guided morning flow (the dots show). */
export function inMorningFlow(state: TodayState): boolean {
  return STEP_ORDER.includes(state.step);
}

/** Advance one step. Never goes backwards and never past `living`. */
export function advance(state: TodayState, now: Date = new Date()): TodayState {
  const step = nextStep(state.step);
  return step === "living" ? withLived(state, now) : { ...state, step };
}

/**
 * Record what was received. Called once, when RECEIVE is completed.
 *
 * `identity` is the BECOME answer it was chosen for. Passing it is what makes a
 * later change to that answer detectable; omitting it records the verse with no
 * identity attached, which is what a pre-identity record looks like.
 */
export function withScripture(
  state: TodayState,
  id: string,
  reference: string,
  identity?: string,
): TodayState {
  return {
    ...state,
    scriptureId: id,
    scriptureRef: reference,
    scriptureIdentity: identity?.trim() || undefined,
  };
}

/**
 * True when the received Scripture still belongs to the recorded identity.
 *
 * A finished day always fits: once GO LIVE IT is pressed the Foundation is a
 * record of what happened, and nothing may rewrite the verse it was built on.
 * Records written before RECEIVE knew about identity carry no
 * `scriptureIdentity`, and are also left exactly as they are.
 */
export function scriptureFitsIdentity(state: TodayState): boolean {
  if (!state.scriptureId) return false;
  if (state.livedAt) return true;
  if (state.scriptureIdentity === undefined) return true;
  return state.scriptureIdentity === (state.identity?.trim() || undefined);
}

/**
 * The Scripture ids received recently, newest day first.
 *
 * Read straight off the day records — the same documents the flow already
 * writes — so the no-repeat rule needs no store of its own and survives a
 * reinstall exactly as far as the user's history does.
 *
 * TODAY is excluded deliberately. Today's own verse must never be an input to
 * choosing today's verse, and once it has been received the saved id is what
 * every surface reads anyway.
 */
export function recentScriptureIds(
  days: readonly TodayState[],
  todayKey: string,
  window = 30,
): string[] {
  return days
    .filter(d => !!d.scriptureId && d.date < todayKey)
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, window)
    .map(d => d.scriptureId!);
}

/**
 * Record the truth carried at CARRY.
 *
 * `identity` is the BECOME answer the truth was drawn for. The truth is derived
 * from the identity and the Scripture, so a changed identity has to invalidate
 * it exactly as it invalidates the verse — otherwise the day would carry a
 * sentence about a person the user no longer said they needed to be.
 */
export function withCarryTruth(
  state: TodayState,
  truth: string,
  identity?: string,
): TodayState {
  const t = truth.trim();
  if (!t) return state;
  return { ...state, truth: t, truthIdentity: identity?.trim() || undefined };
}

/**
 * True when the carried truth still belongs to the recorded identity.
 *
 * A finished day always fits — once GO LIVE IT is pressed the Foundation is a
 * record of what happened. Truths written before CARRY knew about identity
 * carry no `truthIdentity` and are left exactly as they are.
 */
export function carryFitsIdentity(state: TodayState): boolean {
  if (!state.truth) return false;
  if (state.livedAt) return true;
  if (state.truthIdentity === undefined) return true;
  return state.truthIdentity === (state.identity?.trim() || undefined);
}

/** @deprecated The CHOOSE-era name. Same field, same behaviour. */
export const withTruth = withCarryTruth;

/** Record the identity chosen at BECOME. */
export function withIdentity(state: TodayState, identity: string): TodayState {
  const t = identity.trim();
  return t ? { ...state, identity: t } : state;
}

/**
 * Record the action given today.
 *
 * Deliberately sticky: once an action is set it is NOT replaced, so re-opening
 * LIVE shows the same action rather than rerolling until the user likes one.
 * One action a day is the product rule.
 *
 * The ONE exception is a changed identity. LIVE exists to practice what BECOME
 * decided, so going back and choosing Humble instead of Patient has to change
 * the action too — otherwise the step would be teaching a different person than
 * the one the user said they needed to be. That is not a reroll: the answer it
 * depends on genuinely changed.
 */
export function withAction(
  state: TodayState,
  id: string,
  area: BecomingAreaId,
  identity?: string,
): TodayState {
  const drawnFor = identity?.trim() || undefined;
  if (state.actionId && state.actionIdentity === drawnFor) return state;
  return { ...state, actionId: id, actionArea: area, actionIdentity: drawnFor };
}

/** True when today's action was drawn for the identity currently recorded. */
export function actionFitsIdentity(state: TodayState): boolean {
  if (!state.actionId) return false;
  // A finished day is history and is never redrawn.
  if (state.livedAt) return true;
  return state.actionIdentity === (state.identity?.trim() || undefined);
}

export function withLived(state: TodayState, now: Date = new Date()): TodayState {
  return { ...state, step: "living", livedAt: state.livedAt ?? now.toISOString() };
}

/** True once the user has gone to live it — the quiet summary state. */
export function isLiving(state: TodayState): boolean {
  return state.step === "living";
}

// My 3 is no longer part of the daily loop — CARRY now records the truth the
// user will carry. `/my-three` and its data are untouched and still reachable
// from Journey's APPLY step and the Becoming Statement; it simply isn't a step
// in Today any more, so the old `syncedWithMyThree` reconciliation is gone.

/** Everything needed to render the summary, or null while still in progress. */
export function summaryReady(state: TodayState): boolean {
  return !!state.scriptureRef && !!state.truth && !!state.identity && !!state.actionId;
}

// ── Completion, after the day has been lived ─────────────────────────────────
//
// Deliberately unavailable until the quiet state. Before GO LIVE IT the summary
// is something you read, not something you tick — the point of that screen is
// "here is what matters today", and a checkbox would turn it into a task list
// before the day has even started.
//
// Nothing here counts, scores, streaks, or rewards. It records one fact so
// REFLECT has something true to show in the evening.

/**
 * Where completion can be recorded: the quiet state, and the reflection review.
 *
 * NOT during the morning flow — the pre-LIVE summary says what matters today,
 * and a checkbox there would make it a task list before the day has happened.
 * NOT after `complete` — the day is closed.
 */
export const MARKABLE_STEPS: TodayStep[] = ["living", "reflect_review"];

export function canMarkComplete(state: TodayState): boolean {
  return MARKABLE_STEPS.includes(state.step);
}

/**
 * Mark the Becoming Action done, or undo it.
 *
 * A no-op before the quiet state, so no caller can accidentally offer it early.
 * Undoing clears the timestamp rather than keeping a stale one.
 */
export function withActionDone(
  state: TodayState,
  done: boolean,
  now: Date = new Date(),
): TodayState {
  if (!canMarkComplete(state)) return state;
  if (!done) {
    const { actionCompleted, actionCompletedAt, ...rest } = state;
    return rest;
  }
  return { ...state, actionCompleted: true, actionCompletedAt: now.toISOString() };
}

export function isActionDone(state: TodayState): boolean {
  return state.actionCompleted === true;
}

// ── REFLECT ──────────────────────────────────────────────────────────────────
//
// Three steps, entered by choice from the quiet state:
//
//   reflect_review → reflect_write → complete
//
// Nothing here scores the day. There is no percentage, no grade, no rating and
// no streak, and there is deliberately no function that could compute one — the
// review step exists so the user can SEE how they lived against what they
// intended, which is a different thing from being marked on it.

/** Whether the "Reflect on today" CTA should be offered. */
export function canReflect(state: TodayState): boolean {
  return state.step === "living";
}

/**
 * Enter reflection from the Today card.
 *
 * Two doors, because there are two situations:
 *   • A finished Foundation → the REVIEW first, so the day is recalled before
 *     it is judged.
 *   • No Foundation → straight to the questions. There is no truth, identity or
 *     action to recap, and showing empty rows would be inventing a day.
 *
 * Never moves a day that is already finished.
 */
export function enterReflection(state: TodayState): TodayState {
  if (state.step === "complete" || state.step === "reflect_write") return state;
  return isDayComplete(state) || state.step === "living"
    ? { ...state, step: "reflect_review" }
    : { ...state, step: "reflect_write" };
}

/**
 * Re-open a reflection that has already been written.
 *
 * Used by the archive's Edit control. Distinct from `enterReflection`, which
 * refuses once the day is closed — this is the deliberate act of changing an
 * answer, and it lands straight on the questions with the old ones loaded.
 */
export function reopenReflection(state: TodayState): TodayState {
  return { ...state, step: "reflect_write" };
}

/** Enter reflection. Only ever from the quiet state, and only by choice. */
export function startReflection(state: TodayState): TodayState {
  return canReflect(state) ? { ...state, step: "reflect_review" } : state;
}

/** Review → write. */
export function toReflectionQuestions(state: TodayState): TodayState {
  return state.step === "reflect_review" ? { ...state, step: "reflect_write" } : state;
}

/** Step back from the questions to the review, if the user wants another look. */
export function backToReview(state: TodayState): TodayState {
  return state.step === "reflect_write" ? { ...state, step: "reflect_review" } : state;
}

/**
 * Save the reflection and close the day.
 *
 * Answers are trimmed and empty ones are OMITTED rather than stored as "".
 * A blank field means the user had nothing to say, which is a fine answer at
 * 10pm — none of the three is required, and the day still completes.
 *
 * The morning's fields are spread through untouched. This only ever ADDS.
 */
/**
 * Save the evening reflection onto today's record and close the day.
 *
 * Trims and drops empties rather than storing blank strings, so the archive can
 * tell "left blank" from "answered with nothing" — and Firestore never receives
 * an undefined.
 */
export function withEveningReflection(
  state: TodayState,
  answers: EveningAnswers,
  now: Date = new Date(),
): TodayState {
  const reflection: DayReflection = {
    completedAt: now.toISOString(),
    reflectionCompleted: true,
  };
  if (answers.didLiveItAnswer) reflection.didLiveItAnswer = answers.didLiveItAnswer;
  for (const key of ["didLiveItNotes", "memorableMoment", "carryIntoTomorrow"] as const) {
    const v = answers[key]?.trim();
    if (v) reflection[key] = v.slice(0, REFLECTION_MAX_LENGTH);
  }

  // The reflection answer IS the record of whether the action was practiced —
  // "I lived it" and "I tried" both mean they engaged with it, "I missed it"
  // means they did not. Asking a second time with a checkbox was the same
  // question twice, so the toggle is gone and this writes the field instead.
  const practiced = answers.didLiveItAnswer === "yes" || answers.didLiveItAnswer === "mostly";
  const done = practiced
    ? { actionCompleted: true, actionCompletedAt: now.toISOString() }
    : { actionCompleted: false, actionCompletedAt: undefined };

  // REFLECT is the Foundation's sixth step, so finishing it advances the same
  // marker the other five move. That is what makes the progress dots able to
  // show a completed Foundation rather than one stuck at five of six.
  const reflected = withFoundationSlide({ ...state, ...done, step: "complete", reflection }, "reflect");
  return reflected;
}

/** @deprecated The gratitude-shaped reflection. Kept for records already written. */
export function withReflection(
  state: TodayState,
  answers: Partial<Record<ReflectionFieldId, string>>,
  now: Date = new Date(),
): TodayState {
  const reflection: DayReflection = { completedAt: now.toISOString() };
  for (const key of ["grateful", "better", "sawGod"] as ReflectionFieldId[]) {
    const v = answers[key]?.trim();
    if (v) reflection[key] = v.slice(0, REFLECTION_MAX_LENGTH);
  }
  return { ...state, step: "complete", reflection };
}

/** True once the evening reflection has been finished. */
export function isDayComplete(state: TodayState): boolean {
  return state.step === "complete";
}

/**
 * The MORNING flow is finished: identity chosen, Scripture received, truth
 * carried, action committed to. `livedAt` is written by exactly that step.
 *
 * ── This, not isDayComplete, is what the streak counts ──────────────────────
 *
 * The two used to be the same thing, because reflection was the last step of
 * one long flow. Reflection is now its own end-of-day experience, and tying the
 * streak to it meant a day someone genuinely lived was erased at midnight
 * because they fell asleep before writing about it. The streak records that you
 * showed up and practised; whether you also reflected is tracked separately and
 * shown separately.
 *
 * `livedAt` rather than `step`, deliberately: the pointer moves on afterwards
 * (living → reflect_review → complete), so a step check would have to list
 * every later state and would silently miss a new one.
 */
export function isFlowComplete(state: TodayState): boolean {
  if (state.livedAt) return true;
  // A record that reached any step AFTER live is evidence the flow was
  // finished, whatever its fields look like. Without this, an older or
  // repaired record with a missing `livedAt` would silently drop out of a
  // streak it had already earned — and a streak that quietly loses days is
  // worse than one that is slightly generous about how it reads history.
  return state.step === "living" || state.step === "reflect_review"
      || state.step === "reflect_write" || state.step === "complete";
}

/**
 * The evening reflection was finished — FINISH REFLECTION pressed, not merely
 * a field typed into. Never a condition of the streak; only ever an addition
 * to it.
 */
export function isReflectionComplete(state: TodayState): boolean {
  return state.reflection?.reflectionCompleted === true;
}

/** True when the user wrote something, as opposed to simply closing the day. */
export function hasWrittenReflection(state: TodayState): boolean {
  const r = state.reflection;
  return !!r && !!(r.grateful || r.better || r.sawGod);
}

// ─────────────────────────────────────────────────────────────────────────────
// Home's four formation rows.
//
// Derived from the SAME `TodayState` the flow itself runs on — Home holds no
// state of its own, stores nothing, and cannot drift from the screen. Completing
// a step in Today updates its Home row because they read the same record.
// ─────────────────────────────────────────────────────────────────────────────

export type FormationRow = {
  step:  TodayStep;          // "become" | "receive" | "carry" | "live"
  label: string;             // RECEIVE
  title: string;             // Today's Scripture
  /** What the user chose, once they have. Undefined until then. */
  value?: string;
  done:    boolean;
  /** The step the user is on right now — at most one row is current. */
  current: boolean;
  /** False for steps ahead of the user; tapping one can't skip the sequence. */
  reachable: boolean;
};

export const FORMATION_TITLES: Record<string, { label: string; title: string }> = {
  become:  { label: "BECOME",  title: "Who you're becoming today" },
  // Not "Today's Proverb": Scripture can now come from outside Proverbs when
  // the day's chapter has nothing that speaks to the chosen identity.
  receive: { label: "RECEIVE", title: "Today's Scripture" },
  carry:   { label: "CARRY",   title: "Carry today's truth" },
  live:    { label: "LIVE",    title: "Live it out" },
};

/**
 * The four rows, in order.
 *
 * `done` is driven by the field each step actually writes, not by how far the
 * pointer has moved — so a row only claims completion when the thing it stands
 * for genuinely exists.
 *
 * @param scriptureFallback today's reference, for the RECEIVE preview before
 *                          the user has opened the flow.
 * @param actionText        resolved from the action id by the caller, which
 *                          owns the action library.
 */
export function formationRows(
  state: TodayState,
  scriptureFallback?: string,
  actionText?: string,
): FormationRow[] {
  const at = stepIndex(state.step);
  const rows: { step: TodayStep; done: boolean; value?: string }[] = [
    { step: "become",  done: !!state.identity,     value: state.identity },
    { step: "receive", done: !!state.scriptureRef, value: state.scriptureRef ?? scriptureFallback },
    { step: "carry",   done: !!state.truth,        value: state.truth },
    { step: "live",    done: !!state.livedAt,      value: actionText },
  ];
  return rows.map(r => ({
    ...r,
    ...FORMATION_TITLES[r.step],
    current: state.step === r.step,
    // At or behind the pointer. Never ahead — the sequence can't be skipped.
    reachable: stepIndex(r.step) <= at,
  }));
}

/** How many of the four are done. For the week strip's progress ring only. */
export function formationDoneCount(state: TodayState): number {
  return formationRows(state).filter(r => r.done).length;
}

/**
 * Resolve a requested step from a deep link.
 *
 * Returns the requested step only when the user has already reached it,
 * otherwise wherever they actually are. Home can therefore link every row
 * without any of them becoming a way to skip ahead.
 */
export function resumeAt(state: TodayState, requested?: string | null): TodayStep {
  if (!requested) return state.step;
  const wanted = STEP_ORDER.find(s => s === requested);
  if (!wanted) return state.step;
  return stepIndex(wanted) <= stepIndex(state.step) ? wanted : state.step;
}

// ─────────────────────────────────────────────────────────────────────────────
// Home's SINGLE formation card.
//
// BECOME → RECEIVE → CARRY → LIVE is one experience, not four Home tasks, so
// Home shows one card standing for the whole flow. `formationRows()` is kept —
// it still describes the four steps and is used inside the flow — but Home
// derives its one card from this instead.
//
// Both read the same `TodayState`. Home still owns no state of its own.
// ─────────────────────────────────────────────────────────────────────────────

// ── Formation vs Foundation ──────────────────────────────────────────────────
// FORMATION is the PROCESS — BECOME → RECEIVE → CARRY → LIVE. It keeps its
// name everywhere: the steps, this module, the Grow library's teaching on it.
// FOUNDATION is what that process leaves behind for a given day, which is what
// the Home card and the history recap are showing. Only the noun for the RESULT
// changed; nothing about the process did.

export type FormationStatus = "not_started" | "in_progress" | "complete";

export type FormationSummary = {
  status: FormationStatus;
  /** Eyebrow: RECEIVE / CONTINUE / TODAY. */
  label:  string;
  title:  string;
  detail: string;
  /** 0–4. Shown as "2 of 4" only while in progress. */
  doneCount: number;
  total: number;
};

/**
 * The one card.
 *
 * ── Completion is earned, never assumed ─────────────────────────────────────
 *
 * `complete` requires ALL FOUR steps to have produced what they stand for —
 * scripture received, a truth chosen, an identity chosen, and GO LIVE IT
 * pressed. Viewing RECEIVE does not complete the card, and neither does
 * reaching the last step without finishing it.
 *
 * ── Not started vs in progress ──────────────────────────────────────────────
 *
 * Opening the flow and backing out without finishing RECEIVE leaves nothing
 * recorded, so the card correctly reads as not started. The moment any step has
 * actually produced something, it becomes CONTINUE.
 */
export function formationSummary(
  state: TodayState,
  scriptureFallback?: string,
): FormationSummary {
  const doneCount = formationDoneCount(state);
  const total     = STEP_ORDER.length;

  if (doneCount >= total) {
    return {
      status: "complete", label: "TODAY", title: "Today's Foundation",
      detail: "You know what matters today.", doneCount, total,
    };
  }

  if (doneCount > 0) {
    return {
      status: "in_progress", label: "CONTINUE", title: "Today's Foundation",
      detail: "Continue where you left off.", doneCount, total,
    };
  }

  return {
    status: "not_started", label: "BECOME", title: "Today's Foundation",
    detail: "Start with who you need to be today.", doneCount, total,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Two-way paging within the morning flow.
//
// `furthestStep` (owned by TodayState) and `visibleStep` (local to a visit) are
// different things. Forward paging is bounded by the first; backward paging is
// bounded only by the start. Conflating them is what makes reverse paging
// impossible, so the rules live here where they can be tested.
// ─────────────────────────────────────────────────────────────────────────────

/** Can the user page BACK from this visible index? Only the start blocks it. */
export function canPageBack(visibleIdx: number): boolean {
  return visibleIdx > 0;
}

/** Can they page FORWARD? Only as far as they have legitimately unlocked. */
export function canPageForward(visibleIdx: number, furthestIdx: number): boolean {
  return visibleIdx < furthestIdx;
}

/**
 * Apply a swipe. Returns the next VISIBLE index — never a state change.
 *
 * `direction` is -1 for a rightward swipe (back) and +1 for leftward (forward).
 * Forward is clamped to `furthestIdx`; back is clamped to 0.
 */
export function pagedIndex(
  visibleIdx: number, furthestIdx: number, direction: -1 | 1,
): number {
  if (direction === 1) return canPageForward(visibleIdx, furthestIdx) ? visibleIdx + 1 : visibleIdx;
  return canPageBack(visibleIdx) ? visibleIdx - 1 : visibleIdx;
}
