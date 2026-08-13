// ─────────────────────────────────────────────────────────────────────────────
// Growth Wheel — pure logic.
//
// Filtering, landing selection, repeat avoidance, and the shape of a saved or
// completed entry. No React, no Firestore, no ambient randomness (every pick
// takes an injectable rng), so all of it is directly testable.
//
// The wheel is honest: it only ever lands on a category that still has an
// activity matching the active filters, so the segment it stops on is never a
// lie about what the user is about to be handed.
//
// Nothing here involves a second person. There is no partner, no shared spin,
// no "invite someone" path.
// ─────────────────────────────────────────────────────────────────────────────

import { localDateKey } from "./dailyCycle";
import {
  WHEEL_ACTIVITIES, WHEEL_CATEGORIES, CATEGORY_BY_ID,
  TIME_OPTIONS, COST_OPTIONS, LOCATION_OPTIONS, ENERGY_OPTIONS,
  NO_FILTERS, WHEEL_REFLECTION_MAX,
  type WheelActivity, type WheelCategory, type WheelCategoryId,
  type WheelFilters, type TimeBand, type CostBand, type LocationBand, type EnergyBand,
} from "../constants/growthWheelContent";

export type { WheelActivity, WheelCategory, WheelCategoryId, WheelFilters };

/** How many recent results to remember so the wheel doesn't repeat itself. */
export const RECENT_MEMORY = 12;

export type Rng = () => number;

// ── Lookup ───────────────────────────────────────────────────────────────────

export function activityById(id: string): WheelActivity | null {
  return WHEEL_ACTIVITIES.find(a => a.id === id) ?? null;
}

export function categoryById(id: WheelCategoryId): WheelCategory | null {
  return CATEGORY_BY_ID[id] ?? null;
}

/**
 * The categories that appear on the wheel for this user. Faith-only categories
 * are hidden entirely when faith content is switched off — the segment does not
 * exist, rather than existing and never being landed on.
 */
export function visibleCategories(faithOn: boolean): WheelCategory[] {
  return WHEEL_CATEGORIES.filter(c => faithOn || !c.faithOnly);
}

export function visibleActivities(faithOn: boolean): WheelActivity[] {
  const allowed = new Set(visibleCategories(faithOn).map(c => c.id));
  return WHEEL_ACTIVITIES.filter(a => allowed.has(a.category));
}

// ── Filters ──────────────────────────────────────────────────────────────────
// An empty axis means "no restriction on this axis". Selections within an axis
// are OR'd; the four axes are AND'd.

export type FilterAxis = keyof WheelFilters;

export function matchesFilters(a: WheelActivity, f: WheelFilters): boolean {
  if (f.time.length     && !f.time.includes(a.time))     return false;
  if (f.cost.length     && !f.cost.includes(a.cost))     return false;
  if (f.energy.length   && !f.energy.includes(a.energy)) return false;
  // `either` is a wildcard: it satisfies whichever location the user asked for.
  if (f.location.length && a.location !== "either" && !f.location.includes(a.location)) return false;
  return true;
}

export function filterActivities(f: WheelFilters, faithOn: boolean): WheelActivity[] {
  return visibleActivities(faithOn).filter(a => matchesFilters(a, f));
}

export function activeFilterCount(f: WheelFilters): number {
  return f.time.length + f.cost.length + f.location.length + f.energy.length;
}

export function hasActiveFilters(f: WheelFilters): boolean {
  return activeFilterCount(f) > 0;
}

export function clearFilters(): WheelFilters {
  return { ...NO_FILTERS, time: [], cost: [], location: [], energy: [] };
}

/** Toggling is the only way filters change — selecting twice deselects. */
export function toggleFilter<A extends FilterAxis>(
  f: WheelFilters,
  axis: A,
  value: WheelFilters[A][number],
): WheelFilters {
  const current = f[axis] as string[];
  const next = current.includes(value as string)
    ? current.filter(v => v !== value)
    : [...current, value as string];
  return { ...f, [axis]: next } as WheelFilters;
}

// ── Labels ───────────────────────────────────────────────────────────────────

export function timeLabel(t: TimeBand): string {
  return TIME_OPTIONS.find(o => o.id === t)?.short ?? "";
}
export function costLabel(c: CostBand): string {
  return COST_OPTIONS.find(o => o.id === c)?.short ?? "";
}
export function locationLabel(l: LocationBand): string {
  return l === "either" ? "Anywhere" : (LOCATION_OPTIONS.find(o => o.id === l)?.short ?? "");
}
export function energyLabel(e: EnergyBand): string {
  return ENERGY_OPTIONS.find(o => o.id === e)?.short ?? "";
}

// ── Repeat avoidance ─────────────────────────────────────────────────────────

export function pushRecent(recent: string[], id: string): string[] {
  return [id, ...recent.filter(r => r !== id)].slice(0, RECENT_MEMORY);
}

/**
 * Drop anything seen recently. If that empties the pool, the memory is the
 * problem, not the pool — fall back to excluding only the single most recent
 * result so the wheel can always hand back something.
 */
export function withoutRecent(pool: WheelActivity[], recent: string[]): WheelActivity[] {
  const fresh = pool.filter(a => !recent.includes(a.id));
  if (fresh.length > 0) return fresh;
  const justLast = pool.filter(a => a.id !== recent[0]);
  return justLast.length > 0 ? justLast : pool;
}

// ── Landing ──────────────────────────────────────────────────────────────────

