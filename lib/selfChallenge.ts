import {
  CHALLENGE_TITLE, BEING_RECOMMENDATIONS,
  type ChallengeType, type BeingRecommendation,
} from "../constants/challengeContent";

// ─────────────────────────────────────────────────────────────────────────────
// Challenge Yourself — the model, and every rule about it.
//
// Pure: no React, no Firestore, no clock of its own. The store hands state in
// and gets new state back, which is what makes the rules testable without
// mounting anything.
//
// ── The one comparison ───────────────────────────────────────────────────────
//
// Every number here is compared against exactly one thing: an earlier number
// from the same person. There is no scoring, no ranking, and deliberately no
// function that could produce one — the reward is evidence, not points.
// ─────────────────────────────────────────────────────────────────────────────

export type ChallengeStatus = "active" | "completed" | "cleared";

export type Challenge = {
  id: string;
  type: ChallengeType;
  title: string;
  description?: string;
  /** ISO instant it was accepted. */
  createdAt: string;
  /** Local `YYYY-MM-DD` it belongs to — the key the history groups by. */
  date: string;
  status: ChallengeStatus;
  completedAt?: string;
  /** The identity from that day's BECOME step, when there was one. */
  linkedBeing?: string;
  /** Present on measured challenges only. */
  measurementType?: string;
  previousValue?: number;
  targetValue?: number;
  resultValue?: number;
};

/** One recorded attempt. Kept forever — a record never overwrites its history. */
export type PersonalBestEntry = {
  value: number;
  /** Local `YYYY-MM-DD`. */
  date: string;
  achievedAt: string;
  /** True when this attempt set a new record. */
  isRecord: boolean;
};

export type PersonalBest = {
  /** The activity id — also the document id, so one activity is one record. */
  id: string;
  activity: string;
  unit: string;
  record: number;
  previousRecord?: number;
  achievedAt: string;
  history: PersonalBestEntry[];
};

export type DailyChallengeState = {
  date: string;
  activeChallenge?: Challenge;
  completedChallenges: Challenge[];
  linkedBeing?: string;
};

// ── Creating ─────────────────────────────────────────────────────────────────

/** Ids are date-scoped and type-scoped so a day cannot collide with itself. */
export function challengeId(type: ChallengeType, date: string, now: Date): string {
  return `${date}__${type}__${now.getTime()}`;
}

export function makeChallenge(input: {
  type: ChallengeType;
  title: string;
  description?: string;
  date: string;
  now: Date;
  linkedBeing?: string;
  measurementType?: string;
  previousValue?: number;
  targetValue?: number;
}): Challenge {
  const c: Challenge = {
    id: challengeId(input.type, input.date, input.now),
    type: input.type,
    title: input.title.trim(),
    createdAt: input.now.toISOString(),
    date: input.date,
    status: "active",
  };
  if (input.description?.trim())  c.description = input.description.trim();
  if (input.linkedBeing)          c.linkedBeing = input.linkedBeing;
  if (input.measurementType)      c.measurementType = input.measurementType;
  if (typeof input.previousValue === "number") c.previousValue = input.previousValue;
  if (typeof input.targetValue === "number")   c.targetValue = input.targetValue;
  return c;
}

export function withCompleted(c: Challenge, now: Date, resultValue?: number): Challenge {
  const out: Challenge = { ...c, status: "completed", completedAt: now.toISOString() };
  if (typeof resultValue === "number") out.resultValue = resultValue;
  return out;
}

export function withCleared(c: Challenge): Challenge {
  return { ...c, status: "cleared" };
}

// ── Personal bests ───────────────────────────────────────────────────────────

export function isNewRecord(existing: PersonalBest | null | undefined, value: number): boolean {
  if (!existing) return true;              // the first result sets the bar
  return value > existing.record;
}

/**
 * Record an attempt.
 *
 * The previous record is CARRIED, never discarded, and every attempt is
 * appended to history whether or not it beat anything — a result that fell
 * short is still evidence of showing up.
 */
export function withResult(
  existing: PersonalBest | null | undefined,
  input: { activity: string; unit: string; id: string; value: number; date: string; now: Date },
): PersonalBest {
  const beat = isNewRecord(existing, input.value);
  const entry: PersonalBestEntry = {
    value: input.value,
    date: input.date,
    achievedAt: input.now.toISOString(),
    isRecord: beat,
  };
  const history = [...(existing?.history ?? []), entry];

  if (!existing) {
    return {
      id: input.id, activity: input.activity, unit: input.unit,
      record: input.value, achievedAt: input.now.toISOString(), history,
    };
  }
  if (!beat) return { ...existing, history };

  return {
    ...existing,
    record: input.value,
    previousRecord: existing.record,
    achievedAt: input.now.toISOString(),
    history,
  };
}

