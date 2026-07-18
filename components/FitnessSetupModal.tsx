import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated, Dimensions, Easing, Modal, Platform, Pressable,
  ScrollView, StyleSheet, Text, TouchableOpacity, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useFitness, type FitnessGoal, type FitnessExperience, type WorkoutLocation, type Equipment, type ProgramStyle } from "../context/FitnessContext";
import { useUser } from "../context/UserContext";
import { sendConnectionPush } from "../lib/pairingService";

const { width: SW } = Dimensions.get("window");

// ── Haptics (safe import) ──────────────────────────────────────────────────────
let Haptics: { impactAsync?: (s: any) => void; ImpactFeedbackStyle?: any } = {};
try { Haptics = require("expo-haptics"); } catch {}
function haptic(style: "light" | "medium" | "heavy" = "light") {
  try { Haptics.impactAsync?.(Haptics.ImpactFeedbackStyle?.[style[0].toUpperCase() + style.slice(1)] ?? 1); } catch {}
}

// ── Types ──────────────────────────────────────────────────────────────────────

type Step = "intro" | "goal" | "experience" | "for-who" | "location" | "equipment" | "days" | "duration" | "generating" | "reveal";

type Draft = {
  goal:         FitnessGoal    | null;
  experience:   FitnessExperience | null;
  programStyle: ProgramStyle   | null;
  location:     WorkoutLocation | null;
  equipment:    string[];
  daysPerWeek:  number | null;
  duration:     number | null;
};

const STEP_ORDER: Step[] = ["intro","goal","experience","for-who","location","equipment","days","duration","generating","reveal"];
const TOTAL_QUIZ_STEPS   = 7; // goal → duration

// ── Data ───────────────────────────────────────────────────────────────────────

const GOALS = [
  { id: "lose-weight",       icon: "flame",   label: "Lose Fat",           desc: "Burn calories and get lean",     grads: ["#F97316", "#DC2626"] as [string,string] },
  { id: "build-muscle",      icon: "barbell", label: "Build Muscle",        desc: "Gain size and definition",       grads: ["#6C63FF", "#4F46E5"] as [string,string] },
  { id: "get-stronger",      icon: "flash",   label: "Get Stronger",        desc: "Increase your raw strength",     grads: ["#F59E0B", "#D97706"] as [string,string] },
  { id: "stay-active",       icon: "heart",   label: "Stay Healthy",        desc: "Move more, feel your best",      grads: ["#22C55E", "#16A34A"] as [string,string] },
  { id: "improve-endurance", icon: "bicycle", label: "Improve Endurance",   desc: "Go longer, push harder",         grads: ["#0EA5E9", "#2563EB"] as [string,string] },
];

const EXPERIENCE_LEVELS = [
  { id: "beginner",     icon: "leaf",  label: "Just Starting",    desc: "New to structured training" },
  { id: "intermediate", icon: "flame", label: "Getting Stronger", desc: "Training for 6+ months"     },
  { id: "advanced",     icon: "flash", label: "Going Hard",       desc: "Years of serious training"   },
];

const FOR_WHO = [
  { id: "standard",     icon: "person",        label: "Personal Plan",  desc: "Push · Pull · Legs split",   programStyle: "standard"     as ProgramStyle },
  { id: "muscle-mommy", icon: "person-circle", label: "Partner Plan",   desc: "Glutes · Upper · Full Body", programStyle: "muscle-mommy" as ProgramStyle },
  { id: "both",         icon: "people",        label: "Build Together", desc: "We'll each build our own",   programStyle: null },
];

const LOCATIONS = [
  { id: "home", icon: "home",    label: "At Home",    desc: "Living room, garage, or outside" },
  { id: "gym",  icon: "barbell", label: "At the Gym", desc: "Full access to equipment"        },
];

const EQUIPMENT_CHIPS = [
  { id: "dumbbells",  icon: "barbell",           label: "Dumbbells"       },
  { id: "bench",      icon: "remove",            label: "Bench"           },
  { id: "bands",      icon: "infinite",          label: "Resistance Bands"},
  { id: "pullup",     icon: "arrow-up-circle",   label: "Pull-up Bar"     },
  { id: "barbell",    icon: "barbell-outline",   label: "Barbell"         },
  { id: "cables",     icon: "pulse",             label: "Cable Machine"   },
  { id: "full-gym",   icon: "business",          label: "Full Gym"        },
  { id: "none",       icon: "close-circle",      label: "No Equipment"    },
];

const DAYS_OPTIONS    = [2, 3, 4, 5, 6];
const DAYS_LABELS     = ["Minimal", "Balanced", "Dedicated", "Serious", "Elite"];
const DURATION_OPTIONS = [20, 30, 45, 60, 90];
const DURATION_LABELS  = ["Quick burst", "Efficient", "Standard", "Full session", "All in"];

const GENERATING_STEPS = [
  { icon: "flag-outline",      text: "Learning your goals..."        },
  { icon: "person-outline",    text: "Matching your experience..."   },
  { icon: "barbell-outline",   text: "Selecting the best exercises..."},
  { icon: "trending-up",       text: "Creating a progression plan..." },
  { icon: "heart-outline",     text: "Connecting with your partner..."},
  { icon: "calendar-outline",  text: "Building your first week..."   },
];

// ── Equipment → Equipment enum ────────────────────────────────────────────────

function equipmentFromChips(chips: string[]): Equipment {
  if (chips.includes("full-gym") || chips.includes("cables") || chips.includes("barbell")) return "full-gym";
  if (chips.includes("dumbbells") || chips.includes("bench") || chips.includes("pullup"))  return "dumbbells";
  if (chips.includes("bands"))  return "bands";
  return "none";
}

