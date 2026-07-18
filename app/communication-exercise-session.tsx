import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, Pressable, StyleSheet, Animated } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { getExercise } from "../lib/communicationExercisesContent";

function haptic(style: "light" | "medium" | "success") {
  try {
    if (style === "success") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else Haptics.impactAsync(style === "medium" ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
  } catch {}
}

function fmtTime(s: number): string {
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

type Phase = "intro" | "step" | "complete";

export default function CommunicationExerciseSessionScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { exerciseId } = useLocalSearchParams<{ exerciseId: string }>();
  const exercise = getExercise(exerciseId ?? "");
  const color = exercise?.color ?? colors.primary;
  const S = useMemo(() => makeStyles(colors), [colors]);

  const [phase, setPhase] = useState<Phase>("intro");
  const [stepIdx, setStepIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);

  const step = exercise?.steps[stepIdx];

  const cardOpacity = useRef(new Animated.Value(0)).current;
  const cardY        = useRef(new Animated.Value(14)).current;
  const completeScale = useRef(new Animated.Value(0.85)).current;
  const completeOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    cardOpacity.setValue(0); cardY.setValue(14);
    Animated.parallel([
      Animated.timing(cardOpacity, { toValue: 1, duration: 260, useNativeDriver: true }),
      Animated.spring(cardY, { toValue: 0, speed: 16, bounciness: 6, useNativeDriver: true }),
    ]).start();
  }, [stepIdx, phase]);

  useEffect(() => {
    if (phase !== "complete") return;
    completeScale.setValue(0.85); completeOpacity.setValue(0);
    Animated.parallel([
      Animated.spring(completeScale, { toValue: 1, speed: 14, bounciness: 8, useNativeDriver: true }),
      Animated.timing(completeOpacity, { toValue: 1, duration: 300, useNativeDriver: true }),
    ]).start();
    haptic("success");
  }, [phase]);

  // Start the countdown whenever a timed step becomes current
  useEffect(() => {
    if (phase !== "step" || !step?.durationSec) return;
    setTimeLeft(step.durationSec);
  }, [phase, stepIdx]);

  useEffect(() => {
    if (phase !== "step" || !step?.durationSec || timeLeft <= 0) return;
    const t = setInterval(() => setTimeLeft(v => v - 1), 1000);
    return () => clearInterval(t);
  }, [phase, stepIdx, timeLeft > 0]);

  if (!exercise) {
    return (
      <View style={[S.root, { backgroundColor: colors.background, alignItems: "center", justifyContent: "center" }]}>
        <Text style={{ color: colors.foreground, fontSize: 16, fontWeight: "700" }}>Exercise not found.</Text>
        <Pressable onPress={() => router.back()} style={{ marginTop: 16 }}>
          <Text style={{ color: colors.primary, fontWeight: "700" }}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  const beginExercise = () => { haptic("medium"); setStepIdx(0); setPhase("step"); };

  const nextStep = () => {
    haptic("light");
    if (stepIdx + 1 >= exercise.steps.length) {
      setPhase("complete");
    } else {
      cardOpacity.setValue(0);
      setStepIdx(i => i + 1);
    }
  };

  const anotherRun = () => { haptic("medium"); setStepIdx(0); setPhase("step"); };
  const backHome   = () => router.replace("/communication-exercises" as any);

  const progress = exercise.steps.length > 0 ? stepIdx / exercise.steps.length : 0;
  const timerPct = step?.durationSec ? timeLeft / step.durationSec : 0;

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <View style={[S.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={16} style={S.headerBtn}>
          <Ionicons name="close" size={22} color={colors.foreground} />
        </Pressable>
        {phase !== "intro" && (
          <Text style={S.headerTitle} numberOfLines={1}>{exercise.label}</Text>
        )}
        <View style={S.headerBtn} />
      </View>

      {phase === "step" && (
        <View style={S.progressWrap}>
          <View style={[S.progressTrack, { backgroundColor: colors.border + "30" }]}>
            <Animated.View style={[S.progressFill, { backgroundColor: color, width: `${Math.round(progress * 100)}%` }]} />
          </View>
          <Text style={S.progressText}>Step {stepIdx + 1} of {exercise.steps.length}</Text>
        </View>
      )}

      {/* ── Intro ── */}
      {phase === "intro" && (
        <View style={S.body}>
          <View style={[S.introIconWrap, { backgroundColor: color + "18" }]}>
            <Ionicons name={exercise.icon} size={36} color={color} />
          </View>
          <Text style={S.introTitle}>{exercise.label}</Text>
          <Text style={S.introDesc}>{exercise.intro}</Text>
          <View style={S.introMetaRow}>
            <Ionicons name="time-outline" size={13} color={colors.mutedForeground} />
            <Text style={S.introMetaText}>{"~"}{exercise.estMinutes} min · {exercise.steps.length} steps</Text>
          </View>
          <Pressable style={[S.primaryBtn, { backgroundColor: color, marginTop: 28 }]} onPress={beginExercise}>
            <Ionicons name="play" size={17} color="#fff" />
            <Text style={S.primaryBtnText}>Begin</Text>
          </Pressable>
        </View>
      )}

      {/* ── Step ── */}
      {phase === "step" && step && (
        <View style={S.body}>
          <Animated.View style={{ opacity: cardOpacity, transform: [{ translateY: cardY }], width: "100%", alignItems: "center", gap: 22 }}>
            <Text style={S.stepText}>{step.instruction}</Text>

            {!!step.durationSec && (
              <View style={{ alignItems: "center", gap: 10, width: "100%" }}>
                <Text style={[S.timerText, { color }]}>{fmtTime(Math.max(0, timeLeft))}</Text>
                <View style={[S.timerTrack, { backgroundColor: colors.border + "30" }]}>
                  <View style={[S.timerFill, { backgroundColor: color, width: `${Math.max(0, Math.round(timerPct * 100))}%` }]} />
                </View>
              </View>
            )}
          </Animated.View>
        </View>
      )}

      {phase === "step" && (
        <View style={[S.footer, { paddingBottom: insets.bottom + 20 }]}>
          <Pressable style={[S.primaryBtn, { backgroundColor: color, width: "100%" }]} onPress={nextStep}>
            <Text style={S.primaryBtnText}>
              {stepIdx + 1 >= exercise.steps.length ? "Finish" : "Next"}
            </Text>
            <Ionicons name="arrow-forward" size={18} color="#fff" />
          </Pressable>
        </View>
      )}

      {/* ── Complete ── */}
      {phase === "complete" && (
        <Animated.View style={[S.body, { opacity: completeOpacity, transform: [{ scale: completeScale }] }]}>
          <View style={[S.introIconWrap, { backgroundColor: color + "18" }]}>
            <Ionicons name="checkmark-circle" size={44} color={color} />
          </View>
          <Text style={S.introTitle}>Exercise Complete</Text>
          <Text style={S.introDesc}>Nicely done — keep this rhythm going and it gets easier every time.</Text>

          <View style={{ width: "100%", gap: 10, marginTop: 28 }}>
            <Pressable style={[S.primaryBtn, { backgroundColor: color, width: "100%" }]} onPress={anotherRun}>
              <Ionicons name="refresh" size={17} color="#fff" />
              <Text style={S.primaryBtnText}>Do It Again</Text>
            </Pressable>
            <Pressable style={S.backHomeBtn} onPress={backHome}>
              <Text style={S.backHomeBtnText}>Back Home</Text>
            </Pressable>
          </View>
        </Animated.View>
      )}
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingBottom: 8 },
  headerBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 14, fontWeight: "700", color: c.mutedForeground, flex: 1, textAlign: "center" },

  progressWrap: { paddingHorizontal: 24, gap: 8, marginBottom: 8 },
  progressTrack: { height: 4, borderRadius: 2, overflow: "hidden" },
  progressFill: { height: 4, borderRadius: 2 },
  progressText: { fontSize: 12, fontWeight: "600", color: c.mutedForeground, textAlign: "center" },

  body: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28 },
  introIconWrap: { width: 76, height: 76, borderRadius: 24, alignItems: "center", justifyContent: "center", marginBottom: 18 },
  introTitle: { fontSize: 23, fontWeight: "800", color: c.foreground, textAlign: "center", letterSpacing: -0.3 },
  introDesc: { fontSize: 14, color: c.mutedForeground, textAlign: "center", lineHeight: 21, marginTop: 10 },
  introMetaRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 14 },
  introMetaText: { fontSize: 12, fontWeight: "700", color: c.mutedForeground },

  stepText: { fontSize: 24, fontWeight: "800", color: c.foreground, textAlign: "center", lineHeight: 32, letterSpacing: -0.3 },
  timerText: { fontSize: 40, fontWeight: "900", letterSpacing: -1 },
  timerTrack: { height: 5, borderRadius: 3, overflow: "hidden", width: "100%" },
  timerFill: { height: 5, borderRadius: 3 },

  footer: { paddingHorizontal: 24, paddingTop: 8 },
  primaryBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 16, paddingVertical: 17, paddingHorizontal: 24 },
  primaryBtnText: { fontSize: 15, fontWeight: "800", color: "#fff" },
  backHomeBtn: { alignItems: "center", justifyContent: "center", paddingVertical: 15 },
  backHomeBtnText: { fontSize: 15, fontWeight: "700", color: c.mutedForeground },
});
