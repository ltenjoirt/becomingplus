import {
  CATEGORIES, CATEGORY_IDS, categoryPool, inspirationById as lookupById,
  sanitize, type Inspiration, type InspirationCategory,
} from "../constants/inspiration";
import { CYCLE_LENGTH, dailyIndex } from "./dailyInspiration";
import { localDayIndex, localDateKey } from "./dailyCycle";
import { devNow } from "./devClock";
import { inspirationDayNudge } from "./devOverrides";
import type { BecomingAreaId } from "../constants/becomingAreas";

// ─────────────────────────────────────────────────────────────────────────────
// Inspiration — the service layer.
//
// Everything the screens need, and nothing they should have to work out for
// themselves. Pure: no React, no Firestore, no clock of its own beyond the
// project's dev clock.
//
// The whole feature rests on `getDailyInspiration` being a function rather than
// a stored value. See lib/dailyInspiration for why that settles same-day
// stability, restarts, sign-out, and historical dates in one move.
// ─────────────────────────────────────────────────────────────────────────────

export { CYCLE_LENGTH } from "./dailyInspiration";
export type { Inspiration, InspirationCategory } from "../constants/inspiration";

/**
 * The categories this user can see.
 *
 * Faith-only categories drop out entirely when faith content is off — never
 * partially, so every visible category always has its full fifty and its
 * rotation stays intact.
 */
export function inspirationCategories(faithEnabled: boolean): InspirationCategory[] {
  return CATEGORIES.filter(c => faithEnabled || !c.faithOnly).map(c => c.id);
}

export function isCategoryVisible(category: InspirationCategory, faithEnabled: boolean): boolean {
  return inspirationCategories(faithEnabled).includes(category);
}

/**
 * Today's inspiration for one category.
 *
 * Deterministic in (category, local calendar day). Calling it twice returns the
 * same item; calling it tomorrow returns a different one; calling it for a date
 * in the past returns what that date had.
 */
export function getDailyInspiration(
  category: InspirationCategory,
  date: Date = devNow(),
): Inspiration | null {
  const pool = categoryPool(category);
  if (pool.length === 0) return null;
  const index = dailyIndex(category, localDayIndex(date), pool.length);
  const item = pool[index];
  return item ? sanitize(item) : null;
}

/**
 * What a given day held, resolved from its date key.
 *
 * There is no stored assignment table to consult and none to fall out of sync —
 * the answer is recomputed, and recomputation is exact.
 */
export function getHistoricalInspiration(
  category: InspirationCategory,
  dateKey: string,
): Inspiration | null {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return null;
  return getDailyInspiration(category, new Date(y, m - 1, d));
}

/** Today's inspiration across every visible category, in display order. */
export function getDailySet(
  faithEnabled: boolean,
  date: Date = devNow(),
): Inspiration[] {
  return inspirationCategories(faithEnabled)
    .map(c => getDailyInspiration(c, date))
    .filter((i): i is Inspiration => i !== null);
}

/**
 * Seed for choosing WHICH category is featured on a given day.
 *
 * A category name would collide with that category's own item rotation, since
 * both go through `dailyIndex`. This is deliberately not one of them.
 */
const FEATURED_KEY = "__featured__";

/**
 * The one inspiration of the day.
 *
 * Two deterministic steps: pick today's category, then that category's item for
 * today. Both are pure functions of the local date, so the featured card holds
 * still all day, survives a restart, and can be recomputed for any past date.
 *
 * Picking through `dailyIndex` means the categories are visited as a shuffled
 * permutation too — every category features once before any repeats, rather
 * than the same few surfacing by chance.
 */
export function getFeaturedInspiration(
  faithEnabled: boolean,
  date: Date = devNow(),
): Inspiration | null {
  const visible = inspirationCategories(faithEnabled);
  if (visible.length === 0) return null;
  // `inspirationDayNudge()` is 0 in every release build — see lib/devOverrides.
  // It lets the Dev Menu preview other categories without introducing a reroll
  // path: the rotation is still a pure function of the day it is given.
  const day = localDayIndex(date) + inspirationDayNudge();
  const index = dailyIndex(FEATURED_KEY, day, visible.length);
  return getDailyInspiration(visible[index], date);
}

