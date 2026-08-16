// ─────────────────────────────────────────────────────────────────────────────
// RECEIVE, chosen for who the user said they need to be.
//
// BECOME is now the first step, so the identity is the primary signal for the
// day's Scripture. The order is fixed and it matters:
//
//   0. the identity's OWN pool   → a passage hand-picked for this word
//   1. today's date              → today's Proverbs chapter
//   2. the identity's themes     → the best genuine match INSIDE that chapter
//   3. no genuine match there    → the broader Bible, by the same themes
//   4. no themes at all          → the caller's existing date-based selection
//
// Step 0 is new and only applies where an identity has been written into
// constants/identityContent. Everything below it is untouched, so an identity
// with no curated pool behaves exactly as it always has.
//
// ── Never force a match ──────────────────────────────────────────────────────
//
// Step 3 exists because relevance outranks staying in Proverbs. If the day's
// chapter says nothing about humility, a user practicing humility is better
// served by Philippians 2:3 than by a proverb about money dressed up as
// relevant. `MIN_MATCH` is the line: below it, the chapter has nothing to say
// on this and we leave rather than pretend.
//
// ── No Scripture is generated ────────────────────────────────────────────────
//
// Both pools are libraries the app already ships, quoted from the public-domain
// World English Bible. Nothing here writes, edits or paraphrases a verse; it
// only decides which existing one is shown.
// ─────────────────────────────────────────────────────────────────────────────

import { ALL_PASSAGES, type ProverbPassage, type ProverbTheme } from "../constants/proverbs";
import {
  IDENTITY_THEMES, CONCEPT_KEYWORDS, FALLBACK_PASSAGES, fallbackPassageById,
} from "../constants/identityScripture";
import { relationshipPassageById } from "../constants/relationshipScripture";
import { purposePassageById } from "../constants/purposeScripture";
import { mindsetPassageById } from "../constants/mindsetScripture";
import { IDENTITY_WORDS, type IdentityWord } from "../constants/todayContent";
import { libraryEntryFor } from "../constants/identityLibrary";
import { foundationScripturesFor } from "../constants/identityContent";
import { activeScripturePlan } from "./scripturePlan";

/**
 * What counts as a GENUINE match, as opposed to a technical one.
 *
 * A passage must speak to one of the themes the identity actually leads with —
 * its top half. Without this, "Patient" would accept a proverb about loving
 * correction because patience's fourth theme is listening, and the step would
 * quietly become "any verse we can argue for", which is the failure the brief
 * names. A single-theme custom identity keeps its one theme, so the rule scales
 * down without excluding anyone.
 */
export function primaryThemes(themes: readonly ProverbTheme[]): ProverbTheme[] {
  return themes.slice(0, Math.max(1, Math.ceil(themes.length / 2)));
}

export function matchesGenuinely(
  p: ProverbPassage,
  themes: readonly ProverbTheme[],
): boolean {
  if (themes.length === 0) return false;
  return primaryThemes(themes).some(t => p.themes.includes(t));
}

/** Where a chosen passage came from. Recorded so the choice can be explained. */
export type ScriptureSource =
  /** The identity's own hand-picked pool (constants/identityContent). */
  | "curated"
  | "todays_chapter"
  | "broader_bible"
  | "none";

export type IdentityScripture = {
  passage: ProverbPassage | null;
  source:  ScriptureSource;
  /** The themes the identity resolved to. Empty when nothing was recognised. */
  themes:  ProverbTheme[];
};

/** Case- and space-tolerant match to one of the ten. Nothing else is guessed. */
export function builtInIdentityWord(identity?: string | null): IdentityWord | null {
  const want = (identity ?? "").trim().toLowerCase();
  if (!want) return null;
  return IDENTITY_WORDS.find(w => w.toLowerCase() === want) ?? null;
}

/**
 * The themes an identity is about — typed or tapped.
 *
 * A built-in word uses its curated list. Anything else is read for MEANING
 * against the concept stems: "a better listener" reaches listening, "less
 * anxious" reaches faith and patience, "more forgiving" reaches conflict. An
 * input that matches nothing returns [], and the caller falls back rather than
 * inventing a connection.
 */
export function themesForIdentity(identity?: string | null): ProverbTheme[] {
  const built = builtInIdentityWord(identity);
  if (built) return [...IDENTITY_THEMES[built]];

  // A browse-only word from the Identity Library carries its own curated
  // themes. The keyword matcher below would answer for most of them, but far
  // too narrowly — "Trusting" reaches faith and stops, which is true and thin.
  const curated = libraryEntryFor(identity)?.themes;
  if (curated?.length) return [...curated];

  const text = (identity ?? "").trim().toLowerCase().replace(/[^a-z\s-]/g, "");
  if (!text) return [];

  const hits: { theme: ProverbTheme; at: number }[] = [];
  for (const [theme, stems] of Object.entries(CONCEPT_KEYWORDS) as [ProverbTheme, string[]][]) {
    let best = -1;
    for (const stem of stems) {
      const at = text.indexOf(stem);
      if (at !== -1 && (best === -1 || at < best)) best = at;
    }
    if (best !== -1) hits.push({ theme, at: best });
  }
  // Earliest mention first — "more patient and generous" leads with patience.
  return hits.sort((a, b) => a.at - b.at).map(h => h.theme);
}

/**
 * How well a passage answers this identity.
 *
 * Overlapping themes count, and a theme the identity leads with counts for more
 * than one it merely touches — so "Patient" prefers a verse about patience over
 * one that only shares its fourth theme.
 */
