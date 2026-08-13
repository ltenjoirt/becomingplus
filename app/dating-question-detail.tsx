import React, { useMemo } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useDatingToolkit } from "../context/DatingToolkitContext";
import { haptic } from "../lib/haptics";
import { DATING_STAGES, QUESTION_TOPICS } from "../constants/datingQuestions";
import { questionById, isQuestionSaved } from "../lib/datingToolkit";

// ─────────────────────────────────────────────────────────────────────────────
// Question detail.
//
// The order on this screen is the argument. ASK YOURSELF FIRST comes BEFORE
// what to listen for, because the whole point of the Before+ version of this
// feature is that you don't get to require what you won't examine in yourself.
//
// "Pay attention to" is framed as behaviour over time and closes with an
// explicit note that one answer is not a verdict — this screen must never
// function as a diagnostic tool for judging a person.
// ─────────────────────────────────────────────────────────────────────────────

export default function DatingQuestionDetailScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const { id } = useLocalSearchParams<{ id?: string }>();
  const { savedIds, toggleSavedQuestion } = useDatingToolkit();
  const q = id ? questionById(id) : null;

  if (!q) {
    return (
      <View style={[S.missing, { paddingTop: insets.top + 60 }]}>
        <Text style={S.missingText}>That question isn't here.</Text>
        <Pressable onPress={() => router.back()} style={S.missingBtn}>
          <Text style={S.missingBtnText}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  const stage = DATING_STAGES.find(s => s.id === q.stage)!;
  const saved = isQuestionSaved(savedIds, q.id);
  const topicLabels = q.topics
    .map(t => QUESTION_TOPICS.find(x => x.id === t)?.label)
    .filter(Boolean) as string[];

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
          <Pressable
            onPress={() => { haptic("light"); toggleSavedQuestion(q.id); }}
            hitSlop={12}
            style={{ padding: 6 }}
            accessibilityRole="button"
            accessibilityLabel={saved ? "Remove from saved" : "Save question"}
          >
            <Ionicons
              name={saved ? "bookmark" : "bookmark-outline"}
              size={22}
              color={saved ? colors.primary : colors.foreground}
            />
          </Pressable>
        </View>

        <View style={{ paddingHorizontal: 20 }}>
          <View style={[S.stageChip, { backgroundColor: stage.color + "18" }]}>
            <Ionicons name={stage.icon as any} size={12} color={stage.color} />
            <Text style={[S.stageChipText, { color: stage.color }]}>{stage.label}</Text>
          </View>

          <Text style={S.question}>{q.question}</Text>

          {topicLabels.length > 0 && (
            <Text style={S.topics}>{topicLabels.join(" · ")}</Text>
          )}

          {/* WHY THIS MATTERS */}
          <Section S={S} label="WHY THIS MATTERS">
            <Text style={S.body}>{q.whyThisMatters}</Text>
          </Section>

          {/* ASK YOURSELF FIRST — deliberately before "listen for" */}
          <View style={[S.mirrorBlock, { borderColor: colors.primary + "35", backgroundColor: colors.brandTint }]}>
            <View style={S.mirrorHead}>
              <Ionicons name="return-down-back" size={15} color={colors.primary} />
              <Text style={[S.sectionLabel, { color: colors.primary, marginBottom: 0 }]}>ASK YOURSELF FIRST</Text>
            </View>
            <Text style={S.mirrorText}>{q.askYourselfFirst}</Text>
          </View>

          {!!q.listenFor?.length && (
            <Section S={S} label="LISTEN FOR">
              {q.listenFor.map(item => (
                <View key={item} style={S.bulletRow}>
                  <Ionicons name="ellipse" size={5} color={colors.mutedForeground} style={{ marginTop: 8 }} />
                  <Text style={S.bulletText}>{item}</Text>
                </View>
              ))}
            </Section>
          )}

          {!!q.payAttentionTo?.length && (
            <Section S={S} label="PAY ATTENTION TO">
              {q.payAttentionTo.map(item => (
                <View key={item} style={S.bulletRow}>
                  <Ionicons name="ellipse" size={5} color={colors.mutedForeground} style={{ marginTop: 8 }} />
                  <Text style={S.bulletText}>{item}</Text>
                </View>
              ))}
              <Text style={S.caution}>
                Patterns, not moments. One imperfect answer isn't a verdict — people have bad days,
                and nobody is at their most articulate on a date. What matters is what repeats.
              </Text>
            </Section>
          )}

          {/* Early questions carry no watch-list, and it's worth saying why. */}
          {!q.listenFor?.length && !q.payAttentionTo?.length && (
            <Text style={S.earlyNote}>
              No "listen for" list on this one. Early on you're meeting a person, not assessing one —
              those lists show up once a relationship is actually going somewhere.
            </Text>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function Section({ S, label, children }: { S: any; label: string; children: React.ReactNode }) {
  return (
    <View style={{ marginTop: 26 }}>
      <Text style={S.sectionLabel}>{label}</Text>
      {children}
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14 },

  stageChip: {
    flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start",
    paddingHorizontal: 11, paddingVertical: 6, borderRadius: 12, marginTop: 6,
  },
  stageChipText: { fontSize: 11.5, fontWeight: "800" },

  question: { fontSize: 24, fontWeight: "800", color: c.foreground, lineHeight: 32, marginTop: 14, letterSpacing: -0.3 },
  topics:   { fontSize: 12.5, color: c.mutedForeground, marginTop: 10 },

  sectionLabel: {
    fontSize: 10.5, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 1.2, textTransform: "uppercase", marginBottom: 10,
  },
  body: { fontSize: 15.5, color: c.foreground, lineHeight: 23 },

  mirrorBlock: { marginTop: 26, padding: 17, borderRadius: 18, borderWidth: 1.5 },
  mirrorHead:  { flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 10 },
  mirrorText:  { fontSize: 16, fontWeight: "600", color: c.foreground, lineHeight: 24 },

  bulletRow:  { flexDirection: "row", gap: 10, marginBottom: 8 },
  bulletText: { flex: 1, fontSize: 15, color: c.foreground, lineHeight: 21 },

  caution: {
    fontSize: 13, color: c.mutedForeground, lineHeight: 19, marginTop: 12,
    paddingTop: 12, borderTopWidth: 1, borderTopColor: c.border + "70",
  },
  earlyNote: {
    fontSize: 13.5, color: c.mutedForeground, lineHeight: 20, marginTop: 26,
    padding: 14, borderRadius: 14, backgroundColor: c.surface,
  },

  missing: { flex: 1, alignItems: "center", gap: 14, backgroundColor: c.background },
  missingText: { fontSize: 16, color: c.mutedForeground },
  missingBtn: {
    paddingVertical: 13, paddingHorizontal: 26, borderRadius: 16,
    backgroundColor: c.surface, borderWidth: 1, borderColor: c.border,
  },
  missingBtnText: { fontSize: 15, fontWeight: "700", color: c.foreground },
});
