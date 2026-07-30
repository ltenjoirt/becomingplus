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
  timeOfDay:                TimeOfDay;
  dayOfWeek:                number;   // 0=Sun … 6=Sat
  daySeed:                  number;   // stable integer per calendar day (for rotation)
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

const greeting = (c: HeroContext): string => {
  const base =
    c.timeOfDay === "morning"   ? "Good morning"
    : c.timeOfDay === "afternoon" ? "Good afternoon"
    :                               "Good evening";
  return c.isPaired ? `${base}, you two.` : `${base}.`;
};

// ── Dynamic daily message collections ────────────────────────────────────────
// Large rotating pools so the hero feels alive and personal. Rotation is a
// deterministic function of the calendar day (see `pick`), so a message never
// lands two eligible days in a row and only comes back around after the whole
// list has cycled — recently-shown messages don't repeat frequently, with no
// persistence needed (keeps this module pure and flash-free).
const RELATIONSHIP = [
  "Growing together.",
  "Another win together.",
  "Stronger than yesterday.",
  "Love grows here.",
  "One step closer.",
  "Keep showing up.",
  "Every little step matters.",
];
const CELEBRATION_MSGS = [
  "Nice work today.",
  "Momentum looks good.",
  "Keep building.",
  "Another victory.",
  "You're doing great.",
  "Consistency wins.",
];
const FAITH = [
  "Rooted in Christ.",
  "Grace for today.",
  "Pray first.",
  "Love patiently.",
  "Faith over feelings.",
  "Serve one another.",
  "Walk together.",
];
// The greeting's rotating subline draws from the whole collection (faith woven
// in only when the couple has faith content enabled).
const ambientMessages = (c: HeroContext): string[] =>
  c.faithEnabled ? [...RELATIONSHIP, ...CELEBRATION_MSGS, ...FAITH] : [...RELATIONSHIP, ...CELEBRATION_MSGS];