export function identityMatchScore(
  p: ProverbPassage,
  themes: readonly ProverbTheme[],
): number {
  let score = 0;
  themes.forEach((theme, i) => {
    const at = p.themes.indexOf(theme);
    if (at === -1) return;
    score += Math.max(themes.length - i, 1);
    // A passage whose LEADING theme is the one asked for is more about it than
    // one that merely touches it third. Half a point, so it only breaks ties.
    if (at === 0) score += 0.5;
  });
  return score;
}

/** A small stable hash — the tie-breaker must not re-roll during a day. */
function seedOf(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

/**
 * Today's verse from an identity's CURATED pool.
 *
 * No scoring and no genuine-match test, unlike `bestOf` below: the pool was
 * chosen by hand for this identity, so the judgement has already been made and
 * second-guessing it here would let a deliberate choice be silently dropped.
 * What is left is which one to show today, and that is the same rule the rest
 * of the file uses — unseen first, then whatever was seen longest ago, then a
 * stable rotation on the date so it holds still for the whole day.
 *
 * An id that no longer resolves is skipped rather than crashing: content can be
 * removed from the libraries, and a curated list is written by hand.
 */
function pickCurated(
  ids: readonly string[],
  dateKey: string,
  recentIds: readonly string[],
): ProverbPassage | null {
  const pool = ids
    .map(id => anyScriptureById(id))
    .filter((p): p is ProverbPassage => !!p);
  if (pool.length === 0) return null;

  const seed = seedOf(dateKey);
  const ranked = pool
    .map((p, i) => ({ p, seen: recentIds.indexOf(p.id), i }))
    .sort((a, b) => {
      const aSeen = a.seen === -1 ? Infinity : a.seen;
      const bSeen = b.seen === -1 ? Infinity : b.seen;
      if (aSeen !== bSeen) return bSeen - aSeen;
      return ((seed + a.i) % pool.length) - ((seed + b.i) % pool.length);
    });
  return ranked[0]!.p;
}

/** Best-scoring passage in a pool, or null when nothing reaches MIN_MATCH. */
function bestOf(
  pool: readonly ProverbPassage[],
  themes: readonly ProverbTheme[],
  dateKey: string,
  recentIds: readonly string[],
): ProverbPassage | null {
  const seed = seedOf(dateKey);
  const ranked = pool
    .map((p, i) => ({ p, score: identityMatchScore(p, themes), seen: recentIds.indexOf(p.id), i }))
    .filter(r => matchesGenuinely(r.p, themes))
    .sort((a, b) => {
      if (a.score !== b.score) return b.score - a.score;
      // Unseen first, then whatever was seen longest ago.
      const aSeen = a.seen === -1 ? Infinity : a.seen;
      const bSeen = b.seen === -1 ? Infinity : b.seen;
      if (aSeen !== bSeen) return bSeen - aSeen;
      return ((seed + a.i) % pool.length) - ((seed + b.i) % pool.length);
    });
  return ranked[0]?.p ?? null;
}

export type IdentityDraw = {
  dateKey:  string;
  identity?: string | null;
  /** Ids received on previous days — a tie-breaker, never a filter. */
  recentIds?: readonly string[];
};

/**
 * Today's Scripture for this identity.
 *
 * Returns `source: "none"` when the identity means nothing we can match — the
 * caller then keeps its existing date-and-growth-areas selection, which is a
 * real verse chosen a defensible way rather than a forced one.
 */
export function scriptureForIdentity(o: IdentityDraw): IdentityScripture {
  const themes = themesForIdentity(o.identity);
  const recentIds = o.recentIds ?? [];

  // 0 — the identity's OWN pool, when one has been written.
  //
  // Ahead of everything else, including today's chapter. A curated list is a
  // person deciding which passages actually speak to this word; the matcher
  // below is the app guessing well in the absence of that. Where both exist,
  // the decision wins.
  //
  // Identities without a curated pool are unaffected — `foundationScripturesFor`
  // returns an empty list and the original order below runs exactly as before.
  const curated = pickCurated(foundationScripturesFor(o.identity), o.dateKey, recentIds);
  if (curated) return { passage: curated, source: "curated", themes };

  if (themes.length === 0) return { passage: null, source: "none", themes };

  // 1 & 2 — today's chapter first, always.
  const chapter = activeScripturePlan().eligibleFor(o.dateKey).passages;
  const inChapter = bestOf(chapter, themes, o.dateKey, recentIds);
  if (inChapter) return { passage: inChapter, source: "todays_chapter", themes };

  // 3 — nothing in the chapter genuinely speaks to this. Leave rather than force.
  const wider = bestOf(FALLBACK_PASSAGES, themes, o.dateKey, recentIds);
  if (wider) return { passage: wider, source: "broader_bible", themes };

  return { passage: null, source: "none", themes };
}

/**
 * Resolve a saved scripture id from ANY library.
 *
 * A day's record only stores the id, so this is what lets an archived day that
 * received a fallback verse still render its Scripture.
 *
 * Five pools now: Proverbs, the broader-Bible fallback pool, and one each added
 * for RELATIONSHIPS (marriage, parenting, siblings), WORK & PURPOSE
 * (stewardship, calling, craftsmanship) and MINDSET (recovering from a setback,
 * seeing yourself honestly, holding a plan loosely). Order is irrelevant to
 * correctness because ids are unique across all five, and a test holds them so.
 */
export function anyScriptureById(id?: string | null): ProverbPassage | null {
  if (!id) return null;
  return ALL_PASSAGES.find(p => p.id === id)
    ?? fallbackPassageById(id)
    ?? relationshipPassageById(id)
    ?? purposePassageById(id)
    ?? mindsetPassageById(id)
    ?? null;
}
