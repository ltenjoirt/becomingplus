// ─────────────────────────────────────────────────────────────────────────────
// Grow Today selection.
//
// Pure, dependency-free, and deliberately simple: pick an item the user hasn't
// just seen, honouring their faith preference. There is no recommendation
// engine here and none is implied.
//
// The personalization hook is `preferredAreas`: pass the growthAreas chosen at
// onboarding and matching items are weighted forward. It is OFF by default so
// Phase 4B rotates evenly, but the seam exists so a later phase can turn it on
// (and add completed-lesson / weak-area signals) without reshaping anything.
// ─────────────────────────────────────────────────────────────────────────────

import {
  GROW_TODAY_ITEMS, growTodayPool, CATEGORY_AREA,
  type GrowTodayItem,
} from "../constants/growTodayContent";
import type { CoreAreaId } from "../constants/coreAreas";

/** How many recently-shown ids to remember, so nothing repeats too soon. */
export const RECENT_MEMORY = 12;

export function itemById(id: string): GrowTodayItem | undefined {
  return GROW_TODAY_ITEMS.find(i => i.id === id);
}

/**
 * Pick the next item.
 *
 * @param faithEnabled  from the user's faithPreference — false hides every
 *                      faith-gated item entirely.
 * @param recentIds     most-recently-shown first. Excluded where possible.
 * @param preferredAreas optional; matching categories are entered twice in the
 *                      draw, which biases without ever excluding.
 * @param rand          injectable for tests.
 */
export function pickGrowTodayItem(
  faithEnabled: boolean,
  recentIds: string[] = [],
  preferredAreas: CoreAreaId[] = [],
  rand: () => number = Math.random,
): GrowTodayItem | null {
  const pool = growTodayPool(faithEnabled);
  if (pool.length === 0) return null;

  // Never repeat what's in memory — unless that would leave nothing, in which
  // case fall back to "anything except the one on screen right now".
  const recent = new Set(recentIds.slice(0, RECENT_MEMORY));
  let candidates = pool.filter(i => !recent.has(i.id));
  if (candidates.length === 0) {
    const current = recentIds[0];
    candidates = pool.filter(i => i.id !== current);
    if (candidates.length === 0) candidates = pool;   // single-item pool
  }

  // Weight (not filter) toward the areas the user said they care about.
  const weighted = preferredAreas.length > 0
    ? candidates.flatMap(i =>
        preferredAreas.includes(CATEGORY_AREA[i.category]) ? [i, i] : [i])
    : candidates;

  return weighted[Math.floor(rand() * weighted.length)] ?? null;
}

/** Push an id onto the recent list, newest first, capped. */
export function rememberShown(recentIds: string[], id: string): string[] {
  return [id, ...recentIds.filter(x => x !== id)].slice(0, RECENT_MEMORY);
}
