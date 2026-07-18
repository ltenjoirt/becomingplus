import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, Pressable, StyleSheet, Animated, Easing, Modal } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useTheme } from "../context/ThemeContext";
import { useStreak, todayStr } from "../context/StreakContext";
import { AnimatedStreakFlame } from "./AnimatedStreakFlame";
import { AnimatedStreakTrophy } from "./AnimatedStreakTrophy";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const CIRCLE = 22;

// Milestone thresholds worth a small celebration — no permanent card for
// these anywhere, just a one-time modal the moment each is crossed. Every
// milestone shares the same premium animated trophy (never a swapped-out
// static icon per tier) so the celebration always feels like the same
// polished Us+ moment, just with a different number.
const STREAK_MILESTONES: { days: number; label: string }[] = [
  { days: 3,   label: "3 Day Milestone!" },
  { days: 7,   label: "7 Day Milestone!" },
  { days: 15,  label: "15 Day Milestone!" },
  { days: 30,  label: "30 Day Milestone!" },
  { days: 60,  label: "60 Day Milestone!" },
  { days: 90,  label: "90 Day Milestone!" },
  { days: 100, label: "100 Day Milestone!" },
  { days: 180, label: "180 Day Milestone!" },
  { days: 365, label: "365 Day Milestone!" },
];

// ── Date helpers ──────────────────────────────────────────────────────────────

function toDateKey(d: Date): string {
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}

/** Monday-first dates for the current calendar week, as "YYYY-MM-DD". */
function getWeekDates(): string[] {
  const now = new Date();
  const day = now.getDay(); // 0=Sun..6=Sat
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + mondayOffset);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return toDateKey(d);
  });
}

type DayState = "completed" | "today-done" | "today-pending" | "future" | "missed";

// ── Tiny, local confetti burst — NOT the full-screen ConfettiOverlay used for
// big celebrations elsewhere. This is deliberately small/subtle: a handful of
// dots puffing a few px out from today's circle and fading within ~700ms. ──
function MiniConfettiBurst({ trigger, colors }: { trigger: number; colors: readonly [string, string] }) {
  const particles = useRef(
    Array.from({ length: 8 }, (_, i) => ({
      tx: new Animated.Value(0),
      ty: new Animated.Value(0),
      opacity: new Animated.Value(0),
      scale: new Animated.Value(0.5),
      angle: (Math.PI * 2 * i) / 8 + Math.random() * 0.4,
      color: colors[i % 2],
    }))
  ).current;

  useEffect(() => {
    if (trigger === 0) return;
    particles.forEach(p => {
      const dist = 16 + Math.random() * 14;
      p.tx.setValue(0); p.ty.setValue(0); p.opacity.setValue(0); p.scale.setValue(0.5);
      Animated.parallel([
        Animated.timing(p.tx, { toValue: Math.cos(p.angle) * dist, duration: 600, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(p.ty, { toValue: Math.sin(p.angle) * dist - 6, duration: 600, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(p.scale, { toValue: 1, duration: 200, useNativeDriver: true }),
        Animated.sequence([
          Animated.timing(p.opacity, { toValue: 1, duration: 120, useNativeDriver: true }),
          Animated.timing(p.opacity, { toValue: 0, duration: 380, delay: 100, useNativeDriver: true }),
        ]),
      ]).start();
    });
  }, [trigger]);

  return (
    <View pointerEvents="none" style={{ position: "absolute", top: "50%", left: "50%", width: 0, height: 0 }}>
      {particles.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: "absolute", width: 4, height: 4, borderRadius: 2, backgroundColor: p.color,
            opacity: p.opacity,
            transform: [{ translateX: p.tx }, { translateY: p.ty }, { scale: p.scale }],
          }}
        />
      ))}
    </View>
  );
}

