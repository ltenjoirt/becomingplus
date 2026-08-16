// ─────────────────────────────────────────────────────────────────────────────
// Identity → Scripture: the vocabulary that connects BECOME to RECEIVE.
//
// Three things live here, and NO Scripture text is written in this file:
//
//   1. IDENTITY_THEMES   — what each BECOME identity is actually about
//   2. CONCEPT_KEYWORDS  — how a typed identity reaches those same themes
//   3. FALLBACK_PASSAGES — the broader-Bible pool, tagged, built from verses
//                          the app already ships
//
// ── Why themes rather than words ─────────────────────────────────────────────
//
// "Patient" must find "he who is slow to anger has great understanding", which
// never says patient. So matching runs on MEANING: the 20 themes every Proverbs
// passage is already tagged with (constants/proverbs) are the shared vocabulary,
// and identities are described in the same terms. Nothing is re-tagged twice and
// the two labellings cannot drift.
//
// ── Where the broader-Bible text comes from ──────────────────────────────────
//
// `constants/inspiration/verse.ts` — 50 verses across 17 books, quoted from the
// World English Bible (public domain), each with an exact reference. It is
// already displayed in the app. This file adds THEMES to those verses and
// nothing else: not one word of Scripture is written, altered, or paraphrased
// here, and a test asserts the text of every fallback passage is character-for-
// character what that file holds.
// ─────────────────────────────────────────────────────────────────────────────

import { VERSE } from "./inspiration/verse";
import { DEFAULT_TRANSLATION_ID } from "./bibleTranslations";
import type { ProverbTheme, ProverbPassage } from "./proverbs";
import type { IdentityWord } from "./todayContent";

/**
 * What each identity is about, in the library's own theme vocabulary.
 *
 * Ordered by centrality — the first theme is what the word most means — because
 * the matcher weights position when two passages score alike.
 */
export const IDENTITY_THEMES: Record<IdentityWord, ProverbTheme[]> = {
  Patient:     ["patience", "anger", "self_control", "listening"],
  Present:     ["listening", "relationships", "patience", "faith"],
  Honest:      ["integrity", "communication", "character", "humility"],
  Disciplined: ["discipline", "self_control", "work", "decisions"],
  Courageous:  ["character", "faith", "decisions", "integrity"],
  Generous:    ["generosity", "relationships", "money", "friendship"],
  Humble:      ["humility", "listening", "character", "wisdom"],
  Steady:      ["self_control", "patience", "character", "discipline"],
  Faithful:    ["faith", "responsibility", "integrity", "discipline"],
  Attentive:   ["listening", "wisdom", "relationships", "communication"],

  // The wheel's wider range. Same vocabulary, same ordering rule: the first
  // theme is what the word most means, because the match test only counts a
  // passage that speaks to the top half of this list.
  Kind:            ["relationships", "generosity", "communication", "character"],
  Compassionate:   ["relationships", "generosity", "listening", "humility"],
  Gentle:          ["communication", "patience", "anger", "relationships"],
  Grateful:        ["humility", "faith", "character", "relationships"],
  Selfless:        ["generosity", "humility", "relationships", "friendship"],
  Wise:            ["wisdom", "decisions", "listening", "humility"],
  Calm:            ["self_control", "patience", "anger", "character"],
  Respectful:      ["humility", "communication", "relationships", "character"],
  Responsible:     ["responsibility", "integrity", "work", "discipline"],
  Consistent:      ["discipline", "responsibility", "work", "patience"],
  Purposeful:     ["decisions", "discipline", "wisdom", "character"],
  Reliable:      ["responsibility", "integrity", "discipline", "friendship"],
  Thoughtful:      ["listening", "relationships", "generosity", "wisdom"],
  Supportive:      ["friendship", "relationships", "generosity", "listening"],
  Confident:       ["character", "faith", "decisions", "integrity"],
  Hardworking:        ["work", "discipline", "responsibility", "patience"],
  Teachable:       ["humility", "listening", "wisdom", "character"],
  Joyful:          ["character", "relationships", "faith", "generosity"],
  Peaceful:        ["conflict", "patience", "self_control", "relationships"],
  Graceful:        ["humility", "conflict", "relationships", "patience"],
  Empathetic:      ["listening", "relationships", "humility", "communication"],
  Content:         ["money", "humility", "patience", "faith"],
  Focused:         ["discipline", "decisions", "self_control", "work"],
  Bold:            ["character", "faith", "decisions", "communication"],
  Helpful:         ["generosity", "responsibility", "relationships", "friendship"],
  "Slow to Anger": ["anger", "patience", "self_control", "communication"],

  // The FAITH category. First theme is what the word most means, as above.
  Trusting:  ["faith", "patience", "humility", "decisions"],
  Obedient:  ["faith", "discipline", "responsibility", "integrity"],
  Prayerful: ["faith", "humility", "listening", "wisdom"],
  Hopeful:   ["faith", "patience", "character", "decisions"],

  // The CHARACTER category.
  "Self-Controlled": ["self_control", "discipline", "anger", "character"],

  // ── The RELATIONSHIPS category ────────────────────────────────────────────
  //
  // Every one of these leads with "relationships" or the specific relational
  // skill it is about, then narrows. The ordering rule is unchanged: the first
  // theme is what the word most means, because `identityMatchScore` weights
  // position, and the curated-pool test requires every hand-picked passage to
  // share at least one theme with the identity it was chosen for.
  //
  // No new themes were invented for these. `ProverbTheme` carries four
  // exhaustive Record maps, and "relationships", "responsibility",
  // "communication", "listening", "generosity", "conflict" and "humility"
  // describe these roles honestly without a "marriage" or "parenting" theme.
  "Better Husband":      ["relationships", "generosity", "responsibility", "listening"],
  "Better Wife":         ["relationships", "communication", "generosity", "character"],
  "Better Father":       ["responsibility", "relationships", "patience", "discipline"],
  "Better Mother":       ["relationships", "patience", "generosity", "communication"],
  "Better Son":          ["humility", "relationships", "responsibility", "listening"],
  "Better Daughter":     ["relationships", "humility", "listening", "patience"],
  "Better Brother":      ["friendship", "relationships", "conflict", "generosity"],
  "Better Sister":       ["relationships", "friendship", "generosity", "communication"],
  "Better Friend":       ["friendship", "relationships", "integrity", "generosity"],
  "Better Listener":     ["listening", "patience", "humility", "relationships"],
  "Better Communicator": ["communication", "wisdom", "listening", "relationships"],
  "More Forgiving":      ["conflict", "relationships", "humility", "generosity"],
  "More Encouraging":    ["communication", "generosity", "relationships", "friendship"],

  // ── The WORK & PURPOSE category ───────────────────────────────────────────
  // Leads with what the word is most about, then narrows — same rule as every
  // category before it. Existing themes only; no new ProverbTheme was invented.
  Productive:       ["work", "discipline", "decisions", "responsibility"],
  Prepared:         ["decisions", "responsibility", "wisdom", "discipline"],
  Excellent:        ["work", "character", "integrity", "discipline"],
  "Good Steward":   ["responsibility", "money", "integrity", "faith"],
  "Servant Leader": ["humility", "generosity", "relationships", "responsibility"],
};

