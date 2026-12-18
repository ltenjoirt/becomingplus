import React, { useMemo, useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTheme, type FullThemeColors } from "../context/ThemeContext";
import { useToday } from "../context/TodayContext";
import { useLocalDateKey } from "../lib/dailyCycle";
import { isFlowComplete, isReflectionComplete } from "../lib/todayFlow";
import { summariseStreak, streakMessage } from "../lib/identityStreak";
import { monthGrid, monthsAvailable, type DayState } from "../lib/streakCalendar";

/**
 * Your Journey — the record of days actually lived through the flow.
 *
 * Everything here is derived from the day records the flow already writes — see
 * lib/identityStreak for the streak and lib/streakCalendar for the grid. This
 * screen stores nothing and decides nothing: it reads which local dates reached
 * "complete" and renders the result. A day fills only once its whole flow is
 * finished, which is what isDayComplete already meant.
 *
 * ── Why a month grid rather than a week of circles ──────────────────────────
 *
 * Seven circles can only ever show the last seven days, which makes a long
 * record look identical to a short one. A month of small squares shows the
 * shape of the thing — the runs, the gaps, the months that went well — and
 * that is what someone is actually here to see. The same reason the onboarding
 * screen it borrows from says "Watch the days add up".
 *
 * Deliberately absent, as before: any comparison to another person, any score,
 * any badge, any target. The number is a record of what someone did, not a game
 * they are playing.
 */
