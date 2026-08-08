import React from "react";
import { Ionicons } from "@expo/vector-icons";

// ── Fitness battle catalog ────────────────────────────────────────────────────
// SINGLE SOURCE OF TRUTH for the category-first Fitness flow (replaces the old
// flat "Gym Gauntlet" exercise list). The picker renders straight from this
// array, so adding a new category or a new exercise/challenge is a data-only
// change here — no screen edits required.
//
// FLOW:  Fitness card → "Choose Your Battle" (categories) → "Choose Your
//        Challenge" (that category's challenges) → the existing battle wizard.
//
// To add a challenge:   drop a new FitnessChallengeDef into a category's list.
// To add a category:    append a new FitnessCategoryDef (order = display order).
// Keep every `id` unique + STABLE — ids double as fitness-baseline keys and as
// the resolver key for saved/completed challenges, so renaming one orphans data.
// ──────────────────────────────────────────────────────────────────────────────

export type IconName = React.ComponentProps<typeof Ionicons>["name"];

// How a challenge is measured / entered. Drives future per-mode scoring & entry
// UIs; the current wizard treats them all as a numeric target, so new entry
// types can be added without breaking existing battles.
export type FitnessEntryType = "reps" | "time" | "distance" | "weight_reps" | "goal";

export type FitnessGoal = { label: string; value: number };

export type FitnessChallengeDef = {
  id:     string;          // unique + stable (baseline key + challenge resolver key)
  name:   string;
  icon:   IconName;
  unit:   string;
  entry:  FitnessEntryType;
  goals:  FitnessGoal[];
  // Optional one-line description shown under the name in the "Choose Your Goal"
  // list (used by the Workout Challenge goals).
  description?: string;
  // When true the option is shown but not yet selectable (its flow isn't built).
  comingSoon?:  boolean;
  // When true, selecting this option opens the standalone Step Showdown feature
  // (/step-showdown) instead of the generic fitness-battle goal flow — it has its
  // own Apple Health tracking, pairing, and Firestore model. Same entry appears in
  // multiple categories but always opens the ONE Step Showdown experience.
  stepShowdown?: boolean;
};

// The nature of a category — kept explicit so per-category scoring (co-op vs
// versus vs personal-best vs endurance) can branch off it later without
// re-deriving intent from the title.
export type FitnessCategoryKind =
  | "coop" | "personal_best" | "versus" | "endurance" | "cardio" | "strength";

export type FitnessCategoryDef = {
  id:          string;
  title:       string;        // card title
  description: string;        // one short line on the card
  icon:        IconName;
  kind:        FitnessCategoryKind;
  detailTitle: string;        // header on the category's own screen
  footnote?:   string;        // subtle note at the bottom of the detail screen
  challenges:  FitnessChallengeDef[];
};

// Reusable presets so new exercises stay consistent (and easy to author).
const REPS = (a: number, b: number, c: number): FitnessGoal[] =>
  [{ label: `First to ${a}`, value: a }, { label: `First to ${b}`, value: b }, { label: `First to ${c}`, value: c }];
const SECONDS = (a: number, b: number, c: number): FitnessGoal[] =>
  [{ label: `${a} sec`, value: a }, { label: `${b} sec`, value: b }, { label: `${c} sec`, value: c }];
const MINUTES = (a: number, b: number, c: number): FitnessGoal[] =>
  [{ label: `${a} min`, value: a }, { label: `${b} min`, value: b }, { label: `${c} min`, value: c }];
const KM = (a: number, b: number, c: number): FitnessGoal[] =>
  [{ label: `${a} km`, value: a }, { label: `${b} km`, value: b }, { label: `${c} km`, value: c }];
const REP_TARGET = (a: number, b: number, c: number): FitnessGoal[] =>
  [{ label: `${a} reps`, value: a }, { label: `${b} reps`, value: b }, { label: `${c} reps`, value: c }];

// The six bodyweight exercises shared by Personal Best + Head-to-Head. Shared ids
// (gym_*) so a person's baseline/record for, say, push-ups is the same in both.
const BODYWEIGHT: FitnessChallengeDef[] = [
  { id: "gym_pushups",      name: "Push-ups",      icon: "barbell-outline",       unit: "push-ups",      entry: "reps", goals: REPS(10, 20, 30) },
  { id: "gym_squats",       name: "Squats",        icon: "accessibility-outline", unit: "squats",        entry: "reps", goals: REPS(25, 50, 75) },
  { id: "gym_situps",       name: "Sit-ups",       icon: "body-outline",          unit: "sit-ups",       entry: "reps", goals: REPS(10, 20, 30) },
  { id: "gym_burpees",      name: "Burpees",       icon: "flame-outline",         unit: "burpees",       entry: "reps", goals: REPS(10, 20, 30) },
  { id: "gym_plank",        name: "Plank",         icon: "time-outline",          unit: "seconds",       entry: "time", goals: SECONDS(30, 60, 90) },
  { id: "gym_jumpingjacks", name: "Jumping Jacks", icon: "flash-outline",         unit: "jumping jacks", entry: "reps", goals: REPS(25, 50, 75) },
];

// Step Showdown appears as an option inside multiple fitness categories but always
// opens the ONE existing /step-showdown experience (no duplicate records). goals is
// intentionally empty — its target is chosen inside its own setup flow, and the
// picker routes it before the generic goal step ever runs.
const STEP_SHOWDOWN: FitnessChallengeDef = {
  id: "step_showdown", name: "Step Showdown", icon: "footsteps-outline",
  unit: "steps", entry: "goal", goals: [], stepShowdown: true,
};

