import React, { useMemo } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useInspiration } from "../context/InspirationContext";
import { haptic } from "../lib/haptics";
import { getInspirationById, isSaved } from "../lib/inspiration";
import { CATEGORY_LABEL, isQuotation } from "../constants/inspiration";

// ─────────────────────────────────────────────────────────────────────────────
// One inspiration, with room around it.
//
// Deliberately close to empty: category, the line, Think About It, and a save
// button. No progress, no completion, no timer, no required response. The point
// of the screen is that a person can sit with a sentence, and anything that
// implied a task would work against that.
//
// The bookmark here and the one on the daily card are the same state — both
// read `saved` from InspirationContext and call the same `toggleSaved`, so
// neither can disagree with the other.
// ─────────────────────────────────────────────────────────────────────────────

export default function InspirationDetailScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { saved, toggleSaved } = useInspiration();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const { id } = useLocalSearchParams<{ id?: string }>();
  const item = useMemo(() => (id ? getInspirationById(id) : null), [id]);

  if (!item) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <View style={[S.header, { paddingTop: insets.top + 6 }]}>
          <Pressable onPress={() => router.back()} hitSlop={14} style={S.iconBtn}
            accessibilityRole="button" accessibilityLabel="Back">
            <Ionicons name="chevron-back" size={24} color={colors.foreground} />
          </Pressable>
        </View>
        <Text style={S.missing}>This inspiration is no longer available.</Text>
      </View>
    );
  }

  const bookmarked = isSaved(saved, item.id);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[S.header, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={() => router.back()} hitSlop={14} style={S.iconBtn}
          accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 56 }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={S.eyebrow}>{CATEGORY_LABEL[item.category]}</Text>

        <Text style={[S.inspiration, isQuotation(item) && S.quoted]}>
          {isQuotation(item) ? `“${item.inspiration}”` : item.inspiration}
        </Text>

        {!!item.reference && <Text style={S.reference}>{item.reference}</Text>}

        {/* Generous space here on purpose — the reflection should arrive as a
            separate thought rather than as a continuation of the line above. */}
        <View style={S.gap} />

        <Text style={S.thinkLabel}>THINK ABOUT IT</Text>
        <Text style={S.reflection}>{item.reflection}</Text>

        <Pressable
          onPress={() => { haptic("light"); toggleSaved(item); }}
          style={[S.saveBtn, bookmarked && {
            backgroundColor: colors.primarySoft, borderColor: colors.primary + "55",
          }]}
          accessibilityRole="button"
          accessibilityState={{ selected: bookmarked }}
          accessibilityLabel={bookmarked ? "Remove from saved" : "Save inspiration"}
        >
          <Ionicons
            name={bookmarked ? "bookmark" : "bookmark-outline"}
            size={17}
            color={bookmarked ? colors.primaryText : colors.foreground}
          />
          <Text style={[S.saveText, bookmarked && { color: colors.primaryText }]}>
            {bookmarked ? "Saved" : "Save Inspiration"}
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header:  { paddingHorizontal: 16, paddingBottom: 4, flexDirection: "row", alignItems: "center" },
  iconBtn: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },

  eyebrow: {
    fontSize: 10, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 1.3, paddingHorizontal: 24, marginTop: 14,
  },
  inspiration: {
    fontSize: 28, lineHeight: 40, fontWeight: "700", color: c.foreground,
    letterSpacing: -0.6, paddingHorizontal: 24, marginTop: 20,
  },
  quoted:    { fontStyle: "italic", fontWeight: "600" },
  reference: {
    fontSize: 13.5, fontWeight: "700", color: c.mutedForeground,
    paddingHorizontal: 24, marginTop: 18,
  },

  gap: { height: 52 },

  thinkLabel: {
    fontSize: 10, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 1.3, paddingHorizontal: 24,
  },
  reflection: {
    fontSize: 17, lineHeight: 28, color: c.foreground,
    paddingHorizontal: 24, marginTop: 16,
  },

  saveBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9,
    marginHorizontal: 24, marginTop: 48,
    paddingVertical: 16, borderRadius: 18,
    borderWidth: 1, borderColor: c.border, backgroundColor: c.card,
  },
  saveText: { fontSize: 15, fontWeight: "700", color: c.foreground },

  missing: { fontSize: 15, color: c.mutedForeground, paddingHorizontal: 24, marginTop: 24 },
});
