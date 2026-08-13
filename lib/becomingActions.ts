// ─────────────────────────────────────────────────────────────────────────────
// Becoming Action selection.
//
// Pure and dependency-free, in the same shape as `lib/growToday.ts`. There is no
// recommendation engine here and none is implied — it picks one action the user
// hasn't just been given, honouring their faith preference and their weekly
// focus area.
//
// ONE action per day. The whole point of the BECOME step is that it does not
// hand out a list, so nothing here returns more than one.
//
// The focus area is a WEIGHT, not a filter. Someone who chose Finances this week
// should mostly get Finances actions, but a week of nothing but money would be a
// worse product than an occasional detour — and a hard filter would make an area
// with thin content repeat inside a fortnight.
// ─────────────────────────────────────────────────────────────────────────────

import {
  BECOMING_ACTIONS, ACTIONS_BY_AREA, ACTIONS_BY_IDENTITY, IDENTITY_ACTIONS,
  type BecomingAction,
} from "../constants/becomingActions";
import { IDENTITY_THEMES } from "../constants/identityScripture";
import type { ProverbTheme } from "../constants/proverbs";
import { IDENTITY_WORDS, type IdentityWord } from "../constants/todayContent";
import { BECOMING_AREA_IDS, type BecomingAreaId } from "../constants/becomingAreas";

/** How many recently-given ids to remember, so nothing repeats too soon. */
export const RECENT_MEMORY = 21;

/** How many extra times a focus-area action is entered in the draw. */
export const FOCUS_WEIGHT = 4;

/**
 * Resolve any action by id — area library OR identity library.
 *
 * Re-exported from constants rather than reimplemented. This module used to
 * carry its own copy that searched only `BECOMING_ACTIONS`, so once LIVE began
 * handing out identity actions (`idn_*`) every saved id resolved to undefined
 * and the step rendered its empty state. Two functions with one name is how
 * that happened; there is now one.
 */
export { actionById } from "../constants/becomingActions";

/** Every action available to this user, before any focus weighting. */
export function actionPool(faithEnabled: boolean): BecomingAction[] {
  return faithEnabled
    ? BECOMING_ACTIONS
    : BECOMING_ACTIONS.filter(a => !a.faithExplicit);
}

/** The actions in one area, minus anything the user's faith preference hides. */
export function actionsForArea(
  area: BecomingAreaId,
  faithEnabled: boolean,
): BecomingAction[] {
  const all = ACTIONS_BY_AREA[area] ?? [];
  return faithEnabled ? all : all.filter(a => !a.faithExplicit);
}

/**
 * Pick today's ONE Becoming Action.
 *
 * @param faithEnabled from `faithPreference` — false removes every action that
 *                     presupposes prayer, Scripture, church or worship.
 * @param recentIds    most-recently-given first. Excluded where possible.
 * @param focusArea    the area chosen at the weekly Growth Wheel, if any.
 *                     Weighted forward; never the only thing that can appear.
 * @param rand         injectable for tests.
 */
export function pickBecomingAction(
  faithEnabled: boolean,
  recentIds: string[] = [],
  focusArea: BecomingAreaId | null = null,
  rand: () => number = Math.random,
): BecomingAction | null {
  const pool = actionPool(faithEnabled);
  if (pool.length === 0) return null;

  // Never repeat what's in memory — unless that would leave nothing, in which
  // case fall back to "anything except the one given most recently".
  const recent = new Set(recentIds.slice(0, RECENT_MEMORY));
  let candidates = pool.filter(a => !recent.has(a.id));
  if (candidates.length === 0) {
    const current = recentIds[0];
    candidates = pool.filter(a => a.id !== current);
    if (candidates.length === 0) candidates = pool;
  }

  // Weight toward the focus area without ever excluding the rest.
  const weighted = focusArea
    ? candidates.flatMap(a =>
        a.area === focusArea ? Array<BecomingAction>(FOCUS_WEIGHT + 1).fill(a) : [a])
    : candidates;

  return weighted[Math.floor(rand() * weighted.length)] ?? null;
}

// ─────────────────────────────────────────────────────────────────────────────
// LIVE — the action for the identity BECOME recorded
//
// The user does not choose here. They already made the choice that matters, one
// step earlier, and this hands them one way to practice it today.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Match what the user typed or tapped to a built-in identity.
 *
 * Case and stray whitespace are forgiven, because "humble" and "Humble " are
 * plainly the same answer. NOTHING ELSE is guessed: a word we do not hold
 * actions for returns null rather than being quietly bent toward the nearest
 * one, which would hand someone practicing "Forgiving" an exercise in patience
 * and call it their choice.
 */
