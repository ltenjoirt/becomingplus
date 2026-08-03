import React from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useFaithJourney } from "../context/FaithJourneyContext";
import { getCategoryColor } from "../lib/growTogetherCategories";
import {
  currentDay, currentDayNumber, totalDays, faithProgressPercent,
  isFaithJourneyComplete, myDayDone,
} from "../lib/faithJourneyService";
import { FadeInView } from "../components/FadeInView";

// ─────────────────────────────────────────────────────────────────────────────
// Faith Journey screen — the LONG-TERM guided course (NOT Today's Devotional).
// Renders the current day (verse → devotional → reflection → prayer), the shared
// progress, and a single complete/waiting action. All state comes from
// FaithJourneyContext (independent couple-shared store).
// ─────────────────────────────────────────────────────────────────────────────

export default function FaithJourneyScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { partner } = useUser();
  const { progress, journey, isP1, hasPartner, startFaithJourney, completeCurrentDay } = useFaithJourney();
  const S = makeStyles(colors);
  const tint = getCategoryColor("Faith", colors);

  const started  = !!progress;
  const total    = totalDays(journey);
  const complete = !!progress && isFaithJourneyComplete(progress, journey);
  const dayNum   = progress ? currentDayNumber(progress, journey) : 1;
  const day      = progress ? currentDay(progress, journey) : journey.days[0];
  const pct      = progress ? faithProgressPercent(progress, journey) : 0;
  const waiting  = !!progress && hasPartner && myDayDone(progress, isP1);
  const partnerName = partner?.name ?? "your partner";

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <View style={[S.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        <View style={{ alignItems: "center", gap: 2 }}>
          <Text style={[S.headerTitle, { color: colors.foreground }]} accessibilityRole="header">Faith Journey</Text>
          <Text style={[S.headerSub, { color: colors.mutedForeground }]}>{journey.title}</Text>
        </View>
        <View style={S.navBtn} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 8, paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
        <FadeInView style={{ gap: 16 }}>
          {/* Progress */}
          {started && (
            <View>
              <View style={S.progressRow}>
                <Text style={[S.progressLabel, { color: colors.foreground }]}>
                  {complete ? "Journey complete" : `Day ${dayNum} of ${total}`}
                </Text>
                <Text style={[S.progressPct, { color: tint }]}>{pct}%</Text>
              </View>
              <View style={[S.track, { backgroundColor: colors.border }]}>
                <View style={[S.fill, { width: `${pct}%`, backgroundColor: tint }]} />
              </View>
            </View>
          )}

          {/* Not started */}
          {!started && (
            <View style={[S.card, { backgroundColor: colors.card, borderColor: tint + "22" }]}>
              <LinearGradient colors={[tint + "18", tint + "04"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFillObject} />
              <View style={[S.iconTile, { backgroundColor: tint + "22" }]}>
                <Ionicons name="compass-outline" size={26} color={tint} />
              </View>
              <Text style={[S.bigTitle, { color: colors.foreground }]}>{journey.title}</Text>
              <Text style={[S.body, { color: colors.mutedForeground }]}>{journey.subtitle}</Text>
              <Text style={[S.meta, { color: colors.mutedForeground }]}>{total} days · a few minutes a day · separate from Today's Devotional</Text>
              <Pressable style={{ borderRadius: 16, overflow: "hidden", marginTop: 18 }} onPress={startFaithJourney} accessibilityRole="button" accessibilityLabel={`Start ${journey.title}`}>
                <LinearGradient colors={[tint, colors.purple]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.cta}>
                  <Text style={S.ctaText}>Start Faith Journey</Text>
                  <Ionicons name="arrow-forward" size={16} color="#fff" />
                </LinearGradient>
              </Pressable>
            </View>
          )}

          {/* Complete */}
          {complete && (
            <View style={[S.card, { backgroundColor: colors.card, borderColor: tint + "22", alignItems: "center" }]}>
              <View style={[S.iconTile, { backgroundColor: tint + "22" }]}>
                <Ionicons name="checkmark-circle" size={28} color={tint} />
              </View>
              <Text style={[S.bigTitle, { color: colors.foreground, textAlign: "center" }]}>You finished {journey.title}!</Text>
              <Text style={[S.body, { color: colors.mutedForeground, textAlign: "center" }]}>
                You walked through {total} days of growth together. Keep the rhythms you've built going.
              </Text>
            </View>
          )}

          {/* Current day */}
          {started && !complete && (
            <>
              <Text style={[S.dayTitle, { color: colors.foreground }]}>{day.title}</Text>

              <View style={[S.verseCard, { backgroundColor: tint + "10", borderColor: tint + "26" }]}>
                <Ionicons name="book-outline" size={16} color={tint} />
                <Text style={[S.verse, { color: colors.foreground }]}>{day.verse}</Text>
              </View>

              <Text style={[S.sectionLabel, { color: tint }]}>DEVOTIONAL</Text>
              <Text style={[S.body, { color: colors.foreground }]}>{day.devotional}</Text>

              <Text style={[S.sectionLabel, { color: tint }]}>REFLECT TOGETHER</Text>
              <View style={[S.softCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
                <Text style={[S.reflect, { color: colors.foreground }]}>{day.reflection}</Text>
              </View>

              <Text style={[S.sectionLabel, { color: tint }]}>PRAYER</Text>
              <View style={[S.softCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
                <Text style={[S.prayer, { color: colors.mutedForeground }]}>{day.prayer}</Text>
              </View>

              {waiting ? (
                <View style={[S.waiting, { backgroundColor: tint + "12", borderColor: tint + "2A" }]}>
                  <Ionicons name="hourglass-outline" size={18} color={tint} />
                  <Text style={[S.waitingText, { color: colors.foreground }]}>Done — waiting for {partnerName} to finish Day {dayNum}.</Text>
                </View>
              ) : (
                <Pressable style={{ borderRadius: 16, overflow: "hidden", marginTop: 6 }} onPress={completeCurrentDay} accessibilityRole="button" accessibilityLabel={`Mark Day ${dayNum} complete`}>
                  <LinearGradient colors={[tint, colors.purple]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.cta}>
                    <Text style={S.ctaText}>Mark Day {dayNum} Complete</Text>
                    <Ionicons name="checkmark" size={18} color="#fff" />
                  </LinearGradient>
                </Pressable>
              )}
            </>
          )}
        </FadeInView>
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 12 },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 15, fontWeight: "900", letterSpacing: -0.3 },
  headerSub: { fontSize: 11.5, fontWeight: "600" },

  progressRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  progressLabel: { fontSize: 14, fontWeight: "800" },
  progressPct: { fontSize: 14, fontWeight: "800" },
  track: { height: 8, borderRadius: 4, overflow: "hidden" },
  fill: { height: 8, borderRadius: 4 },

  card: { borderRadius: 24, padding: 24, borderWidth: 1, overflow: "hidden" },
  iconTile: { width: 54, height: 54, borderRadius: 17, alignItems: "center", justifyContent: "center", marginBottom: 14 },
  bigTitle: { fontSize: 22, fontWeight: "900", letterSpacing: -0.4, lineHeight: 27, marginBottom: 8 },
  meta: { fontSize: 12.5, fontWeight: "600", marginTop: 12 },

  dayTitle: { fontSize: 24, fontWeight: "900", letterSpacing: -0.5, lineHeight: 29, marginTop: 4 },
  verseCard: { flexDirection: "row", gap: 10, alignItems: "flex-start", borderRadius: 18, borderWidth: 1, padding: 16 },
  verse: { flex: 1, fontSize: 15, lineHeight: 22, fontWeight: "600", fontStyle: "italic" },
  sectionLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 1, marginTop: 4 },
  body: { fontSize: 15.5, lineHeight: 24, fontWeight: "400" },
  softCard: { borderRadius: 18, borderWidth: 1, padding: 16 },
  reflect: { fontSize: 15.5, lineHeight: 23, fontWeight: "700" },
  prayer: { fontSize: 15, lineHeight: 23, fontWeight: "500", fontStyle: "italic" },

  waiting: { flexDirection: "row", gap: 10, alignItems: "center", borderRadius: 16, borderWidth: 1, padding: 16, marginTop: 6 },
  waitingText: { flex: 1, fontSize: 14, fontWeight: "700" },

  cta: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16 },
  ctaText: { fontSize: 15, fontWeight: "800", color: "#fff" },
});
