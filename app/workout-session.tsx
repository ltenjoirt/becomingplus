import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated, Dimensions, Easing, Keyboard, KeyboardAvoidingView, Platform,
  Pressable, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import {
  useFitness, type WorkoutSession, type ExerciseLog, type SetLog,
} from "../context/FitnessContext";
import { useUser } from "../context/UserContext";
import { sendConnectionPush } from "../lib/pairingService";

const { width: SW, height: SH } = Dimensions.get("window");

// First not-yet-completed set across all exercises — where a resumed
// session should drop the couple back in. Falls back to the very last set
// if everything already looks complete (shouldn't happen since a fully
// completed session would carry `completedAt` and be excluded upstream).
function findFirstIncomplete(states: ExState[]): { exIdx: number; setIdx: number } {
  for (let ei = 0; ei < states.length; ei++) {
    const si = states[ei].sets.findIndex(s => !s.completed);
    if (si !== -1) return { exIdx: ei, setIdx: si };
  }
  const lastEx = Math.max(0, states.length - 1);
  return { exIdx: lastEx, setIdx: Math.max(0, (states[lastEx]?.sets.length ?? 1) - 1) };
}

// ── Types ──────────────────────────────────────────────────────────────────────

type Phase = "logging" | "rest" | "exercise-done" | "workout-done";

type SetState = { weight: string; reps: string; completed: boolean };
type ExState  = { sets: SetState[] };

// ── Helpers ────────────────────────────────────────────────────────────────────

function parseRest(restStr: string): number {
  const m = restStr?.match(/(\d+)/);
  return m ? Math.max(30, parseInt(m[1])) : 60;
}
function formatTime(s: number): string {
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
// Ionicons name for the exercise's category — small monochrome icon instead
// of a playful emoji, matching the premium look of apps like Hevy/Strong.
function exerciseIcon(name: string): keyof typeof Ionicons.glyphMap {
  const n = name.toLowerCase();
  if (n.includes("squat") || n.includes("lunge") || n.includes("leg") || n.includes("hip") || n.includes("glute") || n.includes("calf"))  return "walk-outline";
  if (n.includes("press") || n.includes("push") || n.includes("dip") || n.includes("fly"))  return "barbell-outline";
  if (n.includes("row") || n.includes("pull") || n.includes("curl") || n.includes("deadlift")) return "barbell-outline";
  if (n.includes("plank") || n.includes("crunch") || n.includes("bird") || n.includes("dead bug") || n.includes("twist")) return "ellipse-outline";
  if (n.includes("jump") || n.includes("burpee") || n.includes("cardio") || n.includes("high knee") || n.includes("mountain")) return "heart-outline";
  return "fitness-outline";
}
function workoutGradient(name: string): [string, string] {
  const n = name.toLowerCase();
  if (n.includes("push"))   return ["#F97316", "#DC2626"];
  if (n.includes("pull"))   return ["#6C63FF", "#4F46E5"];
  if (n.includes("leg") || n.includes("lower") || n.includes("glute")) return ["#10B981", "#059669"];
  if (n.includes("upper"))  return ["#0EA5E9", "#2563EB"];
  if (n.includes("full"))   return ["#F59E0B", "#D97706"];
  if (n.includes("cardio")) return ["#EC4899", "#DB2777"];
  return ["#6C63FF", "#4F46E5"];
}
function todayISO(): string {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}

// ── Confetti ───────────────────────────────────────────────────────────────────

const CONFETTI_COLORS = ["#F97316", "#6C63FF", "#22C55E", "#EC4899", "#F59E0B", "#0EA5E9"];

function ConfettiPiece({ color, delay }: { color: string; delay: number }) {
  const y   = useRef(new Animated.Value(0)).current;
  const x   = useRef(new Animated.Value((Math.random() - 0.5) * SW * 0.8)).current;
  const rot = useRef(new Animated.Value(0)).current;
  const op  = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.delay(delay),
      Animated.parallel([
        Animated.timing(y,   { toValue: SH * 1.1, duration: 2200, easing: Easing.linear, useNativeDriver: true }),
        Animated.timing(x,   { toValue: (Math.random() - 0.5) * SW, duration: 2200, useNativeDriver: true }),
        Animated.timing(rot, { toValue: Math.random() > 0.5 ? 720 : -720, duration: 2200, easing: Easing.linear, useNativeDriver: true }),
        Animated.sequence([
          Animated.timing(op, { toValue: 1, duration: 150, useNativeDriver: true }),
          Animated.delay(1700),
          Animated.timing(op, { toValue: 0, duration: 350, useNativeDriver: true }),
        ]),
      ]),
    ]).start();
  }, []);

  const rotate = rot.interpolate({ inputRange: [-720, 720], outputRange: ["-720deg", "720deg"] });
  const size   = 6 + Math.random() * 8;

  return (
    <Animated.View style={{
      position: "absolute",
      top: -20,
      left: SW / 2,
      width: size,
      height: size * (Math.random() > 0.5 ? 1 : 2.5),
      borderRadius: size * 0.2,
      backgroundColor: color,
      opacity: op,
      transform: [{ translateX: x }, { translateY: y }, { rotate }],
    }} />
  );
}