export function builtInIdentity(identity: string | null | undefined): IdentityWord | null {
  const want = (identity ?? "").trim().toLowerCase();
  if (!want) return null;
  return IDENTITY_WORDS.find(w => w.toLowerCase() === want) ?? null;
}

/** Every action that practices one identity, minus anything faith hides. */
export function actionsForIdentity(
  identity: string | null | undefined,
  faithEnabled: boolean,
): BecomingAction[] {
  const word = builtInIdentity(identity);
  if (!word) return [];
  const all = ACTIONS_BY_IDENTITY[word] ?? [];
  return faithEnabled ? all : all.filter(a => !a.faithExplicit);
}

/**
 * Today's ONE action, for the identity the user chose.
 *
 * A built-in identity draws only from its OWN actions — this is a filter, not a
 * weighting, because an action that doesn't practice the identity is the bug
 * this exists to fix. Rotation comes from skipping what was given recently, so
 * choosing Humble on two different days is two different practices.
 *
 * A CUSTOM identity has no actions of its own. Rather than inventing one or
 * pretending some unrelated task fits, it falls back to the existing area
 * library — the honest best available — and the screen still shows the user's
 * own word. See `pickBecomingAction`.
 */
export function pickActionForIdentity(
  identity: string | null | undefined,
  faithEnabled: boolean,
  recentIds: string[] = [],
  focusArea: BecomingAreaId | null = null,
  rand: () => number = Math.random,
): BecomingAction | null {
  const pool = actionsForIdentity(identity, faithEnabled);
  if (pool.length === 0) return pickBecomingAction(faithEnabled, recentIds, focusArea, rand);

  const recent = new Set(recentIds.slice(0, RECENT_MEMORY));
  let candidates = pool.filter(a => !recent.has(a.id));
  if (candidates.length === 0) {
    // Everything for this identity has been given lately. Anything but the very
    // last one is still better than repeating this morning's.
    candidates = pool.filter(a => a.id !== recentIds[0]);
    if (candidates.length === 0) candidates = pool;
  }
  return candidates[Math.floor(rand() * candidates.length)] ?? null;
}

/**
 * The identity actions that suit a set of THEMES.
 *
 * How a custom identity reaches a real practice: each identity action inherits
 * the themes of the identity it belongs to (constants/identityScripture), so
 * "Better listener" — which resolves to `listening` — finds the actions written
 * for Attentive and Present rather than a generic task from the area library.
 *
 * Scored, not filtered, so the closest identity leads.
 */
/**
 * How much an action is about the themes asked for.
 *
 * The leading theme — the one the identity and the verse agreed on — counts for
 * most, so an action written for exactly today's idea outranks one that merely
 * shares the identity's fourth theme.
 */
export function themeScore(
  action: BecomingAction,
  themes: readonly ProverbTheme[],
): number {
  const owned = action.themes ?? [];
  let score = 0;
  themes.forEach((theme, i) => {
    if (owned.includes(theme)) score += Math.max(themes.length - i, 1);
  });
  return score;
}

export function actionsForThemes(
  themes: readonly ProverbTheme[],
  faithEnabled: boolean,
): { action: BecomingAction; score: number }[] {
  if (themes.length === 0) return [];
  const pool = faithEnabled ? IDENTITY_ACTIONS : IDENTITY_ACTIONS.filter(a => !a.faithExplicit);
  return pool
    .map(action => {
      // The action's own themes first — they describe the practice itself.
      // Its identity's themes are the fallback for anything untagged.
      const owned = action.themes?.length
        ? action.themes
        : (IDENTITY_THEMES[action.identity!] ?? []);
      let score = 0;
      themes.forEach((theme, i) => {
        const at = owned.indexOf(theme);
        if (at === -1) return;
        // Central to the practice AND central to what the user typed counts most.
        score += Math.max(themes.length - i, 1) + (at === 0 ? 1 : 0);
      });
      return { action, score };
    })
    .filter(r => r.score > 0)
    .sort((a, b) => b.score - a.score);
}

