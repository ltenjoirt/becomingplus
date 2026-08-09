// ─────────────────────────────────────────────────────────────────────────────
// Faith Journey service — pure logic + the INDEPENDENT progress model.
//
// Faith Journey progress is deliberately separate from Today's Devotional
// (DevotionalContext). The state is just: which track the user is on and how
// many days they have completed. All logic here is pure and unit-tested; the
// store (a dedicated Firestore doc + context) is layered on top separately and
// never entangles with the daily devotional.
//
// Before+ conversion: in Us+ this tracked TWO counters (p1Done/p2Done) and the
// journey advanced only when BOTH partners finished a day — `min(p1, p2)`. With
// one user that minimum could never rise above zero, which would have left the
// Faith Journey permanently stuck on day 1. It is now a single `daysDone`
// counter that advances the moment the user completes a day.
// ─────────────────────────────────────────────────────────────────────────────

import type { RelationshipType } from "../context/UserContext";
import { effectiveRelStatus, RelStatus } from "./relationshipContent";
import { FAITH_JOURNEYS, FaithJourney, FaithDay } from "./faithJourneyContent";

export type FaithProgress = {
  track:        RelStatus;
  daysDone:     number;   // days the user has completed
  startedAt?:   string;
  completedAt?: string;
};

// Which track the user is on, derived from their relationship status.
export function faithTrackFor(t?: RelationshipType | null): RelStatus {
  return effectiveRelStatus(t);
}

export function getFaithJourney(track: RelStatus): FaithJourney {
  return FAITH_JOURNEYS[track];
}

export function faithJourneyForStatus(t?: RelationshipType | null): FaithJourney {
  return getFaithJourney(faithTrackFor(t));
}

export function totalDays(journey: FaithJourney): number {
  return journey.days.length;
}

export function daysDone(p: FaithProgress): number {
  return Math.max(0, p.daysDone);
}

// Current day (1-indexed): the next unfinished day, clamped to the journey's
// length once complete.
export function currentDayNumber(p: FaithProgress, journey: FaithJourney): number {
  return Math.min(daysDone(p) + 1, totalDays(journey));
}

export function currentDay(p: FaithProgress, journey: FaithJourney): FaithDay {
  return journey.days[currentDayNumber(p, journey) - 1];
}

export function isFaithJourneyComplete(p: FaithProgress, journey: FaithJourney): boolean {
  return totalDays(journey) > 0 && daysDone(p) >= totalDays(journey);
}

export function faithProgressPercent(p: FaithProgress, journey: FaithJourney): number {
  const total = totalDays(journey);
  if (total === 0) return 0;
  return Math.round((daysDone(p) / total) * 100);
}

export function emptyFaithProgress(track: RelStatus, startedAt?: string): FaithProgress {
  return { track, daysDone: 0, startedAt };
}

// Advance the user's completion by a day (pure — the store persists the result).
// Never exceeds the journey length.
export function withDayCompleted(p: FaithProgress, journey: FaithJourney): FaithProgress {
  return { ...p, daysDone: Math.min(p.daysDone + 1, totalDays(journey)) };
}