/**
 * How a TYPED identity reaches a theme.
 *
 * Stems, not whole words, so "forgiving" and "forgiveness" both land on
 * conflict without either being listed. Matching is substring-based and
 * deliberately dumb: it is auditable, deterministic, needs no model, and when
 * it finds nothing it says so rather than guessing (see `themesForIdentity`).
 */
export const CONCEPT_KEYWORDS: Record<ProverbTheme, string[]> = {
  humility:       ["humble", "humility", "teachable", "correct", "meek", "modest", "ego",
                   "grateful", "gratitude", "thankful", "respect", "grace"],
  listening:      ["listen", "hear", "attentive", "attention", "present", "notice", "aware",
                   "understand", "empath", "thoughtful"],
  // Anxiety words sit here as well as under faith: "less anxious" is answered
  // by "don't be anxious for tomorrow" and "rest, and wait patiently" — verses
  // this vocabulary reaches through patience, not through faith alone.
  patience:       ["patient", "patience", "wait", "calm", "slow", "unhurried", "still", "rush",
                   "anxious", "anxiety", "worry", "worried", "fear", "afraid"],
  anger:          ["anger", "angry", "temper", "react", "frustrat", "irritat", "snap"],
  self_control:   ["control", "restraint", "steady", "composed", "impulse", "moderat", "urge"],
  discipline:     ["disciplin", "consistent", "consistency", "habit", "follow through",
                   "focus", "diligen", "procrastinat", "steady"],
  work:           ["work", "effort", "productive", "hard-working", "hardworking", "career"],
  integrity:      ["honest", "truth", "integrity", "upright", "transparent", "authentic",
                   "genuine", "sincere"],
  communication:  ["speak", "speech", "word", "communicat", "encourag", "gentle", "tongue",
                   "defensive"],
  conflict:       ["forgiv", "peace", "argu", "conflict", "reconcil", "grudge", "resent"],
  relationships:  ["loving", "love", "kind", "caring", "care", "thoughtful", "considerate",
                   "compassion", "warm", "support", "present with"],
  friendship:     ["friend", "loyal", "companion", "community"],
  generosity:     ["generous", "generosity", "giving", "give", "serve", "service", "help",
                   "sharing", "share", "selfless",
                   // Identity Library word: Servant-Hearted. "servant" does not
                   // contain "serve", so it needs its own stem.
                   "servant"],
  responsibility: ["responsib", "accountab", "reliable", "dependable", "own it", "follow-through"],
  faith:          ["faith", "trust", "pray", "godly", "spiritual", "surrender", "anxious",
                   "anxiety", "worry", "worried", "fear", "afraid", "brave", "courag", "bold",
                   // Identity Library words: Obedient, Hopeful.
                   "obedien", "hope"],
  wisdom:         ["wise", "wisdom", "learn", "curious", "understand", "discern", "teach"],
  decisions:      ["intentional", "deliberate", "decisive", "purposeful", "plan", "choos",
                   "decide", "decision"],
  character:      ["character", "grow", "growth", "better person", "integrity", "principle",
                   "joy", "confident", "confidence"],
  influences:     ["influence", "environment", "input", "surround", "consume"],
  money:          ["money", "spend", "budget", "steward", "saving", "content", "finance"],
};

