// ─────────────────────────────────────────────────────────────────────────────
// Scripture plans — which passages a given day is allowed to draw from.
//
// The Foundation's Scripture is chosen in two moves, and this file owns the
// FIRST one:
//
//   1. the calendar decides the eligible pool     ← here
//   2. the user's growth areas decide which of those they receive
//      (lib/proverbOfTheDay)
//
// ── Why a plan, when there is only one ───────────────────────────────────────
//
// Proverbs is the only enabled source today, and the rule is fixed: the chapter
// is the local day of the month, 1st → Proverbs 1, 31st → Proverbs 31, restart
// at the top of each month. That rule is the product and nothing here weakens
// it.
//
// But "which passages are eligible today" is exactly the question a second book
// or a reading plan would answer differently, so it is one function behind one
// interface rather than a date calculation scattered through the engine. Adding
// a plan later is `setScripturePlan(...)`; nothing downstream of this file knows
// which book it is looking at.
//
// Same shape as `lib/bibleTextSource` — an interface, one implementation, and a
// setter — so there is one idiom for "swap the Scripture layer" in the app.
// ─────────────────────────────────────────────────────────────────────────────

import {
  chapterOf, PROVERBS_CHAPTER_COUNT, type ProverbPassage,
} from "../constants/proverbs";

/**
 * A passage, whatever book it comes from.
 *
 * `ProverbPassage` is only Proverbs-flavoured in its NAME — reference, verse,
 * themes and per-translation text are book-neutral, and the chapter grouping is
 * the plan's business rather than the passage's. The alias marks the intent so
 * a second book does not need a second passage type.
 */
export type ScripturePassage = ProverbPassage;

export type EligibleScripture = {
  planId:  string;
  book:    string;
  chapter: number;
  /** Everything today may draw from, before any personalisation. */
  passages: ScripturePassage[];
};

export interface ScripturePlan {
  id:   string;
  book: string;
  /** The pool for a local date key (YYYY-MM-DD). Never reads a clock itself. */
  eligibleFor(dateKey: string): EligibleScripture;
}

/**
 * The day of the month from a local date key.
 *
 * The KEY is the input rather than a Date, because the key is already the app's
 * definition of "which day is it locally" — re-deriving it from a timestamp is
 * how a verse ends up changing at 11pm for someone in the wrong timezone.
 */
export function dayOfMonthFrom(dateKey: string): number {
  const day = Number((dateKey ?? "").split("-")[2]);
  if (!Number.isFinite(day)) return 1;
  return Math.min(Math.max(Math.trunc(day), 1), PROVERBS_CHAPTER_COUNT);
}

/**
 * The only enabled plan: Proverbs, chapter = local day of the month.
 *
 * Proverbs has exactly 31 chapters, which is the reason this works at all. A
 * chapter always has at least one curated passage — a test enforces it — so the
 * pool is never empty and no date can fall through to another book.
 */
export const proverbsDayOfMonth: ScripturePlan = {
  id:   "proverbs_day_of_month",
  book: "Proverbs",
  eligibleFor(dateKey) {
    const chapter = dayOfMonthFrom(dateKey);
    return {
      planId:  this.id,
      book:    this.book,
      chapter,
      passages: chapterOf(chapter)?.passages ?? [],
    };
  },
};

let active: ScripturePlan = proverbsDayOfMonth;

export function activeScripturePlan(): ScripturePlan {
  return active;
}

/** Swap the source. The one change a second book or reading plan would need. */
export function setScripturePlan(plan: ScripturePlan): void {
  active = plan;
}
