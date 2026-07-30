import React, {
  createContext, useCallback, useContext, useEffect, useRef, useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  doc, setDoc, onSnapshot, getDoc, collection, query, where,
  orderBy, limit, getDocs, type Unsubscribe,
} from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";

// ── Types ─────────────────────────────────────────────────────────────────────

export type FitnessGoal       = "lose-weight" | "build-muscle" | "get-stronger" | "improve-endurance" | "stay-active";
export type FitnessExperience = "beginner" | "intermediate" | "advanced";
export type WorkoutLocation   = "home" | "gym";
export type Equipment         = "none" | "dumbbells" | "bands" | "full-gym";

export type ProgramStyle = "standard" | "muscle-mommy";

export type FitnessProfile = {
  goal:         FitnessGoal;
  experience:   FitnessExperience;
  location:     WorkoutLocation;
  equipment:    Equipment;
  daysPerWeek:  number;
  duration:     number; // minutes
  generatedAt:  string;
  programStyle?: ProgramStyle;
};

export type Exercise = {
  name:         string;
  sets:         number;
  reps:         string;
  rest:         string;
  instructions: string;
};

export type WorkoutDay = {
  dayIndex:  number; // 0-6, Mon=0
  name:      string;
  exercises: Exercise[];
  isRest:    boolean;
};

// ── Set / session tracking types ──────────────────────────────────────────────

export type SetLog = {
  weight:    number;   // lbs; 0 = bodyweight
  reps:      number;
  completed: boolean;
  rpe?:      number;   // 1-10 perceived exertion
  notes?:    string;
};

export type ExerciseLog = {
  name:        string;
  plannedSets: number;
  plannedReps: string;
  sets:        SetLog[];
};

export type WorkoutSession = {
  id:           string;   // userId_YYYY-MM-DD
  userId:       string;
  date:         string;   // YYYY-MM-DD
  workoutName:  string;
  exercises:    ExerciseLog[];
  startedAt:    string;   // ISO
  completedAt?: string;   // ISO
};

export type ExerciseSummary = {
  name:         string;
  lastWeight:   number;
  bestWeight:   number;
  lastReps:     number;
  totalVolume:  number;
  sessionCount: number;
  suggestion:   { weight: number; reps: string; reason: string } | null;
};

// ── Context type ──────────────────────────────────────────────────────────────

export type FitnessContextType = {
  profile:              FitnessProfile | null;
  plan:                 WorkoutDay[];
  todayWorkout:         WorkoutDay | null;
  completedDates:       Record<string, boolean>;
  partnerCompletedDates:Record<string, boolean>;
  fitnessStreak:        number;
  weeklyCompletion:     number;
  totalCompleted:       number;
  partnerTodayDone:     boolean;
  bothDoneToday:        boolean;
  loaded:               boolean;
  recentSessions:       WorkoutSession[];
  coupleXP:             number;
  // Active Journey management (Home screen)
  paused:               boolean;
  archived:             boolean;
  setupFitness:         (p: FitnessProfile) => Promise<void>;
  regeneratePlan:       () => Promise<void>;
  logWorkoutComplete:   (date?: string) => Promise<void>;
  clearFitnessSetup:    () => Promise<void>;
  saveWorkoutSession:   (session: WorkoutSession) => Promise<void>;
  // Incremental autosave — called after every completed set so the session
  // can be resumed exactly where it left off if the app closes mid-workout.
  // Does NOT mark the day complete (no logWorkoutComplete call).
  saveWorkoutProgress:  (session: WorkoutSession) => Promise<void>;
  getExerciseSummary:   (exerciseName: string) => ExerciseSummary | null;
  pauseFitnessJourney:    () => Promise<void>;
  resumeFitnessJourney:   () => Promise<void>;
  restartFitnessProgress: () => Promise<void>;
  archiveFitnessJourney:  () => Promise<void>;
};

