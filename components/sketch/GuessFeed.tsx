import React, { useEffect, useRef } from "react";
import { Animated, Easing, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import type { SGGuess } from "../../lib/sketchGuess";

// ── GuessFeed — live guess history (Phase 6) ──────────────────────────────────
// Newest guesses on top; a correct guess is highlighted. Shown to the Guesser
// (with their input) and, compactly, to the Artist so they can watch the guesses
// roll in. Presentational only.
// ──────────────────────────────────────────────────────────────────────────────

export function GuessFeed({ guesses, accent, maxHeight = 150 }: { guesses: SGGuess[]; accent: string; maxHeight?: number }) {
  const { colors } = useTheme();
  const ordered = [...guesses].reverse();

  if (ordered.length === 0) {
    return <Text style={[S.empty, { color: colors.mutedForeground }]}>No guesses yet — type your first!</Text>;
  }

  return (
    <ScrollView style={{ maxHeight }} contentContainerStyle={{ gap: 6 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      {ordered.map((g, i) => <GuessRow key={g.at + i} g={g} accent={accent} colors={colors} />)}
    </ScrollView>
  );
}

// Each row fades + slides in on mount. Existing rows keep their key/identity, so
// only a newly-added guess animates in.
function GuessRow({ g, accent, colors }: { g: SGGuess; accent: string; colors: any }) {
  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(-8)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.timing(rise, { toValue: 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
  }, [fade, rise]);
  return (
    <Animated.View style={[S.row, { backgroundColor: g.correct ? accent + "1A" : colors.card, borderColor: g.correct ? accent : colors.border + "40", opacity: fade, transform: [{ translateY: rise }] }]}>
      <Text style={[S.text, { color: g.correct ? accent : colors.foreground, fontWeight: g.correct ? "900" : "600" }]} numberOfLines={1}>{g.text}</Text>
      {g.correct && <Ionicons name="checkmark-circle" size={17} color={accent} />}
    </Animated.View>
  );
}

const S = StyleSheet.create({
  empty: { fontSize: 13, fontWeight: "600", textAlign: "center", paddingVertical: 10 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10 },
  text: { flex: 1, fontSize: 14.5 },
});

export default GuessFeed;
