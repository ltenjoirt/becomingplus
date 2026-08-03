import React, { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../constants/Themes";
import { useUser } from "../context/UserContext";
import { getAppNow } from "../lib/devClock";
import { useCoupleMissions } from "../lib/livingFaith/service";
import { badgeCollectionForYear, yearsWithBadges, fmtCompletionLabel, BadgeSlot } from "../lib/livingFaith/model";
import { YEARLY_BADGE } from "../lib/livingFaith/missions";

// ── Living Your Faith — Badge Collection ──────────────────────────────────────
// A pure projection of the couple's completed missions: earned badges show the
// mission + completion date, locked badges show only their month + a silhouette
// (no future mission details). All 12 in one calendar year unlock the special
// "Faith in Action" yearly badge. No emojis — every badge is an icon.
// ──────────────────────────────────────────────────────────────────────────────

const ACCENT = "#6366F1", ACCENT2 = "#818CF8";

export default function FaithBadgesScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const S = useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();
  const { coupleId } = useUser();
  const { records, loading } = useCoupleMissions(coupleId);

  const currentYear = getAppNow().getFullYear();
  const [year, setYear] = useState(currentYear);
  const years = useMemo(() => yearsWithBadges(records, currentYear), [records, currentYear]);
  const collection = useMemo(() => badgeCollectionForYear(records, year), [records, year]);

  const header = (
    <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
      <Pressable onPress={() => router.back()} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Back">
        <Ionicons name="chevron-back" size={24} color={colors.foreground} />
      </Pressable>
      <Text style={[S.navTitle, { color: colors.foreground }]} numberOfLines={1}>Badge Collection</Text>
      <View style={S.navBtn} />
    </View>
  );

  if (!coupleId) {
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>{header}
        <View style={[S.center, { paddingHorizontal: 32 }]}>
          <Ionicons name="ribbon-outline" size={34} color={colors.mutedForeground} />
          <Text style={[S.emptyTxt, { color: colors.mutedForeground }]}>Your Live Your Faith badges will appear here once you're connected with your partner.</Text>
        </View>
      </View>
    );
  }

  if (loading) {
    return <View style={[S.root, { backgroundColor: colors.background }]}>{header}<View style={S.center}><ActivityIndicator size="large" color={ACCENT} /></View></View>;
  }

  const pct = Math.round((collection.earnedCount / collection.total) * 100);

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      {header}
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 28 }} showsVerticalScrollIndicator={false}>
        <Text style={[S.year, { color: ACCENT }]}>Live Your Faith</Text>
        <Text style={[S.h1, { color: colors.foreground }]}>Badge Collection</Text>

        {/* Year switcher — revisit previous years */}
        {years.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 14 }} contentContainerStyle={{ gap: 8 }}>
            {years.map(y => {
              const active = y === year;
              return (
                <Pressable key={y} onPress={() => setYear(y)}
                  accessibilityRole="button" accessibilityState={{ selected: active }} accessibilityLabel={`View ${y}`}
                  style={[S.yearChip, { backgroundColor: active ? ACCENT + "18" : colors.card, borderColor: active ? ACCENT : colors.border + "50" }]}>
                  <Text style={{ fontSize: 13, fontWeight: "800", color: active ? ACCENT : colors.mutedForeground }}>{y}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {/* Progress */}
        <View style={[S.progressCard, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}
          accessible accessibilityLabel={`${collection.earnedCount} of ${collection.total} missions completed in ${year}`}>

          <View style={{ flex: 1 }}>
            <Text style={[S.progressCount, { color: colors.foreground }]}>{collection.earnedCount} <Text style={{ color: colors.mutedForeground }}>/ {collection.total}</Text></Text>
            <Text style={[S.progressLabel, { color: colors.mutedForeground }]}>missions completed this year</Text>
          </View>
          <View style={S.progressRingWrap}>
            <View style={[S.progressRing, { borderColor: colors.border + "50" }]} />
            <Text style={[S.progressPct, { color: ACCENT }]}>{pct}%</Text>
          </View>
        </View>
        <View style={[S.progressBarTrack, { backgroundColor: colors.border + "50" }]}>
          <View style={[S.progressBarFill, { width: `${pct}%`, backgroundColor: ACCENT }]} />
        </View>

        {/* Yearly badge */}
        <View style={[S.yearlyCard, { borderColor: collection.yearlyEarned ? ACCENT : colors.border + "60", backgroundColor: collection.yearlyEarned ? ACCENT + "10" : colors.card }]}>
          <View style={[S.yearlyBadge, { backgroundColor: collection.yearlyEarned ? ACCENT + "22" : colors.border + "30", borderColor: collection.yearlyEarned ? ACCENT + "70" : colors.border + "60" }]}>
            <Ionicons name={YEARLY_BADGE.icon as any} size={30} color={collection.yearlyEarned ? ACCENT : colors.mutedForeground} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[S.yearlyName, { color: colors.foreground }]}>{YEARLY_BADGE.name}</Text>
            <Text style={[S.yearlyDesc, { color: colors.mutedForeground }]}>
              {collection.yearlyEarned ? "Unlocked — you completed all 12 missions this year." : `Complete all 12 missions in ${year} to unlock.`}
            </Text>
          </View>
        </View>

        {/* 12-badge grid */}
        <Text style={[S.sectionTitle, { color: colors.foreground }]}>This year's badges</Text>
        <View style={S.grid}>
          {collection.slots.map(slot => <BadgeTile key={slot.month} slot={slot} S={S} colors={colors} />)}
        </View>
      </ScrollView>
    </View>
  );
}

function BadgeTile({ slot, S, colors }: { slot: BadgeSlot; S: any; colors: ThemeColors }) {
  if (slot.earned) {
    return (
      <View style={[S.tile, { backgroundColor: colors.card, borderColor: ACCENT + "45" }]}
        accessible accessibilityLabel={`${slot.badgeName} badge, earned. ${slot.missionTitle}${slot.completionDate ? `, ${fmtCompletionLabel(slot.completionDate)}` : ""}`}>

        <View style={[S.tileBadge, { backgroundColor: ACCENT + "18", borderColor: ACCENT + "55" }]}>
          <Ionicons name={slot.icon as any} size={26} color={ACCENT} />
        </View>
        <Text style={[S.tileBadgeName, { color: colors.foreground }]} numberOfLines={1}>{slot.badgeName}</Text>
        <Text style={[S.tileMission, { color: colors.mutedForeground }]} numberOfLines={1}>{slot.missionTitle}</Text>
        <Text style={[S.tileDate, { color: ACCENT }]} numberOfLines={1}>
          {slot.completionDate ? fmtCompletionLabel(slot.completionDate) : slot.monthLabel}
        </Text>
      </View>
    );
  }
  // Locked — month + silhouette only (no future mission details).
  return (
    <View style={[S.tile, { backgroundColor: colors.card, borderColor: colors.border + "45", opacity: 0.85 }]}
      accessible accessibilityLabel={`Locked badge for ${slot.monthLabel}`}>

      <View style={[S.tileBadge, { backgroundColor: colors.border + "25", borderColor: colors.border + "50" }]}>
        <Ionicons name="lock-closed" size={20} color={colors.mutedForeground} />
      </View>
      <Text style={[S.tileBadgeName, { color: colors.mutedForeground }]} numberOfLines={1}>{slot.monthLabel}</Text>
      <Text style={[S.tileMission, { color: colors.mutedForeground }]} numberOfLines={1}>Locked</Text>
      <Text style={[S.tileDate, { color: "transparent" }]}> </Text>
    </View>
  );
}

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingBottom: 10 },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navTitle: { fontSize: 16, fontWeight: "800" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  emptyTxt: { fontSize: 15, fontWeight: "600", textAlign: "center", lineHeight: 22 },

  year: { fontSize: 13, fontWeight: "900", letterSpacing: 1.4, textTransform: "uppercase" },
  h1: { fontSize: 26, fontWeight: "900", letterSpacing: -0.6, marginTop: 2 },
  yearChip: { borderRadius: 999, borderWidth: 1.5, paddingVertical: 7, paddingHorizontal: 16 },

  progressCard: { flexDirection: "row", alignItems: "center", borderRadius: 20, borderWidth: 1, padding: 18, marginTop: 18 },
  progressCount: { fontSize: 30, fontWeight: "900", letterSpacing: -1 },
  progressLabel: { fontSize: 13, fontWeight: "600", marginTop: 2 },
  progressRingWrap: { width: 60, height: 60, alignItems: "center", justifyContent: "center" },
  progressRing: { position: "absolute", width: 60, height: 60, borderRadius: 30, borderWidth: 5 },
  progressPct: { fontSize: 15, fontWeight: "900" },
  progressBarTrack: { height: 8, borderRadius: 4, marginTop: 12, overflow: "hidden" },
  progressBarFill: { height: 8, borderRadius: 4 },

  yearlyCard: { flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 20, borderWidth: 1.5, padding: 16, marginTop: 18 },
  yearlyBadge: { width: 56, height: 56, borderRadius: 28, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  yearlyName: { fontSize: 17, fontWeight: "900", letterSpacing: -0.3 },
  yearlyDesc: { fontSize: 13, fontWeight: "600", lineHeight: 18, marginTop: 3 },

  sectionTitle: { fontSize: 16, fontWeight: "800", marginTop: 26, marginBottom: 12 },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
  tile: { width: "48.5%", borderRadius: 18, borderWidth: 1, padding: 14, marginBottom: 11, alignItems: "center" },
  tileBadge: { width: 52, height: 52, borderRadius: 26, borderWidth: 1, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  tileBadgeName: { fontSize: 14, fontWeight: "800", textAlign: "center" },
  tileMission: { fontSize: 11.5, fontWeight: "600", textAlign: "center", marginTop: 2 },
  tileDate: { fontSize: 11, fontWeight: "700", textAlign: "center", marginTop: 4 },
});
