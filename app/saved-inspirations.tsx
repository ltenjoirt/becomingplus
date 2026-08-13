import React, { useMemo } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useInspiration } from "../context/InspirationContext";
import { haptic } from "../lib/haptics";
import { getSavedInspirations, getInspirationById } from "../lib/inspiration";
import { CATEGORY_LABEL, type InspirationCategory } from "../constants/inspiration";
import { longDateLabel } from "../lib/calendarGrid";

// ─────────────────────────────────────────────────────────────────────────────
// Saved inspirations.
//
// Everything bookmarked, newest first, with the reflection included — the
// reason to come back here is usually the Think About It rather than the line.
//
// Records are joined back to the live library by id (`getSavedInspirations`),
// so a saved card shows current wording and still renders from its stored
// snapshot if an item is ever retired. Removing a bookmark deletes only the
// bookmark; the inspiration itself is library content and is untouched.
// ─────────────────────────────────────────────────────────────────────────────

export default function SavedInspirationsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { saved, toggleSaved } = useInspiration();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const items = useMemo(() => getSavedInspirations(saved), [saved]);

  const remove = (id: string) => {
    haptic("light");
    const live = getInspirationById(id);
    // Removing needs the library item; if it has been retired, the record is
    // dropped straight from the store instead.
    if (live) toggleSaved(live);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[S.header, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={() => router.back()} hitSlop={14} style={S.iconBtn}
          accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 48 }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={S.title}>Saved</Text>

        {items.length === 0 ? (
          <Text style={S.empty}>
            Nothing saved yet. Tap the bookmark on an inspiration to keep it here.
          </Text>
        ) : (
          <View style={S.list}>
            {items.map(item => (
              <View key={item.id} style={S.card}>
                <View style={S.cardTop}>
                  <Text style={S.eyebrow}>
                    {CATEGORY_LABEL[item.category as InspirationCategory] ?? item.category}
                  </Text>
                  <Pressable
                    onPress={() => remove(item.id)}
                    hitSlop={14}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove "${item.inspiration}" from saved`}
                  >
                    <Ionicons name="bookmark" size={17} color={colors.primaryText} />
                  </Pressable>
                </View>

                <Text style={[S.inspiration, !!item.reference && S.quoted]}>
                  {item.reference ? `“${item.inspiration}”` : item.inspiration}
                </Text>
                {!!item.reference && <Text style={S.reference}>{item.reference}</Text>}

                {!!item.reflection && (
                  <>
                    <Text style={S.thinkLabel}>THINK ABOUT IT</Text>
                    <Text style={S.reflection}>{item.reflection}</Text>
                  </>
                )}

                {!!item.savedOn && (
                  <Text style={S.savedOn}>Saved {longDateLabel(item.savedOn)}</Text>
                )}
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header:  { paddingHorizontal: 16, paddingBottom: 4, flexDirection: "row", alignItems: "center" },
  iconBtn: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },

  title: {
    fontSize: 30, fontWeight: "800", color: c.foreground,
    letterSpacing: -0.7, marginTop: 8, paddingHorizontal: 20,
  },
  empty: {
    fontSize: 14.5, lineHeight: 22, color: c.mutedForeground,
    marginTop: 22, paddingHorizontal: 20,
  },

  list: { paddingHorizontal: 20, marginTop: 24, gap: 12 },
  card: {
    backgroundColor: c.card, borderRadius: 22,
    borderWidth: 1, borderColor: c.border + "70",
    paddingHorizontal: 20, paddingTop: 18, paddingBottom: 20,
  },
  cardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  eyebrow: { fontSize: 9.5, fontWeight: "800", color: c.mutedForeground, letterSpacing: 1.2, flex: 1 },

  inspiration: {
    fontSize: 18, lineHeight: 27, fontWeight: "700",
    color: c.foreground, letterSpacing: -0.3, marginTop: 14,
  },
  quoted:    { fontStyle: "italic", fontWeight: "600" },
  reference: { fontSize: 12, fontWeight: "700", color: c.mutedForeground, marginTop: 10 },

  thinkLabel: {
    fontSize: 9.5, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 1.2, marginTop: 22,
  },
  reflection: { fontSize: 14.5, lineHeight: 23, color: c.foreground, marginTop: 10 },

  savedOn: { fontSize: 12, color: c.mutedForeground, marginTop: 20 },
});
