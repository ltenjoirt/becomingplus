import React, { useMemo } from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { haptic } from "../lib/haptics";
import { CARRY_COPY } from "../constants/carryContent";

// ─────────────────────────────────────────────────────────────────────────────
// The door into CARRY IT WITH YOU.
//
//   ┌─────────────────────────────────────────┐
//   │  CARRY IT WITH YOU                    → │
//   │  Come back when you need to recenter.   │
//   │  Patient                                │
//   └─────────────────────────────────────────┘
//
// One component, used by Home and by the day's own screen, so the promise is
// worded identically wherever it is made. Two versions of this row drifting
// apart is exactly how a product starts feeling assembled.
//
// ── It is an invitation, never a task ────────────────────────────────────────
//
// No check, no count, no badge, no "3 left". Nothing behind this door is
// completed by being opened, and a tick here would turn something the user
// returns to when they need it into something they owe the app. The identity is
// shown because it is the reason to go in — the content is about that word.
//
// Hidden entirely until BECOME has been answered: before that there is nothing
// to carry, and a dead entry point is worse than none.
// ─────────────────────────────────────────────────────────────────────────────

export function CarryEntry({ identity, style }: {
  /** Today's chosen identity. The row does not render without one. */
  identity?: string | null;
  style?: object;
}) {
  const router = useRouter();
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const word = (identity ?? "").trim();
  if (!word) return null;

  return (
    <Pressable
      // Carry is the index route now, so returning to it is a dismissal rather
      // than a push — the user almost always arrived here FROM Carry, and
      // stacking a second copy of it on top would be a screen they cannot leave
      // by the same gesture they used to get here.
      onPress={() => {
        haptic("light");
        if (router.canGoBack()) router.back();
        else router.replace("/(tabs)/" as never);
      }}
      style={[S.row, { borderColor: colors.purple + "40" }, style]}
      accessibilityRole="button"
      accessibilityLabel={`${CARRY_COPY.heading}. ${CARRY_COPY.lead} Today you're becoming ${word}.`}
    >
      <View style={{ flex: 1 }}>
        <Text style={[S.heading, { color: colors.purple }]}>{CARRY_COPY.heading}</Text>
        <Text style={S.lead}>{CARRY_COPY.lead}</Text>
        <Text style={S.identity}>{word}</Text>
      </View>
      <Ionicons name="arrow-forward" size={18} color={colors.purple} />
    </Pressable>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  // Bordered rather than filled: prominent enough to be the obvious next thing
  // on the screen, quiet enough that it never competes with a CTA.
  row: {
    flexDirection: "row", alignItems: "center", gap: 14,
    paddingVertical: 20, paddingHorizontal: 20,
    borderRadius: 18, borderWidth: 1,
  },
  heading:  { fontSize: 11, fontWeight: "800", letterSpacing: 1.6 },
  lead:     { fontSize: 14, lineHeight: 21, color: c.mutedForeground, marginTop: 7 },
  identity: {
    fontSize: 17, fontWeight: "800", color: c.foreground,
    letterSpacing: -0.3, marginTop: 8,
  },
});
