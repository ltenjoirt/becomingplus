import React, { useMemo } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../../context/ThemeContext";
import { useWisdom } from "../../context/WisdomContext";
import { NAV_CLEARANCE } from "../../constants/navigation";
import { ProverbOfTheDayCard } from "../../components/ProverbOfTheDayCard";
import { chapterForDate } from "../../lib/proverbOfTheDay";
import { PROVERBS_CHAPTER_COUNT } from "../../constants/proverbs";
import { useLocalDateKey } from "../../lib/dailyCycle";

// ─────────────────────────────────────────────────────────────────────────────
// Wisdom — the home of 31 Days of Wisdom.
//
// Phase 4E gives the feature a tab rather than leaving it as a single Home card.
// What's here is what already exists: today's proverb, the month's chapter grid,
// and counts of what the user has saved or written. The personal Wisdom Library
// (browsing saved passages, search, highlights, history) is NOT built here.
//
// The chapter grid marks today, shows which chapters the user has written notes
// on, and dims chapters this month can't reach — a 30-day month never has a
// 31st, and that's inherent to the system rather than a gap.
// ─────────────────────────────────────────────────────────────────────────────

function daysInMonth(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

export default function WisdomScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { notes, saved } = useWisdom();
  const S = useMemo(() => makeStyles(colors), [colors]);

  useLocalDateKey();                       // re-render when the local day rolls over
  const now      = new Date();
  const today    = chapterForDate(now);
  const reachable = daysInMonth(now);

  // Which chapters this user has written a note on, ever.
  const noted = useMemo(() => {
    const s = new Set<number>();
    Object.values(notes).forEach(n => s.add(n.chapter));
    return s;
  }, [notes]);

  const savedCount = Object.keys(saved).length;
  const notedCount = noted.size;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + NAV_CLEARANCE,
        }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={S.title}>Wisdom</Text>
        <Text style={S.sub}>
          31 chapters of Proverbs, one for each day of the month. Today is chapter {today}.
        </Text>

        <View style={{ marginTop: 22 }}>
          <ProverbOfTheDayCard />
        </View>

        <Pressable
          onPress={() => router.push({ pathname: "/proverbs-chapter", params: { chapter: String(today) } } as any)}
          style={S.readRow}
          accessibilityRole="button"
        >
          <View style={[S.iconTile, { backgroundColor: colors.purple + "18" }]}>
            <Ionicons name="book-outline" size={18} color={colors.purple} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={S.rowTitle}>Read Proverbs {today}</Text>
            <Text style={S.rowSub}>Today's chapter, with your notes</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
        </Pressable>

        {/* ── The month at a glance ── */}
        <Text style={S.sectionLabel}>THIS MONTH</Text>
        <View style={S.grid}>
          {Array.from({ length: PROVERBS_CHAPTER_COUNT }, (_, i) => i + 1).map(ch => {
            const isToday      = ch === today;
            const hasNote      = noted.has(ch);
            const unreachable  = ch > reachable;
            return (
              <Pressable
                key={ch}
                onPress={() => router.push({ pathname: "/proverbs-chapter", params: { chapter: String(ch) } } as any)}
                style={[
                  S.cell,
                  hasNote && { borderColor: colors.purple + "70" },
                  isToday && { backgroundColor: colors.purple, borderColor: colors.purple },
                  unreachable && !isToday && { opacity: 0.35 },
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Proverbs ${ch}${isToday ? ", today" : ""}${hasNote ? ", has a note" : ""}`}
              >
                <Text style={[S.cellText, { color: isToday ? "#fff" : colors.foreground }]}>{ch}</Text>
                {hasNote && !isToday && <View style={[S.dot, { backgroundColor: colors.purple }]} />}
              </Pressable>
            );
          })}
        </View>
        {reachable < PROVERBS_CHAPTER_COUNT && (
          <Text style={S.gridNote}>
            This month has {reachable} days, so chapters {reachable + 1}–31 come round next month.
          </Text>
        )}

        {/* ── What the user has built up. Real counts only. ── */}
        <Text style={S.sectionLabel}>YOURS</Text>
        <View style={S.statsRow}>
          <View style={S.stat}>
            <Text style={S.statValue}>{savedCount}</Text>
            <Text style={S.statLabel}>{savedCount === 1 ? "Saved" : "Saved"}</Text>
          </View>
          <View style={S.statDivider} />
          <View style={S.stat}>
            <Text style={S.statValue}>{notedCount}</Text>
            <Text style={S.statLabel}>{notedCount === 1 ? "Chapter noted" : "Chapters noted"}</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  title: { fontSize: 30, fontWeight: "800", color: c.foreground, letterSpacing: -0.7 },
  sub:   { fontSize: 15, lineHeight: 22, color: c.mutedForeground, marginTop: 8 },

  sectionLabel: {
    fontSize: 10, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 1.2, textTransform: "uppercase", marginTop: 28, marginBottom: 12,
  },

  readRow: {
    flexDirection: "row", alignItems: "center", gap: 14,
    backgroundColor: c.card, borderRadius: 20,
    paddingVertical: 16, paddingHorizontal: 18, marginTop: 4,
    borderWidth: 1, borderColor: c.border + "50",
  },
  iconTile: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  rowTitle: { fontSize: 15.5, fontWeight: "700", color: c.foreground },
  rowSub:   { fontSize: 12.5, color: c.mutedForeground, marginTop: 2 },

  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  cell: {
    width: 46, height: 46, borderRadius: 14,
    alignItems: "center", justifyContent: "center",
    backgroundColor: c.card, borderWidth: 1, borderColor: c.border + "50",
  },
  cellText: { fontSize: 14.5, fontWeight: "700" },
  dot: { position: "absolute", bottom: 6, width: 4, height: 4, borderRadius: 2 },
  gridNote: { fontSize: 12.5, lineHeight: 18, color: c.mutedForeground, marginTop: 12 },

  statsRow: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: c.card, borderRadius: 20, paddingVertical: 18,
    borderWidth: 1, borderColor: c.border + "50",
  },
  stat:        { flex: 1, alignItems: "center", gap: 3 },
  statDivider: { width: 1, height: 30, backgroundColor: c.border + "70" },
  statValue:   { fontSize: 24, fontWeight: "800", color: c.foreground, letterSpacing: -0.5 },
  statLabel:   { fontSize: 11.5, fontWeight: "600", color: c.mutedForeground },
});