// ── Milestone celebration ────────────────────────────────────────────────────
// A small, self-dismissing modal — not a permanent card anywhere. Fires once
// the moment a milestone threshold is actually crossed: the same premium
// animated Us+ trophy used for "Longest Streak" plays its full celebrate
// sequence (bounce, shine sweep, confetti burst, haptic) rather than a
// static icon swapped in per tier.
function MilestoneCelebration({ milestone, visible, onDismiss }: {
  milestone: { label: string } | null;
  visible: boolean;
  onDismiss: () => void;
}) {
  const { colors } = useTheme();
  const scale   = useRef(new Animated.Value(0.7)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    scale.setValue(0.7); opacity.setValue(0);

    Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 7, tension: 120, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 220, useNativeDriver: true }),
    ]).start();

    const t = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 260, useNativeDriver: true }).start(onDismiss);
    }, 2400);
    return () => clearTimeout(t);
  }, [visible]);

  if (!visible || !milestone) return null;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onDismiss}>
      <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.35)", alignItems: "center", justifyContent: "center" }} onPress={onDismiss}>
        <Animated.View style={{
          opacity, transform: [{ scale }],
          backgroundColor: colors.card, borderRadius: 28, paddingVertical: 28, paddingHorizontal: 40,
          alignItems: "center", gap: 10,
          shadowColor: "#000", shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.18, shadowRadius: 30, elevation: 10,
        }}>
          <AnimatedStreakTrophy size={72} celebrate={visible} />
          <Text style={{ fontSize: 17, fontWeight: "800", color: colors.foreground, textAlign: "center" }}>{milestone.label}</Text>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

// ── Day circle ────────────────────────────────────────────────────────────────

function DayCircle({ state, gradient, colors, animate }: {
  state: DayState;
  gradient: readonly [string, string];
  colors: { card: string; border: string; mutedForeground: string };
  animate?: boolean;
}) {
  const fillAnim = useRef(new Animated.Value(state === "today-done" || state === "completed" ? 1 : 0)).current;
  const checkAnim = useRef(new Animated.Value(state === "today-done" || state === "completed" ? 1 : 0)).current;

  useEffect(() => {
    if (!animate) return;
    Animated.timing(fillAnim, { toValue: 1, duration: 380, easing: Easing.out(Easing.ease), useNativeDriver: true }).start(() => {
      Animated.timing(checkAnim, { toValue: 1, duration: 220, useNativeDriver: true }).start();
    });
  }, [animate]);

  if (state === "future") {
    return <View style={[s.circle, { borderWidth: 1.5, borderColor: colors.border }]} />;
  }
  if (state === "missed") {
    return <View style={[s.circle, { backgroundColor: colors.mutedForeground + "1F" }]} />;
  }
  if (state === "today-pending") {
    // White circle with a pink/purple gradient outline — a solid gradient
    // disc with a slightly-smaller white disc inset on top, leaving a thin
    // gradient ring visible around the edge (RN has no native gradient
    // border, so this two-layer composite is the standard way to fake one).
    return (
      <View style={s.circle}>
        <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.circleGradient} />
        <View style={{
          position: "absolute", width: CIRCLE - 3, height: CIRCLE - 3, borderRadius: (CIRCLE - 3) / 2,
          backgroundColor: colors.card,
        }} />
      </View>
    );
  }

  // "completed" and "today-done" — solid gradient fill, today additionally
  // gets a white checkmark. When `animate` is set, both are eased in rather
  // than appearing instantly (the "just completed" transition).
  return (
    <View style={s.circle}>
      <Animated.View style={{ position: "absolute", width: CIRCLE, height: CIRCLE, opacity: fillAnim, transform: [{ scale: fillAnim.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }}>
        <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.circleGradient}>
          <Animated.View style={{ opacity: checkAnim }}>
            <Ionicons name="checkmark" size={13} color="#fff" />
          </Animated.View>
        </LinearGradient>
      </Animated.View>
    </View>
  );
}

// ── Main card ─────────────────────────────────────────────────────────────────

