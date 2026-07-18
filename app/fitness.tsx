import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated, Dimensions, Easing, Pressable, ScrollView, StyleSheet,
  Text, TouchableOpacity, View, ActivityIndicator, Modal,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useFitness, type WorkoutDay } from "../context/FitnessContext";
import { useUser } from "../context/UserContext";
import { useTheme, type FullThemeColors } from "../context/ThemeContext";
import { useChallenges, Challenge } from "../context/ChallengesContext";
import { useGoals } from "../context/GoalsContext";
import { useStreak } from "../context/StreakContext";
import { sendConnectionPush } from "../lib/pairingService";
import { EveningWalkSetup, WalkFrequency, WalkLength } from "../components/EveningWalkSetup";
import { GrowTogetherDashboard } from "../components/GrowTogetherDashboard";
import { FitnessSetupModal } from "../components/FitnessSetupModal";

const { width: SW } = Dimensions.get("window");
const DAY_LABELS = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
const DAY_NAMES  = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];

let Haptics: { impactAsync?: (s: any) => void; ImpactFeedbackStyle?: any } = {};
try { Haptics = require("expo-haptics"); } catch {}
function haptic(style: "light" | "medium" = "light") {
  try { Haptics.impactAsync?.(Haptics.ImpactFeedbackStyle?.[style[0].toUpperCase() + style.slice(1)] ?? 1); } catch {}
}

function todayDayIndex(): number {
  const d = new Date().getDay();
  return d === 0 ? 6 : d - 1;
}
function todayISO(): string {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-");
}
function getWeekISOs(todayIdx: number): string[] {
  const today = new Date();
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() - todayIdx + i);
    return [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-");
  });
}
function workoutGradient(name: string): [string, string] {
  const n = name.toLowerCase();
  if (n.includes("push"))   return ["#F97316","#DC2626"];
  if (n.includes("pull"))   return ["#6C63FF","#4F46E5"];
  if (n.includes("leg") || n.includes("lower") || n.includes("glute")) return ["#10B981","#059669"];
  if (n.includes("upper"))  return ["#0EA5E9","#2563EB"];
  if (n.includes("full"))   return ["#F59E0B","#D97706"];
  if (n.includes("cardio")) return ["#EC4899","#DB2777"];
  if (n.includes("core"))   return ["#8B5CF6","#7C3AED"];
  return ["#6C63FF","#4F46E5"];
}
function estMinutes(count: number): string {
  if (count <= 3) return "25-35 min";
  if (count <= 5) return "40-50 min";
  return "55-70 min";
}
function muscleGroups(name: string): string {
  const n = name.toLowerCase();
  if (n.includes("push"))   return "Chest · Shoulders · Triceps";
  if (n.includes("pull"))   return "Back · Biceps · Rear Delts";
  if (n.includes("leg") || n.includes("lower")) return "Quads · Hamstrings · Glutes";
  if (n.includes("glute"))  return "Glutes · Hamstrings · Abductors";
  if (n.includes("upper"))  return "Chest · Back · Arms";
  if (n.includes("full"))   return "Full Body";
  if (n.includes("cardio")) return "Cardio · Core";
  if (n.includes("core"))   return "Abs · Obliques · Lower Back";
  return "";
}

const RECOVERY_ITEMS = [
  { id: "stretch", icon: "walk",     label: "Stretch & Mobility" },
  { id: "hydrate", icon: "water",    label: "Hit Water Goal"     },
  { id: "protein", icon: "barbell",  label: "Hit Protein Goal"   },
  { id: "sleep",   icon: "moon",     label: "8+ Hours Sleep"     },
];

// ── Progress Card — dark gradient, intentionally featured ─────────────────────

function ProgressCard({
  userName, partnerName, mode,
  fitnessStreak, coupleXP, totalCompleted,
  weekDone, weekWorkouts,
}: {
  userName: string; partnerName: string; mode: string;
  fitnessStreak: number; coupleXP: number; totalCompleted: number;
  weekDone: number; weekWorkouts: number;
}) {
  const { colors, darkMode } = useTheme();
  const pct      = weekWorkouts > 0 ? Math.round((weekDone / weekWorkouts) * 100) : 0;
  const fillAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fillAnim, {
      toValue: pct, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false,
    }).start();
  }, [pct]);

  const animW = fillAnim.interpolate({ inputRange: [0,100], outputRange: ["0%","100%"] });

  // ── Dark Mode: unchanged from the original design ──────────────────────────
  if (darkMode) {
    return (
      <LinearGradient
        colors={["#1E1A3A","#161628"]}
        style={[pg.card, {
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.18,
          shadowRadius: 16,
          elevation: 8,
        }]}
        start={{ x:0, y:0 }} end={{ x:1, y:1 }}
      >
        <View style={pg.nameRow}>
          <Text style={pg.name}>{userName}</Text>
          {mode === "paired" && (
            <>
              <Ionicons name="heart" size={12} color="#EC4899" style={{ marginHorizontal: 6 }} />
              <Text style={pg.name}>{partnerName}</Text>
            </>
          )}
          <View style={{ flex: 1 }} />
          <View style={pg.xpBadge}>
            <Ionicons name="star" size={10} color="#F59E0B" />
            <Text style={pg.xpText}>{coupleXP} XP</Text>
          </View>
        </View>

        <View style={pg.statsRow}>
          <View style={pg.statCol}>
            <View style={pg.statTop}>
              <Ionicons name="flame" size={16} color="#F97316" />
              <Text style={pg.statVal}>{fitnessStreak}</Text>
            </View>
            <Text style={pg.statLbl}>Day Streak</Text>
          </View>
          <View style={pg.divider} />
          <View style={pg.statCol}>
            <View style={pg.statTop}>
              <Ionicons name="barbell" size={16} color="#6C63FF" />
              <Text style={pg.statVal}>{totalCompleted}</Text>
            </View>
            <Text style={pg.statLbl}>Total Done</Text>
          </View>
          <View style={pg.divider} />
          <View style={pg.statCol}>
            <View style={pg.statTop}>
              <Text style={pg.statVal}>{weekDone}</Text>
              <Text style={[pg.statLbl, { fontSize: 14, marginTop: 3 }]}>/{weekWorkouts}</Text>
            </View>
            <Text style={pg.statLbl}>This Week</Text>
          </View>
        </View>

        <View style={{ marginTop: 14 }}>
          <View style={{ flexDirection:"row", justifyContent:"space-between", marginBottom: 7 }}>
            <Text style={pg.barLabel}>Weekly Progress</Text>
            <Text style={pg.barPct}>{pct}%</Text>
          </View>
          <View style={pg.track}>
            <Animated.View style={[pg.fill, { width: animW }]} />
          </View>
        </View>
      </LinearGradient>
    );
  }

  // ── Light Mode: white card, Us+ pink→purple gradient as the only accent ────
  return (
    <View style={[pg.card, {
      backgroundColor: colors.card, borderColor: colors.border,
      shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 2,
    }]}>
      <View style={pg.nameRow}>
        <Text style={[pg.name, { color: colors.foreground }]}>{userName}</Text>
        {mode === "paired" && (
          <>
            <Ionicons name="heart" size={12} color={colors.primary} style={{ marginHorizontal: 6 }} />
            <Text style={[pg.name, { color: colors.foreground }]}>{partnerName}</Text>
          </>
        )}
        <View style={{ flex: 1 }} />
        <LinearGradient
          colors={[colors.primary, colors.purple]} start={{ x:0, y:0 }} end={{ x:1, y:0 }}
          style={{ flexDirection:"row", alignItems:"center", gap: 4, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 }}
        >
          <Ionicons name="star" size={10} color="#FFF" />
          <Text style={{ fontSize: 11, fontWeight: "800", color: "#FFF" }}>{coupleXP} XP</Text>
        </LinearGradient>
      </View>

      <View style={pg.statsRow}>
        <View style={pg.statCol}>
          <View style={pg.statTop}>
            <Ionicons name="flame" size={16} color={colors.primary} />
            <Text style={[pg.statVal, { color: colors.foreground }]}>{fitnessStreak}</Text>
          </View>
          <Text style={[pg.statLbl, { color: colors.mutedForeground }]}>Day Streak</Text>
        </View>
        <View style={[pg.divider, { backgroundColor: colors.border }]} />
        <View style={pg.statCol}>
          <View style={pg.statTop}>
            <Ionicons name="barbell" size={16} color={colors.purple} />
            <Text style={[pg.statVal, { color: colors.foreground }]}>{totalCompleted}</Text>
          </View>
          <Text style={[pg.statLbl, { color: colors.mutedForeground }]}>Total Done</Text>
        </View>
        <View style={[pg.divider, { backgroundColor: colors.border }]} />
        <View style={pg.statCol}>
          <View style={pg.statTop}>
            <Text style={[pg.statVal, { color: colors.foreground }]}>{weekDone}</Text>
            <Text style={[pg.statLbl, { color: colors.mutedForeground, fontSize: 14, marginTop: 3 }]}>/{weekWorkouts}</Text>
          </View>
          <Text style={[pg.statLbl, { color: colors.mutedForeground }]}>This Week</Text>
        </View>
      </View>

      <View style={{ marginTop: 14 }}>
        <View style={{ flexDirection:"row", justifyContent:"space-between", marginBottom: 7 }}>
          <Text style={[pg.barLabel, { color: colors.mutedForeground }]}>Weekly Progress</Text>
          <Text style={[pg.barPct, { color: colors.primary }]}>{pct}%</Text>
        </View>
        <View style={[pg.track, { backgroundColor: colors.border + "60" }]}>
          <Animated.View style={{ width: animW, height: "100%", borderRadius: 2, overflow: "hidden" }}>
            <LinearGradient colors={[colors.primary, colors.purple]} start={{ x:0, y:0 }} end={{ x:1, y:0 }} style={{ flex: 1 }} />
          </Animated.View>
        </View>
      </View>
    </View>
  );
}

