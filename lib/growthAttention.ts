// ─────────────────────────────────────────────────────────────────────────────
// Growth Wheel — where attention has actually been going.
//
// RECALIBRATE asks "who are you becoming?", and this file is the honest answer
// to the smaller question underneath it: which areas of life has this person
// actually been giving attention to?
//
// ── This is not a score, and it is built so it cannot become one ─────────────
//
// There is no percentage, no total, no average, no rank, and no "out of". The
// only thing this file produces per area is a BAND — none / little / some /
// steady — which is a description, not a measurement. Bands are deliberately
// coarse and deliberately unordered in the UI: four buckets can't be read as
// "62/100", and there is no function here that would let a caller build one.
//
// A test asserts that no export of this module is named anything resembling a
// score, and that no returned object carries a numeric total.
//
// ── What counts as attention ─────────────────────────────────────────────────
//
// Only things the user actually did, attributed only where attribution is
// honest:
//
//   • a Becoming Action COMPLETED in an area   — strongest signal, they did it
//   • a Becoming Action GIVEN in an area       — weaker, the app pointed there
//   • an area CHOSEN as a weekly focus         — they said it mattered
//
// ── What deliberately does NOT count ─────────────────────────────────────────
//
// **My 3 priorities are free text.** "Clean the kitchen" belongs to no area, and
// keyword-matching it into one would be inventing data about someone's life and
// then showing it back to them as fact. They are counted as ENGAGEMENT (how many
// days this person showed up at all), which is used to soften observations for
// a new user — never as area attention.
//
// **Reflections** are the same: real, valuable, and not attributable to an area.
//
// If a later phase wants My 3 attributed, the user should tag it themselves.
// ─────────────────────────────────────────────────────────────────────────────

import {
  BECOMING_AREA_IDS, becomingArea, type BecomingAreaId,
} from "../constants/becomingAreas";

/** How many days back a recalibration looks. Four weeks — enough for a pattern. */
export const LOOKBACK_DAYS = 28;

/** Weights. Doing something counts for more than being offered it. */
export const WEIGHT_COMPLETED = 3;
export const WEIGHT_GIVEN     = 1;
export const WEIGHT_FOCUSED   = 2;

/** The minimum number of active days before patterns are worth naming. */
export const MEANINGFUL_HISTORY_DAYS = 5;

/**
 * One day of Becoming+ activity, as the wheel needs it.
 * Deliberately a narrow shape rather than the whole `TodayState`, so this file
 * stays independent of the daily flow's internals.
 */
export type DayActivity = {
  date: string;                 // local YYYY-MM-DD
  actionArea?: BecomingAreaId;
  actionCompleted?: boolean;
  /** True if the user set My 3 or wrote a reflection — engagement, not area. */
  engaged?: boolean;
};

/** A past recalibration, for the "you chose this and then didn't" observation. */
export type PastFocus = { weekKey: string; focusArea: BecomingAreaId };

// ── Bands ────────────────────────────────────────────────────────────────────

/**
 * Four descriptions, not five grades.
 *
 * The wording is chosen so no ordering reads as pass/fail: "quiet" is not a
 * failure and "steady" is not a win. An area with nothing in it says so plainly
 * rather than showing an empty progress bar.
 */
export type AttentionBand = "none" | "little" | "some" | "steady";

export const BAND_LABEL: Record<AttentionBand, string> = {
  none:   "Quiet",
  little: "A little",
  some:   "Some",
  steady: "Steady",
};

/** How full the wheel spoke draws, 0–1. Presentation only; never shown as a number. */
export const BAND_FILL: Record<AttentionBand, number> = {
  none: 0.12, little: 0.4, some: 0.7, steady: 1,
};

export function bandFor(weight: number): AttentionBand {
  if (weight <= 0) return "none";
  if (weight <= 2) return "little";
  if (weight <= 6) return "some";
  return "steady";
}

// ── The snapshot ─────────────────────────────────────────────────────────────

export type AreaAttention = {
  area: BecomingAreaId;
  /** Internal weight. Stored for history; NEVER rendered. */
  weight: number;
  band: AttentionBand;
};

export type AttentionSnapshot = {
  areas: AreaAttention[];
  /** Days in the window with any Becoming+ activity at all. */
  activeDays: number;
  /** True when there is enough history for patterns to mean anything. */
  meaningful: boolean;
};

/** Areas offered on the wheel. Faith drops out when faith content is off. */
export function wheelAreas(faithEnabled: boolean): BecomingAreaId[] {
  return faithEnabled
    ? BECOMING_AREA_IDS
    : BECOMING_AREA_IDS.filter(id => id !== "faith");
}

function withinLookback(date: string, now: Date, days: number): boolean {
  const d = new Date(`${date}T00:00:00`);
  if (isNaN(d.getTime())) return false;
  const cutoff = new Date(now.getTime() - days * 86_400_000);
  return d >= cutoff && d <= now;
}

/**
 * Build the picture.
 *
 * Faith is never fabricated: with faith content off, Faith is absent from the
 * result entirely rather than shown as an empty area the user chose not to have.
 */
