import React, { useMemo } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useJourney } from "../context/JourneyContext";
import { becomingArea, isBecomingAreaId, type BecomingAreaId } from "../constants/becomingAreas";
import { modulesForArea } from "../constants/journeyContent";
import { isLessonComplete, isModuleComplete, engagementForArea } from "../lib/journey";

// ─────────────────────────────────────────────────────────────────────────────
// One Journey area — its modules, and the lessons inside them.
//
// Lessons are listed, not gated. Someone can read lesson 3 before lesson 1 if
// they want to; the order is a recommendation, not a lock. Completion is shown
// as a mark against a lesson, never as a percentage of the area or the person.
// ─────────────────────────────────────────────────────────────────────────────

export default function JourneyAreaScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { progress } = useJourney();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const { areaId, moduleId } = useLocalSearchParams<{ areaId?: string; moduleId?: string }>();
  const id = areaId && isBecomingAreaId(areaId) ? (areaId as BecomingAreaId) : null;
  const area = id ? becomingArea(id) : undefined;
  // `moduleId` focuses a single module — Grow's Formation cards each open one
  // module directly. Without it the screen behaves exactly as before.
  const allModules = id ? modulesForArea(id) : [];
  const modules = moduleId ? allModules.filter(m => m.id === moduleId) : allModules;
  const eng = id ? engagementForArea(progress, id) : null;

  if (!area) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top + 20 }}>
        <Pressable onPress={() => router.back()} style={S.backBtn} hitSlop={14}>
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[S.blurb, { paddingHorizontal: 22 }]}>That area isn't available.</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[S.header, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={() => router.back()} style={S.backBtn} hitSlop={14}
          accessibilityRole="button" accessibilityLabel="Back to Journey">
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: insets.bottom + 48 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={[S.iconTile, { backgroundColor: area.tint + "18" }]}>
          <Ionicons name={area.icon as any} size={24} color={area.tint} />
        </View>

        <Text style={S.title}>{area.title}</Text>
        <Text style={S.blurb}>{area.blurb}</Text>
        <Text style={[S.question, { color: colors.primaryText }]}>{area.question}</Text>

        {!!eng && eng.lessonsCompleted > 0 && (
          <Text style={S.progressLine}>
            {eng.lessonsCompleted} of {eng.totalLessons} lessons complete
          </Text>
        )}

        {modules.map(mod => {
          const done = isModuleComplete(progress, mod);
          return (
            <View key={mod.id} style={S.moduleBlock}>
              <View style={S.moduleHead}>
                <Text style={S.moduleTitle}>{mod.title}</Text>
                {done && <Ionicons name="checkmark-circle" size={19} color={area.tint} />}
              </View>
              <Text style={S.moduleIntro}>{mod.intro}</Text>

              {mod.lessons.map((lesson, i) => {
                const complete = isLessonComplete(progress, lesson.id);
                return (
                  <Pressable
                    key={lesson.id}
                    onPress={() => router.push(`/journey-lesson?lessonId=${lesson.id}` as any)}
                    style={S.lessonRow}
                    accessibilityRole="button"
                    accessibilityLabel={`${lesson.title}. ${complete ? "Completed" : "Not started"}`}
                  >
                    <View style={[S.lessonNum, complete && { backgroundColor: area.tint, borderColor: area.tint }]}>
                      {complete
                        ? <Ionicons name="checkmark" size={13} color="#fff" />
                        : <Text style={S.lessonNumText}>{i + 1}</Text>}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={S.lessonTitle}>{lesson.title}</Text>
                      <Text style={S.lessonSummary} numberOfLines={2}>{lesson.summary}</Text>
                      <Text style={S.lessonMeta}>
                        {lesson.minutes} min{complete ? " · Reviewable" : ""}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
                  </Pressable>
                );
              })}

              {/* The capstone unlocks once every lesson in the module is done. */}
              {mod.capstone === "becoming_statement" && (
                <Pressable
                  onPress={() => router.push("/becoming-statement" as any)}
                  disabled={!done}
                  style={[S.capstone, { borderColor: done ? area.tint + "70" : colors.border },
                          !done && { opacity: 0.55 }]}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !done }}
                  accessibilityLabel="My Becoming Statement"
                >
                  <Ionicons name="create-outline" size={18} color={done ? area.tint : colors.mutedForeground} />
                  <View style={{ flex: 1 }}>
                    <Text style={S.capstoneTitle}>My Becoming Statement</Text>
                    <Text style={S.capstoneSub}>
                      {done ? "In your own words" : "After the three lessons"}
                    </Text>
                  </View>
                  {done && <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />}
                </Pressable>
              )}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header:  { paddingHorizontal: 16, paddingBottom: 4, flexDirection: "row", alignItems: "center" },
  backBtn: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },

  iconTile: { width: 52, height: 52, borderRadius: 17, alignItems: "center", justifyContent: "center", marginTop: 6 },
  title:    { fontSize: 30, fontWeight: "800", color: c.foreground, letterSpacing: -0.7, marginTop: 16 },
  blurb:    { fontSize: 15.5, lineHeight: 23, color: c.mutedForeground, marginTop: 10 },
  question: { fontSize: 15, lineHeight: 23, fontWeight: "700", marginTop: 14, fontStyle: "italic" },
  progressLine: { fontSize: 13, fontWeight: "600", color: c.mutedForeground, marginTop: 18 },

  moduleBlock: { marginTop: 34 },
  moduleHead:  { flexDirection: "row", alignItems: "center", gap: 8 },
  moduleTitle: { flex: 1, fontSize: 19, fontWeight: "800", color: c.foreground, letterSpacing: -0.4 },
  moduleIntro: { fontSize: 14.5, lineHeight: 22, color: c.mutedForeground, marginTop: 8, marginBottom: 18 },

  lessonRow: {
    flexDirection: "row", alignItems: "center", gap: 13,
    backgroundColor: c.card, borderRadius: 15, padding: 14, marginBottom: 9,
    borderWidth: 1, borderColor: c.border + "60",
  },
  lessonNum: {
    width: 25, height: 25, borderRadius: 13, borderWidth: 1.5, borderColor: c.border,
    alignItems: "center", justifyContent: "center",
  },
  lessonNumText: { fontSize: 12, fontWeight: "800", color: c.mutedForeground },
  lessonTitle:   { fontSize: 15.5, fontWeight: "700", color: c.foreground },
  lessonSummary: { fontSize: 13, lineHeight: 19, color: c.mutedForeground, marginTop: 2 },
  lessonMeta:    { fontSize: 11.5, color: c.mutedForeground, marginTop: 5 },

  capstone: {
    flexDirection: "row", alignItems: "center", gap: 12,
    borderRadius: 15, padding: 15, marginTop: 6, borderWidth: 1,
  },
  capstoneTitle: { fontSize: 15.5, fontWeight: "700", color: c.foreground },
  capstoneSub:   { fontSize: 12.5, color: c.mutedForeground, marginTop: 2 },
});
