import React from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { getCategoryColor } from "../lib/growTogetherCategories";
import { relContentFor } from "../lib/relationshipContent";
import { FadeInView } from "../components/FadeInView";
import { useFaithJourney } from "../context/FaithJourneyContext";
import { currentDayNumber, totalDays, faithProgressPercent, isFaithJourneyComplete } from "../lib/faithJourneyService";

// ─────────────────────────────────────────────────────────────────────────────
// Faith category (Grow) — LONG-TERM guided spiritual growth.
//
// CRITICAL: this is NOT the Home "Today's Devotional". Today's Devotional is the
// quick daily habit (Home → Today's Priorities). Faith Journey is a guided,
// multi-day learning experience with its OWN independent progress. The two are
// never named the same and never share progress — an explicit callout on this
// screen makes the distinction unmissable.
//
// Personalized by relationship status via relContentFor().faithEmphasis
// (Dating → Christ-Centered Dating / Purity …, Married → Marriage Foundations /
// Serving Together …). Navigation is identical across statuses; only the focus
// content changes.
// ─────────────────────────────────────────────────────────────────────────────

export default function FaithCategoryScreen() {
  const insets  = useSafeAreaInsets();
  const router  = useRouter();
  const { colors } = useTheme();
  const { user }   = useUser();
  const S = makeStyles(colors);

  const tint  = getCategoryColor("Faith", colors);
  const focus = relContentFor(user?.relationshipType).faithEmphasis;

  // Live Faith Journey state (independent of Today's Devotional).
  const { progress: fjProgress, journey: fjJourney } = useFaithJourney();
  const fjStarted  = !!fjProgress;
  const fjComplete = !!fjProgress && isFaithJourneyComplete(fjProgress, fjJourney);
  const fjPct      = fjProgress ? faithProgressPercent(fjProgress, fjJourney) : 0;
  const fjStatus   = !fjStarted ? "Not started"
    : fjComplete ? "Complete"
    : `Day ${currentDayNumber(fjProgress!, fjJourney)} of ${totalDays(fjJourney)}`;
  const fjCta = fjStarted ? (fjComplete ? "Review" : "Continue") : "Start";

  // Available now vs. on the way. Living Your Faith (the monthly mission) is a
  // real, independent faith experience and ships today; the multi-day guided
  // tracks are the next content build.
  const comingSoon: { title: string; blurb: string; icon: string }[] = [
    { title: "Prayer Together",    blurb: "A guided rhythm of praying together.",        icon: "hand-left-outline" },
    { title: "Bible Reading Plans", blurb: "Read through Scripture together, day by day.", icon: "book-outline" },
    { title: "Scripture Memory",   blurb: "Hide God's word in your hearts, together.",   icon: "bookmark-outline" },
  ];

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <View style={[S.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        <View style={{ alignItems: "center", gap: 8 }}>
          <View style={[S.headerIconTile, { backgroundColor: tint + "18" }]}>
            <Ionicons name="book-outline" size={22} color={tint} />
          </View>
          <Text style={[S.headerTitle, { color: colors.foreground }]} accessibilityRole="header">Faith</Text>
        </View>
        <View style={S.navBtn} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 8 }} showsVerticalScrollIndicator={false}>
        <FadeInView style={{ gap: 12 }}>
        <Text style={[S.sub, { color: colors.mutedForeground }]}>Grow closer to God together.</Text>

        {/* Faith Journey — the flagship, personalized. Long-term guided growth,
            with its own progress (independent of Today's Devotional). */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Faith Journey: ${fjJourney.title}. ${fjStatus}. ${fjCta}.`}
          style={({ pressed }) => [S.flagship, { backgroundColor: colors.card, borderColor: tint + "22", opacity: pressed ? 0.9 : 1 }]}
          onPress={() => router.push("/faith-journey" as any)}
        >
          <LinearGradient colors={[tint + "22", tint + "05"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFillObject} />
          <View style={[S.flagshipIcon, { backgroundColor: tint + "22" }]}>
            <Ionicons name="compass-outline" size={24} color={tint} />
          </View>
          <Text style={[S.flagshipLabel, { color: tint }]}>FAITH JOURNEY · {fjStatus.toUpperCase()}</Text>
          <Text style={[S.flagshipTitle, { color: colors.foreground }]}>{fjJourney.title}</Text>
          <Text style={[S.flagshipBlurb, { color: colors.mutedForeground }]}>
            A guided, multi-day path — separate from Today's Devotional, with its own progress. Tailored to where you are.
          </Text>
          {fjStarted ? (
            <View style={{ marginTop: 14 }}>
              <View style={[S.fjTrack, { backgroundColor: colors.border }]}>
                <View style={[S.fjFill, { width: `${fjPct}%`, backgroundColor: tint }]} />
              </View>
            </View>
          ) : (
            <View style={S.chips}>
              {focus.slice(0, 4).map(f => (
                <View key={f} style={[S.chip, { backgroundColor: tint + "14", borderColor: tint + "30" }]}>
                  <Text style={[S.chipText, { color: tint }]}>{f}</Text>
                </View>
              ))}
            </View>
          )}
          <View style={[S.flagshipCta, { backgroundColor: tint }]}>
            <Text style={S.flagshipCtaText}>{fjCta === "Start" ? "Start Faith Journey" : `${fjCta} Journey`}</Text>
            <Ionicons name="arrow-forward" size={16} color="#fff" />
          </View>
        </Pressable>

        {/* Distinction callout — Today's Devotional vs Faith Journey. */}
        <View style={[S.callout, { backgroundColor: tint + "0E", borderColor: tint + "22" }]}>
          <Ionicons name="information-circle-outline" size={18} color={tint} />
          <Text style={[S.calloutText, { color: colors.foreground }]}>
            <Text style={{ fontWeight: "800" }}>Today's Devotional</Text> lives on your Home screen — a quick daily habit.{" "}
            <Text style={{ fontWeight: "800" }}>Faith Journey</Text> is your long-term guided growth. Progress is tracked separately.
          </Text>
        </View>

        <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>AVAILABLE NOW</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Living Your Faith. This month's guided faith mission."
          style={({ pressed }) => [S.row, { backgroundColor: colors.card, borderColor: colors.border + "40", opacity: pressed ? 0.85 : 1 }]}
          onPress={() => router.push("/living-your-faith" as any)}
        >
          <View style={[S.rowIcon, { backgroundColor: tint + "16" }]}>
            <Ionicons name="flame-outline" size={22} color={tint} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[S.rowTitle, { color: colors.foreground }]}>Living Your Faith</Text>
            <Text style={[S.rowBlurb, { color: colors.mutedForeground }]} numberOfLines={1}>This month's guided faith mission.</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.mutedForeground} />
        </Pressable>

        <Text style={[S.sectionLabel, { color: colors.mutedForeground, marginTop: 12 }]}>MORE FAITH JOURNEYS</Text>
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

  flagship: { borderRadius: 26, padding: 24, borderWidth: 1, overflow: "hidden" },
  flagshipIcon: { width: 52, height: 52, borderRadius: 17, alignItems: "center", justifyContent: "center", marginBottom: 14 },
  flagshipLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 1.2, marginBottom: 6 },
  flagshipTitle: { fontSize: 21, fontWeight: "900", letterSpacing: -0.4, lineHeight: 26, marginBottom: 6 },
  flagshipBlurb: { fontSize: 14, lineHeight: 20, fontWeight: "500" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 14 },
  chip: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 20, borderWidth: 1 },
  chipText: { fontSize: 12, fontWeight: "700" },
  fjTrack: { height: 8, borderRadius: 4, overflow: "hidden" },
  fjFill: { height: 8, borderRadius: 4 },
  flagshipCta: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 14, paddingVertical: 14, marginTop: 18 },
  flagshipCtaText: { fontSize: 15, fontWeight: "800", color: "#fff" },

  callout: { flexDirection: "row", gap: 10, alignItems: "flex-start", borderRadius: 16, borderWidth: 1, padding: 14 },
  calloutText: { flex: 1, fontSize: 13, lineHeight: 19, fontWeight: "500" },

  row: { flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 20, padding: 16, borderWidth: 1 },
  rowIcon: { width: 46, height: 46, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  rowTitle: { fontSize: 16, fontWeight: "800", letterSpacing: -0.2 },
  rowBlurb: { fontSize: 13, marginTop: 3, lineHeight: 17, fontWeight: "400" },
  comingPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  comingText: { fontSize: 10.5, fontWeight: "800" },
});
