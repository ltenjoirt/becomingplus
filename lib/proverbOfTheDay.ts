// ─────────────────────────────────────────────────────────────────────────────
// Proverb of the Day — selection.
//
// THE RULE: the chapter is the user's LOCAL day of the month.
//   the 1st  → Proverbs 1
//   the 9th  → Proverbs 9
//   the 31st → Proverbs 31
//
// Nothing about that is random or approximate. `new Date().getDate()` is already
// local-calendar based, which is exactly what's wanted — a user at 23:00 on the
// 9th sees Proverbs 9, and a user at 00:30 on the 10th sees Proverbs 10, in
// their own timezone. UTC is never consulted, because it would flip the chapter
// early or late for anyone not on it.
//
// Only WHICH curated passage within the correct chapter is shown may vary, and
// even that is fixed for the whole local day: it rotates by MONTH, so a reader
// on the 9th sees a different passage from Proverbs 9 in September than in
// August, while it never changes underneath them during a day.
// ─────────────────────────────────────────────────────────────────────────────

import {
  PROVERB_CHAPTERS, chapterOf, passageById, areasForPassage,
  PROVERBS_CHAPTER_COUNT, type ProverbPassage,
} from "../constants/proverbs";
import { activeScripturePlan } from "./scripturePlan";
import { anyScriptureById } from "./identityScripture";
import type { BecomingAreaId } from "../constants/becomingAreas";
import {
  DEFAULT_TRANSLATION_ID, PREFERRED_TRANSLATION_ID,
  canEmbedText, embeddableTranslationId, translation,
} from "../constants/bibleTranslations";
import type { FaithPreference } from "../constants/onboardingContent";

/**
 * The chapter for a date: its LOCAL day of the month, 1-31.
 *
 * `getDate()` is local by definition — the whole point of using it over any UTC
 * accessor. Clamped defensively so a hypothetical 32 could never escape.
 */
export function chapterForDate(d: Date = new Date()): number {
  return Math.min(Math.max(d.getDate(), 1), PROVERBS_CHAPTER_COUNT);
}

/**
 * A stable key for "which local day is it" — used to detect a rollover and to
 * assert stability in tests.
 */
export function localDayKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/**
 * Today's passage: always from the chapter matching the local day of the month.
 *
 * Returns null only if a chapter somehow has no curated passage — a state a
 * test prevents from ever shipping.
 */
export function proverbForDay(d: Date = new Date()): ProverbPassage | null {
  const chapter = chapterOf(chapterForDate(d));
  if (!chapter || chapter.passages.length === 0) return null;

  // Rotate WITHIN the chapter by month, so the passage is fixed for the whole
  // day but doesn't have to be identical every month.
  const i = d.getMonth() % chapter.passages.length;
  return chapter.passages[i];
}

/** Convenience for surfaces that want to show the chapter alongside the verse. */
export function proverbChapterForDay(d: Date = new Date()): number {
  return chapterForDate(d);
}

/**
 * The scripture text to render, or null when we hold the reference but not a
 * text we may embed. Callers must handle null by showing the reference alone —
 * never by substituting another translation's wording.
 */
export function scriptureText(
  p: ProverbPassage,
  translationId: string = DEFAULT_TRANSLATION_ID,
): string | null {
  if (!canEmbedText(translationId)) return null;
  return p.text[translationId] ?? null;
}

/**
 * Everything a RECEIVE surface needs to render one passage honestly.
 *
 * Asks for the translation Becoming+ reads from (NLT) and takes it when we hold
 * it and may embed it. Otherwise it falls back to the public-domain text we do
 * hold and credits THAT translation — never NLT's name over another's words,
 * and never a paraphrase standing in for a verse we don't have.
 *
 * `text` is null when we hold the reference but no embeddable wording at all;
 * callers show the reference alone in that case.
 */