/** Attempts newest first. */
export function personalBestHistory(pb: PersonalBest | null | undefined): PersonalBestEntry[] {
  return [...(pb?.history ?? [])].sort((a, b) => b.achievedAt.localeCompare(a.achievedAt));
}

/** The most recent result for an activity, whether or not it was a record. */
export function lastResult(pb: PersonalBest | null | undefined): PersonalBestEntry | null {
  return personalBestHistory(pb)[0] ?? null;
}

// ── Beat Yesterday ───────────────────────────────────────────────────────────

/** One more than last time. Better does not have to mean dramatically better. */
export function beatTarget(previous: number): number {
  return previous + 1;
}

export function didBeat(previous: number, result: number): boolean {
  return result > previous;
}

// ── Recommendations ──────────────────────────────────────────────────────────

/**
 * What today's identity suggests trying.
 *
 * Null when there is no identity yet, or when the word is one we have nothing
 * specific to say about — better to offer the four evenly than to invent a
 * connection the user would see through.
 */
export function recommendedFor(being?: string | null): BeingRecommendation | null {
  if (!being) return null;
  const key = being.trim();
  return BEING_RECOMMENDATIONS[key]
    ?? BEING_RECOMMENDATIONS[key.charAt(0).toUpperCase() + key.slice(1).toLowerCase()]
    ?? null;
}

// ── History and progress ─────────────────────────────────────────────────────

export type ChallengeDay = { date: string; challenges: Challenge[] };

/** Completed challenges grouped by day, most recent day first. */
export function historyByDate(all: readonly Challenge[]): ChallengeDay[] {
  const done = all.filter(c => c.status === "completed");
  const byDate = new Map<string, Challenge[]>();
  for (const c of done) {
    byDate.set(c.date, [...(byDate.get(c.date) ?? []), c]);
  }
  return [...byDate.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, challenges]) => ({
      date,
      challenges: challenges.sort((a, b) => (a.completedAt ?? "").localeCompare(b.completedAt ?? "")),
    }));
}

export type ChallengeStats = {
  completed: number;
  personalBests: number;
  hardThings: number;
  beatYesterday: number;
  /** Consecutive days, ending today or yesterday, with a completed challenge. */
  streak: number;
};

/**
 * Progress worth showing.
 *
 * Counts of things that actually happened — nothing derived, weighted or
 * converted into a score. A streak that ended yesterday still counts today,
 * because a day is not over until it is over; anything older has ended, and the
 * feature says so without any language about losing it.
 */
export function challengeStats(
  all: readonly Challenge[],
  bests: readonly PersonalBest[],
  todayKey: string,
): ChallengeStats {
  const done = all.filter(c => c.status === "completed");
  const recordCount = bests.reduce(
    (n, b) => n + b.history.filter(h => h.isRecord).length, 0,
  );

  const days = new Set(done.map(c => c.date));
  let streak = 0;
  const cursor = fromKey(todayKey);
  if (!days.has(todayKey)) cursor.setDate(cursor.getDate() - 1);   // today is still open
  while (days.has(toKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  return {
    completed: done.length,
    personalBests: recordCount,
    hardThings: done.filter(c => c.type === "hard_thing").length,
    beatYesterday: done.filter(c => c.type === "beat_yesterday").length,
    streak,
  };
}

/** Today's slice of the store, in the shape the screens want. */
export function dailyState(
  all: readonly Challenge[], todayKey: string, being?: string | null,
): DailyChallengeState {
  const mine = all.filter(c => c.date === todayKey);
  const state: DailyChallengeState = {
    date: todayKey,
    completedChallenges: mine.filter(c => c.status === "completed"),
  };
  const active = mine.find(c => c.status === "active");
  if (active) state.activeChallenge = active;
  if (being) state.linkedBeing = being;
  return state;
}

export function challengeLabel(type: ChallengeType): string {
  return CHALLENGE_TITLE[type];
}

// ── Local date helpers ───────────────────────────────────────────────────────
// Local, never UTC — the same rule every other daily feature follows.

function toKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function fromKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}
