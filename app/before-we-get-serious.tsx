import React, { useMemo, useState } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, TextInput, Modal,
  KeyboardAvoidingView, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useDatingToolkit } from "../context/DatingToolkitContext";
import { haptic } from "../lib/haptics";
import {
  CHECKLIST_TOPICS, CHECKLIST_INTRO, CHECKLIST_COMPLETE_NOTE, REFLECTION_MAX,
} from "../constants/datingToolkitContent";
import {
  NN_SERIOUS_HEADING, NN_SERIOUS_BODY, NN_SERIOUS_NOTE, NN_CATEGORIES,
} from "../constants/nonNegotiablesContent";
import {
  withTopicToggled, withTopicNote, checklistProgress, checklistComplete,
  questionsForTopic, type ChecklistTopicId, type QuestionTopic,
} from "../lib/datingToolkit";

// ─────────────────────────────────────────────────────────────────────────────
// Before We Get Serious.
//
// A checklist of conversations HAD, not agreements reached. Ticking a topic
// means "we actually talked about this" — the completion note says explicitly
// that it isn't a verdict on the relationship and doesn't mean you agree.
//
// Each topic links through to the questions on that subject, so the checklist
// is usable rather than just a list of things to feel behind on.
// ─────────────────────────────────────────────────────────────────────────────

/** Checklist topic → the question-library topic it opens. */
const TOPIC_TO_QUESTIONS: Partial<Record<ChecklistTopicId, QuestionTopic>> = {
  faith: "faith", marriage: "marriage_expectations", children: "children",
  money: "money", debt: "money", career: "career", family: "family",
  purity: "purity", intimacy: "intimacy", communication: "communication",
  conflict: "conflict", lifestyle: "lifestyle", boundaries: "boundaries",
  health: "health", roles: "marriage_expectations", goals: "future_goals",
};

export default function BeforeWeGetSeriousScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const { checklist, saveChecklist, nonNegotiables } = useDatingToolkit();
  const state = checklist!;

  const [noteFor, setNoteFor] = useState<ChecklistTopicId | null>(null);
  const [noteText, setNoteText] = useState("");

  const progress = checklistProgress(state);
  const complete = checklistComplete(state);

  const toggle = (id: ChecklistTopicId) => {
    haptic("light");
    saveChecklist(withTopicToggled(state, id));
  };

  const openNote = (id: ChecklistTopicId) => {
    setNoteText(state.notes[id] ?? "");
    setNoteFor(id);
  };

  const saveNote = () => {
    if (!noteFor) return;
    saveChecklist(withTopicNote(state, noteFor, noteText));
    setNoteFor(null);
    setNoteText("");
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
      >
        <View style={[S.header, { paddingTop: insets.top + 8 }]}>
          <Pressable onPress={() => router.back()} hitSlop={12} style={{ padding: 6 }}>
            <Ionicons name="chevron-back" size={26} color={colors.foreground} />
          </Pressable>
          <Text style={S.headerTitle}>Before We Get Serious</Text>
          <View style={{ width: 38 }} />
        </View>

        {/* §8 — the user's own list, shown before the checklist. Before+ makes
            no judgement about anyone against it; the user reads and decides. */}
        {nonNegotiables.length > 0 && (
          <View style={S.nnBlock}>
            <Text style={S.nnHeading}>{NN_SERIOUS_HEADING}</Text>
            <Text style={S.nnBody}>{NN_SERIOUS_BODY}</Text>
            <View style={{ gap: 9, marginTop: 14 }}>
              {nonNegotiables.map(nn => {
                const cat = nn.category ? NN_CATEGORIES.find(c => c.id === nn.category) : null;
                return (
                  <View key={nn.id} style={S.nnRow}>
                    <View style={[S.nnDot, { backgroundColor: cat?.color ?? colors.primary }]} />
                    <Text style={S.nnText}>{nn.text}</Text>
                  </View>
                );
              })}
            </View>
            <Pressable onPress={() => router.push("/non-negotiables" as any)} hitSlop={8}>
              <Text style={S.nnLink}>Review my non-negotiables</Text>
            </Pressable>
            <Text style={S.nnNote}>{NN_SERIOUS_NOTE}</Text>
          </View>
        )}

        <Text style={S.intro}>{CHECKLIST_INTRO}</Text>

        {/* Progress — conversations had, not a score */}
        <View style={S.progressBlock}>
          <View style={S.progressBarBg}>
            <View style={[S.progressBarFill, { width: `${(progress.done / progress.total) * 100}%` }]} />
          </View>
          <Text style={S.progressText}>{progress.done} of {progress.total} discussed</Text>
        </View>

        {complete && (
          <View style={S.completeBlock}>
            <Ionicons name="checkmark-circle" size={19} color={colors.primary} />
            <Text style={S.completeText}>{CHECKLIST_COMPLETE_NOTE}</Text>
          </View>
        )}

        <View style={{ paddingHorizontal: 20, gap: 10, marginTop: 22 }}>
          {CHECKLIST_TOPICS.map(topic => {
            const done = state.discussed.includes(topic.id);
            const note = state.notes[topic.id];
            const qTopic = TOPIC_TO_QUESTIONS[topic.id];
            const qCount = qTopic ? questionsForTopic(qTopic).length : 0;

            return (
              <View key={topic.id} style={[S.card, done && { borderColor: colors.primary + "50" }]}>
                <Pressable
                  onPress={() => toggle(topic.id)}
                  hitSlop={8}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: done }}
                  accessibilityLabel={`${topic.label}. ${done ? "Discussed" : "Not yet discussed"}`}
                >
                  <Ionicons
                    name={done ? "checkmark-circle" : "ellipse-outline"}
                    size={24}
                    color={done ? colors.primary : colors.mutedForeground}
                  />
                </Pressable>

                <View style={{ flex: 1 }}>
                  <Text style={[S.cardTitle, done && { color: colors.primary }]}>{topic.label}</Text>
                  <Text style={S.cardBlurb}>{topic.blurb}</Text>

                  {!!note && (
                    <View style={S.noteBox}>
                      <Text style={S.noteText}>{note}</Text>
                    </View>
                  )}

                  <View style={S.actionRow}>
                    <Pressable onPress={() => openNote(topic.id)} hitSlop={8}>
                      <Text style={S.action}>{note ? "Edit note" : "Add a note"}</Text>
                    </Pressable>
                    {qCount > 0 && (
                      <Pressable
                        onPress={() => router.push("/dating-questions" as any)}
                        hitSlop={8}
                      >
                        <Text style={S.action}>{qCount} questions</Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* Note */}
      <Modal visible={!!noteFor} animationType="fade" transparent onRequestClose={() => setNoteFor(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={S.backdrop}>
          <View style={S.noteCard}>
            <Text style={S.noteTitle}>
              {CHECKLIST_TOPICS.find(t => t.id === noteFor)?.label}
            </Text>
            <Text style={S.noteHint}>Private to you. What did you actually land on?</Text>
            <TextInput
              value={noteText}
              onChangeText={t => setNoteText(t.slice(0, REFLECTION_MAX))}
              placeholder="Where we got to."
              placeholderTextColor={colors.mutedForeground}
              style={S.input}
              multiline
              autoFocus
            />
            <View style={S.noteBtns}>
              <Pressable onPress={() => setNoteFor(null)} style={[S.noteBtn, S.noteBtnCancel]}>
                <Text style={S.noteBtnText}>Cancel</Text>
              </Pressable>
              <Pressable onPress={saveNote} style={[S.noteBtn, { backgroundColor: colors.primary }]}>
                <Text style={[S.noteBtnText, { color: "#fff" }]}>Save</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14 },
  headerTitle: { fontSize: 17, fontWeight: "800", color: c.foreground },

  intro: { fontSize: 15, color: c.mutedForeground, lineHeight: 22, paddingHorizontal: 20, marginTop: 22 },

  // My Non-Negotiables, surfaced here (§8)
  nnBlock: {
    marginHorizontal: 20, marginTop: 16, padding: 17, borderRadius: 20,
    backgroundColor: c.card, borderWidth: 1.5, borderColor: c.primary + "33",
  },
  nnHeading: { fontSize: 15.5, fontWeight: "800", color: c.foreground, lineHeight: 21 },
  nnBody:    { fontSize: 13.5, color: c.mutedForeground, lineHeight: 19, marginTop: 5 },
  nnRow:     { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  nnDot:     { width: 7, height: 7, borderRadius: 4, marginTop: 7 },
  nnText:    { flex: 1, fontSize: 14.5, fontWeight: "600", color: c.foreground, lineHeight: 21 },
  nnLink:    { fontSize: 13, fontWeight: "700", color: c.primary, marginTop: 14 },
  nnNote:    { fontSize: 12.5, color: c.mutedForeground, lineHeight: 18, marginTop: 10, fontStyle: "italic" },

  progressBlock: { paddingHorizontal: 20, marginTop: 20 },
  progressBarBg: { height: 6, borderRadius: 3, backgroundColor: c.surface, overflow: "hidden" },
  progressBarFill: { height: 6, borderRadius: 3, backgroundColor: c.primary },
  progressText: { fontSize: 12.5, fontWeight: "700", color: c.mutedForeground, marginTop: 8 },

  completeBlock: {
    flexDirection: "row", gap: 10, marginHorizontal: 20, marginTop: 18,
    padding: 15, borderRadius: 16, backgroundColor: c.brandTint,
  },
  completeText: { flex: 1, fontSize: 13.5, color: c.foreground, lineHeight: 19 },

  card: {
    flexDirection: "row", gap: 13, backgroundColor: c.card, borderRadius: 18,
    padding: 15, borderWidth: 1.5, borderColor: c.border + "55",
  },
  cardTitle: { fontSize: 15.5, fontWeight: "800", color: c.foreground },
  cardBlurb: { fontSize: 13, color: c.mutedForeground, marginTop: 3, lineHeight: 18 },

  noteBox:  { marginTop: 10, padding: 11, borderRadius: 12, backgroundColor: c.surface },
  noteText: { fontSize: 13.5, color: c.foreground, lineHeight: 19 },

  actionRow: { flexDirection: "row", gap: 18, marginTop: 11 },
  action:    { fontSize: 12.5, fontWeight: "700", color: c.primary },

  backdrop: { flex: 1, backgroundColor: "#00000088", justifyContent: "center", paddingHorizontal: 22 },
  noteCard: { backgroundColor: c.card, borderRadius: 22, padding: 20 },
  noteTitle: { fontSize: 18, fontWeight: "800", color: c.foreground },
  noteHint:  { fontSize: 13, color: c.mutedForeground, marginTop: 4, marginBottom: 14 },
  input: {
    backgroundColor: c.surface, borderRadius: 14, padding: 14, fontSize: 15.5,
    color: c.foreground, borderWidth: 1, borderColor: c.border,
    minHeight: 110, textAlignVertical: "top",
  },
  noteBtns: { flexDirection: "row", gap: 10, marginTop: 16 },
  noteBtn:  { flex: 1, paddingVertical: 14, borderRadius: 15, alignItems: "center" },
  noteBtnCancel: { backgroundColor: c.surface },
  noteBtnText: { fontSize: 15, fontWeight: "800", color: c.foreground },
});
