import React, { useMemo } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useUser } from "../context/UserContext";
import { useTheme } from "../context/ThemeContext";
import { usePlannedDates } from "../context/PlannedDatesContext";
import { useChallenges } from "../context/ChallengesContext";
import { deriveMoments, groupByMonth, formatMomentDay } from "../lib/relationshipMoments";
import { ThemeColors } from "../constants/Themes";

function parseRelDate(s: string): Date | null {
  const months = ["january","february","march","april","may","june","july","august","september","october","november","december"];
  const parts = s.trim().split(/[\s,]+/);
  if (parts.length >= 2) {
    const mIdx = months.indexOf(parts[0].toLowerCase());
    const yr   = parseInt(parts[parts.length - 1]);
    if (mIdx >= 0 && !isNaN(yr) && yr > 1900 && yr <= new Date().getFullYear()) return new Date(yr, mIdx, 1);
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

export default function TimelineScreen() {
  const insets     = useSafeAreaInsets();
  const router     = useRouter();
  const { colors } = useTheme();
  const { user, partner } = useUser();
  const { completedDates } = usePlannedDates();
  const { completedChallenges } = useChallenges();

  const S = useMemo(() => makeStyles(colors), [colors]);

  const groups = useMemo(() => {
    const startDate = user?.relationshipStartDate ? parseRelDate(user.relationshipStartDate) : null;
    return groupByMonth(deriveMoments({ startDate, completedDates, completedChallenges }));
  }, [user?.relationshipStartDate, completedDates, completedChallenges]);

  const names = partner?.name ? `${user?.name ?? "You"} & ${partner.name}` : (user?.name ?? "You");

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ paddingBottom: insets.bottom + 48 }} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={[S.header, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={S.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
      </View>

      <View style={S.titleBlock}>
        <Text style={S.title}>Timeline</Text>
        <Text style={S.subtitle}>{names} · your story so far</Text>
      </View>

      {groups.length === 0 ? (
        <View style={S.empty}>
          <View style={[S.emptyIcon, { backgroundColor: colors.primary + "14" }]}><Ionicons name="book-outline" size={32} color={colors.primary} /></View>
          <Text style={S.emptyTitle}>Your story is just beginning</Text>
          <Text style={S.emptySub}>Complete a date, a devotional, or a challenge together and it'll appear here as a moment.</Text>
        </View>
      ) : (
        <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>
          {groups.map(group => (
            <View key={group.key} style={{ marginBottom: 8 }}>
              <Text style={S.monthLabel}>{group.label}</Text>
              {group.items.map((m, i) => {
                const last = i === group.items.length - 1;
                return (
                  <View key={m.id} style={S.row}>
                    <View style={S.rail}>
                      <View style={[S.line, { backgroundColor: colors.border + "70" }]} />
                      <View style={[S.dot, { backgroundColor: colors.primary, borderColor: colors.background }]} />
                    </View>
                    <View style={[S.content, last && { paddingBottom: 20 }]}>
                      <Text style={S.dayLabel}>{formatMomentDay(m.date)}</Text>
                      <View style={[S.card, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
                        <Ionicons name={m.icon as any} size={20} color={colors.primary} />
                        <Text style={S.momentTitle}>{m.title}</Text>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    header: { paddingHorizontal: 20, paddingBottom: 4, flexDirection: "row", alignItems: "center" },
    backBtn: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },
    titleBlock: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 12 },
    title: { fontSize: 28, fontWeight: "800", color: c.foreground, letterSpacing: -0.6 },
    subtitle: { fontSize: 15, color: c.mutedForeground, marginTop: 6 },

    monthLabel: { fontSize: 12, fontWeight: "800", color: c.mutedForeground, letterSpacing: 0.8, textTransform: "uppercase", marginTop: 12, marginBottom: 10, marginLeft: 4 },
    row: { flexDirection: "row", gap: 14 },
    rail: { width: 22, alignItems: "center" },
    line: { position: "absolute", top: 0, bottom: 0, width: 2, borderRadius: 1 },
    dot: { width: 12, height: 12, borderRadius: 6, marginTop: 6, borderWidth: 2 },
    content: { flex: 1, paddingBottom: 14 },
    dayLabel: { fontSize: 12.5, fontWeight: "700", color: c.mutedForeground, marginBottom: 6 },
    card: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, borderWidth: 1, paddingVertical: 14, paddingHorizontal: 16 },
    momentTitle: { flex: 1, fontSize: 15, fontWeight: "700", color: c.foreground },

    empty: { alignItems: "center", paddingHorizontal: 40, paddingTop: 48, gap: 12 },
    emptyIcon: { width: 76, height: 76, borderRadius: 24, alignItems: "center", justifyContent: "center" },
    emptyTitle: { fontSize: 20, fontWeight: "800", color: c.foreground },
    emptySub: { fontSize: 14, color: c.mutedForeground, textAlign: "center", lineHeight: 21 },
  });