/** What was featured on a given day. Recomputed, so it cannot drift. */
export function getHistoricalFeatured(
  faithEnabled: boolean,
  dateKey: string,
): Inspiration | null {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return null;
  return getFeaturedInspiration(faithEnabled, new Date(y, m - 1, d));
}

/**
 * The line under the Think About It question.
 *
 * Most reflections ask something, and "answer honestly" is right for those.
 * A fifth of them instead point at something to notice, where being told to
 * answer would be asking for a reply that was never requested.
 */
export function reflectionPrompt(item: Inspiration): string {
  return item.reflection.includes("?")
    ? "Take a moment and answer honestly."
    : "Take a moment and sit with this.";
}

export function getInspirationById(id: string): Inspiration | null {
  const found = lookupById(id);
  return found ? sanitize(found) : null;
}

/** Everything in a category. Used by tests and by any future browse-all view. */
export function getCategoryLibrary(category: InspirationCategory): Inspiration[] {
  return categoryPool(category).map(sanitize);
}

/**
 * Filter by growth area — the personalization seam.
 *
 * Still not called with a user's real focus areas anywhere. This phase ships no
 * recommendation logic; what it ships is the shape that makes one a filter
 * later rather than a re-tagging job.
 */
export function categoriesForArea(
  area: BecomingAreaId, faithEnabled: boolean,
): InspirationCategory[] {
  return CATEGORIES
    .filter(c => (faithEnabled || !c.faithOnly) && c.areas.includes(area))
    .map(c => c.id);
}

// ── Saving ───────────────────────────────────────────────────────────────────
// Reuses the EXISTING `savedInspirations` collection rather than adding a
// second bookmark store. It is already registered in USER_SUBCOLLECTIONS, so
// anything saved before this rebuild is still the user's and still swept on
// account deletion.

export type SavedInspiration = {
  /** The item id. Stable, so improving an item's wording improves saved copies. */
  id: string;
  savedAt: string;
  /**
   * Snapshot of the text at save time, so a saved card still renders if an item
   * is ever retired. Live content is preferred when the id still resolves —
   * see `resolveSaved`.
   */
  inspiration: string;
  reflection: string;
  category: string;
  reference?: string;
};

export function makeSaved(item: Inspiration, now: Date = devNow()): SavedInspiration {
  const out: SavedInspiration = {
    id: item.id,
    savedAt: now.toISOString(),
    inspiration: item.inspiration,
    reflection: item.reflection,
    category: item.category,
  };
  if (item.reference) out.reference = item.reference;
  return out;
}

export function isSaved(saved: Record<string, SavedInspiration>, id: string): boolean {
  return !!saved[id];
}

/** Saved items, newest first. */
export function savedList(saved: Record<string, SavedInspiration>): SavedInspiration[] {
  return Object.values(saved).sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

export type ResolvedSaved = SavedInspiration & { savedOn: string };

/**
 * A saved record joined back to the live library.
 *
 * Prefers current wording where the id still exists, so a saved card benefits
 * from later edits, and falls back to the stored snapshot when it does not.
 * Records written before this rebuild have no `reflection`; those are filled in
 * from the library rather than rendering an empty Think About It.
 */
export function resolveSaved(record: SavedInspiration): ResolvedSaved {
  const live = getInspirationById(record.id);
  return {
    ...record,
    inspiration: live?.inspiration ?? record.inspiration ?? "",
    reflection:  live?.reflection  ?? record.reflection  ?? "",
    category:    live?.category    ?? record.category,
    reference:   live?.reference   ?? record.reference,
    savedOn:     savedDateKey(record),
  };
}

/** Local date key of when this was saved, for the "saved on" line. */
export function savedDateKey(record: SavedInspiration): string {
  const d = new Date(record.savedAt);
  return Number.isNaN(d.getTime()) ? "" : localDateKey(d);
}

export function getSavedInspirations(saved: Record<string, SavedInspiration>): ResolvedSaved[] {
  return savedList(saved).map(resolveSaved);
}

/** Total library size, for tests and for the quality check. */
export function libraryStats() {
  return {
    categories: CATEGORY_IDS.length,
    perCategory: CYCLE_LENGTH,
    total: CATEGORY_IDS.reduce((n, c) => n + categoryPool(c).length, 0),
  };
}