const DEFAULT_CTX: FitnessContextType = {
  profile:               null,
  plan:                  [],
  todayWorkout:          null,
  completedDates:        {},
  partnerCompletedDates: {},
  fitnessStreak:         0,
  weeklyCompletion:      0,
  totalCompleted:        0,
  partnerTodayDone:      false,
  bothDoneToday:         false,
  loaded:                false,
  recentSessions:        [],
  coupleXP:              0,
  paused:                false,
  archived:              false,
  setupFitness:      async () => {},
  regeneratePlan:    async () => {},
  logWorkoutComplete:async () => {},
  clearFitnessSetup: async () => {},
  saveWorkoutSession:async () => {},
  saveWorkoutProgress:async () => {},
  getExerciseSummary:() => null,
  pauseFitnessJourney:    async () => {},
  resumeFitnessJourney:   async () => {},
  restartFitnessProgress: async () => {},
  archiveFitnessJourney:  async () => {},
};

const FitnessContext = createContext<FitnessContextType>(DEFAULT_CTX);
export const useFitness = () => useContext(FitnessContext);

// ── Date helpers ──────────────────────────────────────────────────────────────

function todayISO(): string {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}

function todayDayIndex(): number {
  const dow = new Date().getDay();
  return dow === 0 ? 6 : dow - 1;
}

function weekDates(): string[] {
  const today = new Date();
  const dow   = today.getDay();
  const mon   = new Date(today);
  mon.setDate(today.getDate() - (dow === 0 ? 6 : dow - 1));
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(mon);
    d.setDate(mon.getDate() + i);
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
  });
}

// ── Progressive overload logic ─────────────────────────────────────────────────

function computeProgression(
  exerciseName: string,
  sessions: WorkoutSession[],
): { weight: number; reps: string; reason: string } | null {
  const name = exerciseName.toLowerCase();

  const relevant = sessions
    .map(s => s.exercises.find(e => e.name === exerciseName))
    .filter((e): e is ExerciseLog => e != null);

  if (relevant.length === 0) return null;

  const last = relevant[relevant.length - 1];
  const completedSets = last.sets.filter(s => s.completed);
  if (completedSets.length === 0) return null;

  const lastWeight = Math.max(...completedSets.map(s => s.weight));

  if (relevant.length < 2) {
    return { weight: lastWeight, reps: last.plannedReps, reason: "Continue from last session." };
  }

  // Check if last 2 sessions: all planned sets completed at full reps
  const recent2 = relevant.slice(-2);
  const bothFullyComplete = recent2.every(sess => {
    const planned = sess.plannedSets;
    const done    = sess.sets.filter(s => s.completed);
    const plannedRepsNum = parseInt(sess.plannedReps) || 10;
    return done.length >= planned && done.every(s => s.reps >= plannedRepsNum);
  });

  if (bothFullyComplete) {
    const isLower = ["squat", "lunge", "deadlift", "leg press", "hip thrust", "glute", "calf"].some(k => name.includes(k));
    const increment = isLower ? 5 : 2.5;
    const newWeight = lastWeight > 0 ? lastWeight + increment : lastWeight;
    return {
      weight: newWeight,
      reps:   last.plannedReps,
      reason: `You've earned it — try ${increment > 0 ? `+${increment} lbs` : "the same weight"} today!`,
    };
  }

  // Check if user missed reps last session
  const plannedRepsNum = parseInt(last.plannedReps) || 10;
  const missedReps = last.sets.some(s => s.completed && s.reps < plannedRepsNum);
  if (missedReps && lastWeight > 0) {
    return {
      weight: Math.max(0, lastWeight - 5),
      reps:   last.plannedReps,
      reason: "Dial it back slightly and nail the form.",
    };
  }

  // Not enough consecutive completions yet — hold weight
  return { weight: lastWeight, reps: last.plannedReps, reason: "Stay at this weight. One more solid session and you'll progress." };
}

// ── Exercise library ──────────────────────────────────────────────────────────

type ExerciseTpl = {
  name:         string;
  category:     "push" | "pull" | "legs" | "core" | "cardio" | "full";
  equipment:    Equipment[];
  instructions: string;
};

