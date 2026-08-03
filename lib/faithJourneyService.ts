// ─────────────────────────────────────────────────────────────────────────────
// Faith Journey service — pure logic + the INDEPENDENT progress model.
//
// Faith Journey progress is deliberately separate from Today's Devotional
// (DevotionalContext). A couple's state is just: which track they're on and how
// many days each partner has completed. The "current day" advances only when
// BOTH partners finish it, so the journey stays a shared experience. All logic
// here is pure and unit-tested; the store (a dedicated Firestore doc + context)
// is layered on top separately and never entangles with the daily devotional.
// ─────────────────────────────────────────────────────────────────────────────

import type { RelationshipType } from "../context/UserContext";
import { effectiveRelStatus, RelStatus } from "./relationshipContent";
import { FAITH_JOURNEYS, FaithJourney, FaithDay } from "./faithJourneyContent";

export type FaithProgress = {
  track:        RelStatus;
  p1Done:       number;   // days partner 1 has completed
  p2Done:       number;   // days partner 2 has completed
  startedAt?:   string;
  completedAt?: string;
};

// Which track a couple is on, derived from relationship status (never both).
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

// The journey only advances when BOTH partners have finished a day — the shared
// day count is the minimum of the two partners' completed counts.
export function sharedDaysDone(p: FaithProgress): number {
  return Math.max(0, Math.min(p.p1Done, p.p2Done));
}

// Current day (1-indexed): the next day not yet finished by both, clamped to the
// journey's length once complete.
export function currentDayNumber(p: FaithProgress, journey: FaithJourney): number {
  return Math.min(sharedDaysDone(p) + 1, totalDays(journey));
}

export function currentDay(p: FaithProgress, journey: FaithJourney): FaithDay {
  return journey.days[currentDayNumber(p, journey) - 1];
}

export function isFaithJourneyComplete(p: FaithProgress, journey: FaithJourney): boolean {
  return totalDays(journey) > 0 && sharedDaysDone(p) >= totalDays(journey);
}

export function faithProgressPercent(p: FaithProgress, journey: FaithJourney): number {
  const total = totalDays(journey);
  if (total === 0) return 0;
  return Math.round((sharedDaysDone(p) / total) * 100);
}

// Has THIS partner already completed the current shared day (i.e. they're ahead,
// waiting on the other)? Gates the "Mark Complete" button + the waiting state.
export function myDayDone(p: FaithProgress, isP1: boolean): boolean {
  const mine = isP1 ? p.p1Done : p.p2Done;
  return mine > sharedDaysDone(p);
}

export function emptyFaithProgress(track: RelStatus, startedAt?: string): FaithProgress {
  return { track, p1Done: 0, p2Done: 0, startedAt };
}

// Advance one partner's completion by a day (pure — the store persists the
// result). Never exceeds the journey length.
export function withDayCompleted(p: FaithProgress, isP1: boolean, journey: FaithJourney): FaithProgress {
  const cap = totalDays(journey);
  const next: FaithProgress = {
    ...p,
    p1Done: isP1 ? Math.min(p.p1Done + 1, cap) : p.p1Done,
    p2Done: isP1 ? p.p2Done : Math.min(p.p2Done + 1, cap),
  };
  return next;
}
