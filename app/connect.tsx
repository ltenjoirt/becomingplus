import React, { useMemo, useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useConnect } from "../context/ConnectContext";
import { haptic } from "../lib/haptics";
import { devNow } from "../lib/devClock";
import { useLocalDateKey } from "../lib/dailyCycle";
import { faithEnabled } from "../constants/onboardingContent";
import { actionForDay, actionById, completedToday as doneToday } from "../lib/connect";
import { CONNECT_COPY } from "../constants/connectContent";

// ─────────────────────────────────────────────────────────────────────────────
// Connect — a short daily relationship action.
//
//   action → DO IT → "Connected."         (~10-30 seconds)
//     └ Give Me Another ─┘
//
// Becoming better at showing up for people. Not marriage-specific: every action
// works for a spouse, child, parent, sibling, friend, coworker or mentor.
//
// ── The app trusts the user ──────────────────────────────────────────────────
//
// No proof, no photo, no contact access, no message-sending or call
// integration, no location. Tapping DO IT is a statement of intent and the app
// takes it at face value — the action happens out in someone's life, not here.
//
// ── One per calendar day ─────────────────────────────────────────────────────
//
// Completion is a local date key, so it resets at local midnight and survives a
// restart. Re-opening after completing is allowed and shows the action actually
// done — not a fresh draw, which would erase what they committed to.
// ─────────────────────────────────────────────────────────────────────────────

export default function ConnectScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useUser();
  const { data, complete, completedToday } = useConnect();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const dateKey = useLocalDateKey();        // re-renders when the local day rolls over
  const faithOn = faithEnabled(user?.faithPreference);

  // "Give Me Another" steps through the pool. Screen state only — a rotation is
  // a preference for the next few seconds, not a fact worth persisting.
  const [offset, setOffset] = useState(0);
  const [done, setDone]     = useState(false);

  const already = doneToday(data, devNow());
  const rotated = useMemo(
    () => actionForDay(devNow(), faithOn, offset),
    [faithOn, offset, dateKey],
  );

  // Re-opening after completing shows what was actually done. Rotating past it
  // is still allowed — the day is already counted either way.
  const action = already && offset === 0
    ? (actionById(already.actionId) ?? { id: already.actionId, text: already.text })
    : rotated;

  const onDoIt = async () => {
    if (!action) return;
    haptic("success");
    await complete(action);
    setDone(true);
  };

  const onAnother = () => {
    haptic("light");
    setOffset(o => o + 1);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[S.header, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={() => router.back()} hitSlop={14} style={S.backBtn}
          accessibilityRole="button" accessibilityLabel="Close Connect">
          {!done && <Ionicons name="chevron-back" size={24} color={colors.foreground} />}
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: insets.bottom + 48 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── TODAY'S ACTION ─────────────────────────────────────────────── */}
        {!done && (
          <>
            <Text style={S.title}>{CONNECT_COPY.title}</Text>
            <Text style={S.subtitle}>{CONNECT_COPY.subtitle}</Text>

            <Text style={S.label}>{CONNECT_COPY.todayLabel}</Text>

            <View style={[S.card, { borderColor: colors.primary + "30" }]}>
              <Text style={S.action}>{action?.text ?? ""}</Text>
            </View>

            {completedToday && (
              <View style={S.alreadyRow}>
                <Ionicons name="checkmark-circle" size={17} color={colors.primary} />
                <Text style={S.alreadyText}>{CONNECT_COPY.alreadyToday}</Text>
              </View>
            )}

            <Pressable
              onPress={onDoIt}
              disabled={!action}
              style={{ marginTop: 30 }}
              accessibilityRole="button"
              accessibilityState={{ disabled: !action }}
            >
              <LinearGradient
                colors={colors.ctaGradient}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={S.cta}
              >
                <Text style={S.ctaText}>{CONNECT_COPY.doIt}</Text>
              </LinearGradient>
            </Pressable>

            <Pressable onPress={onAnother} style={S.secondary} accessibilityRole="button">
              <Text style={[S.secondaryText, { color: colors.foreground }]}>
                {CONNECT_COPY.another}
              </Text>
            </Pressable>
          </>
        )}

        {/* ── CONNECTED ──────────────────────────────────────────────────── */}
        {done && (
          <View style={S.doneWrap}>
            <View style={[S.doneIcon, { backgroundColor: colors.primary + "16" }]}>
              <Ionicons name="checkmark" size={40} color={colors.primary} />
            </View>
            <Text style={S.doneTitle}>{CONNECT_COPY.doneTitle}</Text>
            <Text style={S.doneBody}>{CONNECT_COPY.doneBody}</Text>

            <Pressable
              onPress={() => router.back()}
              style={{ marginTop: 44, alignSelf: "stretch" }}
              accessibilityRole="button"
            >
              <LinearGradient
                colors={colors.ctaGradient}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={S.cta}
              >
                <Text style={S.ctaText}>{CONNECT_COPY.done}</Text>
              </LinearGradient>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header:  { paddingHorizontal: 16, paddingBottom: 4, flexDirection: "row", alignItems: "center" },
  backBtn: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },

  title:    { fontSize: 30, fontWeight: "800", color: c.foreground, letterSpacing: -0.7, marginTop: 8 },
  subtitle: { fontSize: 15.5, lineHeight: 23, color: c.mutedForeground, marginTop: 12 },

  label: {
    fontSize: 10.5, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 1.4, marginTop: 34, marginBottom: 12,
  },

  card: {
    backgroundColor: c.card, borderRadius: 20, borderWidth: 1, padding: 24,
    shadowColor: "#000", shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04, shadowRadius: 10, elevation: 2,
  },
  action: { fontSize: 21, lineHeight: 32, fontWeight: "700", color: c.foreground, letterSpacing: -0.3 },

  alreadyRow:  { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 16 },
  alreadyText: { fontSize: 13.5, color: c.mutedForeground },

  doneWrap:  { alignItems: "center", paddingTop: 70 },
  doneIcon:  { width: 84, height: 84, borderRadius: 42, alignItems: "center", justifyContent: "center" },
  doneTitle: { fontSize: 30, fontWeight: "800", color: c.foreground, letterSpacing: -0.7, marginTop: 28 },
  doneBody:  { fontSize: 16, lineHeight: 24, color: c.mutedForeground, marginTop: 12, textAlign: "center" },

  cta:     { alignItems: "center", justifyContent: "center", paddingVertical: 18, borderRadius: 16 },
  ctaText: { fontSize: 15.5, fontWeight: "700", color: "#fff", letterSpacing: 0.6 },

  secondary: {
    alignItems: "center", justifyContent: "center", paddingVertical: 16, marginTop: 12,
    borderRadius: 16, borderWidth: 1, borderColor: c.border,
  },
  secondaryText: { fontSize: 15, fontWeight: "700" },
});
