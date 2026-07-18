import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, Pressable, StyleSheet, Animated, Easing } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { CONFLICT_RESOLUTION_STEPS } from "../lib/conflictResolutionContent";

const ACCENT = "#0EA5E9";

function haptic(style: "light" | "medium" | "success") {
  try {
    if (style === "success") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else Haptics.impactAsync(style === "medium" ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
  } catch {}
}

type Phase = "step" | "complete";

export default function ConflictResolutionSessionScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const [phase, setPhase]   = useState<Phase>("step");
  const [stepIdx, setStepIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [breatheIn, setBreatheIn] = useState(true);

  const step = CONFLICT_RESOLUTION_STEPS[stepIdx];

  const cardOpacity = useRef(new Animated.Value(0)).current;
  const cardY        = useRef(new Animated.Value(14)).current;
  const completeScale = useRef(new Animated.Value(0.85)).current;
  const completeOpacity = useRef(new Animated.Value(0)).current;
  const breathScale  = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    cardOpacity.setValue(0); cardY.setValue(14);
    Animated.parallel([
      Animated.timing(cardOpacity, { toValue: 1, duration: 320, useNativeDriver: true }),
      Animated.spring(cardY, { toValue: 0, speed: 12, bounciness: 5, useNativeDriver: true }),
    ]).start();
  }, [stepIdx, phase]);

  useEffect(() => {
    if (phase !== "complete") return;
    completeScale.setValue(0.85); completeOpacity.setValue(0);
    Animated.parallel([
      Animated.spring(completeScale, { toValue: 1, speed: 12, bounciness: 6, useNativeDriver: true }),
      Animated.timing(completeOpacity, { toValue: 1, duration: 320, useNativeDriver: true }),
    ]).start();
    haptic("success");
  }, [phase]);

  // Calming breathing circle — slow in/out loop, independent of the countdown
  useEffect(() => {
    if (phase !== "step" || !step?.breathing) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathScale, { toValue: 1.35, duration: 4000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(breathScale, { toValue: 1,    duration: 4000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    loop.start();
    const label = setInterval(() => setBreatheIn(v => !v), 4000);
    return () => { loop.stop(); clearInterval(label); };
  }, [phase, stepIdx]);

  useEffect(() => {
    if (!step?.durationSec) return;
    setTimeLeft(step.durationSec);
  }, [stepIdx]);

  useEffect(() => {
    if (phase !== "step" || !step?.durationSec || timeLeft <= 0) return;
    const t = setInterval(() => setTimeLeft(v => v - 1), 1000);
    return () => clearInterval(t);
  }, [phase, stepIdx, timeLeft > 0]);

  const advance = () => {
    haptic("light");
    if (stepIdx + 1 >= CONFLICT_RESOLUTION_STEPS.length) {
      setPhase("complete");
    } else {
      cardOpacity.setValue(0);
      setStepIdx(i => i + 1);
    }
  };

  const backHome = () => router.replace("/conflict-resolution" as any);

  const progress = stepIdx / CONFLICT_RESOLUTION_STEPS.length;

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <View style={[S.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={16} style={S.headerBtn}>
          <Ionicons name="close" size={22} color={colors.foreground} />
        </Pressable>
        {phase === "step" && <Text style={S.headerTitle}>Conflict Resolution</Text>}
        <View style={S.headerBtn} />
      </View>

      {phase === "step" && (
        <View style={S.progressWrap}>
          <View style={[S.progressTrack, { backgroundColor: colors.border + "30" }]}>
            <Animated.View style={[S.progressFill, { backgroundColor: ACCENT, width: `${Math.round(progress * 100)}%` }]} />
          </View>
          <Text style={S.progressText}>Step {stepIdx + 1} of {CONFLICT_RESOLUTION_STEPS.length}</Text>
        </View>
      )}

      {phase === "step" && step && (
        <View style={S.body}>
          <Animated.View style={{ opacity: cardOpacity, transform: [{ translateY: cardY }], width: "100%", alignItems: "center", gap: 20 }}>
            {step.breathing && (
              <Animated.View style={[S.breathCircle, { transform: [{ scale: breathScale }], backgroundColor: ACCENT + "20", borderColor: ACCENT + "50" }]}>
                <Text style={[S.breathLabel, { color: ACCENT }]}>{breatheIn ? "Breathe in" : "Breathe out"}</Text>
              </Animated.View>
            )}
            <Text style={S.stepTitle}>{step.title}</Text>
            <Text style={S.stepText}>{step.instruction}</Text>

            {!!step.durationSec && !step.breathing && (
              <Text style={[S.timerText, { color: ACCENT }]}>{Math.max(0, timeLeft)}s</Text>
            )}
          </Animated.View>
        </View>
      )}

      {phase === "step" && (
        <View style={[S.footer, { paddingBottom: insets.bottom + 20 }]}>
          {step?.optional && (
            <Pressable style={S.skipBtn} onPress={advance}>
              <Text style={S.skipBtnText}>Skip This Step</Text>
            </Pressable>
          )}
          <Pressable style={[S.primaryBtn, { backgroundColor: ACCENT, width: "100%" }]} onPress={advance}>
            <Text style={S.primaryBtnText}>
              {stepIdx + 1 >= CONFLICT_RESOLUTION_STEPS.length ? "Finish" : "Continue"}
            </Text>
            <Ionicons name="arrow-forward" size={18} color="#fff" />
          </Pressable>
        </View>
      )}

      {phase === "complete" && (
        <Animated.View style={[S.body, { opacity: completeOpacity, transform: [{ scale: completeScale }] }]}>
          <View style={[S.introIconWrap, { backgroundColor: ACCENT + "18" }]}>
            <Ionicons name="checkmark-circle" size={44} color={ACCENT} />
          </View>
          <Text style={S.stepTitle}>Session Complete</Text>
          <Text style={S.stepText}>
            You showed up for each other today. That's what makes a relationship strong.
          </Text>

          <View style={{ width: "100%", gap: 10, marginTop: 28 }}>
            <Pressable style={[S.primaryBtn, { backgroundColor: ACCENT, width: "100%" }]} onPress={backHome}>
              <Text style={S.primaryBtnText}>Back Home</Text>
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
  breathCircle: { width: 140, height: 140, borderRadius: 70, borderWidth: 1.5, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  breathLabel: { fontSize: 15, fontWeight: "700" },
  stepTitle: { fontSize: 21, fontWeight: "800", color: c.foreground, textAlign: "center", letterSpacing: -0.3 },
  stepText: { fontSize: 16, fontWeight: "600", color: c.mutedForeground, textAlign: "center", lineHeight: 23, marginTop: 4 },
  timerText: { fontSize: 32, fontWeight: "900", letterSpacing: -0.5, marginTop: 6 },

  introIconWrap: { width: 84, height: 84, borderRadius: 26, alignItems: "center", justifyContent: "center", marginBottom: 18 },

  footer: { paddingHorizontal: 24, paddingTop: 8, gap: 10 },
  primaryBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 16, paddingVertical: 17 },
  primaryBtnText: { fontSize: 15, fontWeight: "800", color: "#fff" },
  skipBtn: { alignItems: "center", justifyContent: "center", paddingVertical: 10 },
  skipBtnText: { fontSize: 13, fontWeight: "700", color: c.mutedForeground },
});
