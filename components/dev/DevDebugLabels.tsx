import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useDevOverrides } from "../../lib/devOverrides";
import { devTodayStr, isDevClockShifted, getDevClockOffsetMs, useDevClock } from "../../lib/devClock";
import { useToday } from "../../context/TodayContext";
import { useStreak } from "../../context/StreakContext";
import { useInspiration } from "../../context/InspirationContext";
import { useUser } from "../../context/UserContext";
import { hydrate, formationSummary } from "../../lib/todayFlow";
import { getFeaturedInspiration } from "../../lib/inspiration";
import { CATEGORY_LABEL } from "../../constants/inspiration";
import { faithEnabled } from "../../constants/onboardingContent";
import { isSeeded } from "../../lib/devSeed";

// ─────────────────────────────────────────────────────────────────────────────
// Debug labels.
//
// An OVERLAY, deliberately — the brief asks for important state to be
// identifiable "without permanently altering the normal Becoming+ UI", and the
// way to guarantee that is to add nothing to the UI at all. This floats above
// the app, is `pointerEvents="none"` so it can never intercept a tap, and is
// mounted only by the __DEV__-gated DevToolsProvider. Toggling it off removes
// it entirely; no production screen knows it exists.
//
// It reads the same contexts every screen reads, so what it shows is what the
// app is actually holding — not a copy that could drift.
// ─────────────────────────────────────────────────────────────────────────────

export function DevDebugLabels() {
  if (!__DEV__) return null;
  return <Labels />;
}

function Labels() {
  const { debugLabels } = useDevOverrides();
  const insets = useSafeAreaInsets();
  useDevClock();                       // re-render when the simulated date moves

  const { days } = useToday();
  const { streak } = useStreak();
  const { saved } = useInspiration();
  const { user, accountId } = useUser();

  if (!debugLabels) return null;

  const dateKey = devTodayStr();
  const state = hydrate(days.find(d => d.date === dateKey), dateKey, new Date());
  const summary = formationSummary(state);
  const faithOn = faithEnabled(user?.faithPreference);
  const item = getFeaturedInspiration(faithOn);
  const seeded = days.filter(isSeeded).length;

  const rows: [string, string][] = [
    ["DATE", isDevClockShifted()
      ? `${dateKey}  (${Math.round(getDevClockOffsetMs() / 86_400_000)}d)`
      : dateKey],
    ["FORM", `${state.step} · ${summary.status} ${summary.doneCount}/${summary.total}`],
    ["INSP", item ? `${item.id} · ${CATEGORY_LABEL[item.category]}` : "none"],
    ["REFL", state.reflection ? "written" : "none"],
    ["DAYS", `${days.length} stored · ${seeded} seeded`],
    ["MISC", `streak ${streak.personal} · saved ${Object.keys(saved).length} · ${accountId ? "signed in" : "signed out"}`],
  ];

  return (
    <View
      pointerEvents="none"
      style={[styles.wrap, { top: insets.top + 4 }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {rows.map(([label, value]) => (
        <View key={label} style={styles.row}>
          <Text style={styles.label}>{label}</Text>
          <Text style={styles.value} numberOfLines={1}>{value}</Text>
        </View>
      ))}
    </View>
  );
}

// Fixed colours rather than theme tokens: this has to stay legible over any
// screen in either mode, and it is never part of the product's surface.
const styles = StyleSheet.create({
  wrap: {
    position: "absolute", left: 6, right: 6, zIndex: 9999,
    backgroundColor: "rgba(0,0,0,0.78)", borderRadius: 8,
    paddingHorizontal: 8, paddingVertical: 6, gap: 1,
  },
  row:   { flexDirection: "row", alignItems: "center", gap: 6 },
  label: { color: "#7FA8C0", fontSize: 9, fontWeight: "800", letterSpacing: 0.8, width: 34 },
  value: { color: "#FFFFFF", fontSize: 10, fontWeight: "600", flex: 1 },
});
