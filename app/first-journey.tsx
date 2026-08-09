import React, { useState } from "react";
import { View, Text, Pressable, ScrollView, StyleSheet, ActivityIndicator } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useChallenges } from "../context/ChallengesContext";

// ── First Journey — Welcome ────────────────────────────────────────────────────
// One-time, post-pairing guided introduction. Deliberately NOT a normal app
// page: no header, no back button, and it lives OUTSIDE the bottom tab
// navigator — AppShell renders it as a full-screen overlay above the mounted
// Stack while (paired && !firstJourneyComplete). "Begin Day 1" marks the flow
// complete (via the existing markFirstJourneyComplete) and drops the couple
// straight into today's Gratitude, then never shows again.

const PREVIEW_STEPS = [
  { n: "1", label: "Share one thing you’re grateful for" },
  { n: "2", label: "Complete today’s devotional" },
];

export default function FirstJourneyScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const router = useRouter();
  const { startFirstJourney } = useUser();
  const { activeChallenges, addChallenge } = useChallenges();
  const [busy, setBusy] = useState(false);
  const S = makeStyles(colors);

  const handleBeginDay1 = async () => {
    if (busy) return;
    console.log("[FirstJourney] Begin Day 1 pressed");
    setBusy(true);
    try {
      // "Today's Gratitude" needs a gratitude challenge to render. Resume the
      // couple's existing one if present, otherwise create it via the EXISTING
      // challenges API (mirrors the grow-together start flow — no gratitude or
      // challenges code is changed here).
      let challengeId = activeChallenges.find(c => c.growActivity === "gratitude")?.id ?? null;
      if (!challengeId) {
        challengeId = await addChallenge({
          title: "Gratitude Journey", category: "Devotionals", mode: "grow_together",
          reward: "", consequence: "", revealMode: "mystery", total: 30,
          verification: "self_confirmed" as const, dueDate: null,
          growActivity: "gratitude" as const, gratitudeFrequency: "daily",
          gratitudeReminderEnabled: true, gratitudeReminderHour: 20,
        });
      }
      // Enter the guided flow (hides this overlay WITHOUT marking complete —
      // completion happens only after the devotional). Navigate behind the
      // overlay first, then flip firstJourneyStarted so it drops away to reveal
      // Gratitude with no flash of Home.
      if (challengeId) {
        // Pass explicit First Journey mode forward so gratitude offers
        // "Continue to Today's Journey" (→ devotional) instead of router.back().
        router.replace({ pathname: "/gratitude-journey", params: { challengeId, firstJourney: "true" } } as any);
      } else {
        // Never block reaching the app if the challenge couldn't be created.
        router.replace("/(tabs)/" as any);
      }
      startFirstJourney();
    } catch (e) {
      if (__DEV__) console.warn("[FirstJourney] Begin Day 1 failed — continuing to app:", e);
      router.replace("/(tabs)/" as any);
      startFirstJourney();
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[S.screen, { backgroundColor: colors.background, paddingTop: insets.top, paddingBottom: insets.bottom + 14 }]}>
      <ScrollView
        contentContainerStyle={S.body}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[S.label, { color: colors.mutedForeground }]}>YOUR FIRST JOURNEY</Text>

        <Text style={[S.title, { color: colors.foreground }]}>Welcome to Before+</Text>

        <Text style={[S.bodyText, { color: colors.mutedForeground }]}>
          Strong relationships are not built in one big moment. They are built through small moments every day.
        </Text>

        <Text style={[S.supporting, { color: colors.foreground }]}>
          Let{"’"}s begin with your first steps together.
        </Text>

        <View style={S.steps}>
          {PREVIEW_STEPS.map(step => (
            <View
              key={step.n}
              style={[S.stepRow, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}
            >
              <View style={[S.stepBadge, { backgroundColor: colors.primary + "18" }]}>
                <Text style={[S.stepBadgeText, { color: colors.primary }]}>{step.n}</Text>
              </View>
              <Text style={[S.stepLabel, { color: colors.foreground }]}>{step.label}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* Primary CTA — pinned above the safe area, never scrolls out of reach. */}
      <View style={S.footer}>
        <Pressable style={[S.primaryBtn, busy && { opacity: 0.7 }]} onPress={handleBeginDay1} disabled={busy} accessibilityRole="button">
          <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primaryBtnGrad}>
            {busy ? <ActivityIndicator size="small" color="#fff" /> : <Text style={S.primaryBtnText}>Begin Day 1</Text>}
          </LinearGradient>
        </Pressable>
      </View>
    </View>
  );
}

const makeStyles = (c: ReturnType<typeof useTheme>["colors"]) => StyleSheet.create({
  screen: { flex: 1 },

  // flexGrow + centered so the intro sits mid-screen on tall phones, yet the
  // ScrollView still lets everything scroll rather than clip on smaller ones.
  body: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 28, paddingVertical: 32 },

  label:      { fontSize: 12, fontWeight: "800", letterSpacing: 1.6, textTransform: "uppercase" },
  title:      { fontSize: 32, fontWeight: "800", letterSpacing: -0.6, lineHeight: 38, marginTop: 14 },
  bodyText:   { fontSize: 16.5, fontWeight: "500", lineHeight: 25, marginTop: 18 },
  supporting: { fontSize: 16, fontWeight: "700", lineHeight: 24, marginTop: 22 },

  steps:     { marginTop: 30, gap: 12 },
  stepRow:   { flexDirection: "row", alignItems: "center", gap: 14, borderWidth: 1, borderRadius: 18, paddingVertical: 16, paddingHorizontal: 16 },
  stepBadge: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  stepBadgeText: { fontSize: 15, fontWeight: "800" },
  stepLabel: { flex: 1, fontSize: 15.5, fontWeight: "600", lineHeight: 21 },

  footer:         { paddingHorizontal: 28, paddingTop: 12 },
  primaryBtn:     { borderRadius: 18, overflow: "hidden" },
  primaryBtnGrad: { alignItems: "center", justifyContent: "center", height: 56 },
  primaryBtnText: { fontSize: 17, fontWeight: "700", color: "#fff" },
});
