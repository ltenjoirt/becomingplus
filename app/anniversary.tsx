import React, { useMemo } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useUser } from "../context/UserContext";
import { useTheme } from "../context/ThemeContext";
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

function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

// The Nth anniversary occurrence on/after today, given the start date.
function anniversaryOccurrence(start: Date, n: number): Date {
  return new Date(start.getFullYear() + n, start.getMonth(), start.getDate());
}

export default function AnniversaryScreen() {
  const insets     = useSafeAreaInsets();
  const router     = useRouter();
  const { colors } = useTheme();
  const { user, partner } = useUser();

  const S = useMemo(() => makeStyles(colors), [colors]);
  const start = user?.relationshipStartDate ? parseRelDate(user.relationshipStartDate) : null;

  const data = useMemo(() => {
    if (!start) return null;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    // Find the next yearly anniversary on/after today.
    let n = today.getFullYear() - start.getFullYear();
    if (anniversaryOccurrence(start, n) < today) n += 1;
    const next = anniversaryOccurrence(start, n);
    const daysUntil = Math.round((next.getTime() - today.getTime()) / 86_400_000);
    const upcoming = [1, 2, 3].map(k => {
      const occ = anniversaryOccurrence(start, n + k);
      return { years: n + k, date: occ, days: Math.round((occ.getTime() - today.getTime()) / 86_400_000) };
    });
    return { years: n, next, daysUntil, upcoming };
  }, [start]);

  const fmtFull = (d: Date) => d.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
  const names = partner?.name ? `${user?.name ?? "You"} & ${partner.name}` : (user?.name ?? "You");

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={[S.header, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={S.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
      </View>

      <View style={S.titleBlock}>
        <Text style={S.title}>Anniversary</Text>
        <Text style={S.subtitle}>Counting down to your next celebration.</Text>
      </View>

      {!data ? (
        <View style={S.empty}>
          <View style={[S.emptyIcon, { backgroundColor: colors.primary + "14" }]}><Ionicons name="heart-circle-outline" size={34} color={colors.primary} /></View>
          <Text style={S.emptyTitle}>Add your relationship date</Text>
          <Text style={S.emptySub}>Set when your story began to see a countdown to every anniversary.</Text>
          <Pressable style={[S.cta, { backgroundColor: colors.primary }]} onPress={() => (router as any).push("/partner")}>
            <Text style={S.ctaText}>Set Relationship Date</Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ paddingHorizontal: 20, gap: 14 }}>
          {/* Hero countdown */}
          <View style={[S.hero, { backgroundColor: colors.primary + "10", borderColor: colors.primary + "33" }]}>
            <View style={[S.heroIcon, { backgroundColor: colors.primary + "1E" }]}>
              <Ionicons name="sparkles-outline" size={28} color={colors.primary} />
            </View>
            <Text style={S.heroYears}>{ordinal(data.years)} Anniversary</Text>
            <Text style={[S.heroDays, { color: colors.primary }]}>
              {data.daysUntil === 0 ? "Today!" : `${data.daysUntil} day${data.daysUntil === 1 ? "" : "s"} to go`}
            </Text>
            <Text style={S.heroDate}>{fmtFull(data.next)}</Text>
            <Text style={S.heroNames}>{names}</Text>
          </View>

          {/* Upcoming */}
          <Text style={S.groupLabel}>UPCOMING</Text>
          {data.upcoming.map(u => (
            <View key={u.years} style={[S.row, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
              <View style={[S.rowIcon, { backgroundColor: colors.primary + "12" }]}>
                <Ionicons name="heart" size={16} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={S.rowTitle}>{ordinal(u.years)} Anniversary</Text>
                <Text style={S.rowSub}>{fmtFull(u.date)}</Text>
              </View>
              <Text style={S.rowDays}>{u.days} days</Text>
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

    hero: { alignItems: "center", borderRadius: 24, borderWidth: 1, paddingVertical: 32, paddingHorizontal: 24, gap: 6 },
    heroIcon: { width: 64, height: 64, borderRadius: 20, alignItems: "center", justifyContent: "center", marginBottom: 8 },
    heroYears: { fontSize: 15, fontWeight: "700", color: c.mutedForeground },
    heroDays: { fontSize: 34, fontWeight: "900", letterSpacing: -1, marginTop: 2 },
    heroDate: { fontSize: 15, color: c.foreground, fontWeight: "600", marginTop: 4 },
    heroNames: { fontSize: 13, color: c.mutedForeground, marginTop: 6 },

    groupLabel: { fontSize: 11, fontWeight: "700", color: c.mutedForeground, letterSpacing: 1.2, textTransform: "uppercase", marginTop: 8, marginLeft: 4 },
    row: { flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 18, borderWidth: 1, padding: 16 },
    rowIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    rowTitle: { fontSize: 15, fontWeight: "700", color: c.foreground },
    rowSub: { fontSize: 13, color: c.mutedForeground, marginTop: 2 },
    rowDays: { fontSize: 13, fontWeight: "700", color: c.primary },

    empty: { alignItems: "center", paddingHorizontal: 40, paddingTop: 40, gap: 12 },
    emptyIcon: { width: 76, height: 76, borderRadius: 24, alignItems: "center", justifyContent: "center" },
    emptyTitle: { fontSize: 20, fontWeight: "800", color: c.foreground },
    emptySub: { fontSize: 14, color: c.mutedForeground, textAlign: "center", lineHeight: 21 },
    cta: { paddingVertical: 14, paddingHorizontal: 24, borderRadius: 16, marginTop: 8 },
    ctaText: { color: "#fff", fontSize: 15, fontWeight: "700" },
  });
