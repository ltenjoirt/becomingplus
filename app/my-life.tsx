import React, { useMemo } from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { useRouter, Redirect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { haptic } from "../lib/haptics";
import { useLocalDateKey } from "../lib/dailyCycle";
import { myLifeEnabled } from "../constants/myLifeFlag";
import { MY_LIFE_COPY, ROUTINE_COPY, WATER_COPY, READING_COPY, FAITH_COPY } from "../constants/myLifeContent";
import { useMyLife } from "../lib/myLife/store";
import { useRoutines, useHydration, useReading } from "../lib/myLife/stores";
import { useMyLifeReminderSync } from "../lib/myLife/useReminderSync";
import { chosenAreasInOrder, hasChosenAreas, todayTools, type MyLifeTool } from "../lib/myLife/model";
import { routineDay } from "../lib/myLife/routines";
import { addWater, formatAmount, totalMl } from "../lib/myLife/hydration";
import { towardGoal } from "../lib/myLife/reading";
import { MyLifeScreen as Screen, HeaderAction, SectionLabel, Card, PrimaryButton, ProgressLine, myLifeStyles as T } from "../components/myLife/ui";

/**
 * My Life — the dashboard (behind myLifeEnabled).
 *
 * TODAY first: the day's routines, and water, reading and faith when those
 * areas were chosen. Then YOUR AREAS as a compact two-column grid; each tile
 * opens the area's own screen, which holds its reflective question and tools.
 *
 * Faith's Today card opens doors and shows no number of any kind.
 */
export default function MyLifeDashboard() {
  const router = useRouter();
  const { colors } = useTheme();
  const { accountId } = useUser();
  const id = accountId ?? null;
  const { settings, loading } = useMyLife(id);
  const routines = useRoutines(id);
  const water = useHydration(id);
  const reading = useReading(id);
  const dateKey = useLocalDateKey();
  const tools = useMemo(() => todayTools(settings), [settings]);
  const areas = useMemo(() => chosenAreasInOrder(settings), [settings]);
  useMyLifeReminderSync(routines.value, water.value, !routines.loading && !water.loading);

  if (!myLifeEnabled()) return <Redirect href="/" />;

  const go = (path: string) => { haptic("light"); router.push(path as never); };

  if (!loading && !hasChosenAreas(settings)) {
    return (
      <Screen title={MY_LIFE_COPY.title}>
        <View style={S.empty}>
          <Ionicons name="leaf-outline" size={28} color={colors.primaryText} />
          <Text style={[S.emptyTitle, { color: colors.foreground }]}>{MY_LIFE_COPY.emptyTitle}</Text>
          <Text style={[S.emptyBody, { color: colors.mutedForeground }]}>{MY_LIFE_COPY.emptyBody}</Text>
          <View style={{ marginTop: 14, alignSelf: "stretch" }}>
            <PrimaryButton label={MY_LIFE_COPY.emptyCta} onPress={() => go("/my-life-areas")} />
          </View>
        </View>
      </Screen>
    );
  }

  const card = (tool: MyLifeTool) => {
    switch (tool) {
      case "routines": {
        const m = routineDay(routines.value, "morning", dateKey);
        const e = routineDay(routines.value, "evening", dateKey);
        const none = m.asked + e.asked === 0;
        return (
          <Card key={tool} onPress={() => go("/my-life-routines")} label={ROUTINE_COPY.title}>
            <ToolHead icon="sunny-outline" title={ROUTINE_COPY.title} />
            {none ? (
              <Text style={[T.small, { color: colors.mutedForeground }]}>{ROUTINE_COPY.emptyRoutine}</Text>
            ) : (
              <View style={{ gap: 6 }}>
                <Text style={[T.small, { color: colors.foreground }]}>
                  {`${ROUTINE_COPY.morning} ${m.done} of ${m.asked} · ${ROUTINE_COPY.evening} ${e.done} of ${e.asked}`}
                </Text>
                <ProgressLine value={m.done + e.done} max={m.asked + e.asked} />
              </View>
            )}
          </Card>
        );
      }
      case "water": {
        const w = water.value;
        const total = totalMl(w, dateKey);
        const quick = w.quickAddMl[0];
        return (
          <Card key={tool} onPress={() => go("/my-life-hydration")} label={WATER_COPY.title}>
            <View style={[T.row, { justifyContent: "space-between" }]}>
              <ToolHead icon="water-outline" title={WATER_COPY.title} />
              {quick ? (
                <Pressable
                  onPress={() => { haptic("light"); void water.save(addWater(w, dateKey, quick, Date.now())); }}
                  hitSlop={8} style={[S.quick, { borderColor: colors.border }]}
                  accessibilityRole="button" accessibilityLabel={`Add ${formatAmount(quick, w.unit)} of water`}>
                  <Text style={[S.quickText, { color: colors.primaryText }]}>{`+ ${formatAmount(quick, w.unit)}`}</Text>
                </Pressable>
              ) : null}
            </View>
            <Text style={[T.small, { color: colors.foreground }]}>
              {WATER_COPY.ofGoal(formatAmount(total, w.unit), formatAmount(w.goalMl, w.unit))}
            </Text>
            <ProgressLine value={total} max={w.goalMl} />
          </Card>
        );
      }
      case "reading": {
        const r = reading.value;
        const done = towardGoal(r, dateKey);
        return (
          <Card key={tool} onPress={() => go("/my-life-reading")} label={READING_COPY.title}>
            <ToolHead icon="book-outline" title={READING_COPY.title} />
            <Text style={[T.small, { color: colors.foreground }]}>
              {READING_COPY.todayOfGoal(done, r.goal.amount, r.goal.unit)}
            </Text>
            <ProgressLine value={done} max={r.goal.amount} />
          </Card>
        );
      }
      case "faith":
        // Deliberately no number, bar or state: a door, not a task.
        return (
          <Card key={tool} onPress={() => go("/my-life-faith")} label={FAITH_COPY.title}>
            <ToolHead icon="leaf-outline" title={FAITH_COPY.title} />
            <Text style={[T.small, { color: colors.mutedForeground }]}>{MY_LIFE_COPY.faithNote}</Text>
          </Card>
        );
    }
  };

  return (
    <Screen
      title={MY_LIFE_COPY.title}
      right={<HeaderAction icon="options-outline" label={MY_LIFE_COPY.editAreas} onPress={() => go("/my-life-areas")} />}
    >
      {loading ? null : (
        <>
          <View style={{ gap: 10 }}>
            <SectionLabel>{MY_LIFE_COPY.todayHeading}</SectionLabel>
            {tools.map(card)}
          </View>

          <View style={{ gap: 10 }}>
            <SectionLabel>{MY_LIFE_COPY.areasHeading}</SectionLabel>
            <View style={S.grid}>
              {areas.map(area => (
                <Pressable
                  key={area.id}
                  onPress={() => go(`/my-life-area?id=${area.id}`)}
                  style={({ pressed }) => [S.tile, { backgroundColor: colors.card, borderColor: colors.border }, pressed && { opacity: 0.85 }]}
                  accessibilityRole="button" accessibilityLabel={area.title}
                >
                  <View style={[S.icon, { backgroundColor: area.tint + "1F" }]}>
                    <Ionicons name={area.icon as any} size={18} color={area.tint} />
                  </View>
                  <Text style={[S.tileTitle, { color: colors.foreground }]} numberOfLines={2}>{area.title}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </>
      )}
    </Screen>
  );
}

function ToolHead({ icon, title }: { icon: string; title: string }) {
  const { colors } = useTheme();
  return (
    <View style={T.row}>
      <Ionicons name={icon as any} size={18} color={colors.primaryText} />
      <Text style={[T.title, { color: colors.foreground }]}>{title}</Text>
    </View>
  );
}

const S = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tile: {
    // Two columns: (100% − one 10pt gap) / 2.
    width: "48.4%", borderRadius: 16, borderWidth: 1,
    paddingVertical: 14, paddingHorizontal: 12, gap: 8, minHeight: 92,
  },
  icon: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  tileTitle: { fontSize: 14.5, fontWeight: "700", letterSpacing: -0.2 },
  quick: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  quickText: { fontSize: 13, fontWeight: "700" },
  empty: { alignItems: "center", gap: 10, paddingTop: 52, paddingHorizontal: 4 },
  emptyTitle: { fontSize: 19, fontWeight: "800", letterSpacing: -0.3, textAlign: "center" },
  emptyBody: { fontSize: 15, lineHeight: 23, textAlign: "center" },
});
