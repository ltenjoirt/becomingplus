// Household Chore Library — shared helpers used by BOTH Shared Workload
// (context/WorkloadContext.tsx) and Chore Challenge (the Challenges tab).
//
// The library itself (the `choreTemplates` Firestore collection) is owned by
// WorkloadContext, which is the single source of truth for reusable chores.
// This module holds only the pure, side-effect-free pieces both features
// share: the starter suggestions shown when the library is empty, and the
// time-balanced assignment algorithm a Chore Challenge uses to split chores
// between partners.

// Default minutes assumed for a chore with no estimate — keeps the balancing
// algorithm meaningful even when a couple never bothers to set times.
export const DEFAULT_CHORE_MINUTES = 15;

export type ChoreSuggestion = {
  name:             string;
  estimatedMinutes: number;
  category:         string;
};

// Shown as quick-add chips when the couple has no chores yet — the exact set
// named in the redesign spec, with sensible default time estimates.
export const SUGGESTED_CHORES: ChoreSuggestion[] = [
  { name: "Dishes",          estimatedMinutes: 15, category: "Kitchen" },
  { name: "Vacuum",          estimatedMinutes: 20, category: "Cleaning" },
  { name: "Fold laundry",    estimatedMinutes: 20, category: "Laundry" },
  { name: "Clean bathroom",  estimatedMinutes: 25, category: "Cleaning" },
  { name: "Take out trash",  estimatedMinutes: 5,  category: "Cleaning" },
  { name: "Cook dinner",     estimatedMinutes: 40, category: "Kitchen" },
  { name: "Wipe counters",   estimatedMinutes: 10, category: "Kitchen" },
  { name: "Feed pets",       estimatedMinutes: 5,  category: "Pets" },
];

function minutesOf(t: { estimatedMinutes: number | null }): number {
  return t.estimatedMinutes && t.estimatedMinutes > 0 ? t.estimatedMinutes : DEFAULT_CHORE_MINUTES;
}

/**
 * Splits chores between the given partner codes, balancing by estimated time.
 *
 * - Greedy longest-processing-time bin-packing: hand out the biggest chores
 *   first, each to whichever partner currently has the lightest total load.
 *   This both balances total minutes AND prevents one partner ending up with
 *   all of the long chores (a long chore immediately makes that partner the
 *   heavier one, so the next long chore goes to the other).
 * - Ties in load break toward the partner with fewer chores, then randomly,
 *   so repeated challenges don't always assign the same chore to the same
 *   person.
 * - Solo (a single code) puts everything on that one person.
 *
 * Returns a map of partner code → assigned template ids. Every input code is
 * present in the result even if it received nothing.
 */
export function assignChoresByTime<T extends { id: string; estimatedMinutes: number | null }>(
  templates: T[],
  codes:     string[],
): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  const load:   Record<string, number>   = {};
  for (const c of codes) { result[c] = []; load[c] = 0; }
  if (codes.length === 0) return result;

  // Biggest chores first; randomize equal-time chores so assignment varies
  // run to run (part of "avoid assigning the same chore repeatedly").
  const sorted = [...templates].sort((a, b) => {
    const diff = minutesOf(b) - minutesOf(a);
    return diff !== 0 ? diff : Math.random() - 0.5;
  });

  for (const t of sorted) {
    let best = codes[0];
    for (const c of codes) {
      if (
        load[c] < load[best] ||
        (load[c] === load[best] && result[c].length < result[best].length)
      ) {
        best = c;
      }
    }
    result[best].push(t.id);
    load[best] += minutesOf(t);
  }
  return result;
}