const EXERCISES: ExerciseTpl[] = [
  // Push
  { name: "Push-Up",              category: "push", equipment: ["none","bands","dumbbells","full-gym"], instructions: "High plank, lower chest to ground, push up. Keep core tight and body in a straight line." },
  { name: "Dumbbell Press",       category: "push", equipment: ["dumbbells","full-gym"],               instructions: "Lie on bench/floor, press dumbbells from chest to full extension. Control the descent." },
  { name: "Shoulder Press",       category: "push", equipment: ["dumbbells","full-gym"],               instructions: "Press dumbbells from shoulder height overhead. Keep core braced." },
  { name: "Incline Push-Up",      category: "push", equipment: ["none","bands","dumbbells","full-gym"], instructions: "Hands elevated on surface. Lower chest to hands, push back up." },
  { name: "Lateral Raise",        category: "push", equipment: ["dumbbells","bands","full-gym"],       instructions: "Stand tall, raise dumbbells to shoulder height with slight elbow bend." },
  { name: "Tricep Dip",           category: "push", equipment: ["none","bands","dumbbells","full-gym"], instructions: "Hands on surface behind you, lower hips toward ground, press back up." },
  { name: "Chest Fly",            category: "push", equipment: ["dumbbells","bands","full-gym"],       instructions: "Lie flat, arms wide, bring dumbbells together above chest in arc." },
  { name: "Pike Push-Up",         category: "push", equipment: ["none","bands","dumbbells","full-gym"], instructions: "Hips high, lower head toward floor, press back. Targets shoulders." },
  // Pull
  { name: "Dumbbell Row",         category: "pull", equipment: ["dumbbells","full-gym"],               instructions: "Hinge at hips, row dumbbell to hip. Keep elbow close and back flat." },
  { name: "Resistance Band Row",  category: "pull", equipment: ["bands","full-gym"],                   instructions: "Anchor band at hip height, pull elbows back squeezing shoulder blades." },
  { name: "Pull-Up",              category: "pull", equipment: ["full-gym"],                           instructions: "Hang from bar, pull chin above bar by driving elbows down and back." },
  { name: "Bicep Curl",           category: "pull", equipment: ["dumbbells","bands","full-gym"],       instructions: "Curl dumbbells from hips to shoulders. Keep elbows fixed." },
  { name: "Face Pull",            category: "pull", equipment: ["bands","full-gym"],                   instructions: "Pull band to face, hands wide apart. Targets rear delts." },
  { name: "Dumbbell Deadlift",    category: "pull", equipment: ["dumbbells","full-gym"],               instructions: "Hinge at hips, push them back, lower dumbbells along legs, squeeze glutes at top." },
  { name: "Renegade Row",         category: "pull", equipment: ["dumbbells","full-gym"],               instructions: "High plank with dumbbells, row one arm while stabilizing with the other." },
  // Legs
  { name: "Squat",                category: "legs", equipment: ["none","bands","dumbbells","full-gym"], instructions: "Feet shoulder-width, lower until thighs parallel, drive through heels to stand." },
  { name: "Goblet Squat",         category: "legs", equipment: ["dumbbells","full-gym"],               instructions: "Hold dumbbell at chest, squat deep with elbows inside knees." },
  { name: "Dumbbell Lunge",       category: "legs", equipment: ["dumbbells","full-gym"],               instructions: "Step forward, lower back knee toward floor, drive front heel to return." },
  { name: "Romanian Deadlift",    category: "legs", equipment: ["dumbbells","full-gym"],               instructions: "Soft knee bend, hinge forward lowering weights along legs, squeeze glutes at top." },
  { name: "Hip Thrust",           category: "legs", equipment: ["none","bands","dumbbells","full-gym"], instructions: "Shoulders on surface, drive hips up with glutes. Pause at top." },
  { name: "Wall Sit",             category: "legs", equipment: ["none","bands","dumbbells","full-gym"], instructions: "Back against wall, thighs parallel to ground. Hold for time." },
  { name: "Step-Up",              category: "legs", equipment: ["none","bands","dumbbells","full-gym"], instructions: "Step onto elevated surface, drive through heel to full hip extension." },
  { name: "Calf Raise",           category: "legs", equipment: ["none","bands","dumbbells","full-gym"], instructions: "Stand tall, rise up on toes, lower slowly. Hold weight for resistance." },
  { name: "Sumo Squat",           category: "legs", equipment: ["none","dumbbells","full-gym"],        instructions: "Feet wide, toes out, squat deep. Targets inner thighs and glutes." },
  // Core
  { name: "Plank",                category: "core", equipment: ["none","bands","dumbbells","full-gym"], instructions: "Forearms or hands on ground, body straight. Don't let hips sag or rise." },
  { name: "Dead Bug",             category: "core", equipment: ["none","bands","dumbbells","full-gym"], instructions: "Lying on back, extend opposite arm/leg while keeping lower back pressed down." },
  { name: "Mountain Climber",     category: "core", equipment: ["none","bands","dumbbells","full-gym"], instructions: "High plank, alternate driving knees to chest quickly." },
  { name: "Russian Twist",        category: "core", equipment: ["none","dumbbells","full-gym"],        instructions: "Seated, feet elevated, rotate torso side to side." },
  { name: "Bicycle Crunch",       category: "core", equipment: ["none","bands","dumbbells","full-gym"], instructions: "Crunch while cycling legs, touch elbow to opposite knee." },
  { name: "Leg Raise",            category: "core", equipment: ["none","bands","dumbbells","full-gym"], instructions: "Lying flat, raise legs to 90°, lower slowly without touching floor." },
  { name: "Bird Dog",             category: "core", equipment: ["none","bands","dumbbells","full-gym"], instructions: "On all fours, extend opposite arm and leg. Keep back flat and core tight." },
  // Cardio
  { name: "Jumping Jacks",        category: "cardio", equipment: ["none","bands","dumbbells","full-gym"], instructions: "Jump feet out while raising arms overhead. Keep a steady pace." },
  { name: "High Knees",           category: "cardio", equipment: ["none","bands","dumbbells","full-gym"], instructions: "Run in place driving knees above hip height. Pump arms." },
  { name: "Burpee",               category: "cardio", equipment: ["none","bands","dumbbells","full-gym"], instructions: "Squat, jump feet back to plank, do a push-up, jump feet forward, jump up." },
  { name: "Jump Squat",           category: "cardio", equipment: ["none","bands","dumbbells","full-gym"], instructions: "Squat then explode up. Land softly back into squat." },
  { name: "Box Jump",             category: "cardio", equipment: ["none","bands","dumbbells","full-gym"], instructions: "Jump onto box or step, land softly with knees bent, step down." },
  // Full body
  { name: "Dumbbell Thruster",    category: "full", equipment: ["dumbbells","full-gym"],               instructions: "Front squat into overhead press in one fluid movement." },
  { name: "Dumbbell Clean",       category: "full", equipment: ["dumbbells","full-gym"],               instructions: "Hinge, pull dumbbells explosively to shoulders, absorb with slight squat." },
  { name: "Bear Crawl",           category: "full", equipment: ["none","bands","dumbbells","full-gym"], instructions: "On hands and feet (knees off ground), crawl forward keeping hips low." },
];