/**
 * Categories the wheel is allowed to stop on: those that still have at least
 * one activity matching the active filters. Never empty for a spinnable state —
 * the caller checks `canSpin` first.
 */
export function landableCategories(f: WheelFilters, faithOn: boolean): WheelCategoryId[] {
  const pool = filterActivities(f, faithOn);
  const withMatches = new Set(pool.map(a => a.category));
  return visibleCategories(faithOn).map(c => c.id).filter(id => withMatches.has(id));
}

export function canSpin(f: WheelFilters, faithOn: boolean): boolean {
  return filterActivities(f, faithOn).length > 0;
}

/** Avoid landing on the same category twice in a row when there's a choice. */
export function pickCategory(
  eligible: WheelCategoryId[],
  lastCategory: WheelCategoryId | null,
  rng: Rng = Math.random,
): WheelCategoryId | null {
  if (eligible.length === 0) return null;
  let pool = eligible;
  if (pool.length > 1 && lastCategory && pool.includes(lastCategory)) {
    pool = pool.filter(c => c !== lastCategory);
  }
  return pool[Math.floor(rng() * pool.length) % pool.length];
}

export function pickActivity(
  category: WheelCategoryId,
  f: WheelFilters,
  faithOn: boolean,
  recent: string[],
  rng: Rng = Math.random,
): WheelActivity | null {
  const inCategory = filterActivities(f, faithOn).filter(a => a.category === category);
  if (inCategory.length === 0) return null;
  const pool = withoutRecent(inCategory, recent);
  return pool[Math.floor(rng() * pool.length) % pool.length];
}

export type SpinResult = { category: WheelCategoryId; activity: WheelActivity };

/**
 * One spin, start to finish: choose where to land, then what to hand over.
 * Returns null only when the filters have excluded everything.
 */
export function spin(
  f: WheelFilters,
  faithOn: boolean,
  recent: string[],
  lastCategory: WheelCategoryId | null,
  rng: Rng = Math.random,
): SpinResult | null {
  const category = pickCategory(landableCategories(f, faithOn), lastCategory, rng);
  if (!category) return null;
  const activity = pickActivity(category, f, faithOn, recent, rng);
  if (!activity) return null;
  return { category, activity };
}

// ── Entries ──────────────────────────────────────────────────────────────────
// A saved or completed activity. The activity's own fields are SNAPSHOT onto
// the entry rather than referenced by id alone, so editing the library later
// never rewrites what someone actually did — which is what a future Memories
// timeline needs to be able to trust.

export type EntryStatus = "saved" | "completed";

export type WheelEntry = {
  /** Doc id: one entry per activity per local day. */
  id:          string;
  activityId:  string;
  category:    WheelCategoryId;
  status:      EntryStatus;
  /** Snapshot — do not re-resolve from the library when displaying history. */
  title:       string;
  detail:      string;
  time:        TimeBand;
  cost:        CostBand;
  location:    LocationBand;
  energy:      EnergyBand;
  savedAt:     string;
  completedAt?: string;
  reflection?: string;
};

export function entryId(activityId: string, dayKey: string): string {
  return `${activityId}__${dayKey}`;
}

function snapshot(a: WheelActivity) {
  return {
    activityId: a.id,
    category:   a.category,
    title:      a.title,
    detail:     a.detail,
    time:       a.time,
    cost:       a.cost,
    location:   a.location,
    energy:     a.energy,
  };
}

export function makeEntry(
  a: WheelActivity,
  status: EntryStatus,
  now: Date = new Date(),
): WheelEntry {
  const day = localDateKey(now);
  return {
    id: entryId(a.id, day),
    ...snapshot(a),
    status,
    savedAt: now.toISOString(),
    ...(status === "completed" ? { completedAt: now.toISOString() } : {}),
  };
}

export function withCompleted(
  entry: WheelEntry,
  reflection?: string,
  now: Date = new Date(),
): WheelEntry {
  const clean = reflection?.trim().slice(0, WHEEL_REFLECTION_MAX);
  return {
    ...entry,
    status: "completed",
    completedAt: entry.completedAt ?? now.toISOString(),
    ...(clean ? { reflection: clean } : {}),
  };
}

export function isSaved(entries: WheelEntry[], activityId: string, now: Date = new Date()): boolean {
  const id = entryId(activityId, localDateKey(now));
  return entries.some(e => e.id === id && e.status === "saved");
}

export function savedEntries(entries: WheelEntry[]): WheelEntry[] {
  return sortEntries(entries.filter(e => e.status === "saved"));
}

export function completedEntries(entries: WheelEntry[]): WheelEntry[] {
  return sortEntries(entries.filter(e => e.status === "completed"));
}

/** Newest first — the order a timeline reads in. */
export function sortEntries(entries: WheelEntry[]): WheelEntry[] {
  return [...entries].sort((a, b) => {
    const at = a.completedAt ?? a.savedAt;
    const bt = b.completedAt ?? b.savedAt;
    return at < bt ? 1 : at > bt ? -1 : 0;
  });
}

/** Completed count per category — the seed of a future Memories view. */
export function countByCategory(entries: WheelEntry[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const e of completedEntries(entries)) {
    out[e.category] = (out[e.category] ?? 0) + 1;
  }
  return out;
}

export function recentIdsFrom(entries: WheelEntry[]): string[] {
  return sortEntries(entries).map(e => e.activityId).slice(0, RECENT_MEMORY);
}
