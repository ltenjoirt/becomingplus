import React, { useMemo, useState } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, TextInput,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { haptic } from "../lib/haptics";
import {
  GROW_SECTIONS, growSection, growCategory, cardsForCategory,
  type GrowCard, type GrowCategoryId,
} from "../constants/growLibrary";

// ─────────────────────────────────────────────────────────────────────────────
// Grow — the full list behind "See All", a category, or search.
//
// ONE screen serves all three, because all three are the same question asked of
// the same data: which cards match? Building three screens would have meant
// three places to update every time the library changes.
//
//   /grow-section?id=know_yourself   → that section, in full
//   /grow-section?category=identity  → every card tagged identity, any section
//   /grow-section?search=1           → search across the whole library
//
// The library is the single source of truth (constants/growLibrary.ts). This
// screen holds no content of its own and no separate list of destinations.
// ─────────────────────────────────────────────────────────────────────────────

export default function GrowSectionScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const { id, category, search } = useLocalSearchParams<{
    id?: string; category?: string; search?: string;
  }>();

  const [query, setQuery] = useState("");
  const searching = search === "1";

  const section = id ? growSection(id) : undefined;
  const cat     = category ? growCategory(category) : undefined;

  // Which cards, and what to call the screen.
  const { title, subtitle, cards } = useMemo(() => {
    if (searching) {
      const q = query.trim().toLowerCase();
      const all = GROW_SECTIONS.flatMap(s => s.cards);
      return {
        title: "Search",
        subtitle: "Lessons, tools, wisdom and reflections.",
        cards: q.length < 2
          ? []
          : all.filter(c =>
              c.title.toLowerCase().includes(q) || c.blurb.toLowerCase().includes(q)),
      };
    }
    if (cat) {
      return {
        title: cat.label,
        subtitle: "Everything in the library tagged to this area.",
        cards: cardsForCategory(cat.id as GrowCategoryId),
      };
    }
    if (section) {
      return { title: section.title, subtitle: undefined, cards: section.cards };
    }
    return { title: "Grow", subtitle: undefined, cards: [] as GrowCard[] };
  }, [searching, query, cat, section]);

  const open = (card: GrowCard) => {
    if (!card.route) return;
    haptic("light");
    router.push(card.route as any);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[S.header, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={() => router.back()} hitSlop={14} style={S.backBtn}
          accessibilityRole="button" accessibilityLabel="Back to Grow">
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 48 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={S.title}>{title}</Text>
        {!!subtitle && <Text style={S.subtitle}>{subtitle}</Text>}

        {searching && (
          <View style={S.searchBox}>
            <Ionicons name="search" size={17} color={colors.mutedForeground} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search the library"
              placeholderTextColor={colors.mutedForeground + "99"}
              style={S.searchInput}
              autoFocus
              autoCorrect={false}
              accessibilityLabel="Search the Grow library"
            />
          </View>
        )}

        {cards.length === 0 ? (
          <Text style={S.empty}>
            {searching
              ? (query.trim().length < 2 ? "Type to search." : "Nothing matches that yet.")
              : "Nothing here yet."}
          </Text>
        ) : (
          <View style={{ marginTop: 22, gap: 10 }}>
            {cards.map(card => (
              <Pressable
                key={card.id}
                onPress={() => open(card)}
                disabled={!card.route}
                style={[S.row, !card.route && S.dim]}
                accessibilityRole="button"
                accessibilityLabel={`${card.title}. ${card.blurb}`}
              >
                <View style={[S.icon, { backgroundColor: colors.primarySoft }]}>
                  <Ionicons name={(card.icon as any) ?? "ellipse-outline"} size={18} color={colors.primaryText} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={S.rowTitle}>{card.title}</Text>
                  <Text style={S.rowBlurb}>{card.blurb}</Text>
                </View>
                {card.placeholder
                  ? <Text style={S.soon}>Soon</Text>
                  : <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />}
              </Pressable>
            ))}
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
  subtitle: { fontSize: 14.5, lineHeight: 21, color: c.mutedForeground, marginTop: 8 },

  searchBox: {
    flexDirection: "row", alignItems: "center", gap: 10, marginTop: 20,
    paddingHorizontal: 15, paddingVertical: 12, borderRadius: 14,
    backgroundColor: c.card, borderWidth: 1, borderColor: c.border,
  },
  searchInput: { flex: 1, fontSize: 15.5, color: c.foreground, padding: 0 },

  row: {
    flexDirection: "row", alignItems: "center", gap: 13,
    padding: 15, borderRadius: 16,
    backgroundColor: c.card, borderWidth: 1, borderColor: c.border,
  },
  icon:     { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  rowTitle: { fontSize: 15.5, fontWeight: "700", color: c.foreground },
  rowBlurb: { fontSize: 12.5, lineHeight: 18, color: c.mutedForeground, marginTop: 2 },

  empty: { fontSize: 14.5, color: c.mutedForeground, marginTop: 30 },
  dim:   { opacity: 0.55 },
  soon:  { fontSize: 10.5, fontWeight: "800", color: c.mutedForeground, letterSpacing: 0.8 },
});
