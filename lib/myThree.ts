// ─────────────────────────────────────────────────────────────────────────────
// My 3 — pure logic.
//
// One idea: three priorities a day, chosen by the user, followed through.
// Deliberately NOT a task manager — no due times, subtasks, categories,
// projects, or assignees, and no way to add a fourth. The limit is the feature.
//
// No React, no storage, no Firestore here, so the day rules and carry-forward
// behaviour can be tested directly.
//
// Nothing in My 3 involves a second person: no shared tasks, no assignees, no
// partner completion.
// ─────────────────────────────────────────────────────────────────────────────

import { localDateKey } from "./dailyCycle";

/** Exactly three. Not configurable — the constraint is the point. */
export const PRIORITY_COUNT = 3;
/** Long enough for a real intention, short enough to stay a priority. */
export const PRIORITY_MAX_LENGTH = 120;
export const REFLECTION_MAX_LENGTH = 200;

export type PriorityItem = {
  id:           string;
  text:         string;
  completed:    boolean;
  /** ISO timestamp of completion; cleared when undone. */
  completedAt?: string;
  /**
   * Reserved: a priority may later be linked to a larger goal ("Transfer $25"
   * under "Save $1,000"). My 3 works entirely without it and nothing reads it
   * yet — the Goals system is not built here.
   */
  goalId?:      string;
};

/** Why yesterday's three weren't finished. The user's own words are not required. */
export type CarryReason =
  | "ran_out_of_time" | "priorities_changed" | "got_distracted"
  | "underestimated" | "unexpected" | "not_disciplined" | "other";

export const CARRY_REASONS: { id: CarryReason; label: string }[] = [
  { id: "ran_out_of_time",   label: "I ran out of time" },
  { id: "priorities_changed", label: "My priorities changed" },
  { id: "got_distracted",    label: "I got distracted" },
  { id: "underestimated",    label: "I underestimated the task" },
  { id: "unexpected",        label: "Something unexpected happened" },
  { id: "not_disciplined",   label: "I wasn't disciplined" },
  { id: "other",             label: "Other" },
];

export type CarryForwardData = {
  /** Set once the user has reviewed this day, so they aren't asked twice. */
  reviewed:      boolean;
  reason?:       CarryReason;
  /** Ids the user chose to bring forward. The rest were let go. */
  carriedIds?:   string[];
};

export type DayPriorities = {
  /** Local date key, YYYY-MM-DD. Also the document id. */
  date:            string;
  items:           PriorityItem[];
  createdAt:       string;
  completedCount:  number;
  /** True once the user taps Finish Today — not merely when 3/3 is reached. */
  dayCompleted:    boolean;
  reflection?:     string;
  carryForwardData?: CarryForwardData;
};

// ── Day keys ─────────────────────────────────────────────────────────────────
// Routed through lib/dailyCycle so My 3 rolls over at exactly the same local
// moment as every other daily feature (and shifts together under the dev clock).

export function dayKey(d?: Date): string {
  return localDateKey(d);
}

export function previousDayKey(d: Date = new Date()): string {
  const prev = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
  return localDateKey(prev);
}

// ── Building a day ───────────────────────────────────────────────────────────

export function makeItem(text: string, index: number, seed = ""): PriorityItem {
  return {
    id: `p${index}_${seed || Math.random().toString(36).slice(2, 8)}`,
    text: text.trim().slice(0, PRIORITY_MAX_LENGTH),
    completed: false,
  };
}

/** All three must be filled — a partial day is never saved. */
export function canSetDay(texts: string[]): boolean {
  return texts.length === PRIORITY_COUNT && texts.every(t => t.trim().length > 0);
}

export function createDay(texts: string[], date: string, now: Date = new Date()): DayPriorities | null {
  if (!canSetDay(texts)) return null;
  return {
    date,
    items: texts.map((t, i) => makeItem(t, i + 1)),
    createdAt: now.toISOString(),
    completedCount: 0,
    dayCompleted: false,
  };
}

// ── Progress ─────────────────────────────────────────────────────────────────

export function completedCount(day: DayPriorities | null): number {
  return day?.items.filter(i => i.completed).length ?? 0;
}