// ── Workout generation ────────────────────────────────────────────────────────

type DaySplitType = "rest" | "full" | "push" | "pull" | "legs" | "upper" | "lower" | "cardio" | "core-cardio" | "glutes" | "glutes-core";

const SPLIT_NAMES: Record<DaySplitType, string> = {
  rest:          "Rest & Recovery",
  full:          "Full Body",
  push:          "Push Day",
  pull:          "Pull Day",
  legs:          "Leg Day",
  upper:         "Upper Body",
  lower:         "Lower Body",
  cardio:        "Cardio & Conditioning",
  "core-cardio": "Core & Cardio",
  glutes:        "Glutes & Hamstrings",
  "glutes-core": "Glutes & Core",
};

function scheduleFor(goal: FitnessGoal, days: number): DaySplitType[] {
  const schedule: DaySplitType[] = Array(7).fill("rest");

  if (days === 2) {
    schedule[0] = "full"; schedule[3] = "full";
  } else if (days === 3) {
    schedule[0] = "push"; schedule[2] = "legs"; schedule[4] = "pull";
  } else if (days === 4) {
    schedule[0] = "push"; schedule[1] = "pull"; schedule[3] = "legs"; schedule[5] = "core-cardio";
  } else if (days === 5) {
    schedule[0] = "push"; schedule[1] = "pull"; schedule[2] = "legs"; schedule[4] = "upper"; schedule[5] = "lower";
  } else if (days >= 6) {
    schedule[0] = "push"; schedule[1] = "pull"; schedule[2] = "legs"; schedule[3] = "cardio"; schedule[4] = "upper"; schedule[5] = "lower";
  }

  return schedule;
}