// ── Cardio challenges (distance/time activity-based) — used by Cardio Challenge ──
const CARDIO: FitnessChallengeDef[] = [
  { id: "cardio_walk", name: "Walk", icon: "walk-outline",     unit: "min", entry: "time",     goals: MINUTES(15, 30, 45) },
  { id: "cardio_run",  name: "Run",  icon: "trail-sign-outline", unit: "km", entry: "distance", goals: KM(3, 5, 10) },
  { id: "cardio_bike", name: "Bike", icon: "bicycle-outline",  unit: "km",  entry: "distance", goals: KM(5, 10, 20) },
  { id: "cardio_swim", name: "Swim", icon: "water-outline",    unit: "min", entry: "time",     goals: MINUTES(15, 30, 45) },
  { id: "cardio_hike", name: "Hike", icon: "trail-sign-outline", unit: "km", entry: "distance", goals: KM(3, 6, 10) },
];

// ── Endurance / Strength challenge defs — PRESERVED for internal reuse + so any
// existing active/completed challenge referencing these ids still resolves. No
// longer surfaced as top-level menu categories (consolidated into the simplified
// Workout Challenge concept), but intentionally kept, not deleted.
export const ENDURANCE_CHALLENGES: FitnessChallengeDef[] = [
  { id: "end_plank",   name: "Plank",        icon: "time-outline",          unit: "seconds", entry: "time", goals: SECONDS(30, 60, 90) },
  { id: "end_wallsit", name: "Wall Sit",     icon: "square-outline",        unit: "seconds", entry: "time", goals: SECONDS(30, 60, 90) },
  { id: "end_deadhang", name: "Dead Hang",   icon: "barbell-outline",       unit: "seconds", entry: "time", goals: SECONDS(20, 40, 60) },
  { id: "end_balance", name: "Balance Hold", icon: "accessibility-outline", unit: "seconds", entry: "time", goals: SECONDS(30, 60, 90) },
];
export const STRENGTH_CHALLENGES: FitnessChallengeDef[] = [
  { id: "str_bench",         name: "Bench Press",    icon: "barbell-outline", unit: "reps", entry: "weight_reps", goals: REP_TARGET(5, 8, 10) },
  { id: "str_squat",         name: "Squat",          icon: "barbell-outline", unit: "reps", entry: "weight_reps", goals: REP_TARGET(5, 8, 10) },
  { id: "str_deadlift",      name: "Deadlift",       icon: "barbell-outline", unit: "reps", entry: "weight_reps", goals: REP_TARGET(3, 5, 8) },
  { id: "str_shoulderpress", name: "Shoulder Press", icon: "barbell-outline", unit: "reps", entry: "weight_reps", goals: REP_TARGET(5, 8, 10) },
  { id: "str_curl",          name: "Dumbbell Curl",  icon: "barbell-outline", unit: "reps", entry: "weight_reps", goals: REP_TARGET(8, 10, 12) },
];

// ── Workout Challenge goals — the "Choose Your Goal" step. Goal-based, proof-photo
// challenges (entry "goal" → app/fitness-challenge-setup.tsx). Numbers here are
// only defaults; the setup screen picks the real target. Competition is implicit
// (Us+ fitness challenges are always between the paired partners) — there is no
// separate "Head-to-Head" step anymore.
const WORKOUT_GOALS: FitnessChallengeDef[] = [
  { id: "workoutCount",  name: "Number of Workouts", icon: "checkmark-done-outline", unit: "workouts", entry: "goal", goals: [{ label: "3 workouts", value: 3 }],
    description: "Complete a set number of workouts. First to complete 3 workouts." },
  { id: "workoutStreak", name: "Workout Streak",     icon: "flame-outline",          unit: "days",     entry: "goal", goals: [{ label: "3-day streak", value: 3 }],
    description: "Complete workouts on consecutive days. First to a 3-day workout streak." },
  { id: "workoutTime",   name: "Total Workout Time", icon: "time-outline",           unit: "min",      entry: "goal", goals: [{ label: "180 minutes", value: 180 }],
    description: "Compete on total workout time. First to complete 180 minutes.", comingSoon: true },
];

// ── THREE top-level fitness challenges (simplified from six). "What do you want to
// compete on?" — Workout / Cardio / Personal Best. Head-to-Head, Endurance, and
// Strength are no longer top-level (their capabilities are preserved above and
// folded into the Workout Challenge concept).
export const FITNESS_CATEGORIES: FitnessCategoryDef[] = [
  {
    id: "workout_challenge",
    title: "Workout Challenge",
    description: "Complete workouts and compete together.",
    icon: "barbell-outline",
    kind: "versus",
    detailTitle: "Choose Your Goal",
    challenges: WORKOUT_GOALS,
  },
  {
    id: "cardio",
    title: "Cardio Challenge",
    description: "Steps, walking, running, biking, and more.",
    icon: "bicycle-outline",
    kind: "cardio",
    detailTitle: "Choose Your Challenge",
    // Opens the standalone Step Showdown feature (Apple Health step race) alongside
    // the distance/time cardio activities.
    challenges: [...CARDIO, STEP_SHOWDOWN],
  },
  {
    id: "personal_best",
    title: "Personal Best",
    description: "Beat your own previous record.",
    icon: "trending-up-outline",
    kind: "personal_best",
    detailTitle: "Choose Your Challenge",
    challenges: BODYWEIGHT,
  },
];

export function fitnessCategory(id: string): FitnessCategoryDef | undefined {
  return FITNESS_CATEGORIES.find(c => c.id === id);
}

// Flat lookup of every challenge across all categories (for resolving a saved
// challenge/baseline back to its definition).
export function fitnessChallenge(id: string): FitnessChallengeDef | undefined {
  for (const cat of FITNESS_CATEGORIES) {
    const hit = cat.challenges.find(ch => ch.id === id);
    if (hit) return hit;
  }
  return undefined;
}
