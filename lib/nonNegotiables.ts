// ─────────────────────────────────────────────────────────────────────────────
// My Non-Negotiables — pure logic.
//
// The short, deliberate list. Separate from My Standards, but convertible in
// both directions: deciding something ISN'T a non-negotiable is a real outcome
// of the exercise, not a failure of it, so demotion is a first-class operation
// rather than a delete-and-retype.
//
// Nothing here scores, ranks, or evaluates another person. There is no
// "does this date meet my list" function, and there must never be one — the
// user reads their own list and decides.
//
// No React, no Firestore.
// ─────────────────────────────────────────────────────────────────────────────

import {
  NN_TEXT_MAX, NN_WHY_MAX, NN_SOFT_CAP, SAFETY_KEYWORDS,
  type NonNegotiableCategoryId,
} from "../constants/nonNegotiablesContent";
import { mirrorQuestionFor } from "./datingToolkit";
import type { Standard, StandardLevel } from "./datingToolkit";

export type { NonNegotiableCategoryId };

/** The answer to "is this truly a non-negotiable?", recorded but never forced. */
export type ChallengeAnswer = "yes" | "not_sure" | "no";

export type NonNegotiable = {
  id:        string;
  text:      string;
  category?: NonNegotiableCategoryId;
  /** Why it matters to them. Optional, strongly encouraged. */
  why?:      string;
  /** Their own answer to the mirror. */
  mirrorNote?: string;
  /** Manual ordering — the user can reorder the list. */
  order:     number;
  /**
   * §12: the wording as first written, and when. Preserved across edits so a
   * later feature can honestly show "this is what you said, back then" rather
   * than showing today's revision and claiming it's the original.
   */
  originalText:  string;
  establishedAt: string;
  /** Whether they confirmed it under the challenge. */
  challenged?:   ChallengeAnswer;
  createdAt: string;
  updatedAt: string;
};

// ── Creating ─────────────────────────────────────────────────────────────────

export function canSaveNonNegotiable(text?: string | null): boolean {
  return (text ?? "").trim().length > 0;
}

export function createNonNegotiable(
  fields: {
    text: string;
    category?: NonNegotiableCategoryId;
    why?: string;
    challenged?: ChallengeAnswer;
  },
  id: string,
  order: number,
  now: Date = new Date(),
): NonNegotiable | null {
  if (!canSaveNonNegotiable(fields.text)) return null;
  const text = fields.text.trim().slice(0, NN_TEXT_MAX);
  const why  = fields.why?.trim().slice(0, NN_WHY_MAX);
  const iso  = now.toISOString();
  return {
    id, text, order,
    ...(fields.category   ? { category: fields.category }     : {}),
    ...(why               ? { why }                           : {}),
    ...(fields.challenged ? { challenged: fields.challenged } : {}),
    originalText:  text,
    establishedAt: iso,
    createdAt: iso,
    updatedAt: iso,
  };
}

export function withEdits(
  nn: NonNegotiable,
  fields: { text?: string; category?: NonNegotiableCategoryId; why?: string },
  now: Date = new Date(),
): NonNegotiable {
  const next: NonNegotiable = { ...nn, updatedAt: now.toISOString() };

  if (fields.text !== undefined) {
    const clean = fields.text.trim().slice(0, NN_TEXT_MAX);
    if (clean) next.text = clean;      // an empty edit is ignored, not destructive
  }
  // `category: undefined` explicitly clears; omitting the key leaves it alone.
  if ("category" in fields) {
    if (fields.category) next.category = fields.category;
    else delete next.category;
  }
  if (fields.why !== undefined) {
    const clean = fields.why.trim().slice(0, NN_WHY_MAX);
    if (clean) next.why = clean;
    else delete next.why;
  }
  // originalText and establishedAt are deliberately never touched here.
  return next;
}

export function withWhy(nn: NonNegotiable, why: string, now: Date = new Date()): NonNegotiable {
  return withEdits(nn, { why }, now);
}

export function withMirrorNote(nn: NonNegotiable, note: string, now: Date = new Date()): NonNegotiable {
  const clean = note.trim().slice(0, NN_WHY_MAX);
  const next  = { ...nn, updatedAt: now.toISOString() };
  if (clean) next.mirrorNote = clean;
  else delete next.mirrorNote;
  return next;
}

export function withChallengeAnswer(
  nn: NonNegotiable, answer: ChallengeAnswer, now: Date = new Date(),
): NonNegotiable {
  return { ...nn, challenged: answer, updatedAt: now.toISOString() };
}

/** Has the user been asked the "is this truly?" question about this one yet? */
export function needsChallenge(nn: NonNegotiable): boolean {
  return !nn.challenged;
}

export function hasWhy(nn?: NonNegotiable | null): boolean {
  return !!nn?.why?.trim();
}