function locationToEquipment(loc: WorkoutLocation): Equipment {
  return loc === "gym" ? "full-gym" : "none";
}

function difficultyLabel(exp: FitnessExperience): string {
  if (exp === "beginner")     return "Beginner";
  if (exp === "intermediate") return "Intermediate";
  return "Advanced";
}

function programName(style: ProgramStyle | null): string {
  return style === "muscle-mommy" ? "Muscle Mommy" : "Push · Pull · Legs";
}

// ── Animated SelectCard ────────────────────────────────────────────���───────────

function SelectCard({
  icon, label, desc, selected, onPress, gradient, fullWidth = false,
}: {
  icon: string; label: string; desc?: string; selected: boolean;
  onPress: () => void; gradient?: [string, string]; fullWidth?: boolean;
}) {
  // scaleAnim → useNativeDriver: true  (transform only)
  // glowAnim  → useNativeDriver: false (borderColor, backgroundColor)
  // Never mix them on the same Animated.View.
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const glowAnim  = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scaleAnim, { toValue: selected ? 0.97 : 1, useNativeDriver: true,  damping: 14, stiffness: 220 }),
      Animated.timing(glowAnim,  { toValue: selected ? 1    : 0, useNativeDriver: false, duration: 180 }),
    ]).start();
  }, [selected]);

  const borderColor = glowAnim.interpolate({ inputRange: [0, 1], outputRange: ["#2E2E4A", gradient?.[0] ?? "#6C63FF"] });
  const bgColor     = glowAnim.interpolate({ inputRange: [0, 1], outputRange: ["#1A1A2E", (gradient?.[0] ?? "#6C63FF") + "18"] });

  return (
    <Animated.View style={[
      sc.outerWrap,
      fullWidth && sc.fullWidth,
      { transform: [{ scale: scaleAnim }] },
    ]}>
      <Animated.View style={[sc.innerWrap, { borderColor, backgroundColor: bgColor }]}>
        <Pressable style={sc.inner} onPress={() => { haptic("light"); onPress(); }} android_ripple={{ color: "#ffffff20" }}>
          {selected && gradient ? (
            <LinearGradient colors={[gradient[0] + "30", gradient[1] + "10"]} style={sc.selectedSheen} />
          ) : null}
          <Ionicons name={icon as any} size={24} color={selected && gradient ? gradient[0] : "#555"} />
          <View style={{ flex: 1 }}>
            <Text style={sc.label}>{label}</Text>
            {desc ? <Text style={sc.desc}>{desc}</Text> : null}
          </View>
          <View style={[sc.check, selected && { backgroundColor: gradient?.[0] ?? "#6C63FF", borderColor: gradient?.[0] ?? "#6C63FF" }]}>
            {selected && <Ionicons name="checkmark" size={13} color="#FFF" />}
          </View>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

const sc = StyleSheet.create({
  // Outer wrapper: handles layout + native-driver transform (no color props)
  outerWrap:    { marginBottom: 10 },
  // Inner wrapper: handles visual border + background via JS-driver (no transform)
  innerWrap:    { borderRadius: 16, borderWidth: 1.5, overflow: "hidden" },
  fullWidth:    { width: "100%" },
  inner:        { flexDirection: "row", alignItems: "center", padding: 16, gap: 14 },
  selectedSheen:{ ...StyleSheet.absoluteFillObject },
  label:        { fontSize: 16, fontWeight: "800", color: "#FFF", letterSpacing: -0.2 },
  desc:         { fontSize: 13, color: "#666", marginTop: 2 },
  check:        { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: "#2E2E4A", alignItems: "center", justifyContent: "center" },
});

// ── Progress Bar ───────────────────────────────────────────────────────────────

function StepProgressBar({ step }: { step: Step }) {
  const quizSteps: Step[] = ["goal", "experience", "for-who", "location", "equipment", "days", "duration"];
  const idx   = quizSteps.indexOf(step);
  const pct   = idx < 0 ? (step === "generating" || step === "reveal" ? 100 : 0) : ((idx + 1) / TOTAL_QUIZ_STEPS) * 100;
  const width = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(width, { toValue: pct, duration: 400, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [pct]);

  if (step === "intro") return null;

  const animWidth = width.interpolate({ inputRange: [0, 100], outputRange: ["0%", "100%"] });

  return (
    <View style={pb.track}>
      <Animated.View style={[pb.fill, { width: animWidth }]} />
    </View>
  );
}

const pb = StyleSheet.create({
  track: { height: 3, backgroundColor: "#1C1C2E", marginHorizontal: 24, borderRadius: 2, overflow: "hidden", marginBottom: 0 },
  fill:  { height: 3, backgroundColor: "#6C63FF", borderRadius: 2 },
});

// ── Screen: Intro ──────────────────────────────────────────────────────────────

function IntroScreen({ onStart }: { onStart: () => void }) {
  const heroOp    = useRef(new Animated.Value(0)).current;
  const heroScale = useRef(new Animated.Value(0.90)).current;
  const titleOp   = useRef(new Animated.Value(0)).current;
  const titleY    = useRef(new Animated.Value(18)).current;
  const tagOp     = useRef(new Animated.Value(0)).current;
  const btnOp     = useRef(new Animated.Value(0)).current;
  const btnY      = useRef(new Animated.Value(14)).current;

  useEffect(() => {
    Animated.stagger(90, [
      Animated.parallel([
        Animated.spring(heroScale, { toValue: 1, useNativeDriver: true, damping: 18, stiffness: 160 }),
        Animated.timing(heroOp,    { toValue: 1, duration: 440, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.timing(titleOp, { toValue: 1, duration: 400, useNativeDriver: true }),
        Animated.timing(titleY,  { toValue: 0, duration: 400, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]),
      Animated.timing(tagOp, { toValue: 1, duration: 360, useNativeDriver: true }),
      Animated.parallel([
        Animated.timing(btnOp, { toValue: 1, duration: 340, useNativeDriver: true }),
        Animated.timing(btnY,  { toValue: 0, duration: 340, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]),
    ]).start();
  }, []);

  return (
    <LinearGradient colors={["#0E0A24", "#17104A", "#0E0A24"]} style={intro.container}>

      {/* ── Hero visual ── */}
      <Animated.View style={{ opacity: heroOp, transform: [{ scale: heroScale }], alignItems: "center" }}>
        {/* Ambient glow behind card */}
        <View style={intro.glow} />

        {/* Main card */}
        <LinearGradient
          colors={["#2D1B6E", "#4A2D9E", "#3B2280"]}
          style={intro.card}
          start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }}
        >
          {/* Glass sheen */}
          <LinearGradient
            colors={["rgba(255,255,255,0.10)", "rgba(255,255,255,0)"]}
            style={[StyleSheet.absoluteFill, { borderRadius: intro.card.borderRadius as number }]}
            start={{ x: 0, y: 0 }} end={{ x: 0, y: 0.6 }}
          />

          {/* Icon circle */}
          <View style={intro.iconCircle}>
            <Ionicons name="barbell-outline" size={40} color="#fff" />
          </View>

          {/* Heart accent */}
          <View style={intro.heartBadge}>
            <Ionicons name="heart" size={11} color="#fff" />
          </View>
        </LinearGradient>

        {/* Couple avatars — two soft person chips */}
        <View style={intro.avatarRow}>
          <View style={intro.avatarChipLeft}>
            <Ionicons name="person" size={13} color="#A78BFA" />
          </View>
          <View style={intro.avatarOverlap}>
            <Ionicons name="person" size={13} color="#F472B6" />
          </View>
          <View style={intro.avatarConnector} />
        </View>
      </Animated.View>

      {/* ── Text block ── */}
      <Animated.View style={{ opacity: titleOp, transform: [{ translateY: titleY }], paddingHorizontal: 32 }}>
        <Text style={intro.title}>Build Your Plan</Text>
        <Text style={intro.sub}>A fitness plan made for you —{"\n"}with your partner cheering you on.</Text>
      </Animated.View>

      {/* ── Tag line ── */}
      <Animated.View style={{ opacity: tagOp, flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={intro.tagDot} />
        <Text style={intro.tag}>Personalized workouts. Shared accountability.</Text>
        <View style={intro.tagDot} />
      </Animated.View>

      {/* ── Button ── */}
      <Animated.View style={{ opacity: btnOp, transform: [{ translateY: btnY }], paddingHorizontal: 28, width: "100%" }}>
        <TouchableOpacity style={{ borderRadius: 18, overflow: "hidden" }} onPress={() => { haptic("medium"); onStart(); }} activeOpacity={0.9}>
          <LinearGradient colors={["#7C3AED", "#5B21B6"]} style={intro.btn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
            <Text style={intro.btnText}>Let's Build It</Text>
          </LinearGradient>
        </TouchableOpacity>
        <Text style={intro.footnote}>Takes about 60 seconds</Text>
      </Animated.View>

    </LinearGradient>
  );
}

const intro = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center", gap: 30 },

  // Hero
  glow: {
    position: "absolute", width: 260, height: 260, borderRadius: 130,
    backgroundColor: "#6C3AED", opacity: 0.14,
    top: -30, alignSelf: "center",
  },
  card: {
    width: 164, height: 148, borderRadius: 30,
    alignItems: "center", justifyContent: "center",
    shadowColor: "#7C3AED", shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.55, shadowRadius: 36, elevation: 20,
  },
  iconCircle: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: "rgba(255,255,255,0.13)",
    alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: "rgba(255,255,255,0.18)",
  },
  heartBadge: {
    position: "absolute", top: 14, right: 14,
    width: 26, height: 26, borderRadius: 13,
    backgroundColor: "#EC4899",
    alignItems: "center", justifyContent: "center",
    shadowColor: "#EC4899", shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5, shadowRadius: 8, elevation: 6,
  },

  // Couple avatars
  avatarRow:       { flexDirection: "row", alignItems: "center", marginTop: 18 },
  avatarChipLeft:  { width: 34, height: 34, borderRadius: 17, backgroundColor: "rgba(167,139,250,0.15)", borderWidth: 1.5, borderColor: "rgba(167,139,250,0.4)", alignItems: "center", justifyContent: "center" },
  avatarOverlap:   { width: 34, height: 34, borderRadius: 17, backgroundColor: "rgba(244,114,182,0.15)", borderWidth: 1.5, borderColor: "rgba(244,114,182,0.4)", alignItems: "center", justifyContent: "center", marginLeft: -10 },
  avatarConnector: { width: 0 },

  // Text
  title:    { fontSize: 33, fontWeight: "900", color: "#FFF", letterSpacing: -1, textAlign: "center", marginBottom: 10, lineHeight: 39 },
  sub:      { fontSize: 15, color: "rgba(255,255,255,0.5)", textAlign: "center", lineHeight: 24 },

  // Tag
  tag:    { fontSize: 12, fontWeight: "600", color: "rgba(255,255,255,0.32)", letterSpacing: 0.1 },
  tagDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.2)" },

  // Button
  btn:      { paddingVertical: 18, alignItems: "center" },
  btnText:  { fontSize: 17, fontWeight: "900", color: "#FFF", letterSpacing: -0.3 },
  footnote: { fontSize: 12, color: "rgba(255,255,255,0.28)", textAlign: "center", marginTop: 12 },
});

// ── Screen: Generating ─────────────────────────────────────────────────────────

function GeneratingScreen({ onComplete }: { onComplete: () => void }) {
  const [currentStep, setCurrentStep] = useState(0);
  const [doneSteps,   setDoneSteps]   = useState<number[]>([]);
  const stepOpacities = GENERATING_STEPS.map(() => useRef(new Animated.Value(0)).current);
  const stepYs        = GENERATING_STEPS.map(() => useRef(new Animated.Value(16)).current);
  const checkScales   = GENERATING_STEPS.map(() => useRef(new Animated.Value(0)).current);

  useEffect(() => {
    const animations = GENERATING_STEPS.map((_, i) =>
      Animated.sequence([
        Animated.delay(i * 650),
        Animated.parallel([
          Animated.timing(stepOpacities[i], { toValue: 1, duration: 320, useNativeDriver: true }),
          Animated.timing(stepYs[i],        { toValue: 0, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        ]),
        Animated.delay(300),
        Animated.spring(checkScales[i], { toValue: 1, useNativeDriver: true, damping: 12, stiffness: 260 }),
      ])
    );

    // Run all animations, with state updates for each check
    GENERATING_STEPS.forEach((_, i) => {
      setTimeout(() => { haptic("light"); setCurrentStep(i); }, i * 650 + 100);
      setTimeout(() => setDoneSteps(prev => [...prev, i]), i * 650 + 700);
    });

    Animated.sequence([
      ...animations,
      Animated.delay(500),
    ]).start(onComplete);
  }, []);

  return (
    <View style={gen.container}>
      <LinearGradient colors={["#0F0F1A", "#1A1A2E"]} style={StyleSheet.absoluteFill} />

      <Text style={gen.title}>Building Your Plan</Text>
      <Text style={gen.sub}>We're creating a workout plan made specifically for you.</Text>

      <View style={gen.stepsWrap}>
        {GENERATING_STEPS.map((step, i) => (
          <Animated.View key={i} style={[gen.step, { opacity: stepOpacities[i], transform: [{ translateY: stepYs[i] }] }]}>
            <View style={gen.stepIconWrap}>
              <Ionicons name={step.icon as any} size={20} color="#6C63FF" />
            </View>
            <Text style={[gen.stepText, doneSteps.includes(i) && gen.stepTextDone]}>{step.text}</Text>
            <Animated.View style={{ transform: [{ scale: checkScales[i] }] }}>
              {doneSteps.includes(i) && (
                <View style={gen.checkCircle}>
                  <Ionicons name="checkmark" size={12} color="#FFF" />
                </View>
              )}
            </Animated.View>
          </Animated.View>
        ))}
      </View>
    </View>
  );
}

const gen = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28 },
  title:     { fontSize: 26, fontWeight: "900", color: "#FFF", letterSpacing: -0.7, textAlign: "center", marginBottom: 8, zIndex: 1 },
  sub:       { fontSize: 14, color: "#555", textAlign: "center", lineHeight: 20, marginBottom: 40, zIndex: 1 },
  stepsWrap: { width: "100%", gap: 0, zIndex: 1 },
  step:      { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 12 },
  stepIconWrap: { width: 32, alignItems: "center" },
  stepText:  { flex: 1, fontSize: 15, color: "#888", fontWeight: "600" },
  stepTextDone: { color: "#FFF" },
  checkCircle:  { width: 22, height: 22, borderRadius: 11, backgroundColor: "#22C55E", alignItems: "center", justifyContent: "center" },
});

// ── Screen: Reveal ─────────────────────────────────────────────────────────────

function RevealScreen({
  draft, onDone, onStartWorkout,
}: {
  draft:  Draft;
  onDone: () => void;
  onStartWorkout: () => void;
}) {
  const { plan } = useFitness();
  const { partner, mode } = useUser();
  const scale  = useRef(new Animated.Value(0.85)).current;
  const op     = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, damping: 14, stiffness: 180 }),
      Animated.timing(op,    { toValue: 1, duration: 350, useNativeDriver: true }),
    ]).start();
    haptic("heavy");
  }, []);

  const workoutDays  = plan.filter(d => !d.isRest);
  const restDays     = plan.filter(d => d.isRest);
  const sessionLen   = draft.duration ?? 45;
  const prog         = programName(draft.programStyle);
  const equip        = equipmentFromChips(draft.equipment);
  const diff         = difficultyLabel(draft.experience ?? "beginner");

  return (
    <ScrollView style={{ flex: 1, backgroundColor: "#0F0F1A" }} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={["#0F0F1A", "#1A1A2E", "#0F0F1A"]} style={{ paddingHorizontal: 24, paddingTop: 20, paddingBottom: 40 }}>
        {/* Celebration header */}
        <Animated.View style={{ opacity: op, transform: [{ scale }], alignItems: "center", marginBottom: 24 }}>
          <View style={rv.successBadge}>
            <LinearGradient
              colors={["#7C3AED", "#4F46E5"]}
              style={rv.successBadgeInner}
              start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }}
            >
              <Ionicons name="checkmark-sharp" size={40} color="#FFF" />
            </LinearGradient>
          </View>
          <Text style={rv.title}>Your Plan Is Ready!</Text>
          <Text style={rv.sub}>Time to build something great.</Text>
        </Animated.View>

        {/* Plan summary card */}
        <Animated.View style={{ opacity: op }}>
          <LinearGradient colors={["#1A1A2E", "#252540"]} style={rv.card}>
            {/* Program header */}
            <View style={rv.cardHeader}>
              <View>
                <Text style={rv.programLabel}>PROGRAM</Text>
                <Text style={rv.programName}>{prog}</Text>
              </View>
              <View style={rv.diffBadge}>
                <Text style={rv.diffText}>{diff}</Text>
              </View>
            </View>

            <View style={rv.divider} />

            {/* Stats grid */}
            <View style={rv.statsGrid}>
              {([
                { icon: "calendar",        val: `${workoutDays.length} days`,   label: "Per Week"    },
                { icon: "time",            val: `${sessionLen} min`,            label: "Per Session" },
                { icon: "barbell",         val: String(workoutDays[0]?.exercises.length ?? "—"), label: "Exercises" },
                { icon: "flash",           val: `${sessionLen < 30 ? "Low" : sessionLen < 50 ? "Mid" : "High"}`, label: "Intensity" },
              ] as const).map(({ icon, val, label }) => (
                <View key={label} style={rv.statItem}>
                  <Ionicons name={icon} size={20} color="#6C63FF" style={{ marginBottom: 4 }} />
                  <Text style={rv.statVal}>{val}</Text>
                  <Text style={rv.statLabel}>{label}</Text>
                </View>
              ))}
            </View>

            <View style={rv.divider} />

            {/* Weekly schedule */}
            <Text style={rv.sectionLabel}>WEEKLY SCHEDULE</Text>
            <View style={rv.scheduleRow}>
              {plan.map((day, i) => {
                const short = ["M","T","W","T","F","S","S"][i];
                return (
                  <View key={i} style={[rv.dayDot, day.isRest ? rv.dayDotRest : rv.dayDotActive]}>
                    <Text style={[rv.dayDotLetter, day.isRest && { color: "#444" }]}>{short}</Text>
                  </View>
                );
              })}
            </View>
            {workoutDays.slice(0, 3).map((day, i) => (
              <View key={i} style={rv.dayRow}>
                <View style={rv.dayColor} />
                <Text style={rv.dayName}>{day.name}</Text>
                <Text style={rv.dayExCount}>{day.exercises.length} exercises</Text>
              </View>
            ))}
            {workoutDays.length > 3 && (
              <Text style={{ fontSize: 12, color: "#555", marginTop: 4 }}>+{workoutDays.length - 3} more days...</Text>
            )}
          </LinearGradient>
        </Animated.View>

        {/* Couples section */}
        {mode === "paired" && partner && (
          <Animated.View style={[rv.coupleCard, { opacity: op }]}>
            <Ionicons name="heart" size={22} color="#22C55E" />
            <View style={{ flex: 1 }}>
              <Text style={rv.coupleTitle}>Fitness Together</Text>
              <Text style={rv.coupleDesc}>
                Cheer each other on, complete workouts together, earn Couple XP, and grow stronger as a team.
              </Text>
            </View>
          </Animated.View>
        )}

        {/* CTAs */}
        <Animated.View style={{ opacity: op, gap: 10, marginTop: 8 }}>
          <TouchableOpacity style={{ borderRadius: 18, overflow: "hidden" }} onPress={() => { haptic("medium"); onStartWorkout(); }} activeOpacity={0.9}>
            <LinearGradient colors={["#6C63FF", "#4F46E5"]} style={rv.primaryBtn}>
              <Text style={rv.primaryBtnText}>Start My Journey →</Text>
            </LinearGradient>
          </TouchableOpacity>
          <TouchableOpacity style={rv.secondaryBtn} onPress={() => { haptic("light"); onDone(); }} activeOpacity={0.8}>
            <Text style={rv.secondaryBtnText}>Review My Plan</Text>
          </TouchableOpacity>
        </Animated.View>
      </LinearGradient>
    </ScrollView>
  );
}