function categoriesFor(type: DaySplitType): ExerciseTpl["category"][] {
  switch (type) {
    case "push":        return ["push", "core"];
    case "pull":        return ["pull", "core"];
    case "legs":        return ["legs", "core"];
    case "upper":       return ["push", "pull"];
    case "lower":       return ["legs", "core"];
    case "cardio":      return ["cardio", "core"];
    case "core-cardio": return ["core", "cardio"];
    case "full":        return ["push", "pull", "legs", "core"];
    case "glutes":      return ["legs"];
    case "glutes-core": return ["legs", "core"];
    default:            return [];
  }
}

function muscleMommySchedule(days: number): DaySplitType[] {
  const s: DaySplitType[] = Array(7).fill("rest");
  if (days <= 2) {
    s[0] = "glutes"; s[3] = "full";
  } else if (days === 3) {
    s[0] = "glutes"; s[2] = "upper"; s[4] = "lower";
  } else if (days === 4) {
    s[0] = "glutes"; s[1] = "upper"; s[3] = "legs"; s[5] = "glutes-core";
  } else if (days === 5) {
    s[0] = "glutes"; s[1] = "upper"; s[2] = "legs"; s[4] = "glutes-core"; s[5] = "full";
  } else {
    s[0] = "glutes"; s[1] = "upper"; s[2] = "legs"; s[3] = "cardio"; s[4] = "glutes-core"; s[5] = "full";
  }
  return s;
}

function equipmentOk(e: ExerciseTpl, eq: Equipment): boolean {
  const order: Equipment[] = ["none", "bands", "dumbbells", "full-gym"];
  const level = order.indexOf(eq);
  return e.equipment.some(req => order.indexOf(req) <= level);
}

function setsRepsFor(goal: FitnessGoal, exp: FitnessExperience): { sets: number; reps: string; rest: string } {
  if (goal === "build-muscle" || goal === "get-stronger") {
    if (exp === "beginner")     return { sets: 3, reps: "10-12", rest: "60s" };
    if (exp === "intermediate") return { sets: 4, reps: "8-10",  rest: "75s" };
    return                             { sets: 5, reps: "6-8",   rest: "90s" };
  }
  if (goal === "lose-weight" || goal === "improve-endurance") {
    if (exp === "beginner")     return { sets: 3, reps: "12-15", rest: "45s" };
    if (exp === "intermediate") return { sets: 3, reps: "15",    rest: "30s" };
    return                             { sets: 4, reps: "15-20", rest: "30s" };
  }
  // stay-active
  if (exp === "beginner")       return { sets: 2, reps: "10",    rest: "60s" };
  if (exp === "intermediate")   return { sets: 3, reps: "12",    rest: "45s" };
  return                               { sets: 3, reps: "12-15", rest: "45s" };
}

function generateDayExercises(
  type: DaySplitType,
  exerciseCount: number,
  equipment: Equipment,
  experience: FitnessExperience,
  goal: FitnessGoal,
): Exercise[] {
  const cats     = categoriesFor(type);
  const { sets, reps, rest } = setsRepsFor(goal, experience);
  const pool     = EXERCISES.filter(e => cats.includes(e.category) && equipmentOk(e, equipment));
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  const picked: ExerciseTpl[] = [];

  for (const cat of cats) {
    const fromCat = shuffled.filter(e => e.category === cat);
    const want    = Math.max(1, Math.floor(exerciseCount / cats.length));
    picked.push(...fromCat.slice(0, want));
    if (picked.length >= exerciseCount) break;
  }

  return picked.slice(0, exerciseCount).map(e => ({
    name:         e.name,
    sets,
    reps,
    rest,
    instructions: e.instructions,
  }));
}

