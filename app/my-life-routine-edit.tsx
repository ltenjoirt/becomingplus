import React, { useState } from "react";
import { View, Text, Pressable, Switch, TextInput, StyleSheet, Platform } from "react-native";
import { useLocalSearchParams, Redirect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useTheme } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { haptic } from "../lib/haptics";
import { myLifeEnabled } from "../constants/myLifeFlag";
import { ROUTINE_COPY } from "../constants/myLifeContent";
import { useRoutines, useHydration } from "../lib/myLife/stores";
import { reconcileMyLifeReminders } from "../lib/myLife/reminders";
import {
  ALL_DAYS, MAX_HABITS, addHabit, moveHabit, removeHabit, setReminder, updateHabit,
  type Habit, type RoutineId, type RoutinesDoc, type Weekday,
} from "../lib/myLife/routines";
import { MyLifeScreen as Screen, SectionLabel, Card, Chip, myLifeStyles as T } from "../components/myLife/ui";

const DAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"];
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/**
 * Edit one routine: add, edit, reorder, pause and remove habits; choose the
 * days each habit is asked for and its lighter version; set an optional
 * reminder. Every change saves as it is made.
 */
export default function MyLifeRoutineEditScreen() {
  const { colors, darkMode } = useTheme() as any;
  const { accountId } = useUser();
  const params = useLocalSearchParams<{ id?: string }>();
  const id: RoutineId = params.id === "evening" ? "evening" : "morning";
  const { value: doc, loading, save } = useRoutines(accountId ?? null);
  const water = useHydration(accountId ?? null);
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  if (!myLifeEnabled()) return <Redirect href="/" />;

  const routine = doc[id];
  const now = () => Date.now();
  const commit = (next: RoutinesDoc) => { void save(next); };

  const add = (title: string) => {
    const next = addHabit(doc, id, title, now());
    if (next === doc) return;
    haptic("light"); commit(next); setDraft("");
  };

  const setReminderOn = async (enabled: boolean) => {
    haptic("light");
    const next = setReminder(doc, id, { enabled }, now());
    commit(next);
    // Turning a reminder ON is the one moment to ask for permission.
    if (enabled) await reconcileMyLifeReminders(next, water.value, { ask: true }).catch(() => {});
  };

  const reminderDate = (() => { const d = new Date(); d.setHours(routine.reminder.hour, routine.reminder.minute, 0, 0); return d; })();
  const starters = ROUTINE_COPY.starters[id].filter(s => !routine.habits.some(h => h.title.toLowerCase() === s.toLowerCase()));

  return (
    <Screen title={ROUTINE_COPY.editTitle(ROUTINE_COPY[id])}>
      {loading ? null : (
        <>
          <View style={{ gap: 10 }}>
            {routine.habits.length === 0 ? (
              <Text style={[T.small, { color: colors.mutedForeground }]}>{ROUTINE_COPY.emptyRoutine}</Text>
            ) : routine.habits.map((h, i) => (
              <HabitRow
                key={h.id} habit={h} index={i} count={routine.habits.length} open={open === h.id}
                onToggleOpen={() => setOpen(open === h.id ? null : h.id)}
                onMove={by => { haptic("light"); commit(moveHabit(doc, id, h.id, by, now())); }}
                onRemove={() => { haptic("light"); setOpen(null); commit(removeHabit(doc, id, h.id, now())); }}
                onPatch={patch => commit(updateHabit(doc, id, h.id, patch, now()))}
              />
            ))}
          </View>

          {routine.habits.length < MAX_HABITS ? (
            <View style={{ gap: 10 }}>
              <View style={T.row}>
                <TextInput
                  value={draft} onChangeText={setDraft} onSubmitEditing={() => add(draft)}
                  placeholder={ROUTINE_COPY.addPlaceholder} placeholderTextColor={colors.mutedForeground}
                  returnKeyType="done" maxLength={80}
                  style={[T.input, { flex: 1, color: colors.foreground, borderColor: colors.border, backgroundColor: colors.card }]}
                  accessibilityLabel={ROUTINE_COPY.addPlaceholder}
                />
                <Pressable onPress={() => add(draft)} disabled={!draft.trim()} hitSlop={8}
                  style={[S.addBtn, { backgroundColor: colors.primary }, !draft.trim() && { opacity: 0.4 }]}
                  accessibilityRole="button" accessibilityLabel={ROUTINE_COPY.add}>
                  <Ionicons name="add" size={22} color={colors.onPrimary} />
                </Pressable>
              </View>
              {starters.length ? (
                <View style={{ gap: 8 }}>
                  <SectionLabel>{ROUTINE_COPY.startersLabel.toUpperCase()}</SectionLabel>
                  <View style={S.wrap}>
                    {starters.map(s => <Chip key={s} label={`+ ${s}`} a11y={`${ROUTINE_COPY.add} ${s}`} on={false} onPress={() => add(s)} />)}
                  </View>
                </View>
              ) : null}
            </View>
          ) : null}

          <Card>
            <View style={[T.row, { justifyContent: "space-between" }]}>
              <Text style={[T.title, { color: colors.foreground }]}>{ROUTINE_COPY.reminder}</Text>
              <Switch value={routine.reminder.enabled} onValueChange={v => void setReminderOn(v)} accessibilityLabel={ROUTINE_COPY.reminder} />
            </View>
            <Text style={[T.small, { color: colors.mutedForeground }]}>{ROUTINE_COPY.reminderHelp}</Text>
            {routine.reminder.enabled ? (
              <DateTimePicker
                value={reminderDate} mode="time"
                display={Platform.OS === "ios" ? "spinner" : "default"}
                onChange={(_e, d) => { if (d) commit(setReminder(doc, id, { hour: d.getHours(), minute: d.getMinutes() }, now())); }}
                themeVariant={darkMode ? "dark" : "light"}
                style={{ alignSelf: "stretch" }}
              />
            ) : null}
          </Card>
        </>
      )}
    </Screen>
  );
}