const pg = StyleSheet.create({
  card:    { marginHorizontal: 20, borderRadius: 22, padding: 20, borderWidth: 1.5, borderColor: "#2D2756" },
  nameRow: { flexDirection:"row", alignItems:"center", marginBottom: 16 },
  name:    { fontSize: 15, fontWeight: "800", color: "#FFF" },
  xpBadge: { flexDirection:"row", alignItems:"center", gap: 4, backgroundColor:"#F59E0B18", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, borderWidth: 1, borderColor:"#F59E0B35" },
  xpText:  { fontSize: 11, fontWeight: "800", color: "#F59E0B" },
  statsRow:{ flexDirection:"row", alignItems:"center" },
  statCol: { flex: 1, alignItems:"center", gap: 4 },
  statTop: { flexDirection:"row", alignItems:"baseline", gap: 4 },
  statVal: { fontSize: 22, fontWeight: "900", color: "#FFF", letterSpacing: -0.5 },
  statLbl: { fontSize: 10, fontWeight: "600", color: "#555", textTransform:"uppercase", letterSpacing: 0.3 },
  divider: { width: 1, height: 36, backgroundColor: "#252540" },
  barLabel:{ fontSize: 11, fontWeight: "700", color: "#555", textTransform:"uppercase", letterSpacing: 0.4 },
  barPct:  { fontSize: 11, fontWeight: "800", color: "#6C63FF" },
  track:   { height: 4, backgroundColor: "#252540", borderRadius: 2, overflow:"hidden" },
  fill:    { height: 4, backgroundColor: "#6C63FF", borderRadius: 2 },
});

// ── Workout Hero Card — dark gradient, workout-specific ───────────────────────

