import React, { useMemo, useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet, TextInput } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useDatingToolkit } from "../context/DatingToolkitContext";
import { DATING_STAGES } from "../constants/datingQuestions";
import {
  questionsForStage, questionsForTopic, topicsWithCounts, savedQuestions,
  searchQuestions, suggestedStage, isQuestionSaved,
  type DatingQuestion, type DatingStage, type QuestionTopic,
} from "../lib/datingToolkit";

// ─────────────────────────────────────────────────────────────────────────────
// Questions Worth Asking — browser.
//
// Three ways in: by stage (the default, because stage governs whether a
// question is appropriate yet), by topic, and the user's own saved list.
//
// The stage description sits above the list on purpose. A question is only a
// good question at the right point in a relationship, and the browser should
// say so rather than presenting 92 questions as equally askable tonight.
// ─────────────────────────────────────────────────────────────────────────────

type Mode = "stage" | "topic" | "saved";

export default function DatingQuestionsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useUser();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const { savedIds, toggleSavedQuestion } = useDatingToolkit();

  const [mode, setMode]   = useState<Mode>("stage");
  const [stage, setStage] = useState<DatingStage>(() => suggestedStage(user?.relationshipStage));
  const [topic, setTopic] = useState<QuestionTopic | null>(null);
  const [search, setSearch] = useState("");

  const topics = useMemo(() => topicsWithCounts(), []);
  const stageMeta = DATING_STAGES.find(s => s.id === stage)!;

  const list: DatingQuestion[] = useMemo(() => {
    if (search.trim()) return searchQuestions(search);
    if (mode === "saved") return savedQuestions(savedIds);
    if (mode === "topic") return topic ? questionsForTopic(topic) : [];
    return questionsForStage(stage);
  }, [mode, stage, topic, search, savedIds]);

  const openQuestion = (q: DatingQuestion) =>
    router.push({ pathname: "/dating-question-detail", params: { id: q.id } } as any);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[S.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={{ padding: 6 }}>
          <Ionicons name="chevron-back" size={26} color={colors.foreground} />
        </Pressable>
        <Text style={S.headerTitle}>Questions Worth Asking</Text>
        <View style={{ width: 38 }} />
      </View>

      {/* Search */}
      <View style={S.searchWrap}>
        <Ionicons name="search" size={16} color={colors.mutedForeground} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search questions"
          placeholderTextColor={colors.mutedForeground}
          style={S.searchInput}
        />
        {!!search && (
          <Pressable onPress={() => setSearch("")} hitSlop={10}>
            <Ionicons name="close-circle" size={17} color={colors.mutedForeground} />
          </Pressable>
        )}
      </View>

      {/* Mode */}
      {!search.trim() && (
        <View style={S.modeRow}>
          {([["stage", "By stage"], ["topic", "By topic"], ["saved", `Saved${savedIds.length ? ` (${savedIds.length})` : ""}`]] as const).map(([id, label]) => (
            <Pressable
              key={id}
              onPress={() => setMode(id as Mode)}
              style={[S.modeBtn, mode === id && { backgroundColor: colors.primary + "16", borderColor: colors.primary }]}
            >
              <Text style={[S.modeText, mode === id && { color: colors.primary, fontWeight: "800" }]}>{label}</Text>
            </Pressable>
          ))}
        </View>
      )}

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 40 }}
      >
        {/* Stage picker + description */}
        {!search.trim() && mode === "stage" && (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {DATING_STAGES.map(s => {
                  const on = s.id === stage;
                  return (
                    <Pressable
                      key={s.id}
                      onPress={() => setStage(s.id)}
                      style={[S.chip, on && { backgroundColor: s.color + "1A", borderColor: s.color }]}
                    >
                      <Ionicons name={s.icon as any} size={13} color={on ? s.color : colors.mutedForeground} />
                      <Text style={[S.chipText, on && { color: s.color, fontWeight: "800" }]}>{s.short}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
            <View style={[S.stageBlurb, { borderLeftColor: stageMeta.color }]}>
              <Text style={S.stageBlurbTitle}>{stageMeta.label}</Text>
              <Text style={S.stageBlurbText}>{stageMeta.blurb}</Text>
            </View>
          </>
        )}

        {/* Topic picker */}
        {!search.trim() && mode === "topic" && (
          <View style={S.topicWrap}>
            {topics.map(t => {
              const on = t.id === topic;
              return (
                <Pressable
                  key={t.id}
                  onPress={() => setTopic(on ? null : t.id)}
                  style={[S.chip, on && { backgroundColor: colors.primary + "16", borderColor: colors.primary }]}
                >
                  <Ionicons name={t.icon as any} size={13} color={on ? colors.primary : colors.mutedForeground} />
                  <Text style={[S.chipText, on && { color: colors.primary, fontWeight: "800" }]}>
                    {t.label} · {t.count}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {/* Empty states */}
        {mode === "saved" && list.length === 0 && !search.trim() && (
          <View style={S.empty}>
            <Ionicons name="bookmark-outline" size={30} color={colors.mutedForeground} />
            <Text style={S.emptyText}>
              Nothing saved yet. Tap the bookmark on any question to build your own list.
            </Text>
          </View>
        )}
        {mode === "topic" && !topic && !search.trim() && (
          <Text style={S.hint}>Pick a topic above.</Text>
        )}
        {!!search.trim() && list.length === 0 && (
          <Text style={S.hint}>No questions match "{search.trim()}".</Text>
        )}

        {/* List */}
        <View style={{ gap: 10, marginTop: 6 }}>
          {list.map(q => {
            const saved = isQuestionSaved(savedIds, q.id);
            const meta = DATING_STAGES.find(s => s.id === q.stage)!;
            return (
              <Pressable
                key={q.id}
                onPress={() => openQuestion(q)}
                accessibilityRole="button"
                accessibilityLabel={q.question}
                style={({ pressed }) => [S.qCard, { opacity: pressed ? 0.9 : 1 }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={S.qText}>{q.question}</Text>
                  {(mode !== "stage" || !!search.trim()) && (
                    <Text style={[S.qStage, { color: meta.color }]}>{meta.short}</Text>
                  )}
                </View>
                <Pressable
                  onPress={() => toggleSavedQuestion(q.id)}
                  hitSlop={12}
                  accessibilityRole="button"
                  accessibilityLabel={saved ? "Remove from saved" : "Save question"}
                  style={{ paddingLeft: 6 }}
                >
                  <Ionicons
                    name={saved ? "bookmark" : "bookmark-outline"}
                    size={19}
                    color={saved ? colors.primary : colors.mutedForeground}
                  />
                </Pressable>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14 },
  headerTitle: { fontSize: 17, fontWeight: "800", color: c.foreground },

  searchWrap: {
    flexDirection: "row", alignItems: "center", gap: 9,
    marginHorizontal: 20, marginTop: 12, paddingHorizontal: 14, paddingVertical: 11,
    borderRadius: 14, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border,
  },
  searchInput: { flex: 1, fontSize: 15, color: c.foreground, padding: 0 },

  modeRow: { flexDirection: "row", gap: 8, paddingHorizontal: 20, marginTop: 14, marginBottom: 16 },
  modeBtn: {
    paddingHorizontal: 14, paddingVertical: 9, borderRadius: 13,
    backgroundColor: c.surface, borderWidth: 1.5, borderColor: c.border,
  },
  modeText: { fontSize: 13.5, fontWeight: "600", color: c.foreground },

  chip: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 12, paddingVertical: 9, borderRadius: 13,
    backgroundColor: c.surface, borderWidth: 1.5, borderColor: c.border,
  },
  chipText: { fontSize: 13, fontWeight: "600", color: c.foreground },

  topicWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 18 },

  stageBlurb: { borderLeftWidth: 3, paddingLeft: 13, marginBottom: 18 },
  stageBlurbTitle: { fontSize: 14.5, fontWeight: "800", color: c.foreground },
  stageBlurbText:  { fontSize: 13.5, color: c.mutedForeground, marginTop: 4, lineHeight: 19 },

  qCard: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: c.card, borderRadius: 16, padding: 15,
    borderWidth: 1, borderColor: c.border + "55",
  },
  qText:  { fontSize: 15.5, fontWeight: "600", color: c.foreground, lineHeight: 21 },
  qStage: { fontSize: 11, fontWeight: "800", marginTop: 5, letterSpacing: 0.3 },

  empty:     { alignItems: "center", gap: 12, paddingVertical: 40, paddingHorizontal: 20 },
  emptyText: { fontSize: 14.5, color: c.mutedForeground, textAlign: "center", lineHeight: 20 },
  hint:      { fontSize: 14, color: c.mutedForeground, paddingVertical: 20, textAlign: "center" },
});