function ConfettiLayer() {
  const pieces = Array.from({ length: 60 }, (_, i) => ({
    id: i,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    delay: Math.random() * 600,
  }));
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map(p => <ConfettiPiece key={p.id} color={p.color} delay={p.delay} />)}
    </View>
  );
}

// ── Rest Timer Overlay ────────────────────────────────────────────────────────

function RestOverlay({
  timeLeft, total, onSkip, onAddTime,
}: {
  timeLeft: number; total: number; onSkip: () => void; onAddTime: () => void;
}) {
  const pct = total > 0 ? timeLeft / total : 0;

  return (
    <View style={ov.bg}>
      <LinearGradient colors={["#0F0F1A", "#1A1A2E"]} style={ov.sheet}>
        <Text style={ov.label}>REST</Text>
        <Text style={ov.countdown}>{formatTime(timeLeft)}</Text>

        {/* Timer arc / bar */}
        <View style={ov.barTrack}>
          <Animated.View style={[ov.barFill, { width: `${Math.round(pct * 100)}%` }]} />
        </View>

        <Text style={ov.hint}>Get ready for the next set</Text>

        <View style={ov.btnRow}>
          <TouchableOpacity style={ov.btn} onPress={onAddTime} activeOpacity={0.8}>
            <Text style={ov.btnText}>+30s</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[ov.btn, ov.btnSkip]} onPress={onSkip} activeOpacity={0.8}>
            <Text style={[ov.btnText, { color: "#6C63FF" }]}>Skip Rest</Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    </View>
  );
}

const ov = StyleSheet.create({
  bg:        { ...StyleSheet.absoluteFillObject, justifyContent: "flex-end", zIndex: 50, backgroundColor: "#000000BB" },
  sheet:     { borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 36, alignItems: "center" },
  label:     { fontSize: 12, fontWeight: "800", color: "#555", letterSpacing: 3, textTransform: "uppercase", marginBottom: 12 },
  countdown: { fontSize: 64, fontWeight: "900", color: "#FFF", letterSpacing: -2, marginBottom: 20 },
  barTrack:  { width: "100%", height: 6, backgroundColor: "#2E2E4A", borderRadius: 3, overflow: "hidden", marginBottom: 12 },
  barFill:   { height: 6, backgroundColor: "#6C63FF", borderRadius: 3 },
  hint:      { fontSize: 14, color: "#555", marginBottom: 28 },
  btnRow:    { flexDirection: "row", gap: 12, width: "100%" },
  btn:       { flex: 1, paddingVertical: 14, borderRadius: 14, backgroundColor: "#252540", alignItems: "center", borderWidth: 1, borderColor: "#2E2E4A" },
  btnSkip:   { backgroundColor: "#6C63FF18", borderColor: "#6C63FF40" },
  btnText:   { fontSize: 15, fontWeight: "700", color: "#FFF" },
});

// ── Exercise Done Overlay ─────────────────────────────────────────────────────

