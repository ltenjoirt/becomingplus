// ─────────────────────────────────────────────────────────────────────────────
// Speak Life — pure logic.
//
// No React, no storage, no Firestore: list validation, daily-completion checks,
// suggestion ordering and statement→action pairing all live here so they can be
// tested directly and reused by any surface.
//
// Nothing in this feature involves a second person, and nothing records,
// uploads or analyses audio. The press-and-hold interaction in the UI is a
// deliberate act of participation, not verification, and this module makes no
// claim about what was actually said.
// ─────────────────────────────────────────────────────────────────────────────

import {
  DAILY_AFFIRMATIONS, IDENTITY_AFFIRMATIONS, OWN_AFFIRMATION_MAX,
  type DailyAffirmation,
} from "../constants/speakLifeContent";
import { IDENTITY_WORDS } from "../constants/todayContent";
import { IDENTITY_THEMES } from "../constants/identityScripture";
import { builtInIdentityWord, themesForIdentity } from "./identityScripture";
import {
  SUGGESTED_STATEMENTS, SPEAK_LIFE_ACTIONS, MIN_STATEMENTS, MAX_STATEMENTS,
  CUSTOM_STATEMENT_MAX, suggestedById,
  type SpeakLifeCategory, type SuggestedStatement, type SpeakLifeAction,
} from "../constants/speakLifeContent";
import type { FaithPreference } from "../constants/onboardingContent";

/** A statement on the user's own list. */
export type SpeakLifeStatement = {
  id:        string;
  text:      string;
  category:  SpeakLifeCategory;
  isCustom:  boolean;
  faithBased: boolean;
  /** Passage this echoes, for suggested faith statements. Never a quotation. */
  echoes?:   string;
};

export type SpeakLifeData = {
  statements: SpeakLifeStatement[];
  /** Local date key of the last completed run, e.g. "2026-8-9". */
  completedDate?: string;
  /** Optional free-text answer to "how will you live this today?". */
  lastReflection?: { date: string; statementId: string; text: string };
  /**
   * What was actually spoken today, and where it came from.
   *
   * Additive and optional: data written before this field existed simply has no
   * `spoken`, which reads as "not spoken today" and costs the user nothing.
   * Re-opening Speak Life after completing it shows THIS text back, so the user
   * sees the line they committed to rather than a fresh draw.
   */
  spoken?: { date: string; text: string; source: "library" | "own" };
};

export const EMPTY_SPEAK_LIFE: SpeakLifeData = { statements: [] };

// ── Setup state ──────────────────────────────────────────────────────────────

export function needsSetup(d: SpeakLifeData | null): boolean {
  return (d?.statements.length ?? 0) < MIN_STATEMENTS;
}

export function isValidList(statements: SpeakLifeStatement[]): boolean {
  return statements.length >= MIN_STATEMENTS && statements.length <= MAX_STATEMENTS;
}

/** Why a list can't be saved yet, or null when it's fine. */
export function listError(statements: SpeakLifeStatement[]): string | null {
  if (statements.length < MIN_STATEMENTS) {
    const need = MIN_STATEMENTS - statements.length;
    return `Choose ${need} more ${need === 1 ? "statement" : "statements"}.`;
  }
  if (statements.length > MAX_STATEMENTS) return `Choose at most ${MAX_STATEMENTS}.`;
  return null;
}

/**
 * Removing is blocked when it would drop the list below the minimum — the user
 * has to swap rather than silently end up with an invalid list.
 */
export function canRemove(statements: SpeakLifeStatement[]): boolean {
  return statements.length > MIN_STATEMENTS;
}

export function canAdd(statements: SpeakLifeStatement[]): boolean {
  return statements.length < MAX_STATEMENTS;
}

// ── Building statements ──────────────────────────────────────────────────────

export function fromSuggestion(s: SuggestedStatement): SpeakLifeStatement {
  return {
    id: s.id, text: s.text, category: s.category,
    isCustom: false, faithBased: !!s.faithBased, echoes: s.echoes,
  };
}