export function progressLabel(day: DayPriorities | null): string {
  return `${completedCount(day)}/${PRIORITY_COUNT}`;
}

export function allComplete(day: DayPriorities | null): boolean {
  return !!day && day.items.length === PRIORITY_COUNT && day.items.every(i => i.completed);
}

export function hasSetToday(day: DayPriorities | null): boolean {
  return !!day && day.items.length === PRIORITY_COUNT;
}

// ── Toggling ─────────────────────────────────────────────────────────────────
// Completion is reversible: an accidental tap must never be permanent.

export function withToggled(day: DayPriorities, id: string, now: Date = new Date()): DayPriorities {
  const items = day.items.map(i => {
    if (i.id !== id) return i;
    return i.completed
      ? { ...i, completed: false, completedAt: undefined }
      : { ...i, completed: true, completedAt: now.toISOString() };
  });
  return { ...day, items, completedCount: items.filter(i => i.completed).length };
}

/**
 * Editing a COMPLETED item is refused rather than silently rewriting what was
 * finished — otherwise history would claim the user completed something they
 * never wrote. The UI asks them to uncomplete it first.
 */
export function canEditItem(day: DayPriorities, id: string): boolean {
  return !day.items.find(i => i.id === id)?.completed;
}

export function withEditedText(day: DayPriorities, id: string, text: string): DayPriorities {
  if (!canEditItem(day, id)) return day;
  const clean = text.trim().slice(0, PRIORITY_MAX_LENGTH);
  if (!clean) return day;
  return { ...day, items: day.items.map(i => (i.id === id ? { ...i, text: clean } : i)) };
}

// ── Finishing ────────────────────────────────────────────────────────────────
// Finishing is an explicit act, separate from reaching 3/3, so a user can close
// out a 2/3 day honestly rather than being stuck.

export function withDayFinished(
  day: DayPriorities,
  reflection?: string,
): DayPriorities {
  const clean = reflection?.trim().slice(0, REFLECTION_MAX_LENGTH);
  return {
    ...day,
    dayCompleted: true,
    completedCount: completedCount(day),
    ...(clean ? { reflection: clean } : {}),
  };
}

// ── Carry forward ────────────────────────────────────────────────────────────

export function unfinishedItems(day: DayPriorities | null): PriorityItem[] {
  return day?.items.filter(i => !i.completed) ?? [];
}

/**
 * Should we ask about yesterday? Only when it had unfinished priorities AND the
 * user hasn't already reviewed it. A perfect day is never interrogated, and a
 * missed day is never punished — the question is "what got in the way?", asked
 * once.
 */
export function needsYesterdayReview(yesterday: DayPriorities | null): boolean {
  if (!yesterday) return false;
  if (yesterday.carryForwardData?.reviewed) return false;
  return unfinishedItems(yesterday).length > 0;
}

export function withReviewed(
  day: DayPriorities,
  reason: CarryReason | undefined,
  carriedIds: string[],
): DayPriorities {
  return { ...day, carryForwardData: { reviewed: true, reason, carriedIds } };
}

/**
 * The texts a carried-forward priority contributes to today's inputs.
 *
 * These only PREFILL the fields. The user still has to press Set My 3, so
 * carrying something forward never silently consumes one of today's three.
 */
export function carriedTexts(yesterday: DayPriorities | null, carriedIds: string[]): string[] {
  if (!yesterday) return [];
  return yesterday.items.filter(i => carriedIds.includes(i.id)).map(i => i.text);
}

/** Prefill for today's three inputs: carried items first, then blanks. */
export function prefillFrom(carried: string[]): string[] {
  const out = carried.slice(0, PRIORITY_COUNT);
  while (out.length < PRIORITY_COUNT) out.push("");
  return out;
}

// ── History ──────────────────────────────────────────────────────────────────
// Enough for a future "August 9 — 3/3" list under Me. No dashboard is built.

export type DaySummary = { date: string; completed: number; total: number };

export function summarize(day: DayPriorities): DaySummary {
  return { date: day.date, completed: completedCount(day), total: PRIORITY_COUNT };
}

export function summarizeAll(days: DayPriorities[]): DaySummary[] {
  return [...days]
    .sort((a, b) => (a.date < b.date ? 1 : -1))   // newest first
    .map(summarize);
}
