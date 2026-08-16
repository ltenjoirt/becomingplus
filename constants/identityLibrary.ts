// ─────────────────────────────────────────────────────────────────────────────
// The Identity Library — every identity a user can BROWSE.
//
//   FAITH          who I am before God
//   CHARACTER      who I am when nobody is watching
//   RELATIONSHIPS  who I am to the people around me
//
// Reached by tapping the identity name at the top of the Carry screen. It
// changes what content is being VIEWED and nothing else — see the note on
// browsing below, which is the rule that matters most in this file.
//
// ── This is not the BECOME wheel ─────────────────────────────────────────────
//
// The morning flow offers its own list (constants/todayContent's
// IDENTITY_OPTIONS, forty words) and that list is untouched. This is a curated
// reading catalogue: twenty-eight words, grouped. Twenty-one are also on the
// wheel; seven — Trusting, Obedient, Prayerful, Hopeful, Self-Controlled,
// Servant-Hearted and Quick to Listen — are browse-only FOR NOW.
//
// Making those seven choosable is not a list edit. A chosen identity needs a
// Speak Life affirmation, at least seven LIVE actions of its own, and its own
// Carry content — the app guarantees a chosen identity never borrows another
// one's practice, and tests hold that. They become choosable as their content
// is written, one identity at a time.
//
// A browse-only word still produces real, identity-anchored content: it carries
// its own curated `themes`, read by the same matcher a typed identity uses, so
// Prayerful draws on faith and humility. A test asserts every word here fills a
// whole day's feed.
//
// ── Browsing NEVER commits ───────────────────────────────────────────────────
//
// Opening Courageous here does not make the user Courageous today. Today's
// identity is the one chosen in the morning flow and stored on the day record;
// this only moves what is on screen. The two values are kept apart in
// app/(tabs)/index.tsx and a test holds them apart.
//
// ── Adding an identity ───────────────────────────────────────────────────────
//
// One entry in the list below. There is no screen to build: the library renders
// from this array and the Carry screen loads whatever word it is given.
// ─────────────────────────────────────────────────────────────────────────────

import type { ProverbTheme } from "./proverbs";

export type IdentityCategory = "faith" | "character" | "relationships" | "work" | "mindset";

/** The filter row, in order. ALL is not a category — it is the absence of one. */
export const IDENTITY_FILTERS = ["all", "faith", "character", "relationships", "work", "mindset"] as const;
export type IdentityFilter = (typeof IDENTITY_FILTERS)[number];

export const IDENTITY_FILTER_LABEL: Record<IdentityFilter, string> = {
  all:           "ALL",
  faith:         "FAITH",
  character:     "CHARACTER",
  relationships: "RELATIONSHIPS",
  work:          "WORK & PURPOSE",
  mindset:       "MINDSET",
};

export type LibraryIdentity = {
  /** Exactly as it is shown, and exactly what is passed to the content engine. */
  word: string;
  category: IdentityCategory;
  /**
   * What this word is ABOUT — for the browse-only identities only.
   *
   * The keyword matcher reads a typed identity for meaning and does it well,
   * but it answers with whatever stems happen to hit: "Trusting" reaches faith
   * and stops, which is true and far too narrow to fill a day. These are the
   * curated answer, in the same vocabulary and under the same order-by-
   * centrality rule the wheel's identities use (constants/identityScripture).
   *
   * Omitted for the twenty-one words that are also on the wheel — those have
   * curated themes there, and a second list would be a second answer.
   */
  themes?: ProverbTheme[];
};

/**
 * The catalogue. Order within a category is the order on screen.
 *
 * Kept as ONE flat list rather than three, so "ALL" is the natural default and
 * a filter is a predicate rather than a different data shape.
 */
