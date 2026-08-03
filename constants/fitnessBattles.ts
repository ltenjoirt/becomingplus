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

export const FITNESS_CATEGORIES: FitnessCategoryDef[] = [
  {
    id: "fitness_challenge",
    title: "Fitness Challenge",
    description: "Complete the same fitness goal together.",
    icon: "ribbon-outline",
    kind: "coop",
    detailTitle: "Choose Your Challenge",
    challenges: [
      { id: "fc_3workouts",   name: "Complete 3 workouts this week", icon: "calendar-outline",  unit: "workouts", entry: "goal", goals: [{ label: "3 workouts this week", value: 3 }] },
      { id: "fc_5days",       name: "Exercise 5 days in a row",      icon: "flame-outline",     unit: "days",     entry: "goal", goals: [{ label: "5 days in a row", value: 5 }] },
      { id: "fc_stretch10",   name: "Stretch together for 10 minutes", icon: "body-outline",    unit: "minutes",  entry: "goal", goals: [{ label: "10 minutes", value: 10 }] },
      { id: "fc_homeworkout", name: "Complete a home workout together", icon: "home-outline",   unit: "workout",  entry: "goal", goals: [{ label: "1 workout", value: 1 }] },
    ],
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
  {
    id: "head_to_head",
    title: "Head-to-Head",
    description: "Compete directly against your partner.",
    icon: "people-outline",
    kind: "versus",
    detailTitle: "Choose Your Challenge",
    footnote: "Best for couples with similar fitness levels.",
    challenges: BODYWEIGHT,
  },
  {
    id: "endurance",
    title: "Endurance",
    description: "See who can last the longest.",
    icon: "hourglass-outline",
    kind: "endurance",
    detailTitle: "Choose Your Challenge",
    challenges: [
      { id: "end_plank",   name: "Plank",        icon: "time-outline",          unit: "seconds", entry: "time", goals: SECONDS(30, 60, 90) },
      { id: "end_wallsit", name: "Wall Sit",     icon: "square-outline",        unit: "seconds", entry: "time", goals: SECONDS(30, 60, 90) },
      { id: "end_deadhang", name: "Dead Hang",   icon: "barbell-outline",       unit: "seconds", entry: "time", goals: SECONDS(20, 40, 60) },
      { id: "end_balance", name: "Balance Hold", icon: "accessibility-outline", unit: "seconds", entry: "time", goals: SECONDS(30, 60, 90) },
    ],
  },
  {
    id: "cardio",
    title: "Cardio",
    description: "Walking, running, biking, and more.",
    icon: "bicycle-outline",
    kind: "cardio",
    detailTitle: "Choose Your Challenge",
    // NOTE: the Step Challenge is intentionally NOT here — it already ships as
    // its own Step Showdown feature.
    challenges: [
      { id: "cardio_walk", name: "Walk", icon: "walk-outline",     unit: "min", entry: "time",     goals: MINUTES(15, 30, 45) },
      { id: "cardio_run",  name: "Run",  icon: "trail-sign-outline", unit: "km", entry: "distance", goals: KM(3, 5, 10) },
      { id: "cardio_bike", name: "Bike", icon: "bicycle-outline",  unit: "km",  entry: "distance", goals: KM(5, 10, 20) },
      { id: "cardio_swim", name: "Swim", icon: "water-outline",    unit: "min", entry: "time",     goals: MINUTES(15, 30, 45) },
      { id: "cardio_hike", name: "Hike", icon: "trail-sign-outline", unit: "km", entry: "distance", goals: KM(3, 6, 10) },
    ],
  },
  {
    id: "strength",
    title: "Strength",
    description: "Weightlifting and gym-based challenges.",
    icon: "barbell-outline",
    kind: "strength",
    detailTitle: "Choose Your Challenge",
    // Manual weight + reps entry; add more lifts by appending here.
    challenges: [
      { id: "str_bench",         name: "Bench Press",    icon: "barbell-outline", unit: "reps", entry: "weight_reps", goals: REP_TARGET(5, 8, 10) },
      { id: "str_squat",         name: "Squat",          icon: "barbell-outline", unit: "reps", entry: "weight_reps", goals: REP_TARGET(5, 8, 10) },
      { id: "str_deadlift",      name: "Deadlift",       icon: "barbell-outline", unit: "reps", entry: "weight_reps", goals: REP_TARGET(3, 5, 8) },
      { id: "str_shoulderpress", name: "Shoulder Press", icon: "barbell-outline", unit: "reps", entry: "weight_reps", goals: REP_TARGET(5, 8, 10) },
      { id: "str_curl",          name: "Dumbbell Curl",  icon: "barbell-outline", unit: "reps", entry: "weight_reps", goals: REP_TARGET(8, 10, 12) },
    ],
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
