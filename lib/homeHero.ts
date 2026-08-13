// ─────────────────────────────────────────────────────────────────────────────
// Us+ Home — dynamic Hero system
//
// A CONFIG-DRIVEN selector: given a snapshot of the couple's real state
// (HeroContext), it picks the single most meaningful Hero for today from an
// ordered list of Hero definitions. Adding a new Hero later is one array entry —
// no UI changes.
//
// Selection model:
//   • Priority 1 (Celebration) and Priority 2 (Action) are HARD priorities — when
//     any of their conditions hold, the most specific one wins (config order).
//   • Priorities 3–7 (Time of day → Stats → Encouragement → Faith → Seasonal)
//     form the "ambient" pool shown when nothing is urgent. To stay alive and
//     different every day, the system rotates the ambient CATEGORY by calendar
//     day (in priority order), then rotates the message WITHIN that category —
//     so consecutive days never repeat, yet the priority order still governs
//     which categories are even eligible.
//   • Any Hero whose real data is missing is simply ineligible (its `when` returns
//     false) and is skipped — a graceful fall-through to the next Hero. Time-of-day
//     and Encouragement need no data, so a valid Hero always exists.
//
// Pure module — no React, no Firestore, no randomness (rotation is a deterministic
// function of the calendar day), so it renders synchronously with no flash.
// ─────────────────────────────────────────────────────────────────────────────

export type TimeOfDay = "morning" | "afternoon" | "evening" | "night";

export type HeroCategory =
  | "celebration" | "action" | "timeofday" | "stats" | "encouragement" | "faith" | "seasonal";

// Real, already-loaded state — never fabricated. Null means "unavailable" and the
// dependent Hero becomes ineligible.
export type HeroContext = {
  isPaired:                 boolean;
  // Paired users' display names (used to personalize the greeting; never hardcoded).
  userName:                 string;
  partnerName:              string;
  timeOfDay:                TimeOfDay;
  dayOfWeek:                number;   // 0=Sun … 6=Sat
  daySeed:                  number;   // stable integer per calendar day (for rotation)
  // Days since the couple was last active together (null = never/unknown) — powers
  // the "welcome back" greeting after a meaningful gap.
  daysSinceActive:          number | null;
  // celebration signals
  streakCount:              number;
  streakActiveToday:        boolean;
  streakIsMilestone:        boolean;
  bothCheckedInToday:       boolean;
  challengeCompletedToday:  boolean;
  isAnniversaryToday:       boolean;
  // action signals
  checkInPending:           boolean;
  prioritiesPending:        number;
  // Daily Check-In celebration → daily-progress transition. The celebration
  // shows only while `checkInCelebrationActive` (a ~10-minute window after both
  // partners complete); after it expires the hero adapts to remaining progress.
  checkInCelebrationActive: boolean;
  devotionalPending:        boolean;
  gratitudePending:         boolean;
  playedTogetherToday:      boolean;
  // stats (null when unavailable)
  daysTogether:             number | null;
  marriedYears:             number | null;
  completedChallengesCount: number;
  dateNightsCount:          number | null;
  // faith
  faithEnabled:             boolean;
  /** Local day number — rotates the priority-3 line so it's stable per day. */
  dayIndex:                 number;
};

export type HeroResult = {
  id:        string;
  category:  HeroCategory;
  priority:  number;
  headline:  string;
  subtitle?: string;
  stat?:     string;      // optional compact stat chip
};

type HeroBody = Omit<HeroResult, "id" | "category" | "priority">;

type HeroDef = {
  id:       string;
  category: HeroCategory;
  priority: number;
  when:     (c: HeroContext) => boolean;
  build:    (c: HeroContext) => HeroBody;
};

// Rotate a list deterministically by day so the same message never lands two
// eligible days in a row (as long as the list has >1 entry).
const pick = <T,>(arr: T[], seed: number): T => arr[((seed % arr.length) + arr.length) % arr.length];

const num = (n: number) => n.toLocaleString("en-US");
const plural = (n: number, one: string, many: string) => `${num(n)} ${n === 1 ? one : many}`;

