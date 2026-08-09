import React from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { getCategoryColor } from "../lib/growTogetherCategories";
import { FadeInView } from "../components/FadeInView";

// ─────────────────────────────────────────────────────────────────────────────
// Health category (Grow) — build healthy habits together.
//
// Wires the real, existing experiences without regressing them:
//   • Fitness Journey → /fitness (personalized workout plan, streak, partner
//     comparison, and Apple Health / HealthKit step syncing — unchanged).
//   • Step Challenge → /step-showdown (Step Showdown).
// Nutrition / Water / Sleep / Wellness are the next content build. Navigation
// matches the other category screens.
// ─────────────────────────────────────────────────────────────────────────────

export default function HealthCategoryScreen() {
  const insets  = useSafeAreaInsets();
  const router  = useRouter();
  const { colors } = useTheme();
  const S = makeStyles(colors);

  const tint = getCategoryColor("Fitness", colors);

  const available: { title: string; blurb: string; icon: string; onPress: () => void }[] = [
    { title: "Fitness Journey", blurb: "Your workout plan, streak & Apple Health steps.", icon: "barbell-outline",
      onPress: () => router.push("/fitness" as any) },
  ];

  const comingSoon: { title: string; blurb: string; icon: string }[] = [
    // Step Challenge moved here: it is a head-to-head step race and needs a
    // second person. Disabled in Before+ (see _disabled/app/step-showdown.tsx).
    { title: "Step Challenge", blurb: "A daily step goal to push yourself.", icon: "footsteps-outline" },
    { title: "Nutrition", blurb: "Eat well, one meal at a time.", icon: "nutrition-outline" },
    { title: "Water",     blurb: "Stay hydrated and build the habit.", icon: "water-outline" },
    { title: "Sleep",     blurb: "Build restful nighttime rhythms.",        icon: "moon-outline" },
    { title: "Wellness",  blurb: "Care for your mind and body.",       icon: "leaf-outline" },
  ];

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <View style={[S.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        <View style={{ alignItems: "center", gap: 8 }}>
          <View style={[S.headerIconTile, { backgroundColor: tint + "18" }]}>
            <Ionicons name="barbell-outline" size={22} color={tint} />
          </View>
          <Text style={[S.headerTitle, { color: colors.foreground }]} accessibilityRole="header">Health</Text>
        </View>
        <View style={S.navBtn} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 8 }} showsVerticalScrollIndicator={false}>
        <FadeInView style={{ gap: 12 }}>
        <Text style={[S.sub, { color: colors.mutedForeground }]}>Build healthy habits.</Text>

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