function ExerciseDoneOverlay({
  exerciseName, sets, onNext, isLastExercise,
}: {
  exerciseName: string; sets: SetState[]; onNext: () => void; isLastExercise: boolean;
}) {
  const scale = useRef(new Animated.Value(0.7)).current;
  const op    = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, damping: 14, stiffness: 200 }),
      Animated.timing(op, { toValue: 1, duration: 200, useNativeDriver: true }),
    ]).start();
  }, []);

  const weightSummary = sets.filter(s => s.completed && s.weight)
    .map(s => s.weight)
    .join(" / ");

  return (
    <View style={ed.bg}>
      <Animated.View style={[ed.card, { opacity: op, transform: [{ scale }] }]}>
        <Ionicons name="checkmark-circle" size={52} color="#22C55E" style={{ marginBottom: 10 }} />
        <Text style={ed.title}>Exercise Complete!</Text>
        <Text style={ed.exName}>{exerciseName}</Text>
        {weightSummary ? (
          <Text style={ed.summary}>{sets.filter(s => s.completed).length} sets · {weightSummary} lbs</Text>
        ) : (
          <Text style={ed.summary}>{sets.filter(s => s.completed).length} sets completed</Text>
        )}
        <TouchableOpacity style={ed.nextBtn} onPress={onNext} activeOpacity={0.9}>
          <LinearGradient colors={["#6C63FF", "#4F46E5"]} style={ed.nextGrad}>
            <Text style={ed.nextText}>{isLastExercise ? "See Results" : "Next Exercise →"}</Text>
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const ed = StyleSheet.create({
  bg:      { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center", zIndex: 60, backgroundColor: "#000000CC" },
  card:    { backgroundColor: "#1A1A2E", borderRadius: 28, padding: 32, alignItems: "center", width: SW - 48, borderWidth: 1, borderColor: "#2E2E4A" },
  title:   { fontSize: 24, fontWeight: "900", color: "#FFF", marginBottom: 6 },
  exName:  { fontSize: 17, fontWeight: "700", color: "#888", marginBottom: 8 },
  summary: { fontSize: 14, color: "#555", marginBottom: 24 },
  nextBtn: { borderRadius: 16, overflow: "hidden", width: "100%" },
  nextGrad:{ paddingVertical: 16, alignItems: "center" },
  nextText:{ fontSize: 16, fontWeight: "800", color: "#FFF" },
});

// ── Workout Done Screen ───────────────────────────────────────────────────────

function WorkoutDoneOverlay({
  workoutName, exStates, exercises, startedAt, onDone,
}: {
  workoutName:  string;
  exStates:     ExState[];
  exercises:    { name: string; sets: number; reps: string }[];
  startedAt:    string;
  onDone:       () => void;
}) {
  const scale = useRef(new Animated.Value(0.7)).current;
  const op    = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, damping: 12, stiffness: 160 }),
      Animated.timing(op, { toValue: 1, duration: 300, useNativeDriver: true }),
    ]).start();
  }, []);

  const elapsedSec  = Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000);
  const mins        = Math.floor(elapsedSec / 60);
  const totalSets   = exStates.reduce((t, ex) => t + ex.sets.filter(s => s.completed).length, 0);
  const totalVol    = exStates.reduce((t, ex) =>
    t + ex.sets.filter(s => s.completed).reduce((sv, s) => sv + (parseFloat(s.weight) || 0) * (parseInt(s.reps) || 0), 0),
  0);

  return (
    <View style={wd.bg}>
      <ConfettiLayer />
      <Animated.View style={[wd.card, { opacity: op, transform: [{ scale }] }]}>
        <Ionicons name="checkmark-done-circle" size={58} color="#22C55E" style={{ marginBottom: 8 }} />
        <Text style={wd.title}>Workout Complete!</Text>
        <Text style={wd.workoutName}>{workoutName}</Text>

        <View style={wd.statsRow}>
          {[
            { val: `${mins}m`, label: "Duration" },
            { val: String(exercises.length), label: "Exercises" },
            { val: String(totalSets), label: "Sets Done" },
            { val: totalVol > 0 ? `${Math.round(totalVol).toLocaleString()}` : "—", label: "Lbs Moved" },
          ].map(({ val, label }) => (
            <View key={label} style={wd.statItem}>
              <Text style={wd.statVal}>{val}</Text>
              <Text style={wd.statLabel}>{label}</Text>
            </View>
          ))}
        </View>

        <View style={wd.xpBadge}>
          <Ionicons name="checkmark-circle" size={18} color="#22C55E" />
          <Text style={wd.xpText}>+100 Couple XP earned!</Text>
        </View>

        <TouchableOpacity style={wd.doneBtn} onPress={onDone} activeOpacity={0.9}>
          <LinearGradient colors={["#22C55E", "#16A34A"]} style={wd.doneGrad}>
            <Text style={wd.doneText}>Done</Text>
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const wd = StyleSheet.create({
  bg:          { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center", zIndex: 70, backgroundColor: "#000000DD" },
  card:        { backgroundColor: "#1A1A2E", borderRadius: 28, padding: 28, alignItems: "center", width: SW - 40, borderWidth: 1, borderColor: "#2E2E4A" },
  title:       { fontSize: 26, fontWeight: "900", color: "#FFF", marginBottom: 4 },
  workoutName: { fontSize: 15, color: "#666", marginBottom: 20 },
  statsRow:    { flexDirection: "row", gap: 6, marginBottom: 16, width: "100%" },
  statItem:    { flex: 1, backgroundColor: "#252540", borderRadius: 12, padding: 12, alignItems: "center" },
  statVal:     { fontSize: 18, fontWeight: "900", color: "#FFF", letterSpacing: -0.4 },
  statLabel:   { fontSize: 9, fontWeight: "700", color: "#555", textTransform: "uppercase", marginTop: 2 },
  xpBadge:    { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#22C55E15", borderRadius: 12, paddingHorizontal: 16, paddingVertical: 10, borderWidth: 1, borderColor: "#22C55E30", marginBottom: 20 },
  xpText:     { fontSize: 14, fontWeight: "700", color: "#22C55E" },
  doneBtn:    { borderRadius: 16, overflow: "hidden", width: "100%" },
  doneGrad:   { paddingVertical: 16, alignItems: "center" },
  doneText:   { fontSize: 16, fontWeight: "800", color: "#FFF" },
});

// ── Main Workout Session Screen ───────────────────────────────────────────────

export default function WorkoutSession() {
  const insets = useSafeAreaInsets();
  const { user, partner, mode } = useUser();
  const { todayWorkout, getExerciseSummary, saveWorkoutSession, saveWorkoutProgress, recentSessions } = useFitness();

  // ── Core state ─────────────────────────────────────────────────────────────
  const [exStates,     setExStates]     = useState<ExState[]>([]);
  const [exIdx,        setExIdx]        = useState(0);
  const [setIdx,       setSetIdx]       = useState(0);
  const [phase,        setPhase]        = useState<Phase>("logging");
  const [restTimeLeft, setRestTimeLeft] = useState(0);
  const [restTotal,    setRestTotal]    = useState(0);
  const [saving,       setSaving]       = useState(false);
  const startedAt = useRef(new Date().toISOString());

  // Input state for current set (carry weight forward)
  const [curWeight, setCurWeight] = useState("");
  const [curReps,   setCurReps]   = useState("");

  // Animations
  const completeBtnScale = useRef(new Animated.Value(1)).current;
  const exerciseSlide    = useRef(new Animated.Value(0)).current;

  // Guard against double-tap and stuck loading state
  const isProcessingRef = useRef(false);

  const exercises = todayWorkout?.exercises ?? [];
  const currentEx = exercises[exIdx];

  // ── Initialize set states — resume an in-progress draft if one exists for
  // today, otherwise start fresh from history-based suggestions ────────────
  useEffect(() => {
    if (!todayWorkout || exercises.length === 0) return;

    const draft = recentSessions.find(s =>
      s.userId === user?.inviteCode && s.date === todayISO() &&
      s.workoutName === todayWorkout.name && !s.completedAt,
    );

    if (draft) {
      const states: ExState[] = exercises.map((ex, ei) => {
        const logged = draft.exercises[ei];
        return {
          sets: Array.from({ length: ex.sets }, (_, si) => {
            const s = logged?.sets[si];
            return s
              ? { weight: s.weight > 0 ? String(s.weight) : "", reps: s.reps > 0 ? String(s.reps) : ex.reps.split("-")[0].split("–")[0].trim(), completed: s.completed }
              : { weight: "", reps: ex.reps.split("-")[0].split("–")[0].trim(), completed: false };
          }),
        };
      });
      setExStates(states);
      const { exIdx: ri, setIdx: si } = findFirstIncomplete(states);
      setExIdx(ri); setSetIdx(si);
      const cur = states[ri]?.sets[si];
      if (cur) { setCurWeight(cur.weight); setCurReps(cur.reps); }
      return;
    }

    const states: ExState[] = exercises.map(ex => {
      const summary = getExerciseSummary(ex.name);
      const sugg    = summary?.suggestion;
      const w       = sugg?.weight != null && sugg.weight > 0 ? String(sugg.weight)
                    : summary?.lastWeight != null && summary.lastWeight > 0 ? String(summary.lastWeight)
                    : "";
      return { sets: Array.from({ length: ex.sets }, () => ({ weight: w, reps: ex.reps.split("-")[0].split("–")[0].trim(), completed: false })) };
    });
    setExStates(states);
    // Pre-fill inputs for first exercise
    const first = states[0]?.sets[0];
    if (first) { setCurWeight(first.weight); setCurReps(first.reps); }
  }, [todayWorkout?.name]);

  // ── Update inputs when exercise/set changes ────────────────────────────────
  useEffect(() => {
    if (exStates.length === 0 || !exStates[exIdx]) return;
    const s = exStates[exIdx].sets[setIdx];
    if (s) { setCurWeight(s.weight); setCurReps(s.reps); }
  }, [exIdx, setIdx, exStates.length]);

  // ── Rest timer ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (phase !== "rest" || restTimeLeft <= 0) return;
    const t = setInterval(() => setRestTimeLeft(prev => prev - 1), 1000);
    return () => clearInterval(t);
  }, [phase]);

  useEffect(() => {
    if (phase === "rest" && restTimeLeft <= 0) {
      setSetIdx(si => si + 1);
      setPhase("logging");
    }
  }, [restTimeLeft]);

  // ── Complete set ───────────────────────────────────────────────────────────
  const handleCompleteSet = useCallback(() => {
    if (!currentEx || isProcessingRef.current) return;
    isProcessingRef.current = true;

    // Dismiss keyboard immediately so the overlay renders without layout conflict
    Keyboard.dismiss();

    // Pulse animation
    Animated.sequence([
      Animated.timing(completeBtnScale, { toValue: 0.94, duration: 80, useNativeDriver: true }),
      Animated.spring(completeBtnScale, { toValue: 1, useNativeDriver: true, damping: 10, stiffness: 300 }),
    ]).start();

    const weight    = curWeight;
    const reps      = curReps;
    const isLastSet = setIdx >= currentEx.sets - 1;
    const isLastEx  = exIdx  >= exercises.length - 1;

    // Persist set data locally, then compute the same result explicitly so
    // it can be autosaved to Firestore below (functional setState avoids a
    // stale closure for the UI, but the autosave payload needs the array now).
    const updatedStates = exStates.map((ex, ei) => ei !== exIdx ? ex : {
      sets: ex.sets.map((s, si) => si !== setIdx ? s : { weight, reps, completed: true }),
    });
    setExStates(updatedStates);

    // Autosave after every completed set — so a closed/reopened app resumes
    // exactly where the couple left off, not just at the last full workout.
    if (user && todayWorkout) {
      const date = todayISO();
      saveWorkoutProgress({
        id:          `${user.inviteCode}_${date}`,
        userId:      user.inviteCode,
        date,
        workoutName: todayWorkout.name,
        exercises:   exercises.map((ex, ei) => ({
          name:        ex.name,
          plannedSets: ex.sets,
          plannedReps: ex.reps,
          sets:        (updatedStates[ei]?.sets ?? []).map((s): SetLog => ({
            weight:    parseFloat(s.weight) || 0,
            reps:      parseInt(s.reps)     || 0,
            completed: s.completed,
          })),
        })),
        startedAt: startedAt.current,
      }).catch(() => {});
    }

    if (isLastSet) {
      if (isLastEx) {
        setTimeout(() => {
          setPhase("workout-done");
          isProcessingRef.current = false;
        }, 400);
      } else {
        setPhase("exercise-done");
        isProcessingRef.current = false;
      }
    } else {
      // Pre-fill the next set with the same weight before showing rest overlay
      setExStates(prev =>
        prev.map((ex, ei) => ei !== exIdx ? ex : {
          sets: ex.sets.map((s, si) => si !== setIdx + 1 ? s : { ...s, weight }),
        })
      );
      const restSecs = parseRest(currentEx.rest);
      setRestTimeLeft(restSecs);
      setRestTotal(restSecs);
      setPhase("rest");
      isProcessingRef.current = false;
    }
  }, [curWeight, curReps, setIdx, exIdx, currentEx, exercises, exStates, user, todayWorkout, saveWorkoutProgress, completeBtnScale]);

  // ── Next exercise ──────────────────────────────────────────────────────────
  const handleNextExercise = useCallback(() => {
    const nextEx = exercises[exIdx + 1];
    if (!nextEx) { setPhase("workout-done"); return; }

    // Slide transition
    exerciseSlide.setValue(SW);
    setExIdx(exIdx + 1);
    setSetIdx(0);
    setPhase("logging");
    Animated.timing(exerciseSlide, { toValue: 0, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [exIdx, exercises, exerciseSlide]);

  // ── Save and finish ────────────────────────────────────────────────────────
  const handleSave = useCallback(async () => {
    if (!todayWorkout || !user) { router.back(); return; }
    setSaving(true);
    try {
      const date     = todayISO();
      const exLogs: ExerciseLog[] = exercises.map((ex, ei) => ({
        name:        ex.name,
        plannedSets: ex.sets,
        plannedReps: ex.reps,
        sets:        (exStates[ei]?.sets ?? []).map((s): SetLog => ({
          weight:    parseFloat(s.weight) || 0,
          reps:      parseInt(s.reps)     || 0,
          completed: s.completed,
        })),
      }));
      const session: WorkoutSession = {
        id:          `${user.inviteCode}_${date}`,
        userId:      user.inviteCode,
        date,
        workoutName: todayWorkout.name,
        exercises:   exLogs,
        startedAt:   startedAt.current,
        completedAt: new Date().toISOString(),
      };
      await saveWorkoutSession(session);
      // Progress syncs instantly via the partner's own Firestore listener —
      // this push just proactively lets them know, same as other Grow
      // Together completions.
      if (mode === "paired" && partner?.inviteCode && user?.name) {
        sendConnectionPush(
          partner.inviteCode,
          `🏋️ ${user.name} completed today's workout!`,
          "Your turn — keep the streak going together 💪",
          { type: "workout_complete" },
        ).catch(() => {});
      }
    } finally {
      setSaving(false);
      router.back();
    }
  }, [todayWorkout, user, partner, mode, exercises, exStates, saveWorkoutSession]);

  // ── Guard: no workout today ────────────────────────────────────────────────
  if (!todayWorkout || exercises.length === 0) {
    return (
      <View style={{ flex: 1, backgroundColor: "#0F0F1A", justifyContent: "center", alignItems: "center" }}>
        <Text style={{ color: "#FFF", fontSize: 18, fontWeight: "700" }}>No workout today.</Text>
        <TouchableOpacity style={{ marginTop: 20 }} onPress={() => router.back()}>
          <Text style={{ color: "#6C63FF" }}>Go back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (exStates.length === 0) return null;

  const [g1, g2] = workoutGradient(todayWorkout.name);
  const summary  = getExerciseSummary(currentEx?.name ?? "");
  const completedSetsInEx = exStates[exIdx]?.sets.filter(s => s.completed).length ?? 0;
  const totalProgress     = exIdx / exercises.length;

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <View style={[ws.screen, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={ws.header}>
        <TouchableOpacity style={ws.closeBtn} onPress={() => router.back()} activeOpacity={0.8}>
          <Ionicons name="close" size={20} color="#FFF" />
        </TouchableOpacity>

        {/* Exercise dots */}
        <View style={ws.exDots}>
          {exercises.map((_, i) => (
            <View
              key={i}
              style={[ws.exDot, {
                backgroundColor: i < exIdx ? "#22C55E" : i === exIdx ? "#FFF" : "#333",
                width:           i === exIdx ? 20 : 8,
              }]}
            />
          ))}
        </View>

        <Text style={ws.exCounter}>{exIdx + 1}/{exercises.length}</Text>
      </View>

      {/* Overall progress bar */}
      <View style={ws.progressTrack}>
        <LinearGradient
          colors={[g1, g2]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[ws.progressFill, { width: `${Math.round(totalProgress * 100)}%` }]}
        />
      </View>

      {/* ── MAIN CONTENT ────────────────────────────────────────────────────── */}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={insets.top + 60}
      >
        <Animated.View style={{ flex: 1, transform: [{ translateX: exerciseSlide }] }}>
          {/* ── Exercise info section ────────────────────────────────────────── */}
          <View style={ws.exSection}>
            {/* Workout name tag */}
            <View style={[ws.workoutTag, { backgroundColor: g1 + "25", borderColor: g1 + "60" }]}>
              <Ionicons name={exerciseIcon(currentEx?.name ?? "")} size={12} color={g1} />
              <Text style={[ws.workoutTagText, { color: g1 }]}>{todayWorkout.name.toUpperCase()}</Text>
            </View>

            {/* Exercise name */}
            <Text style={ws.exName}>{currentEx?.name}</Text>

            {/* Specs */}
            <Text style={ws.exSpecs}>
              {currentEx?.sets} sets · {currentEx?.reps} reps · {currentEx?.rest} rest
            </Text>

            {/* History card */}
            {summary && summary.sessionCount > 0 && (
              <View style={ws.histCard}>
                {summary.lastWeight > 0 && (
                  <View style={ws.histItem}>
                    <Text style={ws.histItemLabel}>Previous</Text>
                    <Text style={ws.histItemVal}>
                      {summary.lastWeight} lbs × {summary.lastReps}
                    </Text>
                  </View>
                )}
                {summary.suggestion && summary.suggestion.weight > 0 && (
                  <View style={[ws.histItem, ws.histItemSugg]}>
                    <Text style={[ws.histItemLabel, { color: "#F59E0B" }]}>Suggested ↑</Text>
                    <Text style={[ws.histItemVal, { color: "#F59E0B" }]}>
                      {summary.suggestion.weight} lbs
                    </Text>
                    {summary.suggestion.reason ? (
                      <Text style={ws.histSuggReason}>{summary.suggestion.reason}</Text>
                    ) : null}
                  </View>
                )}
              </View>
            )}
          </View>

          {/* Divider */}
          <View style={ws.divider} />

          {/* ── Set tracker section ──────────────────────────────────────────── */}
          <View style={ws.setSection}>
            {/* Set counter + progress pills */}
            <View style={ws.setHeader}>
              <Text style={ws.setCounter}>Set {setIdx + 1} of {currentEx?.sets}</Text>
              <View style={ws.setPills}>
                {exStates[exIdx]?.sets.map((s, si) => (
                  <View
                    key={si}
                    style={[ws.setPill, {
                      backgroundColor: s.completed ? "#22C55E" : si === setIdx ? "#FFF" : "#2E2E4A",
                      width:           si === setIdx ? 22 : 8,
                    }]}
                  />
                ))}
              </View>
            </View>

            {/* Weight + Reps inputs */}
            <View style={ws.inputRow}>
              <View style={ws.inputWrap}>
                <Text style={ws.inputLabel}>Weight</Text>
                <View style={ws.inputBox}>
                  <TextInput
                    style={ws.input}
                    value={curWeight}
                    onChangeText={setCurWeight}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor="#444"
                    selectTextOnFocus
                  />
                  <Text style={ws.inputUnit}>lbs</Text>
                </View>
              </View>

              <Text style={ws.inputTimes}>×</Text>

              <View style={ws.inputWrap}>
                <Text style={ws.inputLabel}>Reps</Text>
                <View style={ws.inputBox}>
                  <TextInput
                    style={ws.input}
                    value={curReps}
                    onChangeText={setCurReps}
                    keyboardType="number-pad"
                    placeholder="0"
                    placeholderTextColor="#444"
                    selectTextOnFocus
                  />
                  <Text style={ws.inputUnit}>reps</Text>
                </View>
              </View>
            </View>

            {/* Complete set button */}
            <Animated.View style={[{ transform: [{ scale: completeBtnScale }] }, { marginTop: 16 }]}>
              <TouchableOpacity
                onPress={handleCompleteSet}
                activeOpacity={0.9}
                disabled={saving}
                style={{ borderRadius: 18, overflow: "hidden", opacity: saving ? 0.6 : 1 }}
              >
                <LinearGradient colors={[g1, g2]} style={ws.completeBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                  <Ionicons name="checkmark-circle" size={22} color="#FFF" />
                  <Text style={ws.completeBtnText}>Complete Set {setIdx + 1}</Text>
                </LinearGradient>
              </TouchableOpacity>
            </Animated.View>

            {/* Instruction */}
            <Text style={ws.instruction} numberOfLines={2}>{currentEx?.instructions}</Text>
          </View>
        </Animated.View>
      </KeyboardAvoidingView>

      {/* ── Overlays ───────────────────────────────────────────────────────── */}
      {phase === "rest" && (
        <RestOverlay
          timeLeft={restTimeLeft}
          total={restTotal}
          onSkip={() => { setSetIdx(si => si + 1); setPhase("logging"); }}
          onAddTime={() => setRestTimeLeft(t => t + 30)}
        />
      )}

      {phase === "exercise-done" && (
        <ExerciseDoneOverlay
          exerciseName={currentEx?.name ?? ""}
          sets={exStates[exIdx]?.sets ?? []}
          isLastExercise={exIdx >= exercises.length - 1}
          onNext={handleNextExercise}
        />
      )}

      {phase === "workout-done" && (
        <WorkoutDoneOverlay
          workoutName={todayWorkout.name}
          exStates={exStates}
          exercises={exercises}
          startedAt={startedAt.current}
          onDone={handleSave}
        />
      )}

      {/* Bottom padding for home indicator */}
      <View style={{ height: insets.bottom }} />
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const ws = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#0F0F1A" },

  // Header
  header:      { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 10, gap: 12 },
  closeBtn:    { width: 38, height: 38, borderRadius: 12, backgroundColor: "#1C1C2E", alignItems: "center", justifyContent: "center" },
  exDots:      { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 },
  exDot:       { height: 8, borderRadius: 4 },
  exCounter:   { fontSize: 14, fontWeight: "700", color: "#666", minWidth: 34, textAlign: "right" },

  // Progress
  progressTrack: { height: 3, backgroundColor: "#1C1C2E", marginHorizontal: 0, marginBottom: 4 },
  progressFill:  { height: 3 },

  // Exercise section (top ~48%)
  exSection:   { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 10, alignItems: "center" },
  workoutTag:  { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, alignSelf: "center", marginBottom: 14 },
  workoutTagText: { fontSize: 10, fontWeight: "800", letterSpacing: 1.5 },
  exName:      { fontSize: 30, fontWeight: "900", color: "#FFF", letterSpacing: -0.8, textAlign: "center", marginBottom: 10, lineHeight: 34 },
  exSpecs:     { fontSize: 14, color: "#555", fontWeight: "600", marginBottom: 12 },
  histCard:    { flexDirection: "row", gap: 20, backgroundColor: "#1A1A2E", borderRadius: 16, paddingHorizontal: 20, paddingVertical: 12, borderWidth: 1, borderColor: "#2E2E4A", alignSelf: "stretch" },
  histItem:    { flex: 1 },
  histItemSugg:{ borderLeftWidth: 1, borderLeftColor: "#2E2E4A", paddingLeft: 20 },
  histItemLabel:{ fontSize: 10, fontWeight: "800", color: "#555", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 3 },
  histItemVal: { fontSize: 18, fontWeight: "900", color: "#FFF", letterSpacing: -0.4 },
  histSuggReason: { fontSize: 10, color: "#F59E0B88", marginTop: 3 },

  divider: { height: 1, backgroundColor: "#1C1C2E", marginHorizontal: 24, marginVertical: 4 },

  // Set section (bottom ~52%)
  setSection:  { paddingHorizontal: 24, paddingTop: 12, flex: 1 },
  setHeader:   { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 },
  setCounter:  { fontSize: 20, fontWeight: "900", color: "#FFF", letterSpacing: -0.4 },
  setPills:    { flexDirection: "row", gap: 4, alignItems: "center" },
  setPill:     { height: 8, borderRadius: 4 },

  // Inputs
  inputRow:    { flexDirection: "row", alignItems: "flex-end", gap: 12 },
  inputWrap:   { flex: 1, gap: 6 },
  inputLabel:  { fontSize: 11, fontWeight: "700", color: "#555", textTransform: "uppercase", letterSpacing: 0.5 },
  inputBox:    { backgroundColor: "#1A1A2E", borderRadius: 14, borderWidth: 1.5, borderColor: "#2E2E4A", paddingHorizontal: 14, paddingVertical: 10, flexDirection: "row", alignItems: "center" },
  input:       { flex: 1, fontSize: 32, fontWeight: "900", color: "#FFF", textAlign: "center", letterSpacing: -1 },
  inputUnit:   { fontSize: 13, fontWeight: "600", color: "#444" },
  inputTimes:  { fontSize: 22, color: "#333", fontWeight: "300", marginBottom: 14 },

  // Complete button
  completeBtn:     { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 18 },
  completeBtnText: { fontSize: 18, fontWeight: "900", color: "#FFF", letterSpacing: -0.3 },

  instruction: { fontSize: 12, color: "#333", textAlign: "center", marginTop: 12, lineHeight: 18, fontStyle: "italic" },
});