// ── Ordering ─────────────────────────────────────────────────────────────────

/**
 * Every list function here accepts null/undefined and defaults to empty.
 *
 * This is not paranoia: the provider's cache is restored from AsyncStorage, and
 * a cache written by a build that predates a field simply doesn't have that key.
 * Spreading it (`[...list]`) threw "Cannot convert undefined value to object" and
 * took the whole provider down. Tolerating a missing list is the difference
 * between an empty screen and a crash on launch.
 */
export function sortNonNegotiables(list?: NonNegotiable[] | null): NonNegotiable[] {
  return [...(list ?? [])].sort((a, b) => {
    if (a.order !== b.order) return (a.order ?? 0) - (b.order ?? 0);
    return (a.createdAt ?? "") < (b.createdAt ?? "") ? -1 : 1;
  });
}

export function nextOrder(list?: NonNegotiable[] | null): number {
  const safe = list ?? [];
  return safe.length === 0 ? 0 : Math.max(...safe.map(n => n.order ?? 0)) + 1;
}

/**
 * Move an item up or down. Returns the WHOLE list with orders normalised, so
 * callers persist every changed item rather than guessing which two moved.
 */
export function withMoved(list: NonNegotiable[] | null | undefined, id: string, direction: -1 | 1): NonNegotiable[] {
  const sorted = sortNonNegotiables(list);
  const i = sorted.findIndex(n => n.id === id);
  if (i < 0) return sorted;
  const j = i + direction;
  if (j < 0 || j >= sorted.length) return sorted;      // already at the end
  const next = [...sorted];
  [next[i], next[j]] = [next[j], next[i]];
  return next.map((n, idx) => (n.order === idx ? n : { ...n, order: idx }));
}

export function withoutItem(list: NonNegotiable[] | null | undefined, id: string): NonNegotiable[] {
  return sortNonNegotiables((list ?? []).filter(n => n.id !== id)).map((n, idx) =>
    (n.order === idx ? n : { ...n, order: idx }));
}

// ── Converting to a Standard ─────────────────────────────────────────────────
// "Not sure" and "no" both leave the non-negotiable list, but they are not the
// same thing and don't land in the same place.

export function standardLevelForAnswer(answer: ChallengeAnswer): StandardLevel | null {
  switch (answer) {
    case "no":       return "preference";   // a real answer, not a lesser one
    case "not_sure": return "value";        // parked in My Standards to sit with
    default:         return null;           // "yes" stays a non-negotiable
  }
}

/**
 * Convert to a Standard, carrying the user's own words across. The "why" is
 * folded into the mirror note rather than dropped — it's the reasoning they
 * already did, and losing it would punish them for changing their mind.
 */
export function toStandard(
  nn: NonNegotiable, level: StandardLevel, id: string, now: Date = new Date(),
): Standard {
  return {
    id,
    text:  nn.text,
    level,
    ...(nn.mirrorNote ? { mirrorNote: nn.mirrorNote } : nn.why ? { mirrorNote: nn.why } : {}),
    createdAt: now.toISOString(),
  };
}

// ── The mirror ───────────────────────────────────────────────────────────────
// Shares the keyword lookup used by My Standards, so the same standard phrased
// the same way asks the same question in both places.

export function mirrorQuestionForNonNegotiable(nn: NonNegotiable): string {
  return mirrorQuestionFor(nn?.text ?? "");
}

export function awaitingMirror(list?: NonNegotiable[] | null): NonNegotiable[] {
  return sortNonNegotiables((list ?? []).filter(n => !n.mirrorNote));
}

// ── Safety (§9) ──────────────────────────────────────────────────────────────
// Safety is never scored, never weighed against someone's good qualities, and
// never blocks the user from writing what they want.

export function looksLikeSafetyConcern(text?: string | null): boolean {
  const t = (text ?? "").toLowerCase();
  return SAFETY_KEYWORDS.some(k => t.includes(k));
}

// ── List health ──────────────────────────────────────────────────────────────

export function shouldSuggestIntentional(list?: NonNegotiable[] | null): boolean {
  return (list ?? []).length >= NN_SOFT_CAP;
}

export function countWithoutWhy(list?: NonNegotiable[] | null): number {
  return (list ?? []).filter(n => !hasWhy(n)).length;
}

// ── §12 — what they said, back then ──────────────────────────────────────────
// Data only. No automated relationship judgement or alert is built.

export function wasEdited(nn: NonNegotiable): boolean {
  return !!nn.originalText && nn.text !== nn.originalText;
}

export function establishedOn(nn: NonNegotiable): string {
  return (nn.establishedAt ?? nn.createdAt ?? "").slice(0, 10);   // YYYY-MM-DD
}