function HabitRow({ habit, index, count, open, onToggleOpen, onMove, onRemove, onPatch }: {
  habit: Habit; index: number; count: number; open: boolean;
  onToggleOpen: () => void; onMove: (by: -1 | 1) => void; onRemove: () => void;
  onPatch: (p: { title?: string; lighter?: string; days?: Weekday[]; paused?: boolean }) => void;
}) {
  const { colors } = useTheme();
  const [title, setTitle] = useState(habit.title);
  const [lighter, setLighter] = useState(habit.lighter ?? "");

  const toggleDay = (d: Weekday) => {
    haptic("light");
    const has = habit.days.includes(d);
    const next = has ? habit.days.filter(x => x !== d) : [...habit.days, d];
    // Never leave a habit with no days at all — that would hide it silently.
    if (next.length) onPatch({ days: next });
  };

  return (
    <Card>
      <View style={[T.row, { justifyContent: "space-between" }]}>
        <Pressable onPress={onToggleOpen} style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={habit.title}
          accessibilityState={{ expanded: open }}>
          <Text style={[T.body, { color: habit.paused ? colors.mutedForeground : colors.foreground }]}>{habit.title}</Text>
          {habit.paused ? <Text style={[T.small, { color: colors.mutedForeground }]}>{ROUTINE_COPY.paused}</Text> : null}
        </Pressable>
        <View style={T.row}>
          <Pressable onPress={() => onMove(-1)} disabled={index === 0} style={[T.iconBtn, index === 0 && { opacity: 0.3 }]}
            accessibilityRole="button" accessibilityLabel={`${ROUTINE_COPY.moveUp}: ${habit.title}`}>
            <Ionicons name="chevron-up" size={18} color={colors.foreground} />
          </Pressable>
          <Pressable onPress={() => onMove(1)} disabled={index === count - 1} style={[T.iconBtn, index === count - 1 && { opacity: 0.3 }]}
            accessibilityRole="button" accessibilityLabel={`${ROUTINE_COPY.moveDown}: ${habit.title}`}>
            <Ionicons name="chevron-down" size={18} color={colors.foreground} />
          </Pressable>
        </View>
      </View>

      {open ? (
        <View style={{ gap: 10 }}>
          <TextInput
            value={title} onChangeText={setTitle} onBlur={() => onPatch({ title })} maxLength={80}
            style={[T.input, { color: colors.foreground, borderColor: colors.border }]}
            accessibilityLabel="Habit"
          />
          <TextInput
            value={lighter} onChangeText={setLighter} onBlur={() => onPatch({ lighter })} maxLength={80}
            placeholder={ROUTINE_COPY.lighterPlaceholder} placeholderTextColor={colors.mutedForeground}
            style={[T.input, { color: colors.foreground, borderColor: colors.border }]}
            accessibilityLabel={ROUTINE_COPY.lighterPlaceholder}
          />
          <Text style={[T.small, { color: colors.mutedForeground }]}>{ROUTINE_COPY.lighterHelp}</Text>
          <Text style={[T.small, { color: colors.foreground }]}>{ROUTINE_COPY.daysLabel}</Text>
          <View style={S.wrap}>
            {ALL_DAYS.map(d => (
              <Chip key={d} label={DAY_LETTERS[d]} a11y={DAY_NAMES[d]} on={habit.days.includes(d)} onPress={() => toggleDay(d)} />
            ))}
          </View>
          <View style={[T.row, { justifyContent: "space-between", marginTop: 4 }]}>
            <Pressable onPress={() => { haptic("light"); onPatch({ paused: !habit.paused }); }} hitSlop={8}
              accessibilityRole="button" accessibilityLabel={habit.paused ? ROUTINE_COPY.resume : ROUTINE_COPY.pause}>
              <Text style={[S.link, { color: colors.primaryText }]}>{habit.paused ? ROUTINE_COPY.resume : ROUTINE_COPY.pause}</Text>
            </Pressable>
            <Pressable onPress={onRemove} hitSlop={8} accessibilityRole="button" accessibilityLabel={`${ROUTINE_COPY.remove}: ${habit.title}`}>
              <Text style={[S.link, { color: colors.mutedForeground }]}>{ROUTINE_COPY.remove}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </Card>
  );
}

const S = StyleSheet.create({
  addBtn: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  link: { fontSize: 14, fontWeight: "700" },
});
