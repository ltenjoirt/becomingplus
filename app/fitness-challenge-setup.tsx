import React, { useState } from "react";
import { View, Text, Pressable, ScrollView, StyleSheet, ActivityIndicator, TextInput } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useChallenges, ChallengeCategory } from "../context/ChallengesContext";
import { getEnabledPool } from "../lib/challengeSettings";
import { MIN_STREAK_DAYS, MAX_STREAK_DAYS } from "../lib/workoutStreak";

// ─────────────────────────────────────────────────────────────────────────────
// Workout Challenge — goal setup. Handles the two goal-based, proof-photo workout
// goals under "Workout Challenge → Choose Your Goal":
//   • workoutStreak → "How long is the streak?" (N consecutive days, stored as
//     targetDays; streak logic in lib/workoutStreak.ts)
//   • workoutCount  → "How many workouts?" (first to N completed workouts)
// Both create a compete challenge tracked on the SAME app/fitness-challenge.tsx
// screen (isStreak branches on fitnessVariantId). Numbers are NEVER hardcoded into
// the challenge logic — the creator picks the target here.
// ─────────────────────────────────────────────────────────────────────────────

const PRESETS = [3, 5, 7] as const;
const MIN = MIN_STREAK_DAYS;   // 2
const MAX = MAX_STREAK_DAYS;   // 30