export function buildSnapshot(
  days: DayActivity[],
  pastFocuses: PastFocus[],
  faithEnabled: boolean,
  now: Date = new Date(),
): AttentionSnapshot {
  const areas = wheelAreas(faithEnabled);
  const weights = Object.fromEntries(areas.map(a => [a, 0])) as Record<BecomingAreaId, number>;

  const inWindow = days.filter(d => withinLookback(d.date, now, LOOKBACK_DAYS));

  for (const d of inWindow) {
    if (!d.actionArea || !(d.actionArea in weights)) continue;
    weights[d.actionArea] += d.actionCompleted ? WEIGHT_COMPLETED : WEIGHT_GIVEN;
  }

  // A focus chosen in the window is attention too — the user said it mattered.
  const recentWeeks = new Set(weekKeysInWindow(now, LOOKBACK_DAYS));
  for (const f of pastFocuses) {
    if (!recentWeeks.has(f.weekKey)) continue;
    if (!(f.focusArea in weights)) continue;
    weights[f.focusArea] += WEIGHT_FOCUSED;
  }

  const activeDays = inWindow.filter(d => d.engaged || d.actionArea).length;

  return {
    areas: areas.map(area => ({ area, weight: weights[area], band: bandFor(weights[area]) })),
    activeDays,
    meaningful: activeDays >= MEANINGFUL_HISTORY_DAYS,
  };
}

/** ISO week keys touched by the lookback window. Local-calendar based. */
function weekKeysInWindow(now: Date, days: number): string[] {
  const out = new Set<string>();
  for (let i = 0; i <= days; i += 1) {
    out.add(isoWeekKey(new Date(now.getTime() - i * 86_400_000)));
  }
  return [...out];
}

/** ISO-8601 week key, matching `lib/reflectionSchedule.weekKey`. */
export function isoWeekKey(d: Date = new Date()): string {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = (t.getUTCDay() + 6) % 7;
  t.setUTCDate(t.getUTCDate() - day + 3);
  const firstThursday = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
  const fDay = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - fDay + 3);
  const week = 1 + Math.round((t.getTime() - firstThursday.getTime()) / (7 * 86_400_000));
  return `${t.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

// ── Observations ─────────────────────────────────────────────────────────────
//
// Awareness, not shame. Every line is phrased as something NOTICED rather than
// something wrong, and none of them tells the user what to do about it — that is
// the whole point of leaving the choice to them in Step 2.

export type Observation = {
  /** Which kind, so the UI could style them differently later. */
  kind: "quiet" | "steady" | "concentrated" | "said_not_lived" | "early";
  text: string;
  /** The area it concerns, where it concerns one. */
  area?: BecomingAreaId;
};

const title = (id: BecomingAreaId) => becomingArea(id)?.title ?? id;

/**
 * At most three observations, gentlest framing first.
 *
 * Week one deliberately returns a single "early days" line: inventing patterns
 * from two days of data would be both wrong and discouraging.
 */
export function observationsFor(
  snapshot: AttentionSnapshot,
  pastFocuses: PastFocus[] = [],
): Observation[] {
  if (!snapshot.meaningful) {
    return [{
      kind: "early",
      text: "This is early days. The picture gets more useful the longer you keep showing up.",
    }];
  }

  const out: Observation[] = [];
  const sorted = [...snapshot.areas].sort((a, b) => b.weight - a.weight);
  const top = sorted[0];
  const quiet = sorted.filter(a => a.band === "none");

  // Steady — lead with what is going well.
  if (top && top.band === "steady") {
    out.push({
      kind: "steady", area: top.area,
      text: `Your attention to ${title(top.area)} has been consistent lately.`,
    });
  }

  // Concentrated — an observation about balance, with no verdict attached.
  const total = snapshot.areas.reduce((s, a) => s + a.weight, 0);
  if (top && total > 0 && top.weight / total > 0.5 && snapshot.areas.length > 1) {
    out.push({
      kind: "concentrated", area: top.area,
      text: `Most of your attention has gone to ${title(top.area)}.`,
    });
  }

  // Said, not lived — the pattern the brief called out by name.
  const said = pastFocuses.find(f => {
    const a = snapshot.areas.find(x => x.area === f.focusArea);
    return a && a.band === "none";
  });
  if (said) {
    out.push({
      kind: "said_not_lived", area: said.focusArea,
      text: `You chose ${title(said.focusArea)} as a focus before. It's been quiet since.`,
    });
  }

  // Quiet — named plainly, without instruction.
  if (quiet.length > 0 && out.length < 3) {
    const one = quiet[0];
    if (!out.some(o => o.area === one.area)) {
      out.push({
        kind: "quiet", area: one.area,
        text: `${title(one.area)} hasn't had much of your attention lately.`,
      });
    }
  }

  return out.slice(0, 3);
}

/**
 * A gentle suggestion for Step 2 — the quietest area.
 *
 * Returned so the UI can offer it, NOT so it can preselect it. The user chooses.
 */
export function quietestArea(snapshot: AttentionSnapshot): BecomingAreaId | null {
  if (snapshot.areas.length === 0) return null;
  const sorted = [...snapshot.areas].sort((a, b) => a.weight - b.weight);
  return sorted[0].area;
}

/** The copy that must accompany the wheel, per the brief. */
export const NOT_A_SCORE_NOTE =
  "This isn't a score. It's a picture of where your attention has been.";