export default function StreakScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { today: todayState, days } = useToday();
  const dateKey = useLocalDateKey();

  // A day counts only once its whole flow is finished: Devotional → Tip →
  // Action → Reflection, which is exactly what step "complete" means. One list
  // feeds both the numbers and the grid, so the two cannot disagree.
  const completed = useMemo(
    () => days.filter(isFlowComplete).map((d) => d.date),
    [days],
  );
  const summary = useMemo(() => summariseStreak(completed, dateKey), [completed, dateKey]);

  // Tracked separately, and shown separately: a reflection adds a mark to a
  // day the flow already completed. It can never make a day count.
  const reflected = useMemo(
    () => days.filter(isReflectionComplete).map((d) => d.date),
    [days],
  );

  /** 0 is this month; each step back is one month earlier. */
  const [monthsBack, setMonthsBack] = useState(0);
  const earliest = useMemo(() => {
    const all = days.map((d) => d.date).sort();
    return all[0] ?? null;
  }, [days]);
  const canGoBack    = monthsBack + 1 < monthsAvailable(earliest, dateKey);
  const canGoForward = monthsBack > 0;
  const grid = useMemo(
    () => monthGrid(completed, dateKey, -monthsBack, reflected),
    [completed, dateKey, monthsBack, reflected],
  );

  const identity = todayState?.identity ?? null;
  const S = useMemo(() => makeStyles(colors), [colors]);
  const flame = summary.current > 0 ? colors.primary : colors.mutedForeground;

  /** How a square is painted, by what its day means. */
  const squareStyle = (state: DayState) => {
    if (state === "complete") return { backgroundColor: colors.primary, borderColor: colors.primary };
    // Today is outlined rather than filled — still available, not missed.
    if (state === "today")    return { backgroundColor: "transparent", borderColor: colors.primary, borderStyle: "dashed" as const };
    // Nothing has been decided about a day that has not arrived.
    if (state === "future")   return { backgroundColor: "transparent", borderColor: colors.border + "40" };
    return { backgroundColor: colors.border, borderColor: colors.border };
  };

  const spoken = (state: DayState, reflected = false) =>
    state === "complete" ? (reflected ? "completed, and reflected on" : "completed")
    : state === "today"  ? "today, still available"
    : state === "future" ? "upcoming"
    : "not completed";

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[S.header, { paddingTop: insets.top + 6, borderBottomColor: colors.border + "30" }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={S.backBtn}
          accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[S.headerTitle, { color: colors.foreground }]}>Your Journey</Text>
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
            {summary.current === 1 ? "day" : "days"} of becoming
          </Text>
        </View>

        <Text style={[S.message, { color: colors.foreground }]}>
          {streakMessage(summary, identity)}
        </Text>

        {/* ── The history ────────────────────────────────────────────────── */}
        <View style={[S.card, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}>
          {/* The month is named, and paging stops at the start of the record
              rather than scrolling into empty years. */}
          <View style={S.monthBar}>
            <Pressable
              onPress={() => setMonthsBack((n) => n + 1)}
              disabled={!canGoBack}
              hitSlop={10}
              style={[S.monthArrow, !canGoBack && S.monthArrowOff]}
              accessibilityRole="button"
              accessibilityLabel="Previous month"
            >
              <Ionicons name="chevron-back" size={18}
                color={canGoBack ? colors.foreground : colors.mutedForeground} />
            </Pressable>

            <Text style={[S.monthLabel, { color: colors.foreground }]}>{grid.label}</Text>

            <Pressable
              onPress={() => setMonthsBack((n) => Math.max(0, n - 1))}
              disabled={!canGoForward}
              hitSlop={10}
              style={[S.monthArrow, !canGoForward && S.monthArrowOff]}
              accessibilityRole="button"
              accessibilityLabel="Next month"
            >
              <Ionicons name="chevron-forward" size={18}
                color={canGoForward ? colors.foreground : colors.mutedForeground} />
            </Pressable>
          </View>

          <View style={S.weekdays}>
            {grid.weekdays.map((w, i) => (
              <Text key={`${w}-${i}`} style={[S.weekday, { color: colors.mutedForeground }]}>{w}</Text>
            ))}
          </View>

          <View style={S.grid}>
            {grid.cells.map((cell) =>
              cell.kind === "blank" ? (
                <View key={cell.key} style={S.square} />
              ) : (
                <View
                  key={cell.key}
                  style={S.square}
                  accessible
                  accessibilityLabel={`${cell.key}, ${spoken(cell.state, cell.reflected)}`}
                >
                  {/* The cell owns the column width; the square inside it owns
                      the fill, so the gap between squares is padding rather
                      than margin and the columns stay exactly 1/7 each. */}
                  <View style={[S.squareFill, squareStyle(cell.state)]}>
                    {/* A day that was also reflected on carries a small dot.
                        Subtle on purpose: both days counted the same, and a
                        second loud state would read as a second streak. */}
                    {cell.reflected && cell.state === "complete" && (
                      <View style={[S.reflectedDot, { backgroundColor: colors.onPrimary }]} />
                    )}
                  </View>
                </View>
              ),
            )}
          </View>

          <Text style={[S.monthCount, { color: colors.mutedForeground }]}>
            {grid.completed} {grid.completed === 1 ? "day" : "days"} completed in {grid.label}
          </Text>
        </View>

        {/* ── The two numbers, and the identity they belong to ───────────── */}
        <View style={[S.card, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}>
          <View style={S.row}>
            <Text style={[S.rowLabel, { color: colors.mutedForeground }]}>Current streak</Text>
            <Text style={[S.rowValue, { color: colors.foreground }]}>
              {summary.current} {summary.current === 1 ? "day" : "days"}
            </Text>
          </View>
          <View style={[S.divider, { backgroundColor: colors.border + "40" }]} />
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

        <Text style={[S.footer, { color: colors.mutedForeground }]}>
          A record of who you've been becoming.
        </Text>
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

  monthBar: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    marginBottom: 14,
  },
  monthArrow: { width: 34, height: 34, alignItems: "center", justifyContent: "center" },
  monthArrowOff: { opacity: 0.3 },
  monthLabel: { fontSize: 15, fontWeight: "800", letterSpacing: -0.2 },

  /* Seven equal columns, so the weekday initials sit over their own squares. */
  weekdays: { flexDirection: "row", marginBottom: 8 },
  weekday: { flex: 1, fontSize: 11, fontWeight: "700", textAlign: "center" },

  grid: { flexDirection: "row", flexWrap: "wrap", rowGap: 6 },
  /* A blank keeps its column width so the 1st lands under the right weekday. */
  square: { width: `${100 / 7}%`, aspectRatio: 1, padding: 3 },
  squareFill: {
    flex: 1, borderRadius: 9, borderWidth: 1.5,
    alignItems: "center", justifyContent: "center",
  },
  reflectedDot: { width: 5, height: 5, borderRadius: 2.5, opacity: 0.9 },

  monthCount: { fontSize: 12.5, textAlign: "center", marginTop: 14 },

  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 6 },
  rowLabel: { fontSize: 14, fontWeight: "500" },
  rowValue: { fontSize: 15, fontWeight: "700" },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 8 },

  quiet: { fontSize: 13, textAlign: "center", lineHeight: 20 },
  footer: { fontSize: 13.5, textAlign: "center", lineHeight: 20, marginTop: 4 },
});