const rv = StyleSheet.create({
  successBadge:      { marginBottom: 14, padding: 5, backgroundColor: "#6C63FF22", borderRadius: 48 },
  successBadgeInner: { width: 80, height: 80, borderRadius: 40, alignItems: "center", justifyContent: "center", shadowColor: "#7C3AED", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.5, shadowRadius: 24, elevation: 12 },
  title:        { fontSize: 28, fontWeight: "900", color: "#FFF", letterSpacing: -0.8, textAlign: "center" },
  sub:          { fontSize: 14, color: "#555", marginTop: 6, textAlign: "center" },
  card:         { borderRadius: 22, padding: 20, borderWidth: 1, borderColor: "#2E2E4A", marginBottom: 16 },
  cardHeader:   { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 },
  programLabel: { fontSize: 10, fontWeight: "800", color: "#555", textTransform: "uppercase", letterSpacing: 1 },
  programName:  { fontSize: 22, fontWeight: "900", color: "#FFF", letterSpacing: -0.5, marginTop: 3 },
  diffBadge:    { backgroundColor: "#6C63FF20", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: "#6C63FF40" },
  diffText:     { fontSize: 12, fontWeight: "700", color: "#6C63FF" },
  divider:      { height: 1, backgroundColor: "#2E2E4A", marginVertical: 14 },
  statsGrid:    { flexDirection: "row", gap: 8 },
  statItem:     { flex: 1, alignItems: "center", backgroundColor: "#0F0F1A", borderRadius: 12, paddingVertical: 12, borderWidth: 1, borderColor: "#2E2E4A" },
  statVal:      { fontSize: 16, fontWeight: "900", color: "#FFF", letterSpacing: -0.3 },
  statLabel:    { fontSize: 9, fontWeight: "700", color: "#555", textTransform: "uppercase", marginTop: 2 },
  sectionLabel: { fontSize: 10, fontWeight: "800", color: "#555", textTransform: "uppercase", letterSpacing: 1, marginBottom: 10 },
  scheduleRow:  { flexDirection: "row", gap: 5, marginBottom: 12 },
  dayDot:       { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  dayDotActive: { backgroundColor: "#6C63FF" },
  dayDotRest:   { backgroundColor: "#1C1C2E", borderWidth: 1, borderColor: "#2E2E4A" },
  dayDotLetter: { fontSize: 11, fontWeight: "800", color: "#FFF" },
  dayRow:       { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6 },
  dayColor:     { width: 4, height: 28, backgroundColor: "#6C63FF", borderRadius: 2 },
  dayName:      { flex: 1, fontSize: 14, fontWeight: "700", color: "#FFF" },
  dayExCount:   { fontSize: 12, color: "#555" },
  coupleCard:   { flexDirection: "row", gap: 14, backgroundColor: "#22C55E0F", borderRadius: 18, padding: 16, borderWidth: 1, borderColor: "#22C55E25", marginBottom: 16, alignItems: "flex-start" },
  coupleTitle:  { fontSize: 15, fontWeight: "800", color: "#22C55E", marginBottom: 4 },
  coupleDesc:   { fontSize: 13, color: "#555", lineHeight: 18 },
  primaryBtn:   { paddingVertical: 18, alignItems: "center" },
  primaryBtnText:  { fontSize: 17, fontWeight: "900", color: "#FFF", letterSpacing: -0.3 },
  secondaryBtn: { paddingVertical: 16, alignItems: "center", borderRadius: 18, borderWidth: 1, borderColor: "#2E2E4A", backgroundColor: "#1A1A2E" },
  secondaryBtnText: { fontSize: 15, fontWeight: "700", color: "#666" },
});

// ── Main Modal ─────────────────────────────────────────────────────────────────

export function FitnessSetupModal({ visible, onClose, onFinished }: {
  visible: boolean;
  onClose: () => void;
  // Fired after "Start My Journey" — the caller should navigate straight
  // into the first workout, mirroring Daily Devotional's onFinished.
  onFinished?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { setupFitness } = useFitness();
  const { user, partner, mode } = useUser();

  const [step, setStep] = useState<Step>("intro");
  const [draft, setDraft] = useState<Draft>({
    goal: null, experience: null, programStyle: null,
    location: null, equipment: [], daysPerWeek: null, duration: null,
  });

  const slideX = useRef(new Animated.Value(0)).current;

  function navigateTo(next: Step, dir: "forward" | "back" = "forward") {
    haptic("light");
    const out  = dir === "forward" ? -SW * 0.35 : SW * 0.35;
    const inX  = dir === "forward" ?  SW * 0.35 : -SW * 0.35;
    Animated.timing(slideX, { toValue: out, duration: 200, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => {
      setStep(next);
      slideX.setValue(inX);
      Animated.timing(slideX, { toValue: 0, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    });
  }

  function goBack() {
    const idx  = STEP_ORDER.indexOf(step);
    const prev = STEP_ORDER[idx - 1];
    if (prev && prev !== "generating" && prev !== "reveal") navigateTo(prev, "back");
    else onClose();
  }

  function selectGoal(id: FitnessGoal) {
    setDraft(d => ({ ...d, goal: id }));
    setTimeout(() => navigateTo("experience"), 260);
  }

  function selectExperience(id: FitnessExperience) {
    setDraft(d => ({ ...d, experience: id }));
    setTimeout(() => navigateTo("for-who"), 260);
  }

  function selectForWho(programStyle: ProgramStyle | null) {
    setDraft(d => ({ ...d, programStyle }));
    setTimeout(() => navigateTo("location"), 260);
  }

  function selectLocation(id: WorkoutLocation) {
    setDraft(d => ({ ...d, location: id }));
    setTimeout(() => navigateTo("equipment"), 260);
  }

  function toggleEquipment(id: string) {
    haptic("light");
    setDraft(d => {
      const already = d.equipment.includes(id);
      if (id === "none") return { ...d, equipment: already ? [] : ["none"] };
      const next = already ? d.equipment.filter(e => e !== id) : [...d.equipment.filter(e => e !== "none"), id];
      return { ...d, equipment: next };
    });
  }

  function selectDays(n: number) {
    setDraft(d => ({ ...d, daysPerWeek: n }));
    setTimeout(() => navigateTo("duration"), 260);
  }

  function selectDuration(n: number) {
    setDraft(d => ({ ...d, duration: n }));
    setTimeout(() => navigateTo("generating"), 260);
  }

  async function handleGeneratingComplete() {
    const equip = draft.equipment.length > 0 ? equipmentFromChips(draft.equipment) : locationToEquipment(draft.location ?? "home");
    await setupFitness({
      goal:         draft.goal         ?? "stay-active",
      experience:   draft.experience   ?? "beginner",
      location:     draft.location     ?? "home",
      equipment:    equip,
      daysPerWeek:  draft.daysPerWeek  ?? 3,
      duration:     draft.duration     ?? 45,
      generatedAt:  new Date().toISOString(),
      programStyle: draft.programStyle ?? "standard",
    });
    if (mode === "paired" && partner?.inviteCode && user?.name) {
      sendConnectionPush(partner.inviteCode, `🏋️ ${user.name} started a fitness plan!`,
        "Workout Together is already begun — it's on your Home screen 🏋️",
        { type: "fitness_started" }).catch(() => {});
    }
    navigateTo("reveal");
  }

  function resetDraft() {
    setStep("intro");
    setDraft({ goal: null, experience: null, programStyle: null, location: null, equipment: [], daysPerWeek: null, duration: null });
  }

  function handleDone() {
    resetDraft();
    onClose();
  }

  // "Start My Journey" — immediately launch the first workout, don't leave
  // the user on the reveal screen or the Fitness overview first.
  function handleStartWorkout() {
    resetDraft();
    onClose();
    onFinished?.();
  }

  // ── Quiz content ─────────────────────────────────────────────────────────────

  function renderQuizContent() {
    switch (step) {
      case "goal":
        return (
          <QuizPage title="What do you want to achieve?" sub="Choose the goal that matters most to you right now.">
            {GOALS.map(g => (
              <SelectCard
                key={g.id} icon={g.icon} label={g.label} desc={g.desc}
                selected={draft.goal === g.id}
                onPress={() => selectGoal(g.id as FitnessGoal)}
                gradient={g.grads} fullWidth
              />
            ))}
          </QuizPage>
        );

      case "experience":
        return (
          <QuizPage title="Where are you in your fitness journey?" sub="Be honest — the right plan will push you without overwhelming you.">
            {EXPERIENCE_LEVELS.map(e => (
              <SelectCard
                key={e.id} icon={e.icon} label={e.label} desc={e.desc}
                selected={draft.experience === e.id}
                onPress={() => selectExperience(e.id as FitnessExperience)}
                gradient={["#6C63FF", "#4F46E5"]} fullWidth
              />
            ))}
          </QuizPage>
        );

      case "for-who":
        return (
          <QuizPage title="Which program fits you?" sub="We'll build the split that's designed for your goals.">
            {FOR_WHO.map(f => (
              <SelectCard
                key={f.id} icon={f.icon} label={f.label} desc={f.desc}
                selected={draft.programStyle === f.programStyle}
                onPress={() => selectForWho(f.programStyle)}
                gradient={["#EC4899", "#9333EA"]} fullWidth
              />
            ))}
          </QuizPage>
        );

      case "location":
        return (
          <QuizPage title="Where do you usually train?" sub="We'll match exercises to your setup.">
            {LOCATIONS.map(l => (
              <SelectCard
                key={l.id} icon={l.icon} label={l.label} desc={l.desc}
                selected={draft.location === l.id}
                onPress={() => selectLocation(l.id as WorkoutLocation)}
                gradient={["#0EA5E9", "#2563EB"]} fullWidth
              />
            ))}
          </QuizPage>
        );

      case "equipment":
        return (
          <QuizPage
            title="What do you have available?"
            sub="Select everything that applies. We'll build around what you've got."
            cta={{ label: "Continue", onPress: () => navigateTo("days"), disabled: draft.equipment.length === 0 }}
          >
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              {EQUIPMENT_CHIPS.map(chip => {
                const selected = draft.equipment.includes(chip.id);
                return (
                  <TouchableOpacity
                    key={chip.id}
                    style={[eq.chip, selected && eq.chipSelected]}
                    onPress={() => toggleEquipment(chip.id)}
                    activeOpacity={0.85}
                  >
                    <Ionicons name={chip.icon as any} size={17} color={selected ? "#6C63FF" : "#555"} />
                    <Text style={[eq.chipLabel, selected && eq.chipLabelSelected]}>{chip.label}</Text>
                    {selected && <Ionicons name="checkmark-circle" size={16} color="#6C63FF" />}
                  </TouchableOpacity>
                );
              })}
            </View>
          </QuizPage>
        );

      case "days":
        return (
          <QuizPage title="How many days can you realistically commit?" sub="Consistency beats perfection. Start where you are.">
            <View style={{ gap: 10 }}>
              {DAYS_OPTIONS.map((n, i) => (
                <TouchableOpacity
                  key={n}
                  style={[ds.row, draft.daysPerWeek === n && ds.rowSelected]}
                  onPress={() => selectDays(n)}
                  activeOpacity={0.85}
                >
                  <View style={[ds.badge, draft.daysPerWeek === n && ds.badgeSelected]}>
                    <Text style={[ds.badgeNum, draft.daysPerWeek === n && { color: "#FFF" }]}>{n}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[ds.label, draft.daysPerWeek === n && ds.labelSelected]}>{n} days per week</Text>
                    <Text style={ds.sub}>{DAYS_LABELS[i]}</Text>
                  </View>
                  {draft.daysPerWeek === n && <Ionicons name="checkmark-circle" size={20} color="#6C63FF" />}
                </TouchableOpacity>
              ))}
            </View>
          </QuizPage>
        );

      case "duration":
        return (
          <QuizPage title="How much time do you usually have?" sub="Quality over quantity. Any duration builds results.">
            <View style={{ gap: 10 }}>
              {DURATION_OPTIONS.map((n, i) => (
                <TouchableOpacity
                  key={n}
                  style={[ds.row, draft.duration === n && ds.rowSelected]}
                  onPress={() => selectDuration(n)}
                  activeOpacity={0.85}
                >
                  <View style={[ds.badge, draft.duration === n && ds.badgeSelected]}>
                    <Text style={[ds.badgeNum, draft.duration === n && { color: "#FFF" }]}>{n}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[ds.label, draft.duration === n && ds.labelSelected]}>{n} minutes</Text>
                    <Text style={ds.sub}>{DURATION_LABELS[i]}</Text>
                  </View>
                  {draft.duration === n && <Ionicons name="checkmark-circle" size={20} color="#6C63FF" />}
                </TouchableOpacity>
              ))}
            </View>
          </QuizPage>
        );

      default:
        return null;
    }
  }

  const isQuizStep = !["intro","generating","reveal"].includes(step);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen">
      <View style={[m.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        {/* Header bar (hidden on intro/generating/reveal) */}
        {isQuizStep && (
          <View style={m.header}>
            <TouchableOpacity style={m.backBtn} onPress={goBack} activeOpacity={0.8}>
              <Ionicons name="arrow-back" size={20} color="#FFF" />
            </TouchableOpacity>
            <View style={{ flex: 1, paddingHorizontal: 12 }}>
              <Text style={m.headerTitle}>Build Your Plan</Text>
              <Text style={m.headerSub}>Let's create a workout plan that grows with you.</Text>
            </View>
            <TouchableOpacity style={m.closeBtn} onPress={onClose} activeOpacity={0.8}>
              <Ionicons name="close" size={18} color="#555" />
            </TouchableOpacity>
          </View>
        )}

        {/* Progress bar */}
        {isQuizStep && <StepProgressBar step={step} />}

        {/* Content with slide animation */}
        <Animated.View style={[m.content, { transform: [{ translateX: slideX }] }]}>
          {step === "intro"      && <IntroScreen onStart={() => navigateTo("goal")} />}
          {step === "generating" && <GeneratingScreen onComplete={handleGeneratingComplete} />}
          {step === "reveal"     && <RevealScreen draft={draft} onDone={handleDone} onStartWorkout={handleStartWorkout} />}
          {isQuizStep            && renderQuizContent()}
        </Animated.View>
      </View>
    </Modal>
  );
}

// ── Quiz page wrapper ────────────────────────────────────────────���─────────────

function QuizPage({
  title, sub, children, cta,
}: {
  title: string; sub?: string; children: React.ReactNode;
  cta?: { label: string; onPress: () => void; disabled?: boolean };
}) {
  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 24, paddingBottom: 20 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={qp.title}>{title}</Text>
        {sub && <Text style={qp.sub}>{sub}</Text>}
        <View style={{ marginTop: 6 }}>{children}</View>
      </ScrollView>
      {cta && (
        <View style={{ paddingHorizontal: 24, paddingBottom: 8 }}>
          <TouchableOpacity
            style={[qp.ctaBtn, cta.disabled && qp.ctaBtnDisabled]}
            onPress={cta.onPress}
            disabled={cta.disabled}
            activeOpacity={0.9}
          >
            <LinearGradient
              colors={cta.disabled ? ["#1A1A2E", "#1A1A2E"] : ["#6C63FF", "#4F46E5"]}
              style={qp.ctaGrad}
            >
              <Text style={[qp.ctaText, cta.disabled && qp.ctaTextDisabled]}>{cta.label}</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const qp = StyleSheet.create({
  title:          { fontSize: 26, fontWeight: "900", color: "#FFF", letterSpacing: -0.7, marginBottom: 6, lineHeight: 32 },
  sub:            { fontSize: 14, color: "#555", lineHeight: 20, marginBottom: 8 },
  ctaBtn:         { borderRadius: 18, overflow: "hidden" },
  ctaBtnDisabled: { opacity: 0.45 },
  ctaGrad:        { paddingVertical: 17, alignItems: "center" },
  ctaText:        { fontSize: 16, fontWeight: "800", color: "#FFF" },
  ctaTextDisabled:{ color: "#555" },
});

// ── Equipment chips extra styles ───────────────────────────────────────────────

const eq = StyleSheet.create({
  chip:          { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#1A1A2E", borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, borderWidth: 1.5, borderColor: "#2E2E4A" },
  chipSelected:  { backgroundColor: "#6C63FF18", borderColor: "#6C63FF" },
  chipLabel:     { fontSize: 13, fontWeight: "600", color: "#888" },
  chipLabelSelected: { color: "#FFF" },
});

// ── Days/Duration selector styles ──────────────────────────────────────────────

const ds = StyleSheet.create({
  row:          { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: "#1A1A2E", borderRadius: 16, padding: 16, borderWidth: 1.5, borderColor: "#2E2E4A" },
  rowSelected:  { borderColor: "#6C63FF", backgroundColor: "#6C63FF10" },
  badge:        { width: 42, height: 42, borderRadius: 12, backgroundColor: "#0F0F1A", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#2E2E4A" },
  badgeSelected:{ backgroundColor: "#6C63FF", borderColor: "#6C63FF" },
  badgeNum:     { fontSize: 18, fontWeight: "900", color: "#888" },
  label:        { fontSize: 15, fontWeight: "700", color: "#888" },
  labelSelected:{ color: "#FFF" },
  sub:          { fontSize: 12, color: "#444", marginTop: 1 },
});

// ── Modal shell styles ─────────────────────────────────────────────────────────

const m = StyleSheet.create({
  screen:      { flex: 1, backgroundColor: "#0F0F1A" },
  header:      { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 },
  backBtn:     { width: 38, height: 38, borderRadius: 12, backgroundColor: "#1A1A2E", alignItems: "center", justifyContent: "center" },
  closeBtn:    { width: 38, height: 38, borderRadius: 12, backgroundColor: "#1A1A2E", alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 15, fontWeight: "800", color: "#FFF" },
  headerSub:   { fontSize: 11, color: "#444", marginTop: 1 },
  content:     { flex: 1 },
});