export default function FitnessChallengeSetupScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const S = makeStyles(colors);
  const { user, partner, coupleId } = useUser();
  const { addChallenge } = useChallenges();

  const params = useLocalSearchParams<{ variantId?: string; name?: string; category?: string }>();
  const variantId = typeof params.variantId === "string" && params.variantId ? params.variantId : "workoutStreak";
  const category  = (typeof params.category === "string" && params.category ? params.category : "Fitness") as ChallengeCategory;
  const mode: "streak" | "count" = variantId === "workoutCount" ? "count" : "streak";

  // Copy per mode.
  const L = mode === "streak"
    ? {
        nav: "Workout Streak", icon: "flame-outline" as const, unit: "Days",
        prompt: "How long is the streak?",
        title: (n: number) => `${n}-Day Workout Streak`,
        subtitle: (n: number) => `First to complete ${n} consecutive workout days wins.`,
        note: "Each partner completes one verified workout on consecutive calendar days. Miss a day and your streak restarts.",
      }
    : {
        nav: "Workout Challenge", icon: "checkmark-done-outline" as const, unit: "Workouts",
        prompt: "How many workouts?",
        title: (n: number) => `First to ${n} Workouts`,
        subtitle: (n: number) => `First to complete ${n} workouts wins.`,
        note: "Log each workout with a photo proof — first partner to reach the goal wins.",
      };

  const [choice, setChoice]   = useState<number | "custom">(mode === "streak" ? 5 : 3);
  const [customText, setCustomText] = useState("");
  const [creating, setCreating] = useState(false);

  const isPaired = !!partner;
  const outcomeCoupleId = coupleId ?? user?.inviteCode ?? null;

  const customN = parseInt(customText, 10);
  const value   = choice === "custom" ? customN : choice;
  const customValid = choice !== "custom" || (Number.isFinite(customN) && customN >= MIN && customN <= MAX);
  const canStart = customValid && Number.isFinite(value) && value >= MIN && value <= MAX;

  const title    = canStart ? L.title(value) : L.nav;
  const subtitle = canStart ? L.subtitle(value) : "Choose your goal.";

  const drawOne = async (kind: "reward" | "consequence"): Promise<string> => {
    try {
      const pool = await getEnabledPool(outcomeCoupleId, kind);
      return pool.length ? pool[Math.floor(Math.random() * pool.length)] : "";
    } catch {
      return "";
    }
  };

  const startChallenge = async () => {
    if (creating || !canStart) return;
    setCreating(true);
    const [reward, consequence] = await Promise.all([drawOne("reward"), drawOne("consequence")]);
    const payload: any = {
      title: L.title(value),
      category,
      mode:         "compete",
      reward,
      consequence,
      revealMode:   "mystery",
      total:        value,               // shared progress/winner UI
      verification: "self_confirmed",
      dueDate:      null,
      fitnessVariantId: variantId,       // "workoutStreak" | "workoutCount" → tracking screen
    };
    if (mode === "streak") payload.targetDays = value;   // streak needs the day target
    const id = await addChallenge(payload);
    setCreating(false);
    if (id) router.back();
  };

  const OptionCard = ({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) => (
    <Pressable
      onPress={onPress}
      style={[
        S.option,
        { backgroundColor: colors.card, borderColor: (selected ? colors.primary : colors.border) + (selected ? "" : "40") },
        selected && { borderColor: colors.primary, backgroundColor: colors.primary + "12" },
      ]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Text style={[S.optionTxt, { color: selected ? colors.primary : colors.foreground }]}>{label}</Text>
      {selected && <Ionicons name="checkmark-circle" size={18} color={colors.primary} />}
    </Pressable>
  );

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[S.navTitle, { color: colors.foreground }]} numberOfLines={1}>{L.nav}</Text>
        <View style={S.navBtn} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 28 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={[S.iconTile, { backgroundColor: colors.primary + "16" }]}>
          <Ionicons name={L.icon} size={28} color={colors.primary} />
        </View>

        <Text style={[S.h1, { color: colors.foreground }]}>{title}</Text>
        <Text style={[S.sub, { color: colors.mutedForeground }]}>{subtitle}</Text>

        {/* Target picker */}
        <Text style={[S.prompt, { color: colors.foreground }]}>{L.prompt}</Text>
        <View style={S.optionsRow}>
          {PRESETS.map(d => (
            <OptionCard key={d} label={`${d} ${L.unit}`} selected={choice === d} onPress={() => setChoice(d)} />
          ))}
          <OptionCard label="Custom" selected={choice === "custom"} onPress={() => setChoice("custom")} />
        </View>

        {choice === "custom" && (
          <View style={S.customWrap}>
            <Text style={[S.cardLabel, { color: colors.mutedForeground }]}>{`NUMBER OF ${L.unit.toUpperCase()}`}</Text>
            <TextInput
              style={[S.input, { backgroundColor: colors.card, borderColor: (customValid || !customText ? colors.border : "#EF4444") + "70", color: colors.foreground }]}
              value={customText}
              onChangeText={t => setCustomText(t.replace(/[^0-9]/g, "").slice(0, 2))}
              placeholder="e.g. 10"
              placeholderTextColor={colors.mutedForeground}
              keyboardType="number-pad"
              maxLength={2}
            />
            <Text style={[S.hint, { color: customText && !customValid ? "#EF4444" : colors.mutedForeground }]}>
              {`Between ${MIN} and ${MAX}.`}
            </Text>
          </View>
        )}

        <Text style={[S.note, { color: colors.mutedForeground }]}>
          {isPaired ? L.note : L.note.replace("Each partner completes", "Complete").replace("first partner to reach the goal wins", "reach the goal")}
        </Text>

        <Pressable style={[S.primaryWrap, !canStart && { opacity: 0.5 }]} onPress={startChallenge} disabled={creating || !canStart} accessibilityRole="button" accessibilityLabel="Start Challenge">
          <LinearGradient colors={[colors.primary, colors.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
            {creating ? <ActivityIndicator color="#fff" /> : <Text style={S.primaryTxt}>Start Challenge</Text>}
          </LinearGradient>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root:     { flex: 1 },
  nav:      { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingBottom: 12 },
  navBtn:   { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navTitle: { flex: 1, fontSize: 16, fontWeight: "700", textAlign: "center", paddingHorizontal: 4 },
  iconTile: { width: 56, height: 56, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  h1:       { fontSize: 24, fontWeight: "900", letterSpacing: -0.4, marginTop: 14 },
  sub:      { fontSize: 14, fontWeight: "500", lineHeight: 20, marginTop: 6 },
  prompt:   { fontSize: 16, fontWeight: "800", marginTop: 24, marginBottom: 12 },
  optionsRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  option:   { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, minWidth: "47%", flexGrow: 1, borderRadius: 14, borderWidth: 1.5, paddingVertical: 16, paddingHorizontal: 18 },
  optionTxt:{ fontSize: 16, fontWeight: "800" },
  customWrap: { marginTop: 16, gap: 6 },
  cardLabel:{ fontSize: 11, fontWeight: "800", letterSpacing: 0.8 },
  input:    { borderRadius: 14, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 14, fontSize: 18, fontWeight: "700" },
  hint:     { fontSize: 12.5, fontWeight: "600", marginTop: 2 },
  note:     { fontSize: 13, fontWeight: "500", lineHeight: 19, marginTop: 20 },
  primaryWrap: { borderRadius: 16, overflow: "hidden", marginTop: 22 },
  primary:  { paddingVertical: 16, alignItems: "center", justifyContent: "center" },
  primaryTxt: { fontSize: 16, fontWeight: "800", color: "#fff" },
});
