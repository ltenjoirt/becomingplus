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

// ─────────────────────────────────────────────────────────────────────────────
// Relationships category (renamed from "Marriage") — supports every couple.
//
// Personalized by relationship status: the flagship journey at the top swaps
// name/blurb (Dating → Preparing for Marriage, Engaged → Marriage Preparation,
// Married → Marriage Foundations) — never both, no duplicates. Navigation is
// identical across statuses; only the flagship content changes. The guided
// journeys (Communication / Conflict Resolution / Trust) reuse the shared
// journey-detail flow; the tools route straight to their own screens.
// ─────────────────────────────────────────────────────────────────────────────

// Guided multi-day journeys (Marriage Journey topics) → shared detail screen.
const JOURNEYS: { id: string; title: string; blurb: string; icon: string }[] = [
  { id: "marriage-communication",       title: "Communication",      blurb: "Speak and listen with intention.",         icon: "chatbubbles-outline" },
  { id: "marriage-conflict_resolution", title: "Conflict Resolution", blurb: "Move through disagreements as teammates.", icon: "git-compare-outline" },
  { id: "marriage-trust",               title: "Trust",              blurb: "Build honesty and security together.",     icon: "shield-checkmark-outline" },
];

// Date Night now lives inside Relationships (moved from a top-level Grow
// category). The Wheel keeps all its modes/filters (At Home / Going Out / Budget
// / Adventure / Surprise Me) and its Saved Dates, Itineraries, and History are
// preserved on their own screens.
const DATE_NIGHT: { route: string; title: string; blurb: string; icon: string }[] = [
  { route: "/date-wheel",   title: "Date Night Wheel", blurb: "At Home · Going Out · Budget · Adventure · Surprise Me.", icon: "wine-outline" },
  { route: "/saved-dates",  title: "Saved Dates",      blurb: "Your saved date ideas and itineraries.",                icon: "bookmark-outline" },
  { route: "/date-history", title: "Date History",     blurb: "Look back on dates you've shared.",                     icon: "time-outline" },
];

// Guided one-off tools → their own routes. The standalone conflict tool is
// framed as an in-the-moment aid ("Resolve a Conflict") so it never reads as a
// duplicate of the Conflict Resolution journey above.
const TOOLS: { route: string; title: string; blurb: string; icon: string }[] = [
  { route: "/love-languages",          title: "Love Languages",         blurb: "Discover how you each feel loved.",          icon: "heart-half-outline" },
  { route: "/deep-conversations",      title: "Conversation Starters",  blurb: "Guided prompts for meaningful talks.",       icon: "chatbubble-ellipses-outline" },
  { route: "/communication-exercises", title: "Communication Exercises", blurb: "Short exercises to build healthy habits.",  icon: "chatbox-ellipses-outline" },
  { route: "/conflict-resolution",     title: "Resolve a Conflict",     blurb: "A calm, guided path through a disagreement.", icon: "hand-left-outline" },
];