/** Custom ids are namespaced so they can never collide with a suggestion id. */
export function makeCustomStatement(
  text: string,
  category: SpeakLifeCategory = "character",
  idSuffix: string = String(Math.floor(Math.random() * 1e9)),
): SpeakLifeStatement | null {
  const clean = text.trim().slice(0, CUSTOM_STATEMENT_MAX);
  if (clean.length === 0) return null;
  return { id: `custom_${idSuffix}`, text: clean, category, isCustom: true, faithBased: false };
}

export function isCustomId(id: string): boolean {
  return id.startsWith("custom_");
}

// ─────────────────────────────────────────────────────────────────────────────
// Saving an affirmation
//
// Saved affirmations ARE `statements` — the field this feature has always had,
// already persisted to users/{id}/speakLife/config and already carrying
// `isCustom` for the ones the user wrote. Bookmarking today's line adds to that
// list rather than starting a second store, so nothing has to be reconciled and
// a user's existing statements simply appear as already saved.
// ─────────────────────────────────────────────────────────────────────────────

/** Case- and punctuation-insensitive identity, so one line can't be saved twice. */
export function affirmationKey(text: string): string {
  return text.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function isAffirmationSaved(d: SpeakLifeData | null, text: string): boolean {
  const key = affirmationKey(text);
  if (!key) return false;
  return (d?.statements ?? []).some(s => affirmationKey(s.text) === key);
}

/** The saved statement matching this text, or null. */
export function savedAffirmation(
  d: SpeakLifeData | null,
  text: string,
): SpeakLifeStatement | null {
  const key = affirmationKey(text);
  if (!key) return null;
  return (d?.statements ?? []).find(s => affirmationKey(s.text) === key) ?? null;
}

/**
 * Save a line the user wants to keep speaking.
 *
 * Idempotent: saving something already on the list returns the data unchanged,
 * so a double tap cannot produce two copies. Newest first, because the list is
 * read as "what I am carrying now" rather than as a history.
 */
export function withSavedAffirmation(
  d: SpeakLifeData,
  text: string,
  opts: { isCustom?: boolean; idSuffix?: string } = {},
): SpeakLifeData {
  const clean = text.trim().slice(0, OWN_AFFIRMATION_MAX);
  if (!clean || isAffirmationSaved(d, clean)) return d;

  const suffix = opts.idSuffix ?? String(Math.floor(Math.random() * 1e9));
  const saved: SpeakLifeStatement = {
    id: `${opts.isCustom ? "custom" : "saved"}_${suffix}`,
    text: clean,
    // The library's own categories describe the setup-era statements; a daily
    // affirmation has no category of its own, and "character" is the honest
    // neutral rather than inventing one.
    category: "character",
    isCustom: !!opts.isCustom,
    faithBased: false,
  };
  return { ...d, statements: [saved, ...d.statements] };
}

/** Remove one, by id. Unknown ids are a no-op rather than an error. */
export function withoutSavedAffirmation(d: SpeakLifeData, id: string): SpeakLifeData {
  const statements = d.statements.filter(s => s.id !== id);
  return statements.length === d.statements.length ? d : { ...d, statements };
}

/** Everything the user is carrying, newest first. */
export function savedAffirmations(d: SpeakLifeData | null): SpeakLifeStatement[] {
  return d?.statements ?? [];
}

/** True for a line the user wrote themselves — shown as "My Own". */
export function isOwnAffirmation(s: SpeakLifeStatement): boolean {
  return s.isCustom;
}

// ── Suggestions, ordered by faith preference ─────────────────────────────────

/**
 * Suggestions in the order they should be offered.
 *
 * "yes"       → faith statements lead.
 * "sometimes" → they're available but never at the top, so they don't dominate.
 * "no"/unset  → not suggested at all.
 *
 * The capability is never removed: `includeFaith` can bring them back the
 * moment the preference changes, and a faith statement already on a user's list
 * is untouched by any of this.
 */
export function suggestionsFor(
  pref?: FaithPreference | null,
  includeFaith = true,
): SuggestedStatement[] {
  const faith  = SUGGESTED_STATEMENTS.filter(s => s.faithBased);
  const others = SUGGESTED_STATEMENTS.filter(s => !s.faithBased);

  if (!includeFaith || pref === "no" || pref == null) return others;
  if (pref === "yes") return [...faith, ...others];
  return [...others, ...faith];      // "sometimes" — present, not prominent
}

// ── Daily completion ─────────────────────────────────────────────────────────
// Keyed by LOCAL calendar day, so completion survives a restart, resets at
// local midnight, and never depends on anyone else.

export function localDayKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function isCompletedToday(d: SpeakLifeData | null, now: Date = new Date()): boolean {
  return !!d?.completedDate && d.completedDate === localDayKey(now);
}

export function withCompletedToday(d: SpeakLifeData, now: Date = new Date()): SpeakLifeData {
  return { ...d, completedDate: localDayKey(now) };
}

// ── Statement → action pairing ───────────────────────────────────────────────

/**
 * Pick the statement to build today's action from, and the action itself.
 *
 * Deterministic per day so it doesn't churn while the user is on the screen,
 * and rotated by day so the same pairing doesn't recur. A CUSTOM statement has
 * no library action — the UI asks the user how they'll live it instead, which
 * is why `action` can be null.
 */
export function todaysPairing(
  statements: SpeakLifeStatement[],
  now: Date = new Date(),
): { statement: SpeakLifeStatement; action: SpeakLifeAction | null } | null {
  if (statements.length === 0) return null;

  const dayIndex = Math.floor(
    new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() / 86_400_000,
  );
  const statement = statements[dayIndex % statements.length];

  if (statement.isCustom) return { statement, action: null };

  const pool = SPEAK_LIFE_ACTIONS.filter(a => a.category === statement.category);
  if (pool.length === 0) return { statement, action: null };
  return { statement, action: pool[dayIndex % pool.length] };
}

/** Restores full statement data for a suggested id (e.g. after a content update). */
export function rehydrate(s: SpeakLifeStatement): SpeakLifeStatement {
  if (s.isCustom) return s;
  const src = suggestedById(s.id);
  return src ? { ...fromSuggestion(src) } : s;
}

export { MIN_STATEMENTS, MAX_STATEMENTS, CUSTOM_STATEMENT_MAX };

// ─────────────────────────────────────────────────────────────────────────────
// Daily affirmation — one per local day.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The pool to draw today's line from.
 *
 * The library rotation, PLUS anything the user has written for themselves —
 * their own Speak Life statements, including lines sent across from the
 * Becoming Statement in Journey. Without this, a user who deliberately added
 * their own words would never see them again, which would make that handoff a
 * broken promise.
 *
 * Faith-gated library lines drop out when faith content is off. A user's OWN
 * words are never filtered — they wrote them.
 */
export function affirmationPool(
  d: SpeakLifeData | null,
  faithEnabled: boolean = true,
): { id: string; text: string }[] {
  const library = DAILY_AFFIRMATIONS
    .filter(a => faithEnabled || !a.faithBased)
    .map(a => ({ id: a.id, text: a.text }));
  const own = (d?.statements ?? []).map(s => ({ id: s.id, text: s.text }));
  return [...library, ...own];
}

/**
 * Today's affirmation.
 *
 * Index-based on the day number, so it is FIXED for the whole local day (it
 * cannot change under the user mid-read) and rotates predictably. Not random:
 * a random draw would sometimes repeat two days running, which reads as a bug.
 */
export function affirmationForDay(
  d: SpeakLifeData | null,
  now: Date = new Date(),
  faithEnabled: boolean = true,
): { id: string; text: string } | null {
  const pool = affirmationPool(d, faithEnabled);
  if (pool.length === 0) return null;
  const dayNumber = Math.floor(
    new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() / 86_400_000,
  );
  return pool[dayNumber % pool.length];
}

// ─────────────────────────────────────────────────────────────────────────────
// Today's affirmation, for today's identity
//
// Speak Life reads the SAME saved Foundation the rest of the app runs on. It
// never picks a category of its own and never rotates independently: the user
// decided who to practice becoming this morning, and this is that decision said
// out loud.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The affirmation for an identity — tapped or typed.
 *
 * A built-in word has one of its own. Anything typed is read for meaning
 * against the same theme vocabulary RECEIVE and LIVE use, and takes the
 * affirmation of the identity that shares its themes most closely — so "better
 * listener" says the listening line rather than something unrelated. The user's
 * own word is never replaced; only the sentence is chosen for them.
 *
 * Null when the identity means nothing we can match, which is the only case
 * where the caller falls back to the general library.
 */
export function affirmationForIdentity(
  identity: string | null | undefined,
): { id: string; text: string } | null {
  const word = builtInIdentityWord(identity);
  if (word) return { id: `idn_aff_${word}`, text: IDENTITY_AFFIRMATIONS[word] };

  const themes = themesForIdentity(identity);
  if (themes.length === 0) return null;

  // Score every identity we hold a line for by how much of the meaning it
  // shares, leading theme weighted highest — the same rule LIVE uses to find
  // an action for a typed identity.
  let best: { word: string; score: number } | null = null;
  for (const candidate of IDENTITY_WORDS) {
    const owned = IDENTITY_THEMES[candidate] ?? [];
    let score = 0;
    themes.forEach((theme, i) => {
      const at = owned.indexOf(theme);
      if (at === -1) return;
      score += Math.max(themes.length - i, 1) + (at === 0 ? 1 : 0);
    });
    if (score > 0 && (!best || score > best.score)) best = { word: candidate, score };
  }
  if (!best) return null;
  return { id: `idn_aff_${best.word}`, text: IDENTITY_AFFIRMATIONS[best.word] };
}

/**
 * What Speak Life should show today.
 *
 * In order: what was already spoken today, then today's identity, then the
 * general library. The identity wins over the rotation whenever there is one —
 * a generic line while a Foundation exists is the bug this replaced.
 */
export function affirmationToSpeak(o: {
  data: SpeakLifeData | null;
  identity?: string | null;
  now?: Date;
  faithEnabled?: boolean;
}): { id: string; text: string; source: "spoken" | "identity" | "library" } | null {
  const now = o.now ?? new Date();

  const already = spokenToday(o.data, now);
  if (already) return { id: "spoken", text: already.text, source: "spoken" };

  const forIdentity = affirmationForIdentity(o.identity);
  if (forIdentity) return { ...forIdentity, source: "identity" };

  const daily = affirmationForDay(o.data, now, o.faithEnabled ?? true);
  return daily ? { ...daily, source: "library" } : null;
}

/** What the user spoke today, or null. Survives a restart within the day. */
export function spokenToday(
  d: SpeakLifeData | null,
  now: Date = new Date(),
): { text: string; source: "library" | "own" } | null {
  if (!d?.spoken || d.spoken.date !== localDayKey(now)) return null;
  return { text: d.spoken.text, source: d.spoken.source };
}

/**
 * Record the speaking, and mark the day complete in one step.
 *
 * Only ONE completion per calendar day: writing again on the same day replaces
 * the recorded line rather than adding a second, and `completedDate` is simply
 * re-stamped with the same key. Returns unchanged data for empty text.
 */
export function withSpoken(
  d: SpeakLifeData,
  text: string,
  source: "library" | "own",
  now: Date = new Date(),
): SpeakLifeData {
  const clean = text.trim().slice(0, OWN_AFFIRMATION_MAX);
  if (!clean) return d;
  return {
    ...withCompletedToday(d, now),
    spoken: { date: localDayKey(now), text: clean, source },
  };
}