// ── Hero configuration ───────────────────────────────────────────────────────
// Order within a priority is the tiebreak (most specific first).
export const HEROES: HeroDef[] = [
  // ── Priority 1 — Celebration ──────────────────────────────────────────────
  {
    id: "anniversary", category: "celebration", priority: 1,
    when: c => c.isAnniversaryToday,
    build: c => ({
      headline: "Happy anniversary.",
      subtitle: "Another year, chosen together.",
      stat: c.marriedYears && c.marriedYears >= 1 ? plural(c.marriedYears, "year", "years") : undefined,
    }),
  },
  {
    id: "streak_milestone", category: "celebration", priority: 1,
    when: c => c.streakActiveToday && c.streakIsMilestone && c.streakCount > 0,
    build: c => ({ headline: `${c.streakCount} day streak.`, subtitle: "Another day stronger." }),
  },
  {
    id: "challenge_done_today", category: "celebration", priority: 1,
    when: c => c.challengeCompletedToday,
    build: c => ({
      headline: "Another win together.",
      subtitle: c.completedChallengesCount > 0 ? `${plural(c.completedChallengesCount, "challenge", "challenges")} completed.` : undefined,
    }),
  },
  {
    // Celebration — only during the ~10-minute window after both check in.
    id: "both_checked_in", category: "celebration", priority: 1,
    when: c => c.bothCheckedInToday && c.checkInCelebrationActive,
    build: () => ({ headline: "You're both checked in today.", subtitle: "That's what growing together looks like." }),
  },

  // ── Post-celebration daily progress ─────────────────────────────────────────
  // Once the check-in celebration has passed, the hero reflects what's left in
  // the couple's day (most-specific stage first). Only active once both are
  // checked in and the celebration window has expired.
  {
    id: "progress_devotional", category: "action", priority: 1,
    when: c => c.bothCheckedInToday && !c.checkInCelebrationActive && c.devotionalPending,
    build: () => ({ headline: "Keep the momentum going.", subtitle: "Continue with today's devotional." }),
  },
  {
    id: "progress_gratitude", category: "action", priority: 1,
    when: c => c.bothCheckedInToday && !c.checkInCelebrationActive && !c.devotionalPending && c.gratitudePending,
    build: () => ({ headline: "You're building something special.", subtitle: "Share today's gratitude." }),
  },
  {
    id: "progress_play", category: "action", priority: 1,
    when: c => c.bothCheckedInToday && !c.checkInCelebrationActive && !c.devotionalPending && !c.gratitudePending && !c.playedTogetherToday,
    build: () => ({ headline: "Today's growth is complete.", subtitle: "Why not play a game together?" }),
  },
  {
    id: "progress_all_done", category: "celebration", priority: 1,
    when: c => c.bothCheckedInToday && !c.checkInCelebrationActive && !c.devotionalPending && !c.gratitudePending && c.playedTogetherToday,
    build: () => ({ headline: "Great work today.", subtitle: "Come back tomorrow for another day of growing together." }),
  },

  // ── Priority 2 — Action Needed ────────────────────────────────────────────
  {
    id: "checkin_pending", category: "action", priority: 2,
    when: c => c.checkInPending,
    build: () => ({ headline: "Today's check-in is waiting.", subtitle: "Take five minutes to grow together." }),
  },
  {
    id: "priorities_waiting", category: "action", priority: 2,
    when: c => c.prioritiesPending > 0,
    build: c => ({ headline: `${plural(c.prioritiesPending, "priority", "priorities")} waiting.`, subtitle: "A little progress goes a long way." }),
  },

  // ── Priority 3 — Time of Day ──────────────────────────────────────────────
  {
    id: "time_of_day", category: "timeofday", priority: 3,
    when: () => true,
    // Greeting reflects the current time of day; the subline is a motivational
    // message that rotates once per day across the full collection.
    build: c => ({ headline: greeting(c), subtitle: pick(ambientMessages(c), c.daySeed) }),
  },

  // ── Priority 4 — Relationship Stats (only when the data exists) ────────────
  {
    id: "stat_days_together", category: "stats", priority: 4,
    when: c => c.daysTogether != null && c.daysTogether > 0,
    build: c => ({ headline: `${plural(c.daysTogether!, "day", "days")} together.`, subtitle: "Every day counts." }),
  },
  {
    id: "stat_married_years", category: "stats", priority: 4,
    when: c => c.marriedYears != null && c.marriedYears >= 1,
    build: c => ({ headline: `Married ${plural(c.marriedYears!, "year", "years")}.`, subtitle: "Still building, still growing." }),
  },
  {
    id: "stat_challenges", category: "stats", priority: 4,
    when: c => c.completedChallengesCount > 0,
    build: c => ({ headline: `${plural(c.completedChallengesCount, "challenge", "challenges")} completed.`, subtitle: "Side by side, one at a time." }),
  },
  {
    id: "stat_date_nights", category: "stats", priority: 4,
    when: c => c.dateNightsCount != null && c.dateNightsCount > 0,
    build: c => ({ headline: `${plural(c.dateNightsCount!, "date night", "date nights")} together.`, subtitle: "Time set aside for each other." }),
  },

  // ── Priority 5 — Encouragement (always available) ─────────────────────────
  {
    id: "encouragement", category: "encouragement", priority: 5,
    when: () => true,
    build: c => ({ headline: pick(RELATIONSHIP, c.daySeed), subtitle: c.isPaired ? "Grow together today." : undefined }),
  },
  {
    id: "celebration_ambient", category: "celebration", priority: 5,
    when: () => true,
    build: c => ({ headline: pick(CELEBRATION_MSGS, c.daySeed), subtitle: "Keep the momentum going." }),
  },

  // ── Priority 6 — Faith (only when faith content is enabled) ────────────────
  {
    id: "faith", category: "faith", priority: 6,
    when: c => c.faithEnabled,
    build: c => ({ headline: pick(FAITH, c.daySeed), subtitle: "Let your relationship grow in it." }),
  },

  // ── Priority 7 — Seasonal (day of week) ───────────────────────────────────
  { id: "seasonal_sun", category: "seasonal", priority: 7, when: c => c.dayOfWeek === 0, build: () => ({ headline: "Happy Sunday.", subtitle: "Rest and reconnect." }) },
  { id: "seasonal_mon", category: "seasonal", priority: 7, when: c => c.dayOfWeek === 1, build: () => ({ headline: "Happy Monday.", subtitle: "A fresh week, together." }) },
  { id: "seasonal_fri", category: "seasonal", priority: 7, when: c => c.dayOfWeek === 5, build: () => ({ headline: "The weekend's ahead.", subtitle: "Make a little time for each other." }) },
  { id: "seasonal_sat", category: "seasonal", priority: 7, when: c => c.dayOfWeek === 6, build: () => ({ headline: "Enjoy the weekend.", subtitle: "Slow mornings are worth it." }) },
  { id: "seasonal_mid", category: "seasonal", priority: 7, when: c => c.dayOfWeek === 2 || c.dayOfWeek === 3 || c.dayOfWeek === 4, build: () => ({ headline: "Finish the week strong.", subtitle: "Small steps, every day." }) },
];

const toResult = (h: HeroDef, c: HeroContext): HeroResult => ({
  id: h.id, category: h.category, priority: h.priority, ...h.build(c),
});

// Deterministic fallback that never needs data (used only if the config were ever
// emptied — normally time-of-day/encouragement guarantee an ambient Hero).
const FALLBACK: HeroResult = { id: "fallback", category: "timeofday", priority: 3, headline: "Let's grow together today." };

export function selectHero(c: HeroContext): HeroResult {
  const eligible = HEROES.filter(h => h.when(c));

  // Hard priorities: celebration, then action — most specific (config order) wins.
  const p1 = eligible.find(h => h.priority === 1);
  if (p1) return toResult(p1, c);
  const p2 = eligible.find(h => h.priority === 2);
  if (p2) return toResult(p2, c);

  // Ambient tier (priority ≥ 3): rotate category by day (in priority order), then
  // rotate the message within that category — fresh every day, never repeating.
  const ambient = eligible.filter(h => h.priority >= 3).sort((a, b) => a.priority - b.priority);
  if (ambient.length === 0) return FALLBACK;

  const categories = ambient.reduce<HeroCategory[]>((acc, h) => {
    if (!acc.includes(h.category)) acc.push(h.category);
    return acc;
  }, []);
  const cat   = pick(categories, c.daySeed);
  const inCat = ambient.filter(h => h.category === cat);
  const chosen = pick(inCat, Math.floor(c.daySeed / categories.length));
  return toResult(chosen, c);
}
