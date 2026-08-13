// ─────────────────────────────────────────────────────────────────────────────
// RECEIVE, chosen for who the user said they need to be.
//
// BECOME is now the first step, so the identity is the primary signal for the
// day's Scripture. The order is fixed and it matters:
//
//   1. today's date              → today's Proverbs chapter
//   2. the identity's themes     → the best genuine match INSIDE that chapter
//   3. no genuine match there    → the broader Bible, by the same themes
//   4. no themes at all          → the caller's existing date-based selection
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
import { IDENTITY_WORDS, type IdentityWord } from "../constants/todayContent";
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
export type ScriptureSource = "todays_chapter" | "broader_bible" | "none";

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
  if (themes.length === 0) return { passage: null, source: "none", themes };

  const recentIds = o.recentIds ?? [];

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
 * Resolve a saved scripture id from EITHER library.
 *
 * A day's record only stores the id, so this is what lets an archived day that
 * received a fallback verse still render its Scripture.
 */
export function anyScriptureById(id?: string | null): ProverbPassage | null {
  if (!id) return null;
  return ALL_PASSAGES.find(p => p.id === id) ?? fallbackPassageById(id) ?? null;
}