export type DisplayScripture = {
  reference:     string;
  text:          string | null;
  translationId: string;
  abbreviation:  string;
  /** The credit line to print under the text, when there is text. */
  attribution:   string;
  /** False when the licence forced a fallback off the preferred translation. */
  isPreferred:   boolean;
};

export function scriptureForDisplay(
  p: ProverbPassage,
  preferred: string = PREFERRED_TRANSLATION_ID,
): DisplayScripture {
  // The preferred translation first, then the one we ship. `?? null` matters:
  // a translation can be embeddable and still have no text for this passage.
  const wanted = embeddableTranslationId(preferred);
  const id     = p.text[wanted] ? wanted : DEFAULT_TRANSLATION_ID;
  const t      = translation(id);
  return {
    reference:     p.reference,
    text:          scriptureText(p, id),
    translationId: id,
    abbreviation:  t?.abbreviation ?? id.toUpperCase(),
    attribution:   t?.attribution ?? "",
    isPreferred:   id === preferred,
  };
}

/**
 * The passage the user actually RECEIVED, for the steps that come after it.
 *
 * CHOOSE, BECOME and LIVE must reason about the exact Scripture that was
 * received, not about whatever `proverbForDay` would return when they happen to
 * render — those differ across a midnight rollover, a timezone change, or a dev
 * clock. The saved id is therefore authoritative, and today's passage is only
 * the fallback for a day where RECEIVE has not been completed yet.
 */
export function receivedProverb(
  scriptureId?: string | null,
  d: Date = new Date(),
): ProverbPassage | null {
  return (scriptureId ? passageById(scriptureId) ?? null : null) ?? proverbForDay(d);
}

// ─────────────────────────────────────────────────────────────────────────────
// The FOUNDATION's Scripture — the calendar first, the user second
//
// Two moves, in this order, and the order is the rule:
//
//   TODAY'S DATE → TODAY'S PROVERBS CHAPTER → THE USER'S GROWTH AREAS
//     → the best-matching passage INSIDE that chapter → RECEIVE
//
// The chapter is never negotiable. On the 17th the eligible pool is Proverbs 17
// and nothing else; the library is not searched for a passage elsewhere that
// would have suited the user better. Which chapter is `lib/scripturePlan`'s
// decision — the seam a second book would replace — and this file only chooses
// within whatever pool it is handed.
//
// ── Personalisation, and its honest ceiling ──────────────────────────────────
//
// Inside the chapter, passages are scored by how many of the user's chosen
// areas they genuinely speak to, derived from the themes each passage already
// carries. Nothing is reworded, re-tagged, or stretched to look more relevant
// than it is: a chapter with one curated passage hands over that passage, and a
// chapter whose passages touch none of the user's areas hands over its most
// broadly applicable wisdom instead of forcing a connection.
//
// This replaces the previous library-wide 80/20 weighting. Breadth now comes
// from the calendar itself — thirty-one chapters a month reach far past anyone's
// chosen areas without a quota needing to arrange it.
//
// ── Deterministic, so a day cannot re-roll ───────────────────────────────────
//
// The pick is a pure function of the local date key, the chosen areas, and the
// ids seen on PREVIOUS days. None of those change while today is happening, so
// reopening the app, paging backward, or finishing a later step all resolve to
// the same verse. No clock is read here and there is no randomness.
// ─────────────────────────────────────────────────────────────────────────────

/** How many days of history the tie-breaker looks back over. */
export const RECENT_SCRIPTURE_WINDOW = 30;

