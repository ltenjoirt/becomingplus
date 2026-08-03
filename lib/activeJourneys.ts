import type { Goal } from "../context/GoalsContext";
import type { Challenge } from "../context/ChallengesContext";
import type { FitnessProfile, WorkoutDay } from "../context/FitnessContext";
import type { DevotionalProgress } from "../context/DevotionalContext";
import { GROW_ACTIVITY_META, GROW_ACTIVITY_CATEGORY, getCategoryColor } from "./growTogetherCategories";
import { gratitudeDayKey } from "./gratitudeDay";

// Fixed accent palette for Today's Priorities cards (Home screen) — these
// are the icon-tile accent colors ONLY (never a card background fill; see
// PriorityCard in app/(tabs)/index.tsx). Fixed hexes rather than the
// app's theme-reactive semantic tokens (colors.primary/purple/gold) so a
// given priority's accent always reads the same regardless of the app's
// light/dark theme — matching the card's own fixed dark-charcoal
// background/white title/gray subtitle treatment. Only priorities named in
// the design spec get a dedicated entry here; anything else still falls
// back to the shared, theme-reactive getCategoryColor(...).
export const PRIORITY_ACCENT = {
  pink:   "#FF4FA3", // Daily Check-In
  purple: "#8B5CF6", // Daily Devotional
  teal:   "#14B8A6", // Gratitude Journey
  coral:  "#FF6B5B", // Trust (Marriage Journey)
  orange: "#F97316", // Date Night
  blue:   "#3B82F6", // Fitness / Workout Together
  gold:   "#F5B942", // Prayer (personal prayer/meditation goals)
  green:  "#22C55E", // Goals (generic/standard personal goals)
  indigo: "#6366F1", // Shared Tasks — reserved: not yet surfaced as a
                      // Today's Priorities card (see workload/chores),
                      // kept here so it's ready the day it is.
} as const;

// Reusable, future-proof "what's active right now" derivation for the Home
// screen. Pure and side-effect-free: reads plain values already exposed by
// useGoals()/useChallenges()/useFitness()/useDevotional() and produces one
// sorted list. Adding a new journey type later means writing one more
// adapter + registering it in buildActiveJourneys() — Home's rendering
// code never needs to change.

export type ActiveJourneyKind  = "goal" | "grow_challenge" | "fitness";
export type ActiveJourneyState =
  | "ready" | "in_progress" | "waiting_on_partner"
  | "completed_today" | "completed" | "paused";

export type ActiveJourneyNavigate =
  | { type: "goal-details"; goalId: string }
  | { type: "grow-dashboard"; challengeId: string }
  | { type: "fitness" }
  | { type: "devotional" }
  | { type: "marriage-journey" }
  | { type: "home-project"; challengeId: string }
  | { type: "gratitude-journey"; challengeId: string };

export type ActiveJourney = {
  id:       string;   // `${kind}:${sourceId}` — stable list key
  kind:     ActiveJourneyKind;
  sourceId: string;
  title:    string;
  icon?:    string;   // Ionicons name (grow_challenge / fitness)
  emoji?:   string;   // Goals carry an emoji instead
  color:    string;
  state:    ActiveJourneyState;
  statusText: string; // meaningful, type-specific — never "Continue"
  progress:   number; // 0-100
  startedAt:  number; // epoch ms the journey was created/started — for "newest first" ordering in the carousel
  dueToday:         boolean; // sort tier 1
  waitingOnPartner: boolean; // sort tier 2
  nearlyComplete:   boolean; // sort tier 3 (progress >= 80, not completed)
  paused:   boolean;         // always sorts last, regardless of other flags
  navigate: ActiveJourneyNavigate;
  actions: {
    canPause:   boolean;
    canResume:  boolean;
    canRestart: boolean;
    canLeave:   boolean;
  };
};

function TODAY(): string {
  return new Date().toISOString().split("T")[0];
}

