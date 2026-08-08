import React, { useMemo } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useUser } from "../context/UserContext";
import { useTheme } from "../context/ThemeContext";
import { useCheatSheet } from "../context/CheatSheetContext";
import { CHEAT_CATEGORIES } from "../constants/cheatSheet";
import { ThemeColors } from "../constants/Themes";
import { FadeIn } from "../components/FadeIn";

// ── My Cheat Sheet Info (EDIT hub) ──────────────────────────────────────────────
// Where I fill in / edit information ABOUT MYSELF for my partner. The counts and
// the category screens this links to all operate on MY OWN items (never the
// partner's). Everything I save here becomes visible to my partner on their
// Cheat Sheet screen in real time.

export default function MyCheatSheetScreen() {
  const insets     = useSafeAreaInsets();
  const router     = useRouter();
  const { colors } = useTheme();
  const { partner } = useUser();
  const { countByCategory } = useCheatSheet();

  const S = useMemo(() => makeStyles(colors), [colors]);

  const partnerName = partner?.name?.trim().split(/\s+/)[0];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={[S.header, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={S.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
      </View>

      {/* Title block */}
      <View style={S.titleBlock}>
        <Text style={S.title}>My Cheat Sheet</Text>
        <Text style={S.subtitle}>
          {partnerName ? `What ${partnerName} sees about you.` : "What your partner sees about you."}
        </Text>
        <Text style={S.description}>
          Fill this in so your partner always knows your favorites, sizes, important dates, and the
          little things that make you feel loved. Updates appear on their cheat sheet right away.
        </Text>
      </View>

      {/* Visibility note */}
      <View style={[S.notice, { backgroundColor: colors.primary + "10", borderColor: colors.primary + "22" }]}>
        <Ionicons name="eye-outline" size={16} color={colors.primary} />
        <Text style={[S.noticeText, { color: colors.primary }]}>
          {partnerName ? `Visible to ${partnerName}` : "Visible to your partner"} — only your paired partner can see this.
        </Text>
      </View>

      {/* Category cards */}
      <View style={S.cards}>
        {CHEAT_CATEGORIES.map((cat, i) => {
          const count = countByCategory(cat.key);
          return (
            <FadeIn key={cat.key} delay={i * 55}>
              <Pressable
                onPress={cat.route ? () => router.push(cat.route as any) : undefined}
                style={({ pressed }) => [S.card, pressed && cat.route && { opacity: 0.85, transform: [{ scale: 0.995 }] }]}
                accessibilityRole="button"
                accessibilityLabel={`${cat.title}, ${count} saved`}
              >
                <View style={[S.iconTile, { backgroundColor: cat.color + "1A" }]}>
                  <Text style={S.iconEmoji}>{cat.emoji}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={S.cardTitle}>{cat.title}</Text>
                  <Text style={S.cardCount}>{count} saved</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
              </Pressable>
            </FadeIn>
          );
        })}
      </View>
    </ScrollView>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    header: { paddingHorizontal: 20, paddingBottom: 4, flexDirection: "row", alignItems: "center" },
    backBtn: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },

    titleBlock: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 8 },
    title: { fontSize: 28, fontWeight: "800", color: c.foreground, letterSpacing: -0.6 },
    subtitle: { fontSize: 16, fontWeight: "600", color: c.primary, marginTop: 6 },
    description: { fontSize: 14, color: c.mutedForeground, lineHeight: 21, marginTop: 12 },

    notice: {
      flexDirection: "row", alignItems: "center", gap: 8,
      marginHorizontal: 20, marginTop: 16, paddingHorizontal: 14, paddingVertical: 11,
      borderRadius: 14, borderWidth: 1,
    },
    noticeText: { fontSize: 12.5, fontWeight: "600", flex: 1 },

    cards: { paddingHorizontal: 20, paddingTop: 16, gap: 12 },
    card: {
      flexDirection: "row", alignItems: "center", gap: 16,
      backgroundColor: c.card, borderRadius: 20, padding: 18,
      borderWidth: 1, borderColor: c.border + "50",
      shadowColor: "#000", shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.05, shadowRadius: 12, elevation: 2,
    },
    iconTile: { width: 52, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center" },
    iconEmoji: { fontSize: 26 },
    cardTitle: { fontSize: 16, fontWeight: "700", color: c.foreground },
    cardCount: { fontSize: 13, color: c.mutedForeground, marginTop: 2 },
  });
