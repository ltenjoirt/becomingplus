// ─────────────────────────────────────────────────────────────────────────────
// Bible text source.
//
// ── WHY THIS IS AN ABSTRACTION AND NOT A DATA FILE ───────────────────────────
// The full text of Proverbs is ~915 verses. Before+ does not currently bundle
// it, and the one thing that must never happen is Scripture being invented,
// paraphrased, or approximated and then presented as a translation. So the
// reading experience is built against an INTERFACE, and what it can actually
// show depends on what the app genuinely holds:
//
//   • Verses we hold verbatim (the curated daily passages) are shown as text.
//   • Everything else is reported as UNAVAILABLE, with the reference intact.
//
// The reading screen renders that state honestly rather than filling gaps.
//
// ── CONNECTING A FULL TRANSLATION ────────────────────────────────────────────
// Drop a full public-domain translation (the World English Bible is already
// registered and is public domain) in as a `BibleTextSource` and the reading
// screen becomes complete with no UI changes. A licensed modern translation can
// be added the same way once an agreement is in place — canEmbedText() in
// constants/bibleTranslations is the gate.
// ─────────────────────────────────────────────────────────────────────────────

import { PROVERB_CHAPTERS, PROVERBS_CHAPTER_COUNT } from "../constants/proverbs";
import { DEFAULT_TRANSLATION_ID, canEmbedText } from "../constants/bibleTranslations";

export type VerseText = {
  verse: number;
  text:  string;
};

export type ChapterText = {
  book:          "Proverbs";
  chapter:       number;
  translationId: string;
  /** Only the verses we actually hold, ascending. May be a subset. */
  verses:        VerseText[];
  /** Total verses in the chapter, so coverage can be stated honestly. */
  totalVerses:   number;
  /** True when `verses` is a subset — i.e. the full chapter isn't bundled. */
  partial:       boolean;
};

export interface BibleTextSource {
  id: string;
  getChapter(chapter: number, translationId: string): ChapterText | null;
}

/**
 * Verse counts for Proverbs, used to state coverage honestly ("3 of 33 verses")
 * rather than implying a chapter is complete.
 *
 * ⚠️ Transcribed, not machine-imported — verify alongside the passage text
 * before release. They affect only the coverage line, never Scripture itself.
 */
export const PROVERBS_VERSE_COUNTS: Record<number, number> = {
  1: 33,  2: 22,  3: 35,  4: 27,  5: 23,  6: 35,  7: 27,  8: 36,
  9: 18, 10: 32, 11: 31, 12: 28, 13: 25, 14: 35, 15: 33, 16: 33,
 17: 28, 18: 24, 19: 29, 20: 30, 21: 31, 22: 29, 23: 35, 24: 34,
 25: 28, 26: 28, 27: 27, 28: 28, 29: 27, 30: 33, 31: 31,
};

/** Parse the first verse number out of "10" or "5-6". */
function firstVerseNumber(verse: string): number | null {
  const n = Number(verse.split("-")[0]);
  return Number.isFinite(n) ? n : null;
}

/**
 * The source Before+ ships today: the curated daily passages, and nothing else.
 *
 * It is deliberately honest about being partial. It never fabricates a verse to
 * fill a gap, and never substitutes another translation's wording.
 */
export const curatedSource: BibleTextSource = {
  id: "curated",
  getChapter(chapter, translationId) {
    if (chapter < 1 || chapter > PROVERBS_CHAPTER_COUNT) return null;
    if (!canEmbedText(translationId)) return null;

    const found = PROVERB_CHAPTERS.find(c => c.chapter === chapter);
    const verses: VerseText[] = [];

    for (const p of found?.passages ?? []) {
      const text = p.text[translationId];
      const n    = firstVerseNumber(p.verse);
      if (!text || n == null) continue;
      if (verses.some(v => v.verse === n)) continue;
      verses.push({ verse: n, text });
    }
    verses.sort((a, b) => a.verse - b.verse);

    const totalVerses = PROVERBS_VERSE_COUNTS[chapter] ?? 0;
    return {
      book: "Proverbs",
      chapter,
      translationId,
      verses,
      totalVerses,
      partial: totalVerses === 0 || verses.length < totalVerses,
    };
  },
};

/**
 * The active source. Swapping this for one backed by a full bundled or fetched
 * translation is the ONLY change needed to complete the reading experience.
 */
let activeSource: BibleTextSource = curatedSource;

export function setBibleTextSource(s: BibleTextSource): void {
  activeSource = s;
}

export function getChapterText(
  chapter: number,
  translationId: string = DEFAULT_TRANSLATION_ID,
): ChapterText | null {
  return activeSource.getChapter(chapter, translationId);
}

/** True when the app can render the chapter in full. */
export function hasFullChapter(chapter: number, translationId: string = DEFAULT_TRANSLATION_ID): boolean {
  const c = getChapterText(chapter, translationId);
  return !!c && !c.partial;
}
