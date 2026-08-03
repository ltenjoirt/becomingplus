import React, { useMemo, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../constants/Themes";
import { useWeeklyConnection } from "../context/WeeklyConnectionContext";
import { DAY_PICKER_ORDER, dayLabel } from "../lib/weeklyConnection/model";
import { haptic } from "../lib/playTogetherHaptics";

// ── Weekly Connection — Settings (Phase 2) ────────────────────────────────────
// Couple chooses the day + time for their weekly ritual. Saved to the shared
// couple settings and synced to both partners; drives when the Weekly Connection
// card appears on Home. Auto-saves on every change. Light/dark aware.
// ──────────────────────────────────────────────────────────────────────────────

const ACCENT = "#FF6B5B";

export default function WeeklyConnectionSettingsScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const S = useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();
  const wc = useWeeklyConnection();
  const [showTime, setShowTime] = useState(false);

  const header = (
    <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
      <Pressable onPress={() => router.back()} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Back">
        <Ionicons name="chevron-back" size={24} color={colors.foreground} />
      </Pressable>
      <Text style={[S.navTitle, { color: colors.foreground }]} numberOfLines={1}>Weekly Connection</Text>
      <View style={S.navBtn} />
    </View>
  );

  if (!wc.coupleId) {
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>{header}
        <View style={S.center}>
          <Ionicons name="heart-circle-outline" size={34} color={colors.mutedForeground} />
          <Text style={[S.body, { color: colors.mutedForeground, textAlign: "center" }]}>
            Connect with your partner to set up your Weekly Connection.
          </Text>
        </View>
      </View>
    );
  }

  const timeValue = new Date(2000, 0, 1, wc.settings.hour, wc.settings.minute);
  const onTimeChange = (event: any, date?: Date) => {
    if (Platform.OS === "android") setShowTime(false);
    if (event?.type === "dismissed" || !date) return;
    wc.updateSettings({ hour: date.getHours(), minute: date.getMinutes() });
  };

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>{header}
      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 28 }} showsVerticalScrollIndicator={false}>
        <Text style={[S.h1, { color: colors.foreground }]}>Your weekly ritual</Text>
        <Text style={[S.body, { color: colors.mutedForeground, marginTop: 8 }]}>
          Choose the day and time you'll set aside for each other. Your Weekly Connection appears on Home that day. Both of you stay in sync.
        </Text>

        {/* Day */}
        <Text style={[S.sectionLabel, { color: colors.foreground }]}>Weekly Connection Day</Text>
        <View style={{ gap: 8 }}>
          {DAY_PICKER_ORDER.map(d => {
            const active = d === wc.settings.day;
            return (
              <Pressable key={d} onPress={() => { haptic("light"); wc.updateSettings({ day: d }); }}
                accessibilityRole="button" accessibilityState={{ selected: active }} accessibilityLabel={dayLabel(d)}
                style={[S.dayRow, { backgroundColor: active ? ACCENT + "14" : colors.card, borderColor: active ? ACCENT : colors.border + "55" }]}>
                <Text style={[S.dayTxt, { color: active ? ACCENT : colors.foreground }]}>{dayLabel(d)}</Text>
                {active && <Ionicons name="checkmark-circle" size={20} color={ACCENT} />}
              </Pressable>
            );
          })}
        </View>

        {/* Time */}
        <Text style={[S.sectionLabel, { color: colors.foreground }]}>Weekly Connection Time</Text>
        <Pressable onPress={() => setShowTime(s => !s)} style={[S.timeRow, { backgroundColor: colors.card, borderColor: colors.border + "55" }]}
          accessibilityRole="button" accessibilityLabel={`Weekly connection time, ${wc.timeLabel}`}>
          <Ionicons name="time-outline" size={20} color={ACCENT} />
          <Text style={[S.timeTxt, { color: colors.foreground }]}>{wc.timeLabel}</Text>
          <Ionicons name={showTime ? "chevron-up" : "chevron-down"} size={18} color={colors.mutedForeground} />
        </Pressable>
        {showTime && (
          <View style={{ alignItems: "center", marginTop: 8 }}>
            <DateTimePicker
              value={timeValue} mode="time" is24Hour={false}
              display={Platform.OS === "ios" ? "spinner" : "default"}
              onChange={onTimeChange} themeVariant={colors.background === "#FFF9F6" ? "light" : "dark"}
            />
          </View>
        )}

        <View style={[S.summary, { backgroundColor: ACCENT + "0F", borderColor: ACCENT + "30" }]}>
          <Ionicons name="heart-circle-outline" size={18} color={ACCENT} />
          <Text style={[S.summaryTxt, { color: colors.foreground }]}>
            Every {wc.dayLabel} at {wc.timeLabel}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingBottom: 10 },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navTitle: { fontSize: 16, fontWeight: "800" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32, gap: 12 },

  h1: { fontSize: 24, fontWeight: "900", letterSpacing: -0.5 },
  body: { fontSize: 15, fontWeight: "500", lineHeight: 22 },
  sectionLabel: { fontSize: 13, fontWeight: "800", letterSpacing: 0.4, textTransform: "uppercase", marginTop: 26, marginBottom: 10 },

  dayRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderRadius: 14, borderWidth: 1.5, paddingVertical: 15, paddingHorizontal: 18 },
  dayTxt: { fontSize: 16, fontWeight: "800" },

  timeRow: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 14, borderWidth: 1.5, paddingVertical: 15, paddingHorizontal: 18 },
  timeTxt: { fontSize: 16, fontWeight: "800", flex: 1 },

  summary: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 14, borderWidth: 1, padding: 16, marginTop: 24 },
  summaryTxt: { fontSize: 15, fontWeight: "700" },
});