function WorkoutHeroCard({
  workout, isDone, experience, onStart,
}: {
  workout: WorkoutDay; isDone: boolean; experience: string; onStart: () => void;
}) {
  const { colors, darkMode } = useTheme();
  const [g1, g2] = workoutGradient(workout.name);
  const muscles   = muscleGroups(workout.name);
  const dayName   = DAY_NAMES[todayDayIndex()];
  const diffLabel = experience === "beginner" ? "Beginner" : experience === "intermediate" ? "Intermediate" : "Advanced";
  const diffColor = experience === "beginner" ? "#22C55E" : experience === "intermediate" ? "#F59E0B" : "#EF4444";

  // ── Dark Mode: unchanged from the original design (per-workout-type gradient) ──
  if (darkMode) {
    return (
      <LinearGradient
        colors={[g1 + "22", "#1A1A2E"]}
        style={[wh.card, {
          borderColor: g1 + "55",
          shadowColor: g1,
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.22,
          shadowRadius: 18,
          elevation: 8,
        }]}
        start={{ x:0, y:0 }} end={{ x:0, y:1 }}
      >
        <View style={[wh.strip, { backgroundColor: g1 }]} />

        <View style={[wh.pill, { backgroundColor: g1 + "20", borderColor: g1 + "45" }]}>
          <View style={[wh.pillDot, { backgroundColor: g1 }]} />
          <Text style={[wh.pillText, { color: g1 }]}>TODAY · {dayName.toUpperCase()}</Text>
        </View>

        <Text style={wh.title}>{workout.name}</Text>
        {!!muscles && <Text style={wh.muscles}>{muscles}</Text>}

        <View style={wh.statsRow}>
          <View style={wh.chip}>
            <Ionicons name="time-outline" size={12} color="#666" />
            <Text style={wh.chipText}>{estMinutes(workout.exercises.length)}</Text>
          </View>
          <View style={wh.chip}>
            <Ionicons name="barbell-outline" size={12} color="#666" />
            <Text style={wh.chipText}>{workout.exercises.length} exercises</Text>
          </View>
          <View style={[wh.chip, { backgroundColor: diffColor + "15", borderColor: diffColor + "40" }]}>
            <Text style={[wh.chipText, { color: diffColor }]}>{diffLabel}</Text>
          </View>
        </View>

        {isDone ? (
          <View style={wh.doneCTA}>
            <Ionicons name="checkmark-circle" size={18} color="#22C55E" />
            <Text style={wh.doneText}>Workout Complete</Text>
          </View>
        ) : (
          <TouchableOpacity
            style={{ borderRadius: 14, overflow:"hidden" }}
            onPress={() => { haptic("medium"); onStart(); }}
            activeOpacity={0.9}
          >
            <LinearGradient colors={[g1, g2]} style={wh.startBtn} start={{ x:0, y:0 }} end={{ x:1, y:0 }}>
              <Ionicons name="play" size={15} color="#FFF" />
              <Text style={wh.startText}>Start Workout</Text>
            </LinearGradient>
          </TouchableOpacity>
        )}
      </LinearGradient>
    );
  }

  // ── Light Mode: premium white card, no per-workout-type accent colors ──────
  return (
    <View style={[wh.card, {
      backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1,
      shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 2,
    }]}>
      <View style={[wh.pill, { backgroundColor: colors.primary + "12", borderColor: colors.primary + "30" }]}>
        <View style={[wh.pillDot, { backgroundColor: colors.primary }]} />
        <Text style={[wh.pillText, { color: colors.primary }]}>TODAY · {dayName.toUpperCase()}</Text>
      </View>

      <Text style={[wh.title, { color: colors.foreground }]}>{workout.name}</Text>
      {!!muscles && <Text style={[wh.muscles, { color: colors.mutedForeground }]}>{muscles}</Text>}

      <View style={wh.statsRow}>
        <View style={[wh.chip, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name="time-outline" size={12} color={colors.mutedForeground} />
          <Text style={[wh.chipText, { color: colors.mutedForeground }]}>{estMinutes(workout.exercises.length)}</Text>
        </View>
        <View style={[wh.chip, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name="barbell-outline" size={12} color={colors.mutedForeground} />
          <Text style={[wh.chipText, { color: colors.mutedForeground }]}>{workout.exercises.length} exercises</Text>
        </View>
        <View style={[wh.chip, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[wh.chipText, { color: colors.mutedForeground }]}>{diffLabel}</Text>
        </View>
      </View>

      {isDone ? (
        <View style={[wh.doneCTA, { alignSelf: "flex-start", backgroundColor: "#22C55E12", borderColor: "#22C55E30" }]}>
          <Ionicons name="checkmark-circle" size={16} color="#22C55E" />
          <Text style={[wh.doneText, { fontSize: 13 }]}>Workout Complete</Text>
        </View>
      ) : (
        <TouchableOpacity
          style={{ borderRadius: 14, overflow:"hidden" }}
          onPress={() => { haptic("medium"); onStart(); }}
          activeOpacity={0.9}
        >
          <LinearGradient colors={[colors.primary, colors.purple]} style={wh.startBtn} start={{ x:0, y:0 }} end={{ x:1, y:0 }}>
            <Ionicons name="play" size={15} color="#FFF" />
            <Text style={wh.startText}>Start Workout</Text>
          </LinearGradient>
        </TouchableOpacity>
      )}
    </View>
  );
}

const wh = StyleSheet.create({
  card:    { marginHorizontal: 20, borderRadius: 22, padding: 20, borderWidth: 1.5, overflow:"hidden" },
  strip:   { position:"absolute", left:0, top:0, bottom:0, width: 4 },
  pill:    { flexDirection:"row", alignItems:"center", gap: 6, alignSelf:"flex-start", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, marginBottom: 14 },
  pillDot: { width: 6, height: 6, borderRadius: 3 },
  pillText:{ fontSize: 10, fontWeight: "800", letterSpacing: 1 },
  title:   { fontSize: 30, fontWeight: "900", color: "#FFF", letterSpacing: -0.8, marginBottom: 4, lineHeight: 34 },
  muscles: { fontSize: 13, color: "#666", fontWeight: "600", marginBottom: 16 },
  statsRow:{ flexDirection:"row", gap: 8, marginBottom: 18 },
  chip:    { flexDirection:"row", alignItems:"center", gap: 5, backgroundColor:"#ffffff0A", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor:"#2E2E4A" },
  chipText:{ fontSize: 12, fontWeight: "600", color: "#777" },
  doneCTA: { flexDirection:"row", alignItems:"center", gap: 10, backgroundColor:"#22C55E12", borderRadius: 14, paddingVertical: 14, paddingHorizontal: 18, borderWidth: 1, borderColor:"#22C55E35" },
  doneText:{ fontSize: 15, fontWeight: "800", color: "#22C55E" },
  startBtn:{ paddingVertical: 15, alignItems:"center", flexDirection:"row", justifyContent:"center", gap: 8 },
  startText:{ fontSize: 15, fontWeight: "900", color: "#FFF" },
});

// ── Recovery Day Card — light Us+ theme ───────────────────────────────────────

function RecoveryDayCard() {
  const { colors } = useTheme();
  const [checked, setChecked] = useState<string[]>([]);
  const toggle = (id: string) => {
    haptic("light");
    setChecked(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };
  const score   = Math.round((checked.length / RECOVERY_ITEMS.length) * 100);
  const dayName = DAY_NAMES[todayDayIndex()];

  return (
    <View style={[rd.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={[rd.pill, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={[rd.pillDot, { backgroundColor: colors.primary }]} />
        <Text style={[rd.pillText, { color: colors.mutedForeground }]}>TODAY · {dayName.toUpperCase()}</Text>
      </View>

      <Text style={[rd.title, { color: colors.foreground }]}>Recovery Day</Text>
      <Text style={[rd.sub, { color: colors.mutedForeground }]}>Rest is when your body adapts. Make today count.</Text>

      <View style={{ gap: 8 }}>
        {RECOVERY_ITEMS.map(item => {
          const done = checked.includes(item.id);
          return (
            <Pressable
              key={item.id}
              style={[
                rd.row,
                { backgroundColor: colors.surface, borderColor: colors.border },
                done && rd.rowDone,
              ]}
              onPress={() => toggle(item.id)}
            >
              <View style={[
                rd.rowIcon,
                { backgroundColor: colors.background, borderColor: colors.border },
                done && rd.rowIconDone,
              ]}>
                {done
                  ? <Ionicons name="checkmark" size={14} color="#FFF" />
                  : <Ionicons name={item.icon as any} size={14} color={colors.mutedForeground} />
                }
              </View>
              <Text style={[rd.rowLabel, { color: colors.mutedForeground }, done && rd.rowLabelDone]}>
                {item.label}
              </Text>
              {done && <Ionicons name="checkmark-circle" size={16} color="#22C55E" />}
            </Pressable>
          );
        })}
      </View>

      {checked.length > 0 && (
        <View style={[rd.scoreRow, { borderTopColor: colors.border }]}>
          <Text style={[rd.scoreLabel, { color: colors.mutedForeground }]}>Recovery Score</Text>
          <Text style={[rd.scoreVal, { color: score >= 75 ? "#22C55E" : score >= 50 ? "#F59E0B" : "#EF4444" }]}>
            {score}%
          </Text>
        </View>
      )}
    </View>
  );
}

const rd = StyleSheet.create({
  card:        { marginHorizontal: 20, borderRadius: 22, padding: 20, borderWidth: 1, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 2 },
  pill:        { flexDirection:"row", alignItems:"center", gap: 6, alignSelf:"flex-start", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, marginBottom: 12 },
  pillDot:     { width: 6, height: 6, borderRadius: 3 },
  pillText:    { fontSize: 10, fontWeight: "800", letterSpacing: 1 },
  title:       { fontSize: 28, fontWeight: "900", letterSpacing: -0.7, marginBottom: 5 },
  sub:         { fontSize: 13, lineHeight: 18, marginBottom: 14, fontWeight: "500" },
  row:         { flexDirection:"row", alignItems:"center", gap: 12, borderRadius: 12, padding: 12, borderWidth: 1 },
  rowDone:     { backgroundColor:"#22C55E08", borderColor:"#22C55E25" },
  rowIcon:     { width: 30, height: 30, borderRadius: 10, alignItems:"center", justifyContent:"center", borderWidth: 1 },
  rowIconDone: { backgroundColor:"#22C55E", borderColor:"#22C55E" },
  rowLabel:    { fontSize: 14, fontWeight: "600", flex: 1 },
  rowLabelDone:{ color:"#22C55E", fontWeight: "700" },
  scoreRow:    { flexDirection:"row", alignItems:"center", justifyContent:"space-between", marginTop: 14, paddingTop: 14, borderTopWidth: 1 },
  scoreLabel:  { fontSize: 11, fontWeight: "700", textTransform:"uppercase", letterSpacing: 0.5 },
  scoreVal:    { fontSize: 18, fontWeight: "900" },
});

// ── Workout Together Card — light Us+ theme ───────────────────────────────────

function WorkoutTogetherCard({
  userName, partnerName, myDone, partnerDone, isRestDay, onStartWorkout,
}: {
  userName: string; partnerName: string; myDone: boolean; partnerDone: boolean;
  isRestDay: boolean; onStartWorkout: () => void;
}) {
  const { colors, darkMode } = useTheme();
  const [sent, setSent] = useState(false);

  function sendEncouragement() {
    haptic("medium");
    setSent(true);
    setTimeout(() => setSent(false), 2500);
  }

  const cardBase = { backgroundColor: colors.card, borderColor: colors.border };

  if (isRestDay) {
    return (
      <View style={[wt.card, cardBase]}>
        <View style={wt.hdr}>
          <Ionicons name="people" size={15} color={colors.primary} />
          <Text style={[wt.hdrTitle, { color: colors.foreground }]}>Recovery Together</Text>
        </View>
        <Text style={[wt.msg, { color: colors.mutedForeground }]}>
          Rest up — you'll both come back stronger. Take care of each other today.
        </Text>
        <View style={wt.avatarRow}>
          <View style={[wt.avA, { backgroundColor: colors.primary + "18", borderColor: colors.primary + "40" }]}>
            <Ionicons name="person" size={14} color={colors.primary} />
          </View>
          <Ionicons name="moon" size={13} color={colors.mutedForeground} style={{ marginHorizontal: 8 }} />
          <View style={[wt.avB, { backgroundColor: colors.accent + "18", borderColor: colors.accent + "40" }]}>
            <Ionicons name="person" size={14} color={colors.accent} />
          </View>
        </View>
      </View>
    );
  }

  if (myDone && partnerDone) {
    return (
      <View style={[wt.card, cardBase]}>
        <View style={wt.hdr}>
          <Ionicons name="trophy" size={15} color="#F59E0B" />
          <Text style={[wt.hdrTitle, { color: "#F59E0B" }]}>Couple Goal Achieved!</Text>
        </View>
        <Text style={[wt.msg, { color: colors.mutedForeground }]}>
          You both crushed today's workout. Couple XP earned.
        </Text>
        <View style={wt.bothRow}>
          <View style={wt.doneChip}>
            <Ionicons name="checkmark-circle" size={13} color="#22C55E" />
            <Text style={wt.doneChipTxt}>{userName}</Text>
          </View>
          <Ionicons name="heart" size={11} color="#EC4899" />
          <View style={wt.doneChip}>
            <Ionicons name="checkmark-circle" size={13} color="#22C55E" />
            <Text style={wt.doneChipTxt}>{partnerName}</Text>
          </View>
        </View>
        <View style={wt.xpRow}>
          <Ionicons name="star" size={12} color="#F59E0B" />
          <Text style={wt.xpEarned}>+100 Couple XP earned</Text>
        </View>
      </View>
    );
  }

  if (partnerDone && !myDone) {
    return (
      <View style={[wt.card, cardBase]}>
        <View style={wt.hdr}>
          <Ionicons name="people" size={15} color={colors.primary} />
          <Text style={[wt.hdrTitle, { color: colors.foreground }]}>Workout Together</Text>
        </View>
        <View style={wt.partnerRow}>
          <View style={[wt.avB, { backgroundColor: "#22C55E18", borderColor: "#22C55E40" }]}>
            <Ionicons name="checkmark" size={14} color="#22C55E" />
          </View>
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={[wt.statusName, { color: colors.foreground }]}>{partnerName} finished their workout</Text>
            <Text style={[wt.statusSub, { color: colors.mutedForeground }]}>Finish together to earn Couple XP</Text>
          </View>
        </View>
        <TouchableOpacity
          style={{ borderRadius: 12, overflow:"hidden" }}
          onPress={onStartWorkout}
          activeOpacity={0.9}
        >
          <LinearGradient colors={[colors.primary, colors.accent]} style={wt.actionBtn} start={{ x:0, y:0 }} end={{ x:1, y:0 }}>
            <Ionicons name="play" size={13} color="#FFF" />
            <Text style={wt.actionTxt}>Start Your Workout</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    );
  }

  if (myDone && !partnerDone) {
    return (
      <View style={[wt.card, cardBase]}>
        <View style={wt.hdr}>
          <Ionicons name="people" size={15} color={colors.primary} />
          <Text style={[wt.hdrTitle, { color: colors.foreground }]}>Workout Together</Text>
        </View>
        <Text style={[wt.msg, { color: colors.mutedForeground }]}>
          You went first! {partnerName} still needs to complete their workout.
        </Text>
        {!sent && !darkMode ? (
          <TouchableOpacity style={{ borderRadius: 12, overflow: "hidden" }} onPress={sendEncouragement} activeOpacity={0.9}>
            <LinearGradient colors={[colors.primary, colors.purple]} style={wt.actionBtn} start={{ x:0, y:0 }} end={{ x:1, y:0 }}>
              <Ionicons name="heart-outline" size={14} color="#FFF" />
              <Text style={wt.actionTxt}>Send Encouragement</Text>
            </LinearGradient>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[wt.outlineBtn, { borderColor: colors.primary + "40", backgroundColor: colors.primary + "08" }, sent && { borderColor:"#22C55E50", backgroundColor:"#22C55E10" }]}
            onPress={sendEncouragement}
            activeOpacity={0.85}
          >
            {sent ? (
              <>
                <Ionicons name="checkmark" size={14} color="#22C55E" />
                <Text style={[wt.outlineTxt, { color:"#22C55E" }]}>Encouragement Sent!</Text>
              </>
            ) : (
              <>
                <Ionicons name="heart-outline" size={14} color={colors.primary} />
                <Text style={[wt.outlineTxt, { color: colors.primary }]}>Send Encouragement</Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </View>
    );
  }

  return (
    <View style={[wt.card, cardBase]}>
      <View style={wt.hdr}>
        <Ionicons name="people" size={15} color={colors.primary} />
        <Text style={[wt.hdrTitle, { color: colors.foreground }]}>Workout Together</Text>
      </View>
      <Text style={[wt.msg, { color: colors.mutedForeground }]}>
        Complete today's workout together to earn Couple XP.
      </Text>
      <View style={wt.goalPair}>
        <View style={wt.goalPerson}>
          <View style={[wt.avA, { backgroundColor: colors.primary + "18", borderColor: colors.primary + "40" }]}>
            <Ionicons name="person" size={14} color={colors.primary} />
          </View>
          <Text style={[wt.goalName, { color: colors.mutedForeground }]}>{userName}</Text>
          <Ionicons name="ellipse-outline" size={16} color={colors.border} />
        </View>
        <View style={{ alignItems:"center", gap: 3 }}>
          <View style={{ width: 24, height: 1, backgroundColor: colors.border }} />
          <Ionicons name="heart" size={10} color={colors.primary + "60"} />
          <View style={{ width: 24, height: 1, backgroundColor: colors.border }} />
        </View>
        <View style={wt.goalPerson}>
          <View style={[wt.avB, { backgroundColor: colors.accent + "18", borderColor: colors.accent + "40" }]}>
            <Ionicons name="person" size={14} color={colors.accent} />
          </View>
          <Text style={[wt.goalName, { color: colors.mutedForeground }]}>{partnerName}</Text>
          <Ionicons name="ellipse-outline" size={16} color={colors.border} />
        </View>
      </View>
      <View style={wt.xpRow}>
        <Ionicons name="star" size={11} color="#F59E0B60" />
        <Text style={[wt.xpAvailable, { color: colors.mutedForeground }]}>+100 Couple XP available today</Text>
      </View>
    </View>
  );
}

const wt = StyleSheet.create({
  card:       { marginHorizontal: 20, borderRadius: 22, padding: 20, borderWidth: 1, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 2 },
  hdr:        { flexDirection:"row", alignItems:"center", gap: 7, marginBottom: 10 },
  hdrTitle:   { fontSize: 13, fontWeight: "800", letterSpacing: -0.2 },
  msg:        { fontSize: 13, lineHeight: 19, marginBottom: 14 },
  avatarRow:  { flexDirection:"row", alignItems:"center" },
  avA:        { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, alignItems:"center", justifyContent:"center" },
  avB:        { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, alignItems:"center", justifyContent:"center" },
  bothRow:    { flexDirection:"row", alignItems:"center", gap: 10, marginBottom: 10 },
  doneChip:   { flexDirection:"row", alignItems:"center", gap: 5, backgroundColor:"#22C55E14", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor:"#22C55E30" },
  doneChipTxt:{ fontSize: 12, fontWeight: "700", color:"#22C55E" },
  xpRow:      { flexDirection:"row", alignItems:"center", gap: 5 },
  xpEarned:   { fontSize: 12, fontWeight: "700", color:"#F59E0B" },
  xpAvailable:{ fontSize: 12, fontWeight: "600" },
  partnerRow: { flexDirection:"row", alignItems:"center", marginBottom: 14 },
  statusName: { fontSize: 14, fontWeight: "700" },
  statusSub:  { fontSize: 12, marginTop: 2 },
  goalPair:   { flexDirection:"row", alignItems:"center", justifyContent:"center", gap: 18, marginBottom: 14 },
  goalPerson: { alignItems:"center", gap: 6 },
  goalName:   { fontSize: 11, fontWeight: "700" },
  actionBtn:  { paddingVertical: 13, alignItems:"center", flexDirection:"row", justifyContent:"center", gap: 8 },
  actionTxt:  { fontSize: 14, fontWeight: "800", color:"#FFF" },
  outlineBtn: { flexDirection:"row", alignItems:"center", justifyContent:"center", gap: 8, borderRadius: 12, paddingVertical: 13, borderWidth: 1.5 },
  outlineTxt: { fontSize: 13, fontWeight: "700" },
});

// ── Week Timeline — light Us+ theme ──────────────────────────────────────────

function WeekTimeline({
  plan, completedDates, todayIdx, weekISOs,
}: {
  plan: WorkoutDay[]; completedDates: Record<string, boolean>;
  todayIdx: number; weekISOs: string[];
}) {
  const { colors, darkMode } = useTheme();

  // Dark Mode keeps its exact original palette. Light Mode: green=completed,
  // pink→purple gradient=today, light neutral=upcoming, subtle neutral=recovery,
  // and "missed" folds into the same neutral treatment as upcoming (no extra
  // reddish accent) — per "do not introduce additional colors."
  const legendItems = darkMode ? [
    { color:"#22C55E",   label:"Done"     },
    { color:"#6C63FF",   label:"Today"    },
    { color:"#C4B5FD",   label:"Recovery", opacity: 0.5 },
    { color:colors.surface, label:"Upcoming", border: colors.border },
  ] : [
    { color:"#22C55E",          label:"Done"     },
    { color: colors.primary,    label:"Today"    }, // rendered as a gradient dot below
    { color: colors.mutedForeground, label:"Recovery", opacity: 0.3 },
    { color:colors.surface,     label:"Upcoming", border: colors.border },
  ];

  return (
    <View style={[wk.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[wk.title, { color: colors.foreground }]}>This Week</Text>
      <View style={wk.row}>
        {plan.map((day, i) => {
          const isDone   = !day.isRest && !!completedDates[weekISOs[i]];
          const isToday  = i === todayIdx;
          const isMissed = i < todayIdx && !day.isRest && !completedDates[weekISOs[i]];
          const isTodayGradient = isToday && !day.isRest && !darkMode;

          let bg          = colors.surface;
          let borderColor = colors.border;
          if (isDone) { bg = "#22C55E"; borderColor = "#22C55E"; }
          else if (isToday && !day.isRest && darkMode) { bg = "#6C63FF"; borderColor = "#6C63FF"; }
          else if (isToday && day.isRest) { borderColor = darkMode ? "#8B5CF660" : colors.primary + "50"; }
          else if (isMissed && darkMode)  { bg = "#FEF2F2"; borderColor = "#FECACA"; }

          return (
            <View key={i} style={wk.col}>
              {isTodayGradient ? (
                <LinearGradient colors={[colors.primary, colors.purple]} style={wk.dot} start={{ x:0, y:0 }} end={{ x:1, y:1 }}>
                  <View style={wk.todayDot} />
                </LinearGradient>
              ) : (
                <View style={[wk.dot, { backgroundColor: bg, borderColor }]}>
                  {isDone   && <Ionicons name="checkmark" size={14} color="#FFF" />}
                  {isToday && !day.isRest && darkMode && <View style={wk.todayDot} />}
                  {day.isRest && <Ionicons name="moon" size={11} color={isToday ? (darkMode ? "#8B5CF6" : colors.primary) : colors.mutedForeground} />}
                  {isMissed && <Ionicons name="close" size={11} color={darkMode ? "#FECACA" : colors.mutedForeground} />}
                </View>
              )}
              <Text style={[
                wk.dayLbl,
                { color: colors.mutedForeground },
                isToday && { color: darkMode ? "#6C63FF" : colors.primary, fontWeight:"800" },
                isDone  && { color:"#22C55E70" },
              ]}>
                {DAY_LABELS[i]}
              </Text>
            </View>
          );
        })}
      </View>

      <View style={[wk.legend, { borderTopColor: colors.border }]}>
        {legendItems.map(item => (
          <View key={item.label} style={wk.legendItem}>
            {item.label === "Today" && !darkMode ? (
              <LinearGradient colors={[colors.primary, colors.purple]} style={wk.legendDot} start={{ x:0, y:0 }} end={{ x:1, y:0 }} />
            ) : (
              <View style={[
                wk.legendDot,
                { backgroundColor: item.color, opacity: (item as any).opacity ?? 1, borderWidth: item.border ? 1 : 0, borderColor: item.border ?? "transparent" },
              ]} />
            )}
            <Text style={[wk.legendTxt, { color: colors.mutedForeground }]}>{item.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const wk = StyleSheet.create({
  card:       { marginHorizontal: 20, borderRadius: 22, padding: 20, borderWidth: 1, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 2 },
  title:      { fontSize: 13, fontWeight: "800", letterSpacing: -0.2, marginBottom: 14 },
  row:        { flexDirection:"row", justifyContent:"space-between" },
  col:        { alignItems:"center", gap: 6 },
  dot:        { width: 38, height: 38, borderRadius: 19, borderWidth: 1.5, alignItems:"center", justifyContent:"center" },
  todayDot:   { width: 10, height: 10, borderRadius: 5, backgroundColor:"#FFF" },
  dayLbl:     { fontSize: 10, fontWeight: "500" },
  legend:     { flexDirection:"row", gap: 14, marginTop: 14, paddingTop: 12, borderTopWidth: 1, flexWrap:"wrap" },
  legendItem: { flexDirection:"row", alignItems:"center", gap: 5 },
  legendDot:  { width: 8, height: 8, borderRadius: 4 },
  legendTxt:  { fontSize: 10, fontWeight: "600" },
});

// ── Coming Up Section — light Us+ theme ──────────────────────────────────────

function ComingUpSection({ plan, todayIdx }: { plan: WorkoutDay[]; todayIdx: number }) {
  const { colors, darkMode } = useTheme();
  const upcoming = plan
    .map((day, i) => ({ day, i }))
    .filter(({ i }) => i > todayIdx)
    .slice(0, 3);

  if (upcoming.length === 0) return null;

  return (
    <View style={{ marginHorizontal: 20 }}>
      <Text style={[cu.sectionTitle, { color: colors.foreground }]}>Coming Up</Text>
      <View style={{ gap: 8, marginTop: 10 }}>
        {upcoming.map(({ day, i }) => {
          const diff     = i - todayIdx;
          const dayStr   = diff === 1 ? "Tomorrow" : DAY_LABELS[i % 7];
          const [g1]     = workoutGradient(day.name);
          const muscles  = muscleGroups(day.name);

          if (day.isRest) {
            return (
              <View key={i} style={[cu.restRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={[cu.moonBubble, darkMode
                  ? { backgroundColor: "#8B5CF620", borderColor: "#8B5CF640" }
                  : { backgroundColor: colors.surface, borderColor: colors.border },
                ]}>
                  <Ionicons name="moon" size={16} color={darkMode ? "#8B5CF6" : colors.mutedForeground} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[cu.restDay, { color: colors.mutedForeground }]}>{dayStr}</Text>
                  <Text style={[cu.restName, { color: colors.foreground }]}>Recovery Day</Text>
                </View>
              </View>
            );
          }

          // Light Mode: no per-workout-type accent color — same neutral white
          // row treatment as everything else, per "reduce accent colors."
          if (!darkMode) {
            return (
              <View key={i} style={[cu.workoutRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={{ flex: 1, paddingLeft: 4 }}>
                  <View style={{ flexDirection:"row", alignItems:"center", justifyContent:"space-between" }}>
                    <Text style={[cu.dayStr, { color: colors.mutedForeground }]}>{dayStr}</Text>
                    <Text style={[cu.timeStr, { color: colors.mutedForeground }]}>{estMinutes(day.exercises.length)}</Text>
                  </View>
                  <Text style={[cu.workoutName, { color: colors.foreground }]}>{day.name}</Text>
                  {!!muscles && <Text style={[cu.muscleStr, { color: colors.mutedForeground }]}>{muscles}</Text>}
                  <Text style={[cu.exerciseStr, { color: colors.mutedForeground }]}>{day.exercises.length} exercises</Text>
                </View>
              </View>
            );
          }

          return (
            <LinearGradient
              key={i}
              colors={[g1 + "18", colors.card]}
              style={[cu.workoutRow, { borderColor: colors.border }]}
              start={{ x:0, y:0 }} end={{ x:1, y:0 }}
            >
              <View style={[cu.accentBar, { backgroundColor: g1 }]} />
              <View style={{ flex: 1, paddingLeft: 4 }}>
                <View style={{ flexDirection:"row", alignItems:"center", justifyContent:"space-between" }}>
                  <Text style={[cu.dayStr, { color: colors.mutedForeground }]}>{dayStr}</Text>
                  <Text style={[cu.timeStr, { color: colors.mutedForeground }]}>{estMinutes(day.exercises.length)}</Text>
                </View>
                <Text style={[cu.workoutName, { color: colors.foreground }]}>{day.name}</Text>
                {!!muscles && <Text style={[cu.muscleStr, { color: colors.mutedForeground }]}>{muscles}</Text>}
                <Text style={[cu.exerciseStr, { color: colors.mutedForeground }]}>{day.exercises.length} exercises</Text>
              </View>
            </LinearGradient>
          );
        })}
      </View>
    </View>
  );
}

const cu = StyleSheet.create({
  sectionTitle:{ fontSize: 13, fontWeight: "800", letterSpacing: -0.2, marginBottom: 2 },
  restRow:     { flexDirection:"row", alignItems:"center", gap: 14, borderRadius: 16, padding: 14, borderWidth: 1 },
  moonBubble:  { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems:"center", justifyContent:"center" },
  restDay:     { fontSize: 11, fontWeight: "700", textTransform:"uppercase", letterSpacing: 0.5 },
  restName:    { fontSize: 13, fontWeight: "700", marginTop: 2 },
  workoutRow:  { borderRadius: 16, padding: 14, borderWidth: 1, flexDirection:"row", overflow:"hidden" },
  accentBar:   { width: 3, borderRadius: 2, marginRight: 12 },
  dayStr:      { fontSize: 11, fontWeight: "700", textTransform:"uppercase", letterSpacing: 0.5 },
  timeStr:     { fontSize: 11, fontWeight: "600" },
  workoutName: { fontSize: 15, fontWeight: "800", marginTop: 2, letterSpacing: -0.3 },
  muscleStr:   { fontSize: 12, marginTop: 2 },
  exerciseStr: { fontSize: 11, marginTop: 4 },
});

// ── Setup Prompt — intentionally dark hero card ───────────────────────────────

function SetupPrompt({ onPress, mode }: { onPress: () => void; mode: string }) {
  return (
    <View style={{ alignItems:"center", paddingHorizontal: 28, paddingTop: 40, paddingBottom: 12 }}>
      <LinearGradient colors={["#1E1A3A","#0F0F1A"]} style={[sp.card, { shadowColor: "#000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.2, shadowRadius: 20, elevation: 10 }]}>
        <View style={sp.iconWrap}>
          <LinearGradient colors={["#7C3AED","#4F46E5"]} style={sp.iconGrad}>
            <Ionicons name="barbell" size={32} color="#FFF" />
          </LinearGradient>
        </View>
        <Text style={sp.title}>Your fitness journey{"\n"}starts here</Text>
        <Text style={sp.sub}>
          Answer a few quick questions and we'll build a personalized workout plan{mode === "paired" ? " for both of you" : " for you"}.
        </Text>
        <TouchableOpacity
          style={{ borderRadius: 16, overflow:"hidden", width:"100%" }}
          onPress={onPress}
          activeOpacity={0.9}
        >
          <LinearGradient colors={["#7C3AED","#4F46E5"]} style={sp.btn}>
            <Text style={sp.btnText}>Build My Plan</Text>
          </LinearGradient>
        </TouchableOpacity>
      </LinearGradient>
    </View>
  );
}

const sp = StyleSheet.create({
  card:    { width:"100%", borderRadius: 28, padding: 32, alignItems:"center", gap: 12, borderWidth: 1.5, borderColor:"#2D2756" },
  iconWrap:{ marginBottom: 6 },
  iconGrad:{ width: 72, height: 72, borderRadius: 22, alignItems:"center", justifyContent:"center" },
  title:   { fontSize: 24, fontWeight: "900", color:"#FFF", textAlign:"center", letterSpacing: -0.5, lineHeight: 30 },
  sub:     { fontSize: 14, color:"rgba(255,255,255,0.45)", textAlign:"center", lineHeight: 20, marginBottom: 6 },
  btn:     { paddingVertical: 17, alignItems:"center" },
  btnText: { fontSize: 16, fontWeight: "800", color:"#FFF" },
});

// ── Fitness Features — the single source of truth for every fitness feature.
// Walking Challenge is real (ported from Grow Together); everything else is
// a disabled Coming Soon placeholder until built. Add future items here. ────

const COMING_SOON_FITNESS_FEATURES: { label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { label: "Meal Planning", icon: "restaurant-outline" },
  { label: "Hydration",     icon: "water-outline" },
  { label: "Weight Goal",   icon: "speedometer-outline" },
];

function FitnessFeaturesSection({ colors, activeWalkChallenge, onPressWalk }: {
  colors: FullThemeColors;
  activeWalkChallenge: Challenge | undefined;
  onPressWalk: () => void;
}) {
  return (
    <View style={{ marginHorizontal: 20 }}>
      <Text style={[ff.sectionLabel, { color: colors.mutedForeground }]}>FITNESS FEATURES</Text>
      <View style={{ gap: 8, marginTop: 10 }}>
        <Pressable onPress={onPressWalk} style={[ff.row, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
          <View style={[ff.iconTile, { backgroundColor: "#22C55E16" }]}>
            <Ionicons name="walk-outline" size={22} color="#22C55E" />
          </View>
          <Text style={[ff.rowLabel, { flex: 1, color: colors.foreground }]}>Walking Challenge</Text>
          {activeWalkChallenge ? (
            <View style={[ff.activeBadge, { backgroundColor: "#22C55E18", borderColor: "#22C55E40" }]}>
              <Ionicons name="checkmark-circle" size={13} color="#22C55E" />
              <Text style={ff.activeBadgeText}>Active</Text>
            </View>
          ) : (
            <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
          )}
        </Pressable>

        <Text style={[ff.sectionLabel, { color: colors.mutedForeground, marginTop: 12 }]}>COMING SOON</Text>
        {COMING_SOON_FITNESS_FEATURES.map(item => (
          <View key={item.label} style={[ff.row, { backgroundColor: colors.card, borderColor: colors.border + "30", opacity: 0.55 }]}>
            <View style={[ff.iconTile, { backgroundColor: colors.mutedForeground + "12" }]}>
              <Ionicons name={item.icon} size={22} color={colors.mutedForeground} />
            </View>
            <Text style={[ff.rowLabel, { flex: 1, color: colors.foreground }]}>{item.label}</Text>
            <View style={[ff.comingSoonPill, { backgroundColor: colors.mutedForeground + "18" }]}>
              <Text style={[ff.comingSoonText, { color: colors.mutedForeground }]}>Coming Soon</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const ff = StyleSheet.create({
  sectionLabel:    { fontSize: 11, fontWeight: "800", letterSpacing: 0.8, textTransform: "uppercase" },
  row:             { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, padding: 14, borderWidth: 1 },
  iconTile:        { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  rowLabel:        { fontSize: 15, fontWeight: "700" },
  activeBadge:     { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, borderWidth: 1 },
  activeBadgeText: { fontSize: 11, fontWeight: "800", color: "#22C55E" },
  comingSoonPill:  { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  comingSoonText:  { fontSize: 10.5, fontWeight: "800" },
});

// Generic "Log Together" amount entry for the Walking Challenge — ported
// from app/(tabs)/index.tsx's journeyLogStyles + log modal, simplified since
// Walking Challenge always uses the numeric +1/+3/+5/+10 picker.
const walkLogStyles = StyleSheet.create({
  overlay:      { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" },
  sheet:        { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, gap: 14 },
  handle:       { width: 40, height: 4, borderRadius: 2, alignSelf: "center" },
  title:        { fontSize: 18, fontWeight: "800", textAlign: "center" },
  optionRow:    { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1.5, borderRadius: 16, padding: 16 },
  startBtn:     { paddingVertical: 16, alignItems: "center", justifyContent: "center" },
  startBtnText: { fontSize: 15, fontWeight: "800", color: "#fff" },
});

// ── Main Screen ───────────────────────────────────────────────────────────────

export default function FitnessScreen() {
  const {
    profile, plan, todayWorkout, completedDates,
    partnerTodayDone, fitnessStreak, totalCompleted, coupleXP, loaded,
  } = useFitness();
  const { user, partner, mode } = useUser();
  const { colors }              = useTheme();
  const [setupVisible, setSetupVisible] = useState(false);
  const insets = useSafeAreaInsets();

  const todayIdx    = todayDayIndex();
  const todayKey    = todayISO();
  const weekISOs    = getWeekISOs(todayIdx);
  const myDoneToday = !!completedDates[todayKey];
  const partnerName = partner?.name ?? "Partner";
  const userName    = user?.name ?? "You";

  const weekWorkouts = plan.filter(d => !d.isRest).length;
  const weekDone     = weekISOs.filter((iso, i) => !plan[i]?.isRest && !!completedDates[iso]).length;

  // ── Focus Mode transition ───────────────────────────────────────────────────
  const [overlayActive, setOverlayActive] = useState(false);
  const overlayOp = useRef(new Animated.Value(0)).current;

  useFocusEffect(useCallback(() => {
    overlayOp.setValue(0);
    setOverlayActive(false);
  }, []));

  const handleStartWorkout = useCallback(() => {
    haptic("medium");
    setOverlayActive(true);
    Animated.timing(overlayOp, {
      toValue: 1,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      router.push("/workout-session" as any);
    });
  }, [overlayOp]);

  // ── Fitness Features: Walking Challenge — ported from
  // app/grow-together-category.tsx's openOption/findActiveFor/
  // startEveningWalk pattern, hardcoded to the single "walk" option ─────────
  const { activeChallenges, addChallenge, logGrowTogether } = useChallenges();
  const { goals } = useGoals();
  const { recordActivity } = useStreak();
  const activeWalkChallenge = activeChallenges.find(c => c.mode === "grow_together" && c.growActivity === "walk");
  const legacyWalkGoal      = goals.find(g => g.type === "walk"); // pre-Challenge-system fallback

  const [walkSetupVisible, setWalkSetupVisible] = useState(false);
  const [showWalkDash,     setShowWalkDash]     = useState(false);
  const [logAmount,        setLogAmount]        = useState(1);
  const [logChallengeId,   setLogChallengeId]   = useState<string | null>(null);

  const openWalkingChallenge = () => {
    if (activeWalkChallenge) { setShowWalkDash(true); return; }
    if (legacyWalkGoal) { router.push(`/goal-details?goalId=${legacyWalkGoal.id}` as any); return; }
    setWalkSetupVisible(true);
  };

  const startEveningWalk = async (frequency: WalkFrequency, length: WalkLength, conversationPrompts: boolean) => {
    const newId = await addChallenge({
      title: "Walking Challenge", category: "Fitness", mode: "grow_together",
      reward: "", consequence: "", revealMode: "mystery", total: 30,
      verification: "self_confirmed" as const, dueDate: null,
      growActivity: "walk" as const, walkFrequency: frequency, walkLength: length, walkConversationPrompts: conversationPrompts,
    });
    recordActivity();
    if (newId && mode === "paired" && partner?.inviteCode) {
      sendConnectionPush(partner.inviteCode, `🚶 ${userName} started a Walking Challenge!`,
        `${length} min walks together — it's already begun 🚶`,
        { type: "challenge_invite", challengeId: newId }).catch(() => {});
    }
  };

  const handleLogWalk = async () => {
    if (!logChallengeId) return;
    await logGrowTogether(logChallengeId, logAmount);
    setLogChallengeId(null);
  };

  if (!loaded) {
    return (
      <SafeAreaView edges={["top"]} style={[s.screen, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} style={{ marginTop: 80 }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={["top"]} style={[s.screen, { backgroundColor: colors.background }]}>
      {/* Nav */}
      <View style={s.nav}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="arrow-back" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[s.navTitle, { color: colors.foreground }]}>Fitness</Text>
        {profile
          ? <Pressable onPress={() => setSetupVisible(true)} hitSlop={12}>
              <Ionicons name="settings-outline" size={20} color={colors.mutedForeground} />
            </Pressable>
          : <View style={{ width: 20 }} />
        }
      </View>

      <ScrollView
        style={s.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[s.scroll, { paddingBottom: insets.bottom + 48 }]}
      >
        {!profile ? (
          <SetupPrompt onPress={() => setSetupVisible(true)} mode={mode} />
        ) : (
          <>
            <ProgressCard
              userName={userName}
              partnerName={partnerName}
              mode={mode}
              fitnessStreak={fitnessStreak}
              coupleXP={coupleXP}
              totalCompleted={totalCompleted}
              weekDone={weekDone}
              weekWorkouts={weekWorkouts}
            />

            {todayWorkout && !todayWorkout.isRest ? (
              <WorkoutHeroCard
                workout={todayWorkout}
                isDone={myDoneToday}
                experience={profile.experience}
                onStart={handleStartWorkout}
              />
            ) : (
              <RecoveryDayCard />
            )}

            {mode === "paired" && (
              <WorkoutTogetherCard
                userName={userName}
                partnerName={partnerName}
                myDone={myDoneToday}
                partnerDone={!!partnerTodayDone}
                isRestDay={!todayWorkout || todayWorkout.isRest}
                onStartWorkout={handleStartWorkout}
              />
            )}

            <WeekTimeline
              plan={plan}
              completedDates={completedDates}
              todayIdx={todayIdx}
              weekISOs={weekISOs}
            />

            <ComingUpSection plan={plan} todayIdx={todayIdx} />

            <View style={s.actionsRow}>
              <Pressable
                style={[s.actionBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
                onPress={() => setSetupVisible(true)}
              >
                <Ionicons name="options-outline" size={15} color={colors.mutedForeground} />
                <Text style={[s.actionTxt, { color: colors.mutedForeground }]}>Edit Program</Text>
              </Pressable>
              <Pressable
                style={[s.actionBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
                onPress={() => {}}
              >
                <Ionicons name="time-outline" size={15} color={colors.mutedForeground} />
                <Text style={[s.actionTxt, { color: colors.mutedForeground }]}>Workout History</Text>
              </Pressable>
            </View>
          </>
        )}

        <FitnessFeaturesSection
          colors={colors}
          activeWalkChallenge={activeWalkChallenge}
          onPressWalk={openWalkingChallenge}
        />
      </ScrollView>

      {/* Focus Mode transition overlay — fades in dark before entering workout */}
      {overlayActive && (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: "#0F0F1A", opacity: overlayOp }]}
        />
      )}

      <FitnessSetupModal
        visible={setupVisible}
        onClose={() => setSetupVisible(false)}
        onFinished={() => { setSetupVisible(false); router.push("/workout-session" as any); }}
      />

      {/* ── Walking Challenge — setup, dashboard, and log-progress flow ──── */}
      <EveningWalkSetup
        visible={walkSetupVisible}
        colors={colors}
        onClose={() => setWalkSetupVisible(false)}
        onComplete={async (frequency, length, conversationPrompts) => {
          await startEveningWalk(frequency, length, conversationPrompts);
        }}
      />

      <GrowTogetherDashboard
        visible={showWalkDash}
        challenge={activeWalkChallenge ?? null}
        colors={colors}
        onClose={() => setShowWalkDash(false)}
        onLog={() => {
          setShowWalkDash(false);
          if (activeWalkChallenge) { setLogAmount(1); setLogChallengeId(activeWalkChallenge.id); }
        }}
        onMenu={() => setShowWalkDash(false)}
      />

      <Modal visible={!!logChallengeId} animationType="slide" transparent onRequestClose={() => setLogChallengeId(null)}>
        <Pressable style={walkLogStyles.overlay} onPress={() => setLogChallengeId(null)}>
          <Pressable style={[walkLogStyles.sheet, { backgroundColor: colors.background }]} onPress={e => e.stopPropagation()}>
            <View style={[walkLogStyles.handle, { backgroundColor: colors.border + "80" }]} />
            <Text style={[walkLogStyles.title, { color: colors.foreground }]}>Log Progress</Text>
            <Text style={{ fontSize: 13, color: colors.mutedForeground, textAlign: "center" }}>Walking Challenge</Text>

            <View style={{ flexDirection: "row", gap: 10 }}>
              {[1, 3, 5, 10].map(n => (
                <Pressable
                  key={n}
                  style={[walkLogStyles.optionRow, { flex: 1, justifyContent: "center", backgroundColor: logAmount === n ? colors.primary + "18" : colors.card, borderColor: logAmount === n ? colors.primary : colors.border + "40" }]}
                  onPress={() => setLogAmount(n)}
                >
                  <Text style={{ fontSize: 16, fontWeight: "800", color: logAmount === n ? colors.primary : colors.mutedForeground }}>+{n}</Text>
                </Pressable>
              ))}
            </View>

            <Pressable style={{ borderRadius: 16, overflow: "hidden" }} onPress={handleLogWalk}>
              <LinearGradient colors={[colors.primary, colors.purple]} style={walkLogStyles.startBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Text style={walkLogStyles.startBtnText}>Save</Text>
              </LinearGradient>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen:     { flex: 1 },
  nav:        { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 10, paddingBottom: 14 },
  navTitle:   { fontSize: 17, fontWeight: "700" },
  scrollView: { flex: 1 },
  scroll:     { paddingTop: 10, gap: 20 },
  actionsRow: { marginHorizontal: 20, flexDirection: "row", gap: 10 },
  actionBtn:  { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, borderRadius: 14, paddingVertical: 14, borderWidth: 1 },
  actionTxt:  { fontSize: 13, fontWeight: "600" },
});