export default function RelationshipStreakCard({ onPress }: { onPress: () => void }) {
  const { colors } = useTheme();
  const { streak } = useStreak();
  const gradient = [colors.accent, colors.purple] as const;

  const today = todayStr();
  const weekDates = useMemo(() => getWeekDates(), [today]);
  const todayIndex = weekDates.indexOf(today);

  const dayStates: DayState[] = useMemo(() => weekDates.map(d => {
    const done = streak.history?.includes(d) ?? false;
    if (d === today) return done ? "today-done" : "today-pending";
    if (d > today) return "future";
    return done ? "completed" : "missed";
  }), [weekDates, streak.history, today]);

  // ── "Just completed today" detection — fires the fill/checkmark
  // animation, haptic, and confetti only on the pending -> done transition,
  // never on first mount if today was already completed earlier in the
  // session (that renders in its final state immediately, no animation). ──
  const prevTodayDoneRef = useRef<boolean | null>(null);
  const [justCompleted, setJustCompleted] = useState(false);
  const [confettiTrigger, setConfettiTrigger] = useState(0);
  const countScale = useRef(new Animated.Value(1)).current;

  // ── Milestone celebration — fires automatically the moment `streak.personal`
  // lands exactly on one of the thresholds, on the same completion
  // transition as the confetti/haptic above (never on ordinary re-renders,
  // never retroactively for milestones already passed before this mount). ──
  const [activeMilestone, setActiveMilestone] = useState<typeof STREAK_MILESTONES[number] | null>(null);
  const [milestoneVisible, setMilestoneVisible] = useState(false);

  useEffect(() => {
    const isDone = dayStates[todayIndex] === "today-done";
    if (prevTodayDoneRef.current === null) {
      prevTodayDoneRef.current = isDone;
      return;
    }
    if (!prevTodayDoneRef.current && isDone) {
      setJustCompleted(true);
      setConfettiTrigger(n => n + 1);
      try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } catch {}
      Animated.sequence([
        Animated.timing(countScale, { toValue: 1.18, duration: 160, easing: Easing.out(Easing.ease), useNativeDriver: true }),
        Animated.spring(countScale, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true }),
      ]).start();

      const milestone = STREAK_MILESTONES.find(m => m.days === streak.personal);
      if (milestone) {
        setActiveMilestone(milestone);
        setMilestoneVisible(true);
      }
    }
    prevTodayDoneRef.current = isDone;
  }, [dayStates, todayIndex]);

  const s2 = useMemo(() => makeStyles(colors), [colors]);

  return (
    <>
    <Pressable onPress={onPress} style={s2.card}>
      <View style={s2.headerRow}>
        <Animated.View style={{ flexDirection: "row", alignItems: "center", gap: 4, transform: [{ scale: countScale }] }}>
          <AnimatedStreakFlame size={22} active={streak.personal > 0} celebrate={justCompleted} />
          <Text style={s2.title}>{streak.personal} Day Streak!</Text>
        </Animated.View>
        <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
      </View>

      <View style={s2.weekRow}>
        {DAY_LABELS.map((label, i) => (
          <View key={label} style={s2.dayCol}>
            <Text style={[s2.dayLabel, i === todayIndex && { color: colors.foreground, fontWeight: "700" }]}>{label}</Text>
            <View>
              <DayCircle
                state={dayStates[i]}
                gradient={gradient}
                colors={colors}
                animate={i === todayIndex && justCompleted}
              />
              {i === todayIndex && <MiniConfettiBurst trigger={confettiTrigger} colors={gradient} />}
            </View>
          </View>
        ))}
      </View>
    </Pressable>

    <MilestoneCelebration
      milestone={activeMilestone}
      visible={milestoneVisible}
      onDismiss={() => setMilestoneVisible(false)}
    />
    </>
  );
}

const s = StyleSheet.create({
  circle: { width: CIRCLE, height: CIRCLE, borderRadius: CIRCLE / 2, alignItems: "center", justifyContent: "center" },
  circleGradient: { width: CIRCLE, height: CIRCLE, borderRadius: CIRCLE / 2, alignItems: "center", justifyContent: "center" },
});

const makeStyles = (c: { card: string; foreground: string; mutedForeground: string; border: string }) => StyleSheet.create({
  card: {
    backgroundColor: c.card, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 12,
    gap: 10,
    shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.04, shadowRadius: 14, elevation: 3,
  },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  title:    { fontSize: 14, fontWeight: "800", color: c.foreground, letterSpacing: -0.2 },
  weekRow:  { flexDirection: "row", justifyContent: "space-between" },
  dayCol:   { alignItems: "center", gap: 6 },
  dayLabel: { fontSize: 10, fontWeight: "600", color: c.mutedForeground },
});
