// ─────────────────────────────────────────────────────────────────────────────
// Personal growth journeys — the "one active journey at a time" rule.
//
// A couple may only have ONE focused personal growth journey active at a time
// (Trust, Communication, Parenting, Marriage, Finances, Conflict Resolution,
// Intimacy, Forgiveness, Purpose, Date Night Quest, Home Project, Build Your
// Own…). Focus over quantity. Starting a new one while another is active
// prompts a Continue-vs-Replace choice.
//
// NOT counted as a personal journey (these run ALONGSIDE the one journey and
// never block it):
//   • Daily habits that live on Home — devotional, gratitude, pray.
//   • Fitness — the Evening Walk challenge ("walk") AND the separate /fitness
//     workout system. Fitness is explicitly exempt: couples engage with it
//     throughout the day, not in a single sitting.
//   • Legacy "save" growActivity (Save Together was removed).
// ─────────────────────────────────────────────────────────────────────────────

import type { Challenge } from "../context/ChallengesContext";

export const JOURNEY_EXEMPT_ACTIVITIES: readonly string[] = [
  "devotional", "gratitude", "pray", "walk", "save",
];

// True when this growActivity is a focused personal journey subject to the
// one-active cap (i.e. any grow_together activity that isn't exempt above).
export function isJourneyActivity(activity?: string | null): boolean {
  return !!activity && !JOURNEY_EXEMPT_ACTIVITIES.includes(activity);
}

// True when a challenge is an ACTIVE personal journey (counts toward the cap).
export function isActivePersonalJourney(c: Challenge): boolean {
  return c.mode === "grow_together"
    && !c.archived
    && c.status === "active"
    && isJourneyActivity(c.growActivity);
}

// The couple's single active personal journey, or null. `challenges` may be the
// already-filtered activeChallenges list or the full list — the guards above
// make either safe.
export function findActivePersonalJourney(challenges: Challenge[]): Challenge | null {
  return challenges.find(isActivePersonalJourney) ?? null;
}
