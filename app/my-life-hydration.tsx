import React, { useState } from "react";
import { View, Text, Pressable, Switch, TextInput, StyleSheet } from "react-native";
import { Redirect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { haptic } from "../lib/haptics";
import { useLocalDateKey } from "../lib/dailyCycle";
import { myLifeEnabled } from "../constants/myLifeFlag";
import { WATER_COPY } from "../constants/myLifeContent";
import { useHydration, useRoutines } from "../lib/myLife/stores";
import { useMyLifeReminderSync } from "../lib/myLife/useReminderSync";
import { reconcileMyLifeReminders } from "../lib/myLife/reminders";
import { lastDays } from "../lib/myLife/routines";
import {
  addWater, entriesFor, formatAmount, fromUnit, removeWater, setGoal, setUnit, setWaterReminder,
  toUnit, totalMl, undoLastWater, type HydrationDoc,
} from "../lib/myLife/hydration";
import { MyLifeScreen as Screen, SectionLabel, Card, Chip, ProgressLine, myLifeStyles as T } from "../components/myLife/ui";

const clockLabel = (h: number) => new Date(2000, 0, 1, h).toLocaleTimeString(undefined, { hour: "numeric" });

/**
 * Water — a daily goal in ounces or millilitres, quick-add buttons, undo,
 * today's entries, recent days and optional reminders. Stored in ml.
 */
export default function MyLifeHydrationScreen() {
  const { colors } = useTheme();
  const { accountId } = useUser();
  const { value: doc, loading, save } = useHydration(accountId ?? null);
  const routines = useRoutines(accountId ?? null);
  const dateKey = useLocalDateKey();
  const [custom, setCustom] = useState("");
  const [goalText, setGoalText] = useState<string | null>(null);
  useMyLifeReminderSync(routines.value, doc, !loading && !routines.loading);

  if (!myLifeEnabled()) return <Redirect href="/" />;

  const commit = (next: HydrationDoc) => { void save(next); };
  const now = () => Date.now();
  const total = totalMl(doc, dateKey);
  const entries = entriesFor(doc, dateKey);
  const unitLabel = doc.unit === "oz" ? "oz" : "ml";

  const addCustom = () => {
    const n = Number(custom.replace(",", "."));
    if (!(n > 0)) return;
    haptic("light"); commit(addWater(doc, dateKey, fromUnit(n, doc.unit), now())); setCustom("");
  };
  const commitGoal = () => {
    if (goalText === null) return;
    const n = Number(goalText.replace(",", "."));
    if (n > 0) commit(setGoal(doc, fromUnit(n, doc.unit), now()));
    setGoalText(null);
  };
  const setReminderOn = async (enabled: boolean) => {
    haptic("light");
    const next = setWaterReminder(doc, { enabled }, now());
    commit(next);
    if (enabled) await reconcileMyLifeReminders(routines.value, next, { ask: true }).catch(() => {});
  };
  const stepHour = (key: "startHour" | "endHour" | "everyHours", by: number) => {
    haptic("light"); commit(setWaterReminder(doc, { [key]: doc.reminder[key] + by }, now()));
  };

  return (
    <Screen title={WATER_COPY.title}>
      {loading ? null : (
        <>
          <Card>
            <Text style={[T.big, { color: colors.foreground }]}>{formatAmount(total, doc.unit)}</Text>
            <Text style={[T.small, { color: colors.mutedForeground }]}>
              {WATER_COPY.ofGoal(formatAmount(total, doc.unit), formatAmount(doc.goalMl, doc.unit))}
            </Text>
            <ProgressLine value={total} max={doc.goalMl} />
          </Card>

          <View style={{ gap: 10 }}>
            <SectionLabel>{WATER_COPY.quickAdd}</SectionLabel>
            <View style={S.wrap}>
              {doc.quickAddMl.map(ml => (
                <Pressable key={ml} onPress={() => { haptic("light"); commit(addWater(doc, dateKey, ml, now())); }}
                  style={({ pressed }) => [S.quick, { borderColor: colors.border, backgroundColor: colors.card }, pressed && { opacity: 0.8 }]}
                  accessibilityRole="button" accessibilityLabel={`Add ${formatAmount(ml, doc.unit)}`}>
                  <Text style={[S.quickText, { color: colors.primaryText }]}>{`+ ${formatAmount(ml, doc.unit)}`}</Text>
                </Pressable>
              ))}
            </View>
            <View style={T.row}>
              <TextInput
                value={custom} onChangeText={setCustom} onSubmitEditing={addCustom} keyboardType="decimal-pad"
                placeholder={WATER_COPY.customPlaceholder(unitLabel)} placeholderTextColor={colors.mutedForeground}
                style={[T.input, { flex: 1, color: colors.foreground, borderColor: colors.border, backgroundColor: colors.card }]}
                accessibilityLabel={WATER_COPY.custom}
              />
              <Pressable onPress={addCustom} disabled={!(Number(custom) > 0)} hitSlop={8}
                style={[S.addBtn, { backgroundColor: colors.primary }, !(Number(custom) > 0) && { opacity: 0.4 }]}
                accessibilityRole="button" accessibilityLabel={WATER_COPY.custom}>
                <Ionicons name="add" size={22} color={colors.onPrimary} />
              </Pressable>
            </View>
          </View>

          <View style={{ gap: 10 }}>
            <View style={[T.row, { justifyContent: "space-between" }]}>
              <SectionLabel>{WATER_COPY.today}</SectionLabel>
              {entries.length ? (
                <Pressable onPress={() => { haptic("light"); commit(undoLastWater(doc, dateKey, now())); }} hitSlop={8}
                  accessibilityRole="button" accessibilityLabel={WATER_COPY.undo}>
                  <Text style={[S.link, { color: colors.primaryText }]}>{WATER_COPY.undo}</Text>
                </Pressable>
              ) : null}
            </View>
            {entries.length === 0 ? (
              <Text style={[T.small, { color: colors.mutedForeground }]}>{WATER_COPY.noneToday}</Text>
            ) : entries.map(e => (
              <View key={e.id} style={[S.line, { borderBottomColor: colors.border + "60" }]}>
                <Text style={[T.small, { color: colors.mutedForeground, width: 80 }]}>
                  {new Date(e.at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
                </Text>
                <Text style={[T.body, { color: colors.foreground, flex: 1 }]}>{formatAmount(e.ml, doc.unit)}</Text>
                <Pressable onPress={() => { haptic("light"); commit(removeWater(doc, dateKey, e.id, now())); }} hitSlop={8}
                  accessibilityRole="button" accessibilityLabel={`${WATER_COPY.remove} ${formatAmount(e.ml, doc.unit)}`}>
                  <Ionicons name="close" size={18} color={colors.mutedForeground} />
                </Pressable>
              </View>
            ))}
          </View>

          <View style={{ gap: 10 }}>
            <SectionLabel>{WATER_COPY.history}</SectionLabel>
            {lastDays(dateKey, 7).slice(1).map(d => (
              <View key={d} style={[S.line, { borderBottomColor: colors.border + "60" }]}>
                <Text style={[T.small, { color: colors.foreground, width: 80 }]}>
                  {(() => { const [y, m, dd] = d.split("-").map(Number); return new Date(y, m - 1, dd).toLocaleDateString(undefined, { weekday: "short", day: "numeric" }); })()}
                </Text>
                <Text style={[T.small, { color: colors.mutedForeground }]}>{formatAmount(totalMl(doc, d), doc.unit)}</Text>
              </View>
            ))}
          </View>

          <View style={{ gap: 10 }}>
            <SectionLabel>{WATER_COPY.settings}</SectionLabel>
            <Card>
              <View style={[T.row, { justifyContent: "space-between" }]}>
                <Text style={[T.body, { color: colors.foreground }]}>{WATER_COPY.unit}</Text>
                <View style={T.row}>
                  <Chip label="oz" on={doc.unit === "oz"} onPress={() => { haptic("light"); commit(setUnit(doc, "oz", now())); }} a11y="Ounces" />
                  <Chip label="ml" on={doc.unit === "ml"} onPress={() => { haptic("light"); commit(setUnit(doc, "ml", now())); }} a11y="Millilitres" />
                </View>
              </View>
              <View style={[T.row, { justifyContent: "space-between" }]}>
                <Text style={[T.body, { color: colors.foreground }]}>{WATER_COPY.goal}</Text>
                <View style={T.row}>
                  <TextInput
                    value={goalText ?? String(toUnit(doc.goalMl, doc.unit))}
                    onChangeText={setGoalText} onBlur={commitGoal} onSubmitEditing={commitGoal}
                    keyboardType="number-pad"
                    style={[T.input, S.goalInput, { color: colors.foreground, borderColor: colors.border }]}
                    accessibilityLabel={WATER_COPY.goal}
                  />
                  <Text style={[T.small, { color: colors.mutedForeground }]}>{unitLabel}</Text>
                </View>
              </View>
            </Card>

            <Card>
              <View style={[T.row, { justifyContent: "space-between" }]}>
                <Text style={[T.title, { color: colors.foreground }]}>{WATER_COPY.reminder}</Text>
                <Switch value={doc.reminder.enabled} onValueChange={v => void setReminderOn(v)} accessibilityLabel={WATER_COPY.reminder} />
              </View>
              <Text style={[T.small, { color: colors.mutedForeground }]}>{WATER_COPY.reminderHelp}</Text>
              {doc.reminder.enabled ? (
                <View style={{ gap: 8 }}>
                  <Stepper label={WATER_COPY.from} value={clockLabel(doc.reminder.startHour)} onMinus={() => stepHour("startHour", -1)} onPlus={() => stepHour("startHour", 1)} />
                  <Stepper label={WATER_COPY.to} value={clockLabel(doc.reminder.endHour)} onMinus={() => stepHour("endHour", -1)} onPlus={() => stepHour("endHour", 1)} />
                  <Stepper label={WATER_COPY.every} value={WATER_COPY.hours(doc.reminder.everyHours)} onMinus={() => stepHour("everyHours", -1)} onPlus={() => stepHour("everyHours", 1)} />
                </View>
              ) : null}
            </Card>
          </View>
        </>
      )}
    </Screen>
  );
}

function Stepper({ label, value, onMinus, onPlus }: { label: string; value: string; onMinus: () => void; onPlus: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={[T.row, { justifyContent: "space-between" }]}>
      <Text style={[T.body, { color: colors.foreground }]}>{label}</Text>
      <View style={T.row}>
        <Pressable onPress={onMinus} style={T.iconBtn} accessibilityRole="button" accessibilityLabel={`${label} earlier or fewer`}>
          <Ionicons name="remove-circle-outline" size={22} color={colors.primaryText} />
        </Pressable>
        <Text style={[T.body, { color: colors.foreground, minWidth: 70, textAlign: "center" }]}>{value}</Text>
        <Pressable onPress={onPlus} style={T.iconBtn} accessibilityRole="button" accessibilityLabel={`${label} later or more`}>
          <Ionicons name="add-circle-outline" size={22} color={colors.primaryText} />
        </Pressable>
      </View>
    </View>
  );
}

const S = StyleSheet.create({
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  quick: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10 },
  quickText: { fontSize: 15, fontWeight: "700" },
  addBtn: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
  line: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  link: { fontSize: 14, fontWeight: "700" },
  goalInput: { width: 76, paddingVertical: 7, textAlign: "center" },
});