export const IDENTITY_LIBRARY: LibraryIdentity[] = [
  // ── Faith ─────────────────────────────────────────────────────────────────
  { word: "Faithful",         category: "faith" },
  { word: "Trusting",         category: "faith",
    themes: ["faith", "patience", "humility", "decisions"] },
  { word: "Obedient",         category: "faith",
    themes: ["faith", "discipline", "responsibility", "humility"] },
  { word: "Prayerful",        category: "faith",
    themes: ["faith", "humility", "patience", "wisdom"] },
  { word: "Courageous",       category: "faith" },
  { word: "Hopeful",          category: "faith",
    themes: ["faith", "patience", "character", "decisions"] },

  // ── Character ─────────────────────────────────────────────────────────────
  { word: "Patient",          category: "character" },
  { word: "Kind",             category: "character" },
  { word: "Humble",           category: "character" },
  { word: "Honest",           category: "character" },
  { word: "Disciplined",      category: "character" },
  { word: "Gentle",           category: "character" },
  { word: "Grateful",         category: "character" },
  { word: "Content",          category: "character" },
  { word: "Generous",         category: "character" },
  { word: "Wise",             category: "character" },
  { word: "Peaceful",         category: "character" },
  { word: "Joyful",           category: "character" },
  // ── Relationships ─────────────────────────────────────────────────────────
  { word: "Compassionate",    category: "relationships" },
  { word: "Present",          category: "relationships" },
  { word: "Helpful",          category: "relationships" },
  { word: "Respectful",       category: "relationships" },
  { word: "Slow to Anger",    category: "relationships" },
  // The thirteen ROLE identities. Named for who you are TO someone, where the
  // eight above are traits you bring to people generally. All thirteen carry
  // curated themes in constants/identityScripture, so none needs `themes` here.
  { word: "Better Husband",      category: "relationships" },
  { word: "Better Wife",         category: "relationships" },
  { word: "Better Father",       category: "relationships" },
  { word: "Better Mother",       category: "relationships" },
  { word: "Better Son",          category: "relationships" },
  { word: "Better Daughter",     category: "relationships" },
  { word: "Better Brother",      category: "relationships" },
  { word: "Better Sister",       category: "relationships" },
  { word: "Better Friend",       category: "relationships" },
  { word: "Better Listener",     category: "relationships" },
  { word: "Better Communicator", category: "relationships" },
  { word: "More Forgiving",      category: "relationships" },
  { word: "More Encouraging",    category: "relationships" },
  // ── Work & Purpose ────────────────────────────────────────────────────────
  // Who I am in what I am responsible for. Deliberately not job-specific: these
  // read the same for school, a business, a household or a calling.
  { word: "Hardworking",    category: "work" },
  { word: "Focused",        category: "work" },
  { word: "Responsible",    category: "work" },
  { word: "Reliable",       category: "work" },
  { word: "Productive",     category: "work" },
  { word: "Prepared",       category: "work" },
  { word: "Teachable",      category: "work" },
  { word: "Excellent",      category: "work" },
  { word: "Good Steward",   category: "work" },
  { word: "Servant Leader", category: "work" },
  { word: "Purposeful",     category: "work" },
  // ── Mindset ───────────────────────────────────────────────────────────────
  // How I meet what the day does to me. Three moved here from CHARACTER, where
  // they read as inner posture rather than moral character, and three built new.
  { word: "Resilient",       category: "mindset" },
  { word: "Self-Aware",      category: "mindset" },
  { word: "Adaptable",       category: "mindset" },
  { word: "Confident",       category: "mindset" },
  { word: "Calm",            category: "mindset" },
  { word: "Self-Controlled", category: "mindset" },
];

/**
 * The identities a filter shows.
 *
 * "all" returns the list untouched, in catalogue order — so the categories
 * still read as groups when nothing is filtered.
 */
export function identitiesForFilter(filter: IdentityFilter): LibraryIdentity[] {
  return filter === "all"
    ? IDENTITY_LIBRARY
    : IDENTITY_LIBRARY.filter(i => i.category === filter);
}

/** Case-tolerant match, so a stored identity finds its catalogue entry. */
export function libraryEntryFor(word?: string | null): LibraryIdentity | undefined {
  const want = (word ?? "").trim().toLowerCase();
  if (!want) return undefined;
  return IDENTITY_LIBRARY.find(i => i.word.toLowerCase() === want);
}
