import React from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { getCategoryColor } from "../lib/growTogetherCategories";
import { getJourneyById } from "../constants/journeyCatalog";

// ─────────────────────────────────────────────────────────────────────────────
// Journey detail — the second screen of the Explore library. Presents one
// journey's overview, duration, daily commitment, benefits, and a preview, then
// a single Start Journey action. Starting always funnels back through the
// existing start flow (grow-together-category / a standalone route) so the
// one-active-journey gate and each journey's own setup are reused, not
// duplicated. Purely presentational + a router hand-off.
// ─────────────────────────────────────────────────────────────────────────────

export default function JourneyDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const S = makeStyles(colors);

  const journey = getJourneyById(id);
  const tint = journey ? getCategoryColor(journey.category, colors) : colors.primary;

  const start = () => {
    if (!journey) return;
    const s = journey.start;
    if (s.kind === "route") {
      router.push(s.route as any);
    } else if (s.kind === "marriageTopic") {
      router.push({ pathname: "/grow-together-category", params: { category: "Marriage", startTopic: s.topic } } as any);
    } else {
      router.push({ pathname: "/grow-together-category", params: { category: s.category, focus: s.focus } } as any);
    }
  };

  if (!journey) {
    return (
      <View style={[S.root, { backgroundColor: colors.background, paddingTop: insets.top + 60, alignItems: "center" }]}>
        <Text style={{ color: colors.mutedForeground }}>Journey not found.</Text>
        <Pressable onPress={() => router.back()} style={{ marginTop: 16 }}>
          <Text style={{ color: colors.primary, fontWeight: "700" }}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      {/* Nav */}
      <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={16} style={S.navBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: insets.bottom + 120 }}>
        {/* Hero */}
        <View style={[S.hero, { backgroundColor: colors.card, borderColor: tint + "20" }]}>
          <LinearGradient colors={[tint + "22", tint + "05"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFillObject} />
          <View style={[S.heroIcon, { backgroundColor: tint + "22" }]}>
            <Ionicons name={journey.icon as any} size={28} color={tint} />
          </View>
          <Text style={[S.heroLabel, { color: tint }]}>{journey.category.toUpperCase()}</Text>
          <Text style={[S.heroTitle, { color: colors.foreground }]}>{journey.title}</Text>
          <Text style={[S.heroBlurb, { color: colors.mutedForeground }]}>{journey.blurb}</Text>
        </View>

        {/* Duration + Daily commitment */}
        <View style={S.statRow}>
          <View style={[S.statChip, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
            <Ionicons name="calendar-outline" size={16} color={tint} />
            <View>
              <Text style={[S.statLabel, { color: colors.mutedForeground }]}>Duration</Text>
              <Text style={[S.statValue, { color: colors.foreground }]}>{journey.duration}</Text>
            </View>
          </View>
          <View style={[S.statChip, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
            <Ionicons name="time-outline" size={16} color={tint} />
            <View>
              <Text style={[S.statLabel, { color: colors.mutedForeground }]}>Daily</Text>
              <Text style={[S.statValue, { color: colors.foreground }]}>{journey.dailyCommitment}</Text>
            </View>
          </View>
        </View>

        {/* Overview */}
        <Text style={[S.sectionTitle, { color: colors.foreground }]}>Overview</Text>
        <Text style={[S.body, { color: colors.mutedForeground }]}>{journey.overview}</Text>

        {/* Benefits */}
        <Text style={[S.sectionTitle, { color: colors.foreground }]}>What you'll gain</Text>
        <View style={{ gap: 10 }}>
          {journey.benefits.map((b, i) => (
            <View key={i} style={S.benefitRow}>
              <Ionicons name="checkmark-circle" size={20} color={tint} />
              <Text style={[S.benefitText, { color: colors.foreground }]}>{b}</Text>
            </View>
          ))}
        </View>

        {/* Preview */}
        <Text style={[S.sectionTitle, { color: colors.foreground }]}>A preview</Text>
        <View style={[S.previewCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
          {journey.preview.map((p, i) => (
            <View key={i} style={[S.previewRow, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border + "30" }]}>
              <View style={[S.previewDot, { backgroundColor: tint }]} />
              <Text style={[S.previewText, { color: colors.foreground }]}>{p}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* Sticky Start Journey */}
      <View style={[S.footer, { paddingBottom: insets.bottom + 16, backgroundColor: colors.background, borderTopColor: colors.border + "40" }]}>
        <Pressable style={{ borderRadius: 18, overflow: "hidden" }} onPress={start}>
          <LinearGradient colors={[tint, colors.purple]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.startBtn}>
            <Text style={S.startBtnText}>Start Journey</Text>
            <Ionicons name="arrow-forward" size={18} color="#fff" />
          </LinearGradient>
        </Pressable>
      </View>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingBottom: 8 },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },

  hero: { borderRadius: 28, padding: 26, borderWidth: 1, overflow: "hidden", marginBottom: 20 },
  heroIcon: { width: 56, height: 56, borderRadius: 18, alignItems: "center", justifyContent: "center", marginBottom: 16 },
  heroLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 1.2, marginBottom: 6 },
  heroTitle: { fontSize: 26, fontWeight: "900", letterSpacing: -0.5, lineHeight: 31, marginBottom: 8 },
  heroBlurb: { fontSize: 15, lineHeight: 21, fontWeight: "500" },

  statRow: { flexDirection: "row", gap: 12, marginBottom: 24 },
  statChip: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 16, borderWidth: 1, paddingVertical: 12, paddingHorizontal: 14 },
  statLabel: { fontSize: 11, fontWeight: "700" },
  statValue: { fontSize: 14, fontWeight: "800", marginTop: 1 },

  sectionTitle: { fontSize: 17, fontWeight: "900", letterSpacing: -0.3, marginBottom: 10, marginTop: 8 },
  body: { fontSize: 15, lineHeight: 23, fontWeight: "400", marginBottom: 20 },

  benefitRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  benefitText: { fontSize: 15, fontWeight: "600", flex: 1 },

  previewCard: { borderRadius: 20, borderWidth: 1, marginTop: 4, marginBottom: 12, overflow: "hidden" },
  previewRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 15, paddingHorizontal: 18 },
  previewDot: { width: 8, height: 8, borderRadius: 4 },
  previewText: { fontSize: 14.5, fontWeight: "600", flex: 1 },

  footer: { position: "absolute", left: 0, right: 0, bottom: 0, paddingTop: 14, paddingHorizontal: 24, borderTopWidth: 1 },
  startBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 17 },
  startBtnText: { fontSize: 16, fontWeight: "800", color: "#fff" },
});
