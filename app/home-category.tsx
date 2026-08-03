import React, { useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { getCategoryColor } from "../lib/growTogetherCategories";
import { GoalWizard } from "../components/GoalWizard";
import { FadeInView } from "../components/FadeInView";

// ─────────────────────────────────────────────────────────────────────────────
// Home category (Grow) — everything about building a shared life together.
//
// Money is no longer a standalone Grow category — it lives here as Finances.
// Wires the real, existing features (Finances → Debt Payoff, Household → Home
// Project, Shared Goals → the goal wizard); Organization and Future Planning are
// the next content build. Navigation matches the other category screens.
// ─────────────────────────────────────────────────────────────────────────────

export default function HomeCategoryScreen() {
  const insets  = useSafeAreaInsets();
  const router  = useRouter();
  const { colors } = useTheme();
  const S = makeStyles(colors);
  const [showGoalWizard, setShowGoalWizard] = useState(false);

  const tint = getCategoryColor("Home", colors);

  const available: { title: string; blurb: string; icon: string; onPress: () => void }[] = [
    { title: "Finances",     blurb: "Build a plan to become debt-free together.", icon: "wallet-outline",
      onPress: () => router.push("/debt-payoff" as any) },
    { title: "Household",    blurb: "Plan your next home project, step by step.",  icon: "construct-outline",
      onPress: () => router.push({ pathname: "/grow-together-category", params: { category: "Home", focus: "home" } } as any) },
    { title: "Shared Goals", blurb: "Set a goal and track it together.",           icon: "flag-outline",
      onPress: () => setShowGoalWizard(true) },
  ];

  const comingSoon: { title: string; blurb: string; icon: string }[] = [
    { title: "Organization",   blurb: "Bring order to your shared space and routines.", icon: "grid-outline" },
    { title: "Future Planning", blurb: "Dream and plan the life you're building.",       icon: "telescope-outline" },
  ];

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <View style={[S.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        <View style={{ alignItems: "center", gap: 8 }}>
          <View style={[S.headerIconTile, { backgroundColor: tint + "18" }]}>
            <Ionicons name="home-outline" size={22} color={tint} />
          </View>
          <Text style={[S.headerTitle, { color: colors.foreground }]} accessibilityRole="header">Home</Text>
        </View>
        <View style={S.navBtn} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 8 }} showsVerticalScrollIndicator={false}>
        <FadeInView style={{ gap: 12 }}>
        <Text style={[S.sub, { color: colors.mutedForeground }]}>Build a life you're both proud of.</Text>

        {available.map(item => (
          <Pressable
            key={item.title}
            accessibilityRole="button"
            accessibilityLabel={`${item.title}. ${item.blurb}`}
            style={({ pressed }) => [S.row, { backgroundColor: colors.card, borderColor: colors.border + "40", opacity: pressed ? 0.85 : 1 }]}
            onPress={item.onPress}
          >
            <View style={[S.rowIcon, { backgroundColor: tint + "16" }]}>
              <Ionicons name={item.icon as any} size={22} color={tint} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[S.rowTitle, { color: colors.foreground }]}>{item.title}</Text>
              <Text style={[S.rowBlurb, { color: colors.mutedForeground }]} numberOfLines={1}>{item.blurb}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.mutedForeground} />
          </Pressable>
        ))}

        <Text style={[S.sectionLabel, { color: colors.mutedForeground, marginTop: 12 }]}>COMING SOON</Text>
        {comingSoon.map(item => (
          <View key={item.title} style={[S.row, { backgroundColor: colors.card, borderColor: colors.border + "30", opacity: 0.6 }]}>
            <View style={[S.rowIcon, { backgroundColor: colors.mutedForeground + "12" }]}>
              <Ionicons name={item.icon as any} size={22} color={colors.mutedForeground} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[S.rowTitle, { color: colors.foreground }]}>{item.title}</Text>
              <Text style={[S.rowBlurb, { color: colors.mutedForeground }]} numberOfLines={1}>{item.blurb}</Text>
            </View>
            <View style={[S.comingPill, { backgroundColor: colors.mutedForeground + "18" }]}>
              <Text style={[S.comingText, { color: colors.mutedForeground }]}>Coming Soon</Text>
            </View>
          </View>
        ))}
        </FadeInView>
      </ScrollView>

      <GoalWizard visible={showGoalWizard} onClose={() => setShowGoalWizard(false)} />
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 12 },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerIconTile: { width: 44, height: 44, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 13, fontWeight: "800" },
  sub: { fontSize: 14, lineHeight: 20, marginBottom: 8 },
  sectionLabel: { fontSize: 10.5, fontWeight: "800", letterSpacing: 0.8, textTransform: "uppercase", marginTop: 8, marginBottom: 2 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 20, padding: 16, borderWidth: 1 },
  rowIcon: { width: 46, height: 46, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  rowTitle: { fontSize: 16, fontWeight: "800", letterSpacing: -0.2 },
  rowBlurb: { fontSize: 13, marginTop: 3, lineHeight: 17, fontWeight: "400" },
  comingPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  comingText: { fontSize: 10.5, fontWeight: "800" },
});