function generatePlan(profile: FitnessProfile): WorkoutDay[] {
  const schedule = profile.programStyle === "muscle-mommy"
    ? muscleMommySchedule(profile.daysPerWeek)
    : scheduleFor(profile.goal, profile.daysPerWeek);
  const count    = profile.duration <= 30 ? 4 : profile.duration <= 45 ? 5 : 6;

  return schedule.map((type, dayIndex) => ({
    dayIndex,
    name:      SPLIT_NAMES[type],
    isRest:    type === "rest",
    exercises: type === "rest"
      ? []
      : generateDayExercises(type, count, profile.equipment, profile.experience, profile.goal),
  }));
}

function calcStreak(completed: Record<string, boolean>, plan: WorkoutDay[]): number {
  const today  = new Date();
  let streak   = 0;
  let checking = new Date(today);

  for (let i = 0; i < 90; i++) {
    const iso = [checking.getFullYear(), String(checking.getMonth() + 1).padStart(2, "0"), String(checking.getDate()).padStart(2, "0")].join("-");
    const dow = checking.getDay();
    const dayIndex = dow === 0 ? 6 : dow - 1;
    const isRestDay = plan[dayIndex]?.isRest ?? false;

    if (isRestDay) {
      checking.setDate(checking.getDate() - 1);
      continue;
    }
    if (completed[iso]) {
      streak++;
      checking.setDate(checking.getDate() - 1);
    } else {
      if (i === 0) {
        checking.setDate(checking.getDate() - 1);
        continue;
      }
      break;
    }
  }
  return streak;
}

// ── Storage ───────────────────────────────────────────────────────────────────

const CACHE_KEY         = (uid: string) => `usplus_fitness_${uid}`;
const SESSIONS_CACHE_KEY = (uid: string) => `usplus_sessions_${uid}`;

type StoredFitness = {
  profile:        FitnessProfile | null;
  plan:           WorkoutDay[];
  completedDates: Record<string, boolean>;
  fitnessStreak:  number;
  // Active Journey management (Home screen) — undefined reads as false, no
  // backfill needed for pre-existing docs.
  paused?:        boolean;
  archived?:      boolean;
};

// ── Provider ──────────────────────────────────────────────────────────────────

