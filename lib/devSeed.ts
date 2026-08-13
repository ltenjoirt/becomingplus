import { FLOW_VERSION, type TodayState } from "./todayFlow";
import { BECOMING_ACTIONS } from "../constants/becomingActions";
import { hashString } from "./dailyInspiration";

// ─────────────────────────────────────────────────────────────────────────────
// Development history seeding.
//
// Builds realistic past days so the calendar, the recap screen and the archive
// can be exercised without living in the app for a month.
//
// Two rules shape everything here:
//
//   1. VARIED. Identical rows on every day would make the archive look correct
//      while proving nothing — the point of seeding is to see how real spread
//      renders. Days differ in scripture, truth, identity, action, how far they
//      got, and whether a reflection was written.
//
//   2. MARKED. Every generated day carries `devSeeded: true`, which is the only
//      thing that lets "Clear Seeded History" delete precisely what it made.
//      Without it, clearing test data would have to guess which days were real.
//
// Deterministic in the date, so re-seeding the same range twice produces the
// same history rather than churning it.
// ─────────────────────────────────────────────────────────────────────────────

const SCRIPTURES = [
  { id: "pr_11_14", ref: "Proverbs 11:14" },
  { id: "pr_3_5",   ref: "Proverbs 3:5"   },
  { id: "pr_15_1",  ref: "Proverbs 15:1"  },
  { id: "pr_16_18", ref: "Proverbs 16:18" },
  { id: "pr_18_13", ref: "Proverbs 18:13" },
  { id: "pr_27_17", ref: "Proverbs 27:17" },
  { id: "pr_19_11", ref: "Proverbs 19:11" },
  { id: "pr_21_5",  ref: "Proverbs 21:5"  },
];

const TRUTHS = [
  "Do the hard thing first.",
  "Being right is not the same as being kind.",
  "The small promise is the one being counted.",
  "I do not have to answer immediately.",
  "Listening is not waiting for my turn.",
  "What I tolerate becomes my standard.",
  "Rest is part of the work, not a reward for it.",
  "The apology I owe is older than I think.",
  "Consistency beats intensity.",
  "I can be honest without being harsh.",
];

const IDENTITIES = [
  "Attentive", "Steady", "Honest", "Patient", "Present",
  "Dependable", "Unhurried", "Teachable", "Generous", "Calm",
];

const GRATEFUL = [
  "A quiet morning before anyone needed anything.",
  "Someone checked in on me without being asked.",
  "Work finished early enough to eat properly.",
  "A long walk with no particular destination.",
  "Being trusted with something that mattered.",
];

const BETTER = [
  "I was short with someone who did not deserve it.",
  "I checked my phone through a conversation.",
  "I put off the one thing I had decided to do first.",
  "I let a small irritation set the tone of an hour.",
  "I said yes to something I did not have room for.",
];

const SAW_GOD = [
  "In how patient my neighbour was with me.",
  "In an ordinary day that did not need to go well and did.",
  "In someone else's steadiness when mine ran out.",
  "In being given a second chance at a conversation.",
  "In work that felt like it mattered.",
];

/** Deterministic pick — same date, same choice, every run. */
const pick = <T,>(list: T[], dateKey: string, salt: string): T =>
  list[hashString(`${dateKey}:${salt}`) % list.length];

/**
 * How far a seeded day got.
 *
 * Roughly two thirds complete, the rest stop partway — a history where every
 * day is finished tests nothing, and neither does one where none are.
 */
export type SeedDepth = "complete" | "partial" | "started";

export function seedDepthFor(dateKey: string): SeedDepth {
  const n = hashString(`${dateKey}:depth`) % 10;
  if (n < 6) return "complete";
  if (n < 9) return "partial";
  return "started";
}

/** Does this seeded day carry an end-of-day reflection? */
export function seedHasReflection(dateKey: string, depth: SeedDepth): boolean {
  return depth === "complete" && hashString(`${dateKey}:refl`) % 10 < 7;
}

/**
 * One realistic past day.
 *
 * `depth` and `withReflection` can be forced, which is what the "Test Completed
 * Past Day" / "Test Incomplete Past Day" tools use to land on a known shape
 * rather than hoping the random-looking spread produced one.
 */
export function buildSeedDay(
  dateKey: string,
  opts: { depth?: SeedDepth; withReflection?: boolean } = {},
): TodayState {
  const depth = opts.depth ?? seedDepthFor(dateKey);
  const scripture = pick(SCRIPTURES, dateKey, "scripture");
  const action = BECOMING_ACTIONS[hashString(`${dateKey}:action`) % BECOMING_ACTIONS.length];

  // Seeded days follow the same order the flow does: who first, then the
  // Scripture for it, then the truth carried from it.
  const base: TodayState = {
    date: dateKey,
    step: "receive",
    flowVersion: FLOW_VERSION,
    devSeeded: true,
    identity: pick(IDENTITIES, dateKey, "identity"),
    scriptureId: scripture.id,
    scriptureRef: scripture.ref,
    startedAt: `${dateKey}T07:20:00.000Z`,
  };

  if (depth === "started") return base;

  const chosen: TodayState = {
    ...base,
    step: "carry",
    truth: pick(TRUTHS, dateKey, "truth"),
  };
  if (depth === "partial") return chosen;

  const lived: TodayState = {
    ...chosen,
    step: "living",
    actionId: action.id,
    actionArea: action.area,
    livedAt: `${dateKey}T08:05:00.000Z`,
    actionCompleted: true,
    actionCompletedAt: `${dateKey}T18:40:00.000Z`,
  };

  const wantsReflection = opts.withReflection ?? seedHasReflection(dateKey, depth);
  if (!wantsReflection) return lived;

  return {
    ...lived,
    step: "complete",
    reflection: {
      didLiveItAnswer:   pick(["yes", "mostly", "not_really"] as const, dateKey, "livedit"),
      didLiveItNotes:    pick(GRATEFUL, dateKey, "grateful"),
      memorableMoment:   pick(BETTER, dateKey, "better"),
      carryIntoTomorrow: pick(SAW_GOD, dateKey, "sawgod"),
      reflectionCompleted: true,
      completedAt: `${dateKey}T21:15:00.000Z`,
    },
  };
}

/** The `count` days immediately before `todayKey`, most recent first. */
export function seedRange(todayKey: string, count: number): string[] {
  const [y, m, d] = todayKey.split("-").map(Number);
  const out: string[] = [];
  for (let i = 1; i <= count; i++) {
    const day = new Date(y, m - 1, d - i);
    out.push(
      `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`,
    );
  }
  return out;
}

export function isSeeded(state: TodayState | null | undefined): boolean {
  return !!state?.devSeeded;
}
