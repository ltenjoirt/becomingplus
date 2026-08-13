// ─────────────────────────────────────────────────────────────────────────────
// Recalibration — the weekly record.
//
// One document per ISO week. Keying by week is what makes history free and
// makes overwriting impossible: a new week has no document yet, and last week's
// is never touched. Nothing is ever deleted.
//
// "Due" means the current week has no recalibration. A new user is therefore due
// immediately — an invitation, never an overdue task, and never a blocking
// modal. The prompt on Today is the only surface that mentions it.
// ─────────────────────────────────────────────────────────────────────────────

import { migrateGrowthAreas, type BecomingAreaId } from "../constants/becomingAreas";
import { isoWeekKey, type AttentionSnapshot, type Observation } from "./growthAttention";

export type Recalibration = {
  /** ISO week key, e.g. "2026-W32". Also the document id. */
  weekKey: string;
  recalibratedAt: string;

  /** The area chosen for the coming week. */
  focusArea: BecomingAreaId;

  /**
   * The attention picture at the moment of recalibrating.
   *
   * Stored as raw weights per area so a future ME history can redraw exactly
   * what the user saw, even if the banding thresholds are tuned later. These
   * weights are never rendered — the wheel draws bands.
   */
  attention: Record<string, number>;
  activeDays: number;

  /** The observations actually shown, so history can show what was noticed. */
  observations: string[];
};

export const CURRENT_WEEK = isoWeekKey;

/** True when this week has no recalibration yet. */
export function isRecalibrationDue(
  history: Recalibration[],
  now: Date = new Date(),
): boolean {
  const key = isoWeekKey(now);
  return !history.some(r => r.weekKey === key);
}

/** This week's recalibration, if it has already happened. */
export function thisWeek(
  history: Recalibration[],
  now: Date = new Date(),
): Recalibration | null {
  const key = isoWeekKey(now);
  return history.find(r => r.weekKey === key) ?? null;
}

/**
 * The focus area currently in force.
 *
 * This week's if it exists, otherwise the most recent one — a focus chosen last
 * week keeps steering Becoming Actions until it is deliberately replaced, rather
 * than silently expiring at midnight on Sunday.
 */
export function currentFocus(
  history: Recalibration[],
  now: Date = new Date(),
): BecomingAreaId | null {
  const mine = thisWeek(history, now);
  if (mine) return mine.focusArea;
  const sorted = [...history].sort((a, b) => b.weekKey.localeCompare(a.weekKey));
  return sorted[0]?.focusArea ?? null;
}

/** Every past focus, newest first — the input for the "said, not lived" note. */
export function pastFocuses(history: Recalibration[]) {
  return [...history]
    .sort((a, b) => b.weekKey.localeCompare(a.weekKey))
    .map(r => ({ weekKey: r.weekKey, focusArea: r.focusArea }));
}

/** Build the record to save. Pure — the caller persists it. */
export function makeRecalibration(
  focusArea: BecomingAreaId,
  snapshot: AttentionSnapshot,
  observations: Observation[],
  now: Date = new Date(),
): Recalibration {
  return {
    weekKey: isoWeekKey(now),
    recalibratedAt: now.toISOString(),
    focusArea,
    attention: Object.fromEntries(snapshot.areas.map(a => [a.area, a.weight])),
    activeDays: snapshot.activeDays,
    observations: observations.map(o => o.text),
  };
}

/** History, newest week first. */
export function sortedHistory(history: Recalibration[]): Recalibration[] {
  return [...history].sort((a, b) => b.weekKey.localeCompare(a.weekKey));
}

/**
 * The focus area in force today — the ONE resolver for the whole app.
 *
 * There is deliberately no second focus-area system. The order is:
 *
 *   1. The weekly Growth Wheel choice (`currentFocus`), if one has been made.
 *   2. Otherwise the areas chosen at onboarding, rotated by day so a
 *      multi-area user isn't handed the same one every morning.
 *   3. Otherwise null — the caller shows its own "choose a focus area" state
 *      and sends the user to the Growth Wheel. Nothing is invented here.
 *
 * `storedGrowthAreas` is the raw `user.growthAreas` value; it is translated
 * through `migrateGrowthAreas` on read, so nothing stored is rewritten.
 */
export function resolveFocusArea(
  history: Recalibration[],
  storedGrowthAreas: readonly string[] | null | undefined,
  now: Date = new Date(),
): BecomingAreaId | null {
  const weekly = currentFocus(history, now);
  if (weekly) return weekly;

  const areas = migrateGrowthAreas(storedGrowthAreas);
  if (areas.length === 0) return null;

  const dayNumber = Math.floor(
    new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() / 86_400_000,
  );
  return areas[dayNumber % areas.length];
}