/**
 * Themes for the broader-Bible verses, keyed by the id in inspiration/verse.ts.
 *
 * The verse's own words decide its themes — "he who answers before he hears" is
 * listening whatever the reader wants it to be about. TAGS ONLY: no Scripture
 * text appears in this map.
 */
export const VERSE_THEMES: Record<string, ProverbTheme[]> = {
  ver_01: ["faith", "humility", "decisions"],
  ver_02: ["friendship", "influences", "character"],
  ver_03: ["humility", "integrity", "faith"],
  ver_04: ["listening", "anger", "patience", "communication"],
  ver_05: ["patience", "discipline", "faith", "responsibility"],
  ver_06: ["communication", "anger", "conflict"],
  ver_07: ["money", "faith", "character"],
  ver_08: ["character", "self_control", "influences"],
  ver_09: ["friendship", "relationships", "work"],
  ver_10: ["character", "influences", "faith"],
  ver_11: ["patience", "faith", "self_control"],
  ver_12: ["work", "integrity", "faith"],
  ver_13: ["humility", "character"],
  ver_14: ["influences", "friendship", "wisdom"],
  ver_15: ["humility", "relationships", "character"],
  ver_16: ["discipline", "work", "decisions"],
  ver_17: ["wisdom", "decisions", "discipline"],
  ver_18: ["discipline", "patience", "humility"],
  ver_19: ["generosity", "money", "relationships"],
  ver_20: ["conflict", "relationships", "patience"],
  ver_21: ["listening", "communication", "humility"],
  ver_22: ["self_control", "character", "anger"],
  ver_23: ["patience", "faith", "decisions"],
  ver_24: ["anger", "patience", "conflict"],
  ver_25: ["faith", "wisdom", "decisions"],
  ver_26: ["communication", "self_control", "wisdom"],
  ver_27: ["faith", "responsibility", "integrity"],
  ver_28: ["integrity", "character"],
  ver_29: ["integrity", "responsibility", "discipline"],
  ver_30: ["integrity", "humility", "character"],
  ver_31: ["communication", "relationships", "character"],
  ver_32: ["friendship", "relationships"],
  ver_33: ["patience", "relationships", "humility"],
  ver_34: ["relationships", "generosity", "character"],
  ver_35: ["patience", "wisdom", "decisions"],
  ver_36: ["conflict", "relationships", "humility"],
  ver_37: ["humility", "listening", "wisdom"],
  ver_38: ["humility", "patience", "faith"],
  ver_39: ["patience", "faith", "discipline"],
  ver_40: ["anger", "patience", "self_control"],
  ver_41: ["patience", "character", "faith"],
  ver_42: ["character", "faith", "work"],
  ver_43: ["decisions", "listening", "humility"],
  ver_44: ["faith", "patience", "decisions"],
  ver_45: ["character", "faith", "self_control"],
  ver_46: ["friendship", "generosity", "relationships"],
  ver_47: ["discipline", "work", "responsibility"],
  ver_48: ["faith", "work", "integrity"],
  ver_49: ["relationships", "conflict", "generosity"],
  ver_50: ["patience", "faith", "self_control"],
};

/** The verse number, or range, out of a reference like "James 1:19". */
function verseOf(reference: string): string {
  return reference.split(":")[1] ?? "";
}

/**
 * The broader-Bible pool RECEIVE falls back to.
 *
 * Adapted from `inspiration/verse.ts` into the same passage shape the Proverbs
 * library uses, so every surface downstream — display, translation credit, the
 * CARRY suggestions — works on it unchanged. The `text` is taken VERBATIM from
 * that file; `takeaway` is its Becoming+ reflection, which is our writing and is
 * never presented as Scripture.
 */
export const FALLBACK_PASSAGES: ProverbPassage[] = VERSE
  .filter(v => !!v.reference && !!VERSE_THEMES[v.id])
  .map(v => ({
    id:        v.id,
    reference: v.reference!,
    verse:     verseOf(v.reference!),
    themes:    VERSE_THEMES[v.id],
    text:      { [DEFAULT_TRANSLATION_ID]: v.inspiration },
    takeaway:  v.reflection,
  }));

export function fallbackPassageById(id: string): ProverbPassage | undefined {
  return FALLBACK_PASSAGES.find(p => p.id === id);
}
