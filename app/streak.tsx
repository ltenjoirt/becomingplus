import React, { useMemo } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTheme, type FullThemeColors } from "../context/ThemeContext";
import { useToday } from "../context/TodayContext";
import { useLocalDateKey } from "../lib/dailyCycle";
import { isDayComplete } from "../lib/todayFlow";
import { summariseStreak, streakMessage } from "../lib/identityStreak";

/**
 * The Identity Streak.
 *
 * Everything here is derived from the day records the flow already writes — see
 * lib/identityStreak. This screen stores nothing and decides nothing; it reads
 * which local dates reached "complete" and renders the result.
 *
 * Deliberately absent: any comparison to another person, any score, any badge,
 * any target. The number is a record of what someone did, not a game they are
 * playing, and adding a second number to chase would change what the streak is
 * for.
 */
export default function StreakScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { today: todayState, days } = useToday();
  const dateKey = useLocalDateKey();

  const summary = useMemo(() => {
    // A day counts only once its whole flow is finished: Devotional → Tip →
    // Action → Reflection, which is exactly what step "complete" means.
    const completed = days.filter(isDayComplete).map((d) => d.date);
    return summariseStreak(completed, dateKey);
  }, [days, dateKey]);

  const identity = todayState?.identity ?? null;
  const S = useMemo(() => makeStyles(colors), [colors]);
  const flame = summary.current > 0 ? colors.primary : colors.mutedForeground;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[S.header, { paddingTop: insets.top + 6, borderBottomColor: colors.border + "30" }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={S.backBtn}
          accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[S.headerTitle, { color: colors.foreground }]}>Your Streak</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 48, gap: 20 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── The number ─────────────────────────────────────────────────── */}
        <View style={S.hero}>
          <Ionicons name="flame" size={48} color={flame} />
          <Text style={[S.count, { color: colors.foreground }]}>{summary.current}</Text>
          <Text style={[S.countLabel, { color: colors.mutedForeground }]}>
            {summary.current === 1 ? "day" : "days"} in a row
          </Text>
        </View>

        <Text style={[S.message, { color: colors.foreground }]}>
          {streakMessage(summary, identity)}
        </Text>

        {/* ── The week ───────────────────────────────────────────────────── */}
        <View style={[S.card, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}>
          <Text style={[S.cardLabel, { color: colors.mutedForeground }]}>THIS WEEK</Text>
          <View style={S.week}>
            {summary.week.map((d) => (
              <View key={d.date} style={S.dayCol}>
                <Text style={[S.dayLabel, { color: colors.mutedForeground }]}>{d.label}</Text>
                <View
                  accessibilityLabel={
                    `${d.date}. ${d.completed ? "Completed" : d.isToday ? "Not finished yet" : "Missed"}.`
                  }
                  style={[
                    S.dayDot,
                    {
                      backgroundColor: d.completed ? colors.primary : "transparent",
                      borderColor: d.completed
                        ? colors.primary
                        : d.isToday ? colors.primary : colors.border,
                    },
                    // Today, before it is finished, is outlined rather than
                    // filled — it is not missed, it is simply not done yet.
                    d.isToday && !d.completed && S.dayToday,
                  ]}
                >
                  {d.completed && <Ionicons name="checkmark" size={13} color={colors.background} />}
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* ── Longest, and the identity it belongs to ────────────────────── */}
        <View style={[S.card, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}>
          <View style={S.row}>
            <Text style={[S.rowLabel, { color: colors.mutedForeground }]}>Longest streak</Text>
            <Text style={[S.rowValue, { color: colors.foreground }]}>
              {summary.longest} {summary.longest === 1 ? "day" : "days"}
            </Text>
          </View>
          {!!identity && (
            <>
              <View style={[S.divider, { backgroundColor: colors.border + "40" }]} />
              <View style={S.row}>
                <Text style={[S.rowLabel, { color: colors.mutedForeground }]}>You're becoming</Text>
                <Text style={[S.rowValue, { color: colors.foreground }]}>{identity}</Text>
              </View>
            </>
          )}
        </View>

        {!summary.completedToday && (
          <Text style={[S.quiet, { color: colors.mutedForeground }]}>
            Today counts once you finish the whole flow.
          </Text>
        )}
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },
  headerTitle: { fontSize: 17, fontWeight: "700", textAlign: "center" },

  hero: { alignItems: "center", paddingTop: 18, gap: 4 },
  count: { fontSize: 68, fontWeight: "800", letterSpacing: -2, lineHeight: 76 },
  countLabel: { fontSize: 14, fontWeight: "600", letterSpacing: 0.3 },

  message: { fontSize: 17, lineHeight: 26, fontWeight: "600", textAlign: "center", paddingHorizontal: 8 },

  card: { borderRadius: 16, borderWidth: 1, padding: 18 },
  cardLabel: { fontSize: 10, fontWeight: "800", letterSpacing: 1.6, marginBottom: 14 },

  week: { flexDirection: "row", justifyContent: "space-between" },
  dayCol: { alignItems: "center", gap: 8 },
  dayLabel: { fontSize: 11, fontWeight: "700" },
  dayDot: {
    width: 30, height: 30, borderRadius: 15, borderWidth: 1.5,
    alignItems: "center", justifyContent: "center",
  },
  dayToday: { borderStyle: "dashed" },

  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 6 },
  rowLabel: { fontSize: 14, fontWeight: "500" },
  rowValue: { fontSize: 15, fontWeight: "700" },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 8 },

  quiet: { fontSize: 13, textAlign: "center", lineHeight: 20 },
});