export default function RelationshipsCategoryScreen() {
  const insets  = useSafeAreaInsets();
  const router  = useRouter();
  const { colors } = useTheme();
  const { user }   = useUser();
  const S = makeStyles(colors);

  const tint     = getCategoryColor("Marriage", colors);
  const flagship = relContentFor(user?.relationshipType).flagship;

  const Row = ({ title, blurb, icon, onPress }: { title: string; blurb: string; icon: string; onPress: () => void }) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${blurb}`}
      style={({ pressed }) => [S.row, { backgroundColor: colors.card, borderColor: colors.border + "40", opacity: pressed ? 0.85 : 1 }]}
      onPress={onPress}
    >
      <View style={[S.rowIcon, { backgroundColor: tint + "16" }]}>
        <Ionicons name={icon as any} size={22} color={tint} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[S.rowTitle, { color: colors.foreground }]}>{title}</Text>
        <Text style={[S.rowBlurb, { color: colors.mutedForeground }]} numberOfLines={1}>{blurb}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.mutedForeground} />
    </Pressable>
  );

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <View style={[S.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        <View style={{ alignItems: "center", gap: 8 }}>
          <View style={[S.headerIconTile, { backgroundColor: tint + "18" }]}>
            <Ionicons name="heart-outline" size={22} color={tint} />
          </View>
          <Text style={[S.headerTitle, { color: colors.foreground }]} accessibilityRole="header">Relationships</Text>
        </View>
        <View style={S.navBtn} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 8 }} showsVerticalScrollIndicator={false}>
        <FadeInView style={{ gap: 12 }}>
        <Text style={[S.sub, { color: colors.mutedForeground }]}>Strengthen your relationship intentionally.</Text>

        {/* Flagship — personalized to relationship status. Opens the guided
            Marriage Journey course (same nav for every status). */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Recommended for you: ${flagship.title}. ${flagship.blurb} Start journey.`}
          style={[S.flagship, { backgroundColor: colors.card, borderColor: tint + "22" }]}
          onPress={() => router.push({ pathname: "/grow-together-category", params: { category: "Marriage", focus: "book" } } as any)}
        >
          <LinearGradient colors={[tint + "22", tint + "05"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFillObject} />
          <View style={[S.flagshipIcon, { backgroundColor: tint + "22" }]}>
            <Ionicons name="sparkles-outline" size={24} color={tint} />
          </View>
          <Text style={[S.flagshipLabel, { color: tint }]}>RECOMMENDED FOR YOU</Text>
          <Text style={[S.flagshipTitle, { color: colors.foreground }]}>{flagship.title}</Text>
          <Text style={[S.flagshipBlurb, { color: colors.mutedForeground }]}>{flagship.blurb}</Text>
          <View style={[S.flagshipCta, { backgroundColor: tint }]}>
            <Text style={S.flagshipCtaText}>Start Journey</Text>
            <Ionicons name="arrow-forward" size={16} color="#fff" />
          </View>
        </Pressable>

        <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>GUIDED JOURNEYS</Text>
        {JOURNEYS.map(j => (
          <Row key={j.id} title={j.title} blurb={j.blurb} icon={j.icon}
            onPress={() => router.push({ pathname: "/journey-detail", params: { id: j.id } } as any)} />
        ))}

        <Text style={[S.sectionLabel, { color: colors.mutedForeground, marginTop: 12 }]}>DATE NIGHT</Text>
        {DATE_NIGHT.map(t => (
          <Row key={t.route} title={t.title} blurb={t.blurb} icon={t.icon}
            onPress={() => router.push(t.route as any)} />
        ))}

        <Text style={[S.sectionLabel, { color: colors.mutedForeground, marginTop: 12 }]}>TOOLS</Text>
        {TOOLS.map(t => (
          <Row key={t.route} title={t.title} blurb={t.blurb} icon={t.icon}
            onPress={() => router.push(t.route as any)} />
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

  flagship: { borderRadius: 26, padding: 24, borderWidth: 1, overflow: "hidden", marginBottom: 8 },
  flagshipIcon: { width: 52, height: 52, borderRadius: 17, alignItems: "center", justifyContent: "center", marginBottom: 14 },
  flagshipLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 1.2, marginBottom: 6 },
  flagshipTitle: { fontSize: 22, fontWeight: "900", letterSpacing: -0.4, lineHeight: 27, marginBottom: 6 },
  flagshipBlurb: { fontSize: 14, lineHeight: 20, fontWeight: "500" },
  flagshipCta: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 14, paddingVertical: 14, marginTop: 18 },
  flagshipCtaText: { fontSize: 15, fontWeight: "800", color: "#fff" },

  row: { flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 20, padding: 16, borderWidth: 1 },
  rowIcon: { width: 46, height: 46, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  rowTitle: { fontSize: 16, fontWeight: "800", letterSpacing: -0.2 },
  rowBlurb: { fontSize: 13, marginTop: 3, lineHeight: 17, fontWeight: "400" },
});