/** A small stable hash. Deterministic by design — randomness would re-roll a day. */
function seedOf(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

export type FoundationDraw = {
  dateKey: string;
  areas?:  readonly BecomingAreaId[];
  /** Scripture ids from previous days — a tie-breaker, never a filter. */
  recentIds?: readonly string[];
};

/**
 * How many of the user's areas a passage genuinely speaks to.
 *
 * Zero means no connection, and zero is allowed to win: it is the signal that
 * this chapter has nothing pointed at what the user chose, which is a fact
 * about the chapter rather than a problem to be solved by loosening the match.
 */
export function areaMatchScore(
  p: ProverbPassage,
  areas: readonly BecomingAreaId[],
): number {
  if (areas.length === 0) return 0;
  const speaks = areasForPassage(p);
  return areas.filter(a => speaks.includes(a)).length;
}

/**
 * Ranks a chapter's passages for one user, best first.
 *
 * Exported because the ordering is the personalisation — being able to see and
 * test the whole ranking matters more than being able to test the one that came
 * out on top.
 */
export function rankWithinChapter(
  passages: readonly ProverbPassage[],
  o: FoundationDraw,
): ProverbPassage[] {
  const areas  = o.areas ?? [];
  const recent = o.recentIds ?? [];
  const seed   = seedOf(o.dateKey);

  return [...passages]
    .map((p, i) => ({
      p,
      // 1. Areas the passage actually speaks to.
      score: areaMatchScore(p, areas),
      // 2. With nothing to match, general wisdom is the honest default rather
      //    than a passage about money handed to someone who never asked.
      broad: p.themes.includes("wisdom") ? 1 : 0,
      // 3. Prefer what they have not just seen — last month's visit to this
      //    chapter should not always produce the same verse.
      seenAt: recent.indexOf(p.id),
      i,
    }))
    .sort((a, b) => {
      if (a.score !== b.score) return b.score - a.score;
      if (a.score === 0 && a.broad !== b.broad) return b.broad - a.broad;
      // Unseen sorts ahead of seen; among seen, the oldest first. `recentIds`
      // is newest-first, so a LARGER index means longer ago.
      const aSeen = a.seenAt === -1 ? Infinity : a.seenAt;
      const bSeen = b.seenAt === -1 ? Infinity : b.seenAt;
      if (aSeen !== bSeen) return bSeen - aSeen;
      // Still level: a stable per-day rotation, so a chapter with two equally
      // good passages does not always answer with the first one.
      return ((seed + a.i) % passages.length) - ((seed + b.i) % passages.length);
    })
    .map(r => r.p);
}

/**
 * The passage this user receives on this date.
 *
 * Always from today's chapter. Returns null only if the plan hands back an
 * empty chapter, which a test prevents from shipping.
 */
export function foundationScriptureFor(o: FoundationDraw): ProverbPassage | null {
  const { passages } = activeScripturePlan().eligibleFor(o.dateKey);
  if (passages.length === 0) return null;
  return rankWithinChapter(passages, o)[0] ?? null;
}

/** Today's chapter, as the active plan defines it. */
export function foundationChapterFor(dateKey: string): number {
  return activeScripturePlan().eligibleFor(dateKey).chapter;
}

/**
 * The Scripture that IS today's Foundation.
 *
 * The saved id always wins. Once RECEIVE has been completed the day's verse is
 * a recorded fact, not a calculation, and no change to the user's areas or to
 * the history behind them can alter what they were given this morning.
 */
export function foundationScripture(
  scriptureId: string | null | undefined,
  draw: FoundationDraw,
): ProverbPassage | null {
  // Either library: a day that received a broader-Bible verse must still
  // resolve its own Scripture, today and in the archive.
  const saved = anyScriptureById(scriptureId);
  return saved ?? foundationScriptureFor(draw);
}

// ── Home placement ───────────────────────────────────────────────────────────
// The FEATURE always exists and its route is always reachable — a user may
// change their faith preference at any time, and disabling the feature outright
// would strand that. Only its prominence on Home varies.

export type ProverbPlacement = "prominent" | "secondary" | "hidden";

export function proverbPlacement(pref?: FaithPreference | null): ProverbPlacement {
  switch (pref) {
    case "yes":       return "prominent";   // directly under the priority carousel
    case "sometimes": return "secondary";   // present, lower down the page
    default:          return "hidden";      // not on Home; route still works
  }
}

export { PROVERB_CHAPTERS };