function daysUntil(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  const target = new Date(y, m - 1, d);
  const today  = new Date();
  target.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

// ── Adapter 1 — Goals ──────────────────────────────────────────────────────────

type GoalAdapterCtx = {
  mySlot:      "p1" | "p2";
  partnerName: string;
  hasPartner:  boolean;
};

export function goalToActiveJourney(goal: Goal, ctx: GoalAdapterCtx): ActiveJourney | null {
  if (goal.archived) return null;
  if (goal.progress >= 100) return null; // completed — removed from the list entirely

  const today = TODAY();
  let state: ActiveJourneyState = "in_progress";
  let statusText = "";
  let dueToday = false;
  let waitingOnPartner = false;
  // Defaults to this goal's own custom gradient (savings goals, and any
  // other type not named in the Today's Priorities color spec, keep their
  // per-goal color as before); the named types below override it.
  let color = goal.gradientColors[0];

  switch (goal.type) {
    case "prayer":
    case "meditation": {
      color = PRIORITY_ACCENT.gold;
      const myField    = ctx.mySlot === "p1" ? "p1LastCompleted" : "p2LastCompleted";
      const otherField = ctx.mySlot === "p1" ? "p2LastCompleted" : "p1LastCompleted";
      const myDoneToday      = goal[myField]    === today;
      const partnerDoneToday = goal[otherField] === today;
      const streak = goal.currentStreak ?? 0;
      const sessions = goal.totalSessions ?? 0;
      if (myDoneToday && (partnerDoneToday || !ctx.hasPartner)) {
        state = "completed_today";
        statusText = streak > 0 ? `Completed Today • Streak ${streak}` : "Completed Today";
      } else {
        // Each partner's daily check-in is independent — the other side not
        // having checked in yet isn't a blocking "wait" state.
        state = sessions === 0 ? "ready" : "in_progress";
        statusText = streak > 0 ? `Day ${sessions} • Streak ${streak}` : `Day ${sessions}`;
        dueToday = !myDoneToday;
      }
      break;
    }
    case "date-night": {
      color = PRIORITY_ACCENT.orange;
      if (goal.pendingConfirmationDate === today) {
        if (goal.pendingConfirmedBy === ctx.mySlot) {
          state = "waiting_on_partner";
          waitingOnPartner = true;
          statusText = `Waiting on ${ctx.partnerName}`;
        } else {
          state = "ready";
          dueToday = true;
          statusText = `${ctx.partnerName} is waiting for you to confirm`;
        }
      } else if (goal.nextDateNight) {
        const days = daysUntil(goal.nextDateNight);
        if (days <= 0) { state = "ready"; dueToday = true; statusText = "Ready to log tonight"; }
        else           { statusText = `${days} day${days === 1 ? "" : "s"} until next date`; }
      } else {
        state = "ready";
        statusText = "Ready to log tonight";
      }
      break;
    }
    case "walk": {
      color = PRIORITY_ACCENT.blue;
      const total  = (goal.p1Walks ?? 0) + (goal.p2Walks ?? 0);
      const target = (goal.weeklyWalkTarget ?? 5) * 2;
      state = total === 0 ? "ready" : "in_progress";
      statusText = `${total} of ${target} walks this week`;
      break;
    }
    case "savings": {
      const current = goal.currentAmount ?? 0;
      const target  = goal.targetAmount ?? 0;
      state = current === 0 ? "ready" : "in_progress";
      statusText = `$${current} / $${target}`;
      break;
    }
    case "standard":
    default: {
      color = PRIORITY_ACCENT.green;
      if (goal.dueDate === today)      { dueToday = true; statusText = "Due today"; }
      else if (goal.dueDate && goal.dueDate < today) { dueToday = true; statusText = "Overdue"; }
      else                             { statusText = goal.progress === 0 ? "Not started yet" : "In progress"; }
      state = goal.progress === 0 ? "ready" : "in_progress";
      break;
    }
  }

  if (goal.paused) state = "paused";

  return {
    id: `goal:${goal.id}`, kind: "goal", sourceId: goal.id,
    title: goal.title, emoji: goal.emoji, color,
    state, statusText, progress: goal.progress, startedAt: Date.parse(goal.createdAt) || 0,
    dueToday, waitingOnPartner, nearlyComplete: goal.progress >= 80,
    paused: !!goal.paused,
    navigate: { type: "goal-details", goalId: goal.id },
    actions: { canPause: !goal.paused, canResume: !!goal.paused, canRestart: true, canLeave: true },
  };
}

// ── Adapter 2 — grow_together Challenges ──────────────────────────────────────

// Bespoke growActivity types have no `unit` in lib/growTogetherCategories.ts's
// CREATION_OPTIONS (only "generic_gt" kind entries do) — this fills the gap
// for the ones that fall through to the generic "{n} of {total} {unit}" text.
const GENERIC_UNIT_LABEL: Partial<Record<string, string>> = {
  pray: "prayers", walk: "walks", datenight: "date nights",
  family: "nights", adventure: "adventures",
  volunteer: "sessions", custom_gt: "sessions",
};

type ChallengeAdapterCtx = {
  myInviteCode: string;
  partnerName:  string;
  hasPartner:   boolean;
  colors:       { primary: string; purple: string; gold: string };
  devotional:   { myProgress: DevotionalProgress; bothComplete: boolean; myComplete: boolean } | null;
};

export function challengeToActiveJourney(c: Challenge, ctx: ChallengeAdapterCtx): ActiveJourney | null {
  if (c.mode !== "grow_together") return null;
  if (c.status !== "active" || c.archived) return null;

  const growActivity = c.growActivity ?? "custom_gt";
  // Walking Challenge now lives entirely inside /fitness's Fitness Features
  // list, alongside the "Workout Together" fitness adapter card below — it
  // must not also produce a second, separate fitness card on Home.
  if (growActivity === "walk") return null;
  const total    = c.total > 0 ? c.total : 1;
  const shared   = c.sharedProgress ?? 0;
  const progress = Math.min(Math.round((shared / total) * 100), 100);
  const isP1     = ctx.myInviteCode === c.createdBy;

  let state: ActiveJourneyState = shared === 0 ? "ready" : "in_progress";
  let statusText = "";
  let dueToday = false;
  let waitingOnPartner = false;

  if (growActivity === "devotional" && ctx.devotional) {
    // Couple completion follows the devotional's own source of truth
    // (bothComplete = both partners finished all sections for the current
    // length; solo = I finished). Once that's met the card shows completed and
    // the priority engine sorts it behind unfinished cards. If I've finished my
    // side but my partner hasn't, surface a partner-aware waiting state instead.
    const dv = ctx.devotional;
    if (dv.bothComplete) {
      state = "completed_today";
      statusText = ctx.hasPartner ? "You completed today's devotional together." : "Today's devotional complete.";
    } else if (dv.myComplete && ctx.hasPartner) {
      state = "waiting_on_partner"; waitingOnPartner = true;
      statusText = `Waiting on ${ctx.partnerName}`;
    } else {
      statusText = shared > 0 ? "Continue today's reading." : "Start today's reading.";
      dueToday = true;
    }
  } else if (growActivity === "gratitude") {
    const entry  = c.gratitudeEntries?.[gratitudeDayKey()];   // shared local-date key
    const mine   = isP1 ? entry?.p1 : entry?.p2;
    const theirs = isP1 ? entry?.p2 : entry?.p1;
    if (mine && (theirs || !ctx.hasPartner)) {
      state = "completed_today"; statusText = "Completed Today";
    } else if (mine && !theirs) {
      state = "waiting_on_partner"; waitingOnPartner = true; statusText = `Waiting on ${ctx.partnerName}`;
    } else if (!mine && theirs && ctx.hasPartner) {
      // Partner submitted first — surface a partner-specific action state so B's
      // Home card updates the moment the shared challenge doc syncs. Stays
      // dueToday so it sorts to the front. Never reveals the entry text.
      statusText = `${ctx.partnerName} added today's gratitude. Your turn.`;
      dueToday = true;
    } else {
      statusText = "Add today's gratitude.";
      dueToday = true;
    }
  } else if (growActivity === "home") {
    const items = c.checklist ?? [];
    const done  = items.filter(it => it.done).length;
    statusText  = `${done} of ${items.length} tasks done`;
    state = done === 0 ? "ready" : "in_progress";
  } else if (growActivity === "save") {
    statusText = `$${shared} / $${total}`;
  } else if (growActivity === "book") {
    // Marriage Journey — same short action prompt as Devotional, no raw
    // day-count in the card copy (still tracked via `shared` for sorting).
    statusText = shared > 0 ? "Continue today's lesson." : "Start today's lesson.";
  } else {
    const unit = GENERIC_UNIT_LABEL[growActivity] ?? "sessions";
    statusText = `${shared} of ${total} ${unit}`;
  }

  if (c.paused) state = "paused";

  const icon     = GROW_ACTIVITY_META[growActivity]?.icon ?? "sparkles-outline";
  const category = GROW_ACTIVITY_CATEGORY[growActivity] ?? "Custom";
  // Devotional, Gratitude, Marriage Journey ("Trust"), and Date Night each
  // get a dedicated fixed accent (see PRIORITY_ACCENT) instead of the
  // shared, theme-reactive category color — this is what gives Gratitude
  // its own teal instead of sharing Devotional's purple (both are "Faith"
  // category). Everything else keeps the existing category-color behavior.
  const color =
    growActivity === "devotional" ? PRIORITY_ACCENT.purple :
    growActivity === "gratitude"  ? PRIORITY_ACCENT.teal :
    growActivity === "book"       ? PRIORITY_ACCENT.coral :
    growActivity === "datenight"  ? PRIORITY_ACCENT.orange :
    getCategoryColor(category, ctx.colors);

  return {
    id: `grow_challenge:${c.id}`, kind: "grow_challenge", sourceId: c.id,
    title: c.title, icon, color,
    state, statusText, progress, startedAt: Date.parse(c.createdAt) || 0,
    dueToday, waitingOnPartner, nearlyComplete: progress >= 80,
    paused: !!c.paused,
    // Devotional, Marriage Journey, Home Project, and Gratitude Journey jump
    // straight into their own dedicated screen — no intermediate dashboard
    // tap — matching the Date Night/Fitness bypass precedent.
    navigate: growActivity === "devotional"
      ? { type: "devotional" }
      : growActivity === "book"
      ? { type: "marriage-journey" }
      : growActivity === "home"
      ? { type: "home-project", challengeId: c.id }
      : growActivity === "gratitude"
      ? { type: "gratitude-journey", challengeId: c.id }
      : { type: "grow-dashboard", challengeId: c.id },
    actions: { canPause: !c.paused, canResume: !!c.paused, canRestart: true, canLeave: true },
  };
}

// ── Adapter 3 — Fitness (Workout Together) ────────────────────────────────────

type FitnessAdapterInput = {
  profile:          FitnessProfile | null;
  todayWorkout:     WorkoutDay | null;
  completedDates:   Record<string, boolean>;
  weeklyCompletion: number;
  partnerTodayDone: boolean;
  bothDoneToday:    boolean;
  hasPartner:       boolean;
  paused:           boolean;
  archived:         boolean;
};

export function fitnessToActiveJourney(f: FitnessAdapterInput): ActiveJourney | null {
  if (!f.profile || f.archived) return null;

  const today       = TODAY();
  const myDoneToday = !!f.completedDates[today];
  const isRestDay   = f.todayWorkout?.isRest ?? true;
  const progress    = f.weeklyCompletion;

  // Same day/week framing as Devotional's "Day X of Y" — a running week
  // number since the plan started, plus where today sits in the 7-day
  // template — shown only before today's action is resolved.
  const startedAt    = Date.parse(f.profile.generatedAt) || Date.now();
  const daysSince     = Math.max(0, Math.floor((Date.now() - startedAt) / 86_400_000));
  const weekNumber    = Math.floor(daysSince / 7) + 1;
  const dayInWeek     = (f.todayWorkout?.dayIndex ?? 0) + 1;

  let state: ActiveJourneyState = "in_progress";
  let statusText = "";
  let dueToday = false;
  let waitingOnPartner = false;

  if (isRestDay) {
    statusText = `Week ${weekNumber} · Rest day`;
  } else if (f.bothDoneToday) {
    state = "completed_today";
    statusText = f.hasPartner ? "Both completed today" : "Completed Today";
  } else if (myDoneToday && f.hasPartner && !f.partnerTodayDone) {
    state = "waiting_on_partner"; waitingOnPartner = true;
    statusText = "Waiting for your partner…";
  } else if (myDoneToday) {
    state = "completed_today"; statusText = "Completed Today";
  } else {
    state = "ready"; dueToday = true;
    statusText = `Week ${weekNumber} · Day ${dayInWeek} of 7`;
  }

  if (f.paused) state = "paused";

  return {
    id: "fitness:workout", kind: "fitness", sourceId: "fitness",
    title: "Workout Together", icon: "barbell-outline", color: PRIORITY_ACCENT.blue,
    state, statusText, progress, startedAt,
    dueToday, waitingOnPartner, nearlyComplete: progress >= 80,
    paused: f.paused,
    navigate: { type: "fitness" },
    actions: { canPause: !f.paused, canResume: f.paused, canRestart: true, canLeave: true },
  };
}

// ── Sort — paused always last, then due-today, then waiting, then nearly-done ─

function compareJourneys(a: ActiveJourney, b: ActiveJourney): number {
  if (a.paused !== b.paused) return a.paused ? 1 : -1;
  if (a.dueToday !== b.dueToday) return a.dueToday ? -1 : 1;
  if (a.waitingOnPartner !== b.waitingOnPartner) return a.waitingOnPartner ? -1 : 1;
  if (a.nearlyComplete !== b.nearlyComplete) return a.nearlyComplete ? -1 : 1;
  if (a.progress !== b.progress) return b.progress - a.progress;
  return a.title.localeCompare(b.title);
}

// ── Combiner ───────────────────────────────────────────────────────────────────

export type BuildActiveJourneysInput = {
  goals:        Goal[];
  mySlot:       "p1" | "p2";
  challenges:   Challenge[]; // grow_together candidates (any status/archived — adapter filters)
  myInviteCode: string;
  partnerName:  string;
  hasPartner:   boolean;
  colors:       { primary: string; purple: string; gold: string };
  devotional:   { myProgress: DevotionalProgress; bothComplete: boolean; myComplete: boolean } | null;
  fitness:      FitnessAdapterInput | null;
};

export function buildActiveJourneys(input: BuildActiveJourneysInput): ActiveJourney[] {
  const goalCtx: GoalAdapterCtx = {
    mySlot: input.mySlot, partnerName: input.partnerName, hasPartner: input.hasPartner,
  };
  const challengeCtx: ChallengeAdapterCtx = {
    myInviteCode: input.myInviteCode, partnerName: input.partnerName,
    hasPartner: input.hasPartner, colors: input.colors, devotional: input.devotional,
  };

  const journeys: ActiveJourney[] = [
    ...input.goals.map(g => goalToActiveJourney(g, goalCtx)),
    ...input.challenges.map(c => challengeToActiveJourney(c, challengeCtx)),
    input.fitness ? fitnessToActiveJourney(input.fitness) : null,
  ].filter((j): j is ActiveJourney => j !== null);

  return journeys.sort(compareJourneys);
}