// The Home HEADER already greets the user by name. The hero is the large line
// beneath it, so it must not be a second greeting — it is a rotating statement
// about the work the user is doing. Deliberately mostly NOT about marriage:
// Before+ helps someone grow as a person first, and the connection to a future
// marriage is made occasionally, not every day.
const HERO_LINES = [
  "Keep becoming.",
  "Keep building the person you want to be.",
  "Growth starts with you.",
  "You're building something that lasts.",
  "Small choices become strong foundations.",
  "Become before you become us.",
  "The quiet work counts.",
  "Who you're becoming is the point.",
  "Character is built on ordinary days.",
  "Prepare now, not later.",
];

// Subtext: one real stat about the user's OWN progress, or nothing. Never a
// fabricated number and never a shared one.
const subStat = (c: HeroContext): string | undefined => {
  if (c.completedChallengesCount > 0) return `${plural(c.completedChallengesCount, "challenge", "challenges")} completed.`;
  if (c.streakCount > 0)              return `${plural(c.streakCount, "day", "days")} in a row.`;
  return undefined;
};
const checkInStat = (c: HeroContext): string | undefined =>
  c.streakCount > 0 ? `${plural(c.streakCount, "day", "days")} checked in.` : subStat(c);

// ── Hero configuration ───────────────────────────────────────────────────────
// A personalized GREETING with a shared-stat subtext. Priority:
//   1. Meaningful recent couple milestone
//   2. Today's completion state
//   3. Time-of-day greeting (always available → a valid hero always exists)
// Order within a priority is the tiebreak (most specific first). Deterministic
// (no per-render randomness), so the greeting stays stable while the user views it.
export const HEROES: HeroDef[] = [
  // ── Priority 1 — a real, earned moment ────────────────────────────────────
  {
    id: "streak_milestone", category: "celebration", priority: 1,
    when: c => c.streakActiveToday && c.streakIsMilestone && c.streakCount > 0,
    build: c => ({ headline: `${c.streakCount} day streak.`, subtitle: checkInStat(c) }),
  },
  {
    id: "welcome_back", category: "celebration", priority: 1,
    when: c => (c.daysSinceActive ?? 0) >= 4,
    build: c => ({ headline: "Good to have you back.", subtitle: "Pick up where you left off." }),
  },
  {
    id: "challenge_win", category: "celebration", priority: 1,
    when: c => c.challengeCompletedToday,
    build: c => ({ headline: "That's one more done.", subtitle: subStat(c) }),
  },

  // ── Priority 2 — today's state ────────────────────────────────────────────
  {
    id: "showed_up_today", category: "celebration", priority: 2,
    when: c => c.bothCheckedInToday && !c.devotionalPending && !c.gratitudePending,
    build: c => ({ headline: "You showed up today.", subtitle: checkInStat(c) }),
  },

  // ── Priority 3 — the rotating line (always available) ─────────────────────
  // Rotates by day so it's stable while being read and doesn't repeat two days
  // running. The header above it already carries the personal greeting.
  {
    id: "rotating", category: "timeofday", priority: 3,
    when: () => true,
    build: c => ({ headline: pick(HERO_LINES, c.dayIndex), subtitle: subStat(c) }),
  },
];

const toResult = (h: HeroDef, c: HeroContext): HeroResult => ({
  id: h.id, category: h.category, priority: h.priority, ...h.build(c),
});

// Deterministic fallback (the priority-3 greeting normally always wins, so this
// is only reached if HEROES were ever emptied).
const FALLBACK: HeroResult = { id: "fallback", category: "timeofday", priority: 3, headline: "Keep becoming." };

export function selectHero(c: HeroContext): HeroResult {
  // First eligible hero in priority order (1 → 2 → 3); config order is the
  // tiebreak within a priority. Fully deterministic → stable across re-renders.
  for (const p of [1, 2, 3]) {
    const h = HEROES.find(x => x.priority === p && x.when(c));
    if (h) return toResult(h, c);
  }
  return FALLBACK;
}
