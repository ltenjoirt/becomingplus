import React from "react";
import { View, Text, Pressable, Switch, StyleSheet } from "react-native";
import { useRouter, Redirect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { haptic } from "../lib/haptics";
import { useLocalDateKey } from "../lib/dailyCycle";
import { myLifeEnabled } from "../constants/myLifeFlag";
import { ROUTINE_COPY } from "../constants/myLifeContent";
import { useRoutines, useHydration } from "../lib/myLife/stores";
import { useMyLifeReminderSync } from "../lib/myLife/useReminderSync";
import {
  ROUTINE_IDS, dayLog, habitLabel, habitsFor, routineHistory, setGentle, toggleDone,
  type RoutineId,
} from "../lib/myLife/routines";
import { MyLifeScreen as Screen, SectionLabel, Card, myLifeStyles as T } from "../components/myLife/ui";

const HISTORY_SHOWN = 14;

/** Short local label for a date key: "Tue 16". */
function dayLabel(dateKey: string, todayKey: string): string {
  if (dateKey === todayKey) return "Today";
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: "short", day: "numeric" });
}

/**
 * Routines — today's morning and evening habits, ticked off as they happen.
 *
 * A gentle day swaps each habit for its lighter version. History lists what
 * was done, day by day. There is no streak, score or "missed" state.
 */
export default function MyLifeRoutinesScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { accountId } = useUser();
  const { value: doc, loading, save } = useRoutines(accountId ?? null);
  const water = useHydration(accountId ?? null);
  const dateKey = useLocalDateKey();
  useMyLifeReminderSync(doc, water.value, !loading && !water.loading);

  if (!myLifeEnabled()) return <Redirect href="/" />;

  const log = dayLog(doc, dateKey);
  const gentle = log.gentle === true;
  const history = routineHistory(doc, dateKey, HISTORY_SHOWN)
    .filter(r => r.morning.asked + r.evening.asked > 0 || r.gentle);

  const routineCard = (id: RoutineId) => {
    const habits = habitsFor(doc[id], dateKey);
    return (
      <Card key={id}>
        <View style={[T.row, { justifyContent: "space-between" }]}>
          <Text style={[T.title, { color: colors.foreground }]}>{ROUTINE_COPY[id]}</Text>
          <Pressable
            onPress={() => { haptic("light"); router.push(`/my-life-routine-edit?id=${id}` as never); }}
            hitSlop={10} accessibilityRole="button" accessibilityLabel={`${ROUTINE_COPY.edit} ${ROUTINE_COPY[id]}`}>
            <Text style={[S.edit, { color: colors.primaryText }]}>{ROUTINE_COPY.edit}</Text>
          </Pressable>
        </View>
        {habits.length === 0 ? (
          <Text style={[T.small, { color: colors.mutedForeground }]}>{ROUTINE_COPY.emptyRoutine}</Text>
        ) : habits.map(h => {
          const on = log.done.includes(h.id);
          const label = habitLabel(h, gentle);
          return (
            <Pressable
              key={h.id}
              onPress={() => { haptic("light"); void save(toggleDone(doc, dateKey, h.id, Date.now())); }}
              style={S.habit}
              accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={label}
            >
              <Ionicons name={on ? "checkmark-circle" : "ellipse-outline"} size={22}
                color={on ? colors.primaryText : colors.border} />
              <Text style={[T.body, { color: colors.foreground, flex: 1 }, on && { color: colors.mutedForeground }]}>{label}</Text>
            </Pressable>
          );
        })}
      </Card>
    );
  };

  return (
    <Screen title={ROUTINE_COPY.title}>
      {loading ? null : (
        <>
          <Card>
            <View style={[T.row, { justifyContent: "space-between" }]}>
              <Text style={[T.title, { color: colors.foreground }]}>{ROUTINE_COPY.gentleLabel}</Text>
              <Switch
                value={gentle}
                onValueChange={v => { haptic("light"); void save(setGentle(doc, dateKey, v, Date.now())); }}
                accessibilityLabel={ROUTINE_COPY.gentleLabel}
              />
            </View>
            <Text style={[T.small, { color: colors.mutedForeground }]}>
              {gentle ? ROUTINE_COPY.gentleOn : ROUTINE_COPY.gentleHint}
            </Text>
          </Card>

          {ROUTINE_IDS.map(routineCard)}

          <View style={{ gap: 10 }}>
            <SectionLabel>{ROUTINE_COPY.history}</SectionLabel>
            {history.length === 0 ? (
              <Text style={[T.small, { color: colors.mutedForeground }]}>{ROUTINE_COPY.historyEmpty}</Text>
            ) : history.map(r => (
              <View key={r.date} style={[S.histRow, { borderBottomColor: colors.border + "60" }]}>
                <Text style={[T.small, { color: colors.foreground, width: 70 }]}>{dayLabel(r.date, dateKey)}</Text>
                <Text style={[T.small, { color: colors.mutedForeground, flex: 1 }]}>
                  {`${ROUTINE_COPY.morning} ${r.morning.done}/${r.morning.asked}  ·  ${ROUTINE_COPY.evening} ${r.evening.done}/${r.evening.asked}`}
                </Text>
                {r.gentle ? <Ionicons name="leaf-outline" size={14} color={colors.mutedForeground} accessibilityLabel={ROUTINE_COPY.gentleLabel} /> : null}
              </View>
            ))}
          </View>
        </>
      )}
    </Screen>
  );
}

const S = StyleSheet.create({
  edit: { fontSize: 14, fontWeight: "700" },
  habit: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 6 },
  histRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
});
