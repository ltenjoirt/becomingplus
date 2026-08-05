import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { CheatSuggestion, CHEAT_CATEGORY_META, suggestionActionLabel } from "../constants/cheatSheet";

// ── Reusable Smart Suggestion card (Phase 8) ───────────────────────────────────
// Presentational only — no context, no data access. A future feature renders this
// (directly, or via <CheatSuggestions/>) to offer a one-tap "Save to {Category}?".
// It never mentions AI and never auto-saves; the user chooses.

export function CheatSuggestionCard({
  suggestion, onAccept, onDismiss,
}: {
  suggestion: CheatSuggestion;
  onAccept: () => void;
  onDismiss: () => void;
}) {
  const { colors } = useTheme();
  const meta = CHEAT_CATEGORY_META[suggestion.category];
  const accent = meta.color;
  const cta = suggestion.actionLabel ?? suggestionActionLabel(suggestion.category);

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: accent + "40" }]}>
      <View style={styles.topRow}>
        <View style={[styles.iconTile, { backgroundColor: accent + "18" }]}>
          <Text style={{ fontSize: 18 }}>{meta.emoji}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <View style={styles.kickerRow}>
            <Ionicons name="sparkles" size={12} color={accent} />
            <Text style={[styles.kicker, { color: accent }]}>SUGGESTION</Text>
          </View>
          <Text style={[styles.prompt, { color: colors.foreground }]}>{suggestion.prompt}</Text>
        </View>
        <Pressable onPress={onDismiss} hitSlop={10} style={styles.close}>
          <Ionicons name="close" size={18} color={colors.mutedForeground} />
        </Pressable>
      </View>
      <View style={styles.actions}>
        <Pressable style={[styles.dismissBtn, { borderColor: colors.border + "70" }]} onPress={onDismiss}>
          <Text style={[styles.dismissText, { color: colors.mutedForeground }]}>Not now</Text>
        </Pressable>
        <Pressable style={[styles.acceptBtn, { backgroundColor: accent }]} onPress={onAccept}>
          <Ionicons name="add" size={16} color="#fff" />
          <Text style={styles.acceptText}>{cta}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, borderWidth: 1, padding: 16, gap: 14 },
  topRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  iconTile: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  kickerRow: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 3 },
  kicker: { fontSize: 10, fontWeight: "800", letterSpacing: 0.8 },
  prompt: { fontSize: 15, fontWeight: "600", lineHeight: 21 },
  close: { padding: 2 },
  actions: { flexDirection: "row", gap: 10 },
  dismissBtn: { paddingVertical: 11, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1 },
  dismissText: { fontSize: 14, fontWeight: "700" },
  acceptBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, paddingVertical: 11, borderRadius: 12 },
  acceptText: { color: "#fff", fontSize: 14, fontWeight: "800" },
});