/** A small stable hash — today's action must not change under the user. */
function seedOf(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

/**
 * Today's ONE action for the whole Foundation.
 *
 * Deterministic, unlike `pickActionForIdentity`: the Foundation is built once
 * and must resolve to the same action on every render, so the day key seeds the
 * choice rather than `Math.random`.
 *
 * A built-in identity draws from its own practices. A CUSTOM one draws from the
 * actions whose identities share its themes — never from the general area
 * library, which is what made a custom identity feel unanswered.
 */
export function actionForFoundation(o: {
  identity?: string | null;
  /** Themes the identity resolved to — from `themesForIdentity`. */
  themes?: readonly ProverbTheme[];
  dateKey: string;
  faithEnabled?: boolean;
  recentIds?: readonly string[];
}): BecomingAction | null {
  const faithOn = o.faithEnabled ?? true;
  const recent  = new Set(o.recentIds ?? []);
  const seed    = seedOf(o.dateKey);

  // ── The fallback hierarchy ────────────────────────────────────────────────
  //
  //   1. the identity's own practices          — a built-in BECOME word
  //   2. actions whose identity shares its themes — a custom word we understood
  //   3. the general area library                — a word we did not understand
  //
  // It descends until something answers. LIVE showing nothing is never a valid
  // outcome of a Foundation the user actually completed.
  const themes = o.themes ?? [];
  const own = actionsForIdentity(o.identity, faithOn);

  // The identity's own practices, RANKED BY TODAY'S SCRIPTURE. `themes` leads
  // with what CARRY drew out of the verse, so Patient on a passage about anger
  // and Patient on a passage about waiting are handed different practices —
  // which is what makes LIVE answer to both halves of the Foundation rather
  // than to the identity alone.
  let pool = own.length > 0
    ? own.map(action => ({ action, score: 1 + themeScore(action, themes) }))
    : actionsForThemes(themes, faithOn);

  if (pool.length === 0) {
    // Nothing recognised. Rather than an empty step, give a real action from
    // the library the app already ships — deterministically, like the rest.
    pool = actionPool(faithOn).map(action => ({ action, score: 1 }));
  }
  if (pool.length === 0) return null;

  // Recency outranks the score, and it is measured rather than tested. An
  // unseen practice sorts ahead of every seen one; among the seen, the one
  // given longest ago comes first. `recentIds` is newest-first, so a larger
  // index means longer ago — which is what makes an identity cycle all seven of
  // its practices before any of them comes back, instead of the top-scoring one
  // reappearing once every action is in memory.
  const recentIds = o.recentIds ?? [];
  const lastSeen = (id: string) => {
    const i = recentIds.indexOf(id);
    return i === -1 ? Infinity : i;
  };

  const staleness = Math.max(...pool.map(r => lastSeen(r.action.id)));
  const oldest    = pool.filter(r => lastSeen(r.action.id) === staleness);

  // Within the equally-stale set, today's Scripture decides.
  const best  = Math.max(...oldest.map(r => r.score));
  const level = oldest.filter(r => r.score === best).map(r => r.action);
  return level[seed % level.length] ?? null;
}

/** True when LIVE's action was drawn for this exact identity. */
export function actionMatchesIdentity(
  action: BecomingAction | null | undefined,
  identity: string | null | undefined,
): boolean {
  const word = builtInIdentity(identity);
  return !!action && !!word && action.identity === word;
}

/** Push an id onto the recent list, newest first, capped. */
export function rememberGiven(recentIds: string[], id: string): string[] {
  return [id, ...recentIds.filter(x => x !== id)].slice(0, RECENT_MEMORY);
}

/**
 * How many days an area can supply before it must repeat itself.
 *
 * Used to check that choosing a focus area is actually worth offering: an area
 * that runs dry in three days makes the weekly Growth Wheel a promise the
 * content can't keep.
 */
export function daysOfContent(
  area: BecomingAreaId,
  faithEnabled: boolean,
): number {
  return actionsForArea(area, faithEnabled).length;
}

/** Areas that can't sustain a full week of daily focus, at this faith setting. */
export function areasThinnerThanAWeek(faithEnabled: boolean): BecomingAreaId[] {
  return BECOMING_AREA_IDS.filter(id => daysOfContent(id, faithEnabled) < 7);
}

/**
 * The areas a user can actually choose as a weekly focus.
 *
 * All twelve, unless faith content is off — in which case Faith is dropped
 * rather than offered as an area that would hand them almost nothing. This is
 * the one area whose content is faith-gated end to end; every other area keeps
 * a full week of actions with faith off (asserted in test).
 */
export function selectableAreas(faithEnabled: boolean): BecomingAreaId[] {
  return faithEnabled
    ? BECOMING_AREA_IDS
    : BECOMING_AREA_IDS.filter(id => id !== "faith");
}