export function FitnessProvider({ children }: { children: React.ReactNode }) {
  const { user, partner, mode } = useUser();
  const userId    = user?.inviteCode ?? "";
  const partnerId = partner?.inviteCode ?? "";

  const [profile,        setProfile]        = useState<FitnessProfile | null>(null);
  const [plan,           setPlan]           = useState<WorkoutDay[]>([]);
  const [completedDates, setCompleted]      = useState<Record<string, boolean>>({});
  const [partnerDates,   setPartnerDates]   = useState<Record<string, boolean>>({});
  const [loaded,         setLoaded]         = useState(false);
  const [recentSessions, setRecentSessions] = useState<WorkoutSession[]>([]);
  const [paused,         setPaused]         = useState(false);
  const [archived,       setArchived]       = useState(false);

  const unsubOwn     = useRef<Unsubscribe | null>(null);
  const unsubPartner = useRef<Unsubscribe | null>(null);

  // Derived
  const todayWorkout = plan.length > 0 ? (plan[todayDayIndex()] ?? null) : null;
  const today = todayISO();
  const partnerTodayDone = !!partnerDates[today];
  const myTodayDone      = !!completedDates[today];
  const bothDoneToday    = myTodayDone && partnerTodayDone && mode === "paired";

  const dates = weekDates();
  const workoutDays = plan.filter(d => !d.isRest);
  const weeklyCompletion = workoutDays.length === 0 ? 0 : Math.round(
    (dates.filter(d => completedDates[d]).length / workoutDays.length) * 100
  );
  const totalCompleted = Object.values(completedDates).filter(Boolean).length;
  const fitnessStreak  = calcStreak(completedDates, plan);

  // Load local cache immediately, then sync Firestore
  useEffect(() => {
    if (!userId) return;
    AsyncStorage.getItem(CACHE_KEY(userId)).then(raw => {
      if (raw) {
        try {
          const s: StoredFitness = JSON.parse(raw);
          setProfile(s.profile);
          setPlan(s.plan ?? []);
          setCompleted(s.completedDates ?? {});
          setPaused(s.paused ?? false);
          setArchived(s.archived ?? false);
        } catch {}
      }
      setLoaded(true);
    });

    AsyncStorage.getItem(SESSIONS_CACHE_KEY(userId)).then(raw => {
      if (raw) {
        try { setRecentSessions(JSON.parse(raw) as WorkoutSession[]); } catch {}
      }
    });
  }, [userId]);

  // Load recent sessions from Firestore
  useEffect(() => {
    if (!userId) return;
    const q = query(
      collection(db, "workout_sessions"),
      where("userId", "==", userId),
      orderBy("date", "desc"),
      limit(30),
    );
    getDocs(q).then(snap => {
      const sessions = snap.docs.map(d => d.data() as WorkoutSession);
      setRecentSessions(sessions);
      AsyncStorage.setItem(SESSIONS_CACHE_KEY(userId), JSON.stringify(sessions)).catch(() => {});
    }).catch(() => {});
  }, [userId]);

  // Firestore — own doc
  useEffect(() => {
    if (!userId) return;
    unsubOwn.current?.();
    const ref = doc(db, "fitness_profiles", userId);
    unsubOwn.current = onSnapshot(ref, snap => {
      if (!snap.exists()) return;
      const data = snap.data() as StoredFitness;
      setProfile(data.profile ?? null);
      setPlan(data.plan ?? []);
      setCompleted(data.completedDates ?? {});
      setPaused(data.paused ?? false);
      setArchived(data.archived ?? false);
      AsyncStorage.setItem(CACHE_KEY(userId), JSON.stringify(data)).catch(() => {});
    });
    return () => unsubOwn.current?.();
  }, [userId]);

  // Firestore — partner doc
  useEffect(() => {
    if (!partnerId || mode !== "paired") { setPartnerDates({}); return; }
    unsubPartner.current?.();
    const ref = doc(db, "fitness_profiles", partnerId);
    unsubPartner.current = onSnapshot(ref, snap => {
      if (!snap.exists()) return;
      setPartnerDates((snap.data() as StoredFitness).completedDates ?? {});
    });
    return () => unsubPartner.current?.();
  }, [partnerId, mode]);

  const persist = useCallback(async (data: StoredFitness) => {
    if (!userId) return;
    await setDoc(doc(db, "fitness_profiles", userId), data, { merge: true }).catch(() => {});
    await AsyncStorage.setItem(CACHE_KEY(userId), JSON.stringify(data)).catch(() => {});
  }, [userId]);

  const setupFitness = useCallback(async (p: FitnessProfile) => {
    const newPlan = generatePlan(p);
    setProfile(p);
    setPlan(newPlan);
    await persist({ profile: p, plan: newPlan, completedDates, fitnessStreak });
  }, [completedDates, fitnessStreak, persist]);

  const regeneratePlan = useCallback(async () => {
    if (!profile) return;
    const newPlan = generatePlan(profile);
    setPlan(newPlan);
    await persist({ profile, plan: newPlan, completedDates, fitnessStreak });
  }, [profile, completedDates, fitnessStreak, persist]);

  const logWorkoutComplete = useCallback(async (date?: string) => {
    const key     = date ?? todayISO();
    const updated = { ...completedDates, [key]: true };
    setCompleted(updated);
    const newStreak = calcStreak(updated, plan);
    await persist({ profile, plan, completedDates: updated, fitnessStreak: newStreak });
  }, [completedDates, profile, plan, fitnessStreak, persist]);

  const clearFitnessSetup = useCallback(async () => {
    setProfile(null);
    setPlan([]);
    setCompleted({});
    await persist({ profile: null, plan: [], completedDates: {}, fitnessStreak: 0 });
  }, [persist]);

  const saveWorkoutSession = useCallback(async (session: WorkoutSession) => {
    if (!userId) return;
    // Save to Firestore
    await setDoc(doc(db, "workout_sessions", session.id), session, { merge: true }).catch(() => {});
    // Update local state
    const updated = [
      ...recentSessions.filter(s => s.id !== session.id),
      session,
    ].sort((a, b) => b.date.localeCompare(a.date));
    setRecentSessions(updated);
    await AsyncStorage.setItem(SESSIONS_CACHE_KEY(userId), JSON.stringify(updated)).catch(() => {});
    // Mark workout complete
    await logWorkoutComplete(session.date);
  }, [userId, recentSessions, logWorkoutComplete]);

  // Same doc as saveWorkoutSession (same id: userId_date) but without
  // completedAt and without marking the day complete — a lightweight
  // autosave fired after every set so a closed/reopened app resumes exactly
  // where the couple left off.
  const saveWorkoutProgress = useCallback(async (session: WorkoutSession) => {
    if (!userId) return;
    await setDoc(doc(db, "workout_sessions", session.id), session, { merge: true }).catch(() => {});
    const updated = [
      ...recentSessions.filter(s => s.id !== session.id),
      session,
    ].sort((a, b) => b.date.localeCompare(a.date));
    setRecentSessions(updated);
    await AsyncStorage.setItem(SESSIONS_CACHE_KEY(userId), JSON.stringify(updated)).catch(() => {});
  }, [userId, recentSessions]);

  const getExerciseSummary = useCallback((exerciseName: string): ExerciseSummary | null => {
    const relevant = recentSessions
      .flatMap(s => s.exercises.filter(e => e.name === exerciseName));

    if (relevant.length === 0) return null;

    const last     = relevant[relevant.length - 1];
    const allSets  = relevant.flatMap(e => e.sets.filter(s => s.completed && s.weight > 0));

    const lastWeight  = allSets.length > 0 ? last.sets.filter(s => s.completed).reduce((m, s) => Math.max(m, s.weight), 0) : 0;
    const bestWeight  = allSets.length > 0 ? Math.max(...allSets.map(s => s.weight)) : 0;
    const lastReps    = last.sets.find(s => s.completed)?.reps ?? parseInt(last.plannedReps) ?? 0;
    const totalVolume = allSets.reduce((sum, s) => sum + s.weight * s.reps, 0);

    return {
      name:         exerciseName,
      lastWeight,
      bestWeight,
      lastReps:     typeof lastReps === "number" ? lastReps : parseInt(lastReps as string) || 0,
      totalVolume,
      sessionCount: relevant.length,
      suggestion:   computeProgression(exerciseName, recentSessions),
    };
  }, [recentSessions]);

  const partnerTotalCompleted = Object.values(partnerDates).filter(Boolean).length;
  const coupleXP = (totalCompleted + partnerTotalCompleted) * 50;

  // ── Active Journey management (Home screen) ──────────────────────────────────
  const pauseFitnessJourney = useCallback(async () => {
    setPaused(true);
    await persist({ profile, plan, completedDates, fitnessStreak, paused: true, archived });
  }, [profile, plan, completedDates, fitnessStreak, archived, persist]);

  const resumeFitnessJourney = useCallback(async () => {
    setPaused(false);
    await persist({ profile, plan, completedDates, fitnessStreak, paused: false, archived });
  }, [profile, plan, completedDates, fitnessStreak, archived, persist]);

  // Resets progress/streak only — keeps the generated profile/plan intact and
  // does not purge the separate `workout_sessions` history collection (used
  // only by progressive-overload exercise suggestions, not shown on the
  // Active Journey card).
  const restartFitnessProgress = useCallback(async () => {
    setCompleted({});
    await persist({ profile, plan, completedDates: {}, fitnessStreak: 0, paused, archived });
  }, [profile, plan, paused, archived, persist]);

  const archiveFitnessJourney = useCallback(async () => {
    setArchived(true);
    await persist({ profile, plan, completedDates, fitnessStreak, paused, archived: true });
  }, [profile, plan, completedDates, fitnessStreak, paused, persist]);

  return (
    <FitnessContext.Provider value={{
      profile, plan, todayWorkout,
      completedDates, partnerCompletedDates: partnerDates,
      fitnessStreak, weeklyCompletion, totalCompleted,
      partnerTodayDone, bothDoneToday,
      loaded,
      recentSessions,
      coupleXP,
      paused, archived,
      setupFitness, regeneratePlan, logWorkoutComplete, clearFitnessSetup,
      saveWorkoutSession, saveWorkoutProgress, getExerciseSummary,
      pauseFitnessJourney, resumeFitnessJourney, restartFitnessProgress, archiveFitnessJourney,
    }}>
      {children}
    </FitnessContext.Provider>
  );
}
