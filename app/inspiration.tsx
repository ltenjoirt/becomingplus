import React, { useMemo, useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useInspiration } from "../context/InspirationContext";
import { useLocalDateKey } from "../lib/dailyCycle";
import { devNow } from "../lib/devClock";
import { haptic } from "../lib/haptics";
import { faithEnabled } from "../constants/onboardingContent";
import {
  getDailyInspiration, inspirationCategories, isSaved,
  type InspirationCategory,
} from "../lib/inspiration";
import { CATEGORY_LABEL } from "../constants/inspiration";
import { TodaysInspirationCard } from "../components/TodaysInspirationCard";

// ─────────────────────────────────────────────────────────────────────────────
// Inspiration.
//
// One card. Not a feed.
//
// Each category holds fifty inspirations and shows exactly one per local
// calendar day, so this screen has a floor and a ceiling: there is always
// something here, and there is never more of it by scrolling. Switching
// category shows that category's day — it does not reroll anything, because
// nothing is rolled. See lib/dailyInspiration.
//
// The card carries the inspiration alone. Tapping it turns the SAME card over
// to its Think About It question — no push, no modal, so the question stays
// attached to the line that prompted it.
// ─────────────────────────────────────────────────────────────────────────────

export default function InspirationScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useUser();
  const { saved, toggleSaved } = useInspiration();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const dateKey = useLocalDateKey();          // re-renders at local midnight
  const faithOn = faithEnabled(user?.faithPreference);

  const categories = useMemo(() => inspirationCategories(faithOn), [faithOn]);
  const [selected, setSelected] = useState<InspirationCategory>(() => categories[0]);

  // Today's card for the selected category. Recomputed only when the category
  // or the calendar day changes — and identical every time for a given pair.
  const item = useMemo(
    () => getDailyInspiration(selected, devNow()),
    [selected, dateKey],   // eslint-disable-line react-hooks/exhaustive-deps
  );

  const savedCount = Object.keys(saved).length;
  const bookmarked = !!item && isSaved(saved, item.id);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[S.header, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={() => router.back()} hitSlop={14} style={S.iconBtn}
          accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pressable
          onPress={() => { haptic("light"); router.push("/saved-inspirations"); }}
          hitSlop={14} style={S.iconBtn}
          accessibilityRole="button"
          accessibilityLabel={savedCount > 0 ? `Saved inspirations, ${savedCount}` : "Saved inspirations"}
        >
          <Ionicons name="bookmark-outline" size={21} color={colors.foreground} />
          {savedCount > 0 && <View style={S.dot} />}
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 48 }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={S.title}>Inspiration</Text>
        <Text style={S.subtitle}>Browse when you want to. Nothing here is required.</Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={S.pillRow}
        >
          {categories.map(c => (
            <Pressable
              key={c}
              onPress={() => { haptic("light"); setSelected(c); }}
              style={[S.pill, c === selected && {
                backgroundColor: colors.primarySoft, borderColor: colors.primary + "55",
              }]}
              accessibilityRole="button"
              accessibilityState={{ selected: c === selected }}
            >
              <Text style={[S.pillText, c === selected && {
                color: colors.primaryText, fontWeight: "800",
              }]}>
                {CATEGORY_LABEL[c]}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {item && (
          <TodaysInspirationCard
            key={item.id}          /* a new category starts on the front face */
            item={item}
            saved={bookmarked}
            onToggleSave={() => toggleSaved(item)}
            colors={colors}
            style={S.card}
          />
        )}
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header:  { paddingHorizontal: 16, paddingBottom: 4, flexDirection: "row", alignItems: "center" },
  iconBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  dot: {
    position: "absolute", top: 9, right: 8,
    width: 6, height: 6, borderRadius: 3, backgroundColor: c.primary,
  },

  title: {
    fontSize: 30, fontWeight: "800", color: c.foreground,
    letterSpacing: -0.7, marginTop: 8, paddingHorizontal: 20,
  },
  subtitle: {
    fontSize: 14.5, lineHeight: 21, color: c.mutedForeground,
    marginTop: 8, paddingHorizontal: 20,
  },

  pillRow: { paddingHorizontal: 20, paddingRight: 34, gap: 8, marginTop: 24, paddingBottom: 4 },
  pill: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 99,
    borderWidth: 1, borderColor: c.border, backgroundColor: c.card,
  },
  pillText: { fontSize: 12, fontWeight: "700", color: c.mutedForeground, letterSpacing: 0.5 },

  // The card owns its own surface; the screen only places it.
  card: { marginHorizontal: 20, marginTop: 26 },
});
