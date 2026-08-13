import React, { useMemo, useState, useEffect, useRef } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, TextInput,
  KeyboardAvoidingView, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useJourney } from "../context/JourneyContext";
import { haptic } from "../lib/haptics";
import { devNow } from "../lib/devClock";
import { faithEnabled } from "../constants/onboardingContent";
import { becomingArea } from "../constants/becomingAreas";
import {
  lessonById, stepsFor, learnBlocksFor, STEP_LABEL,
  PRIVATE_NOTE, type LessonStep, type LearnBlock,
} from "../constants/journeyContent";
import { savedAnswers, savedTakeaway, isLessonComplete } from "../lib/journey";

// ─────────────────────────────────────────────────────────────────────────────
// One Journey lesson.
//
//   LEARN → REFLECT → APPLY → CHECK → TAKEAWAY
//
// Only the steps a lesson actually declares are rendered — `stepsFor()` derives
// the sequence, so a lesson without a scenario question never shows an empty
// CHECK screen.
//
// ── Answers are safe ─────────────────────────────────────────────────────────
//
// Everything typed is saved on every step transition, forwards AND backwards.
// Going back to re-read something can't lose what was written, and leaving
// mid-lesson keeps whatever was answered. Re-opening a completed lesson loads
// the user's own words back into the fields — a revisit updates them and never
// moves the original `completedAt`.
//
// Answers are private. Nothing here is shared, scored, or shown to anyone.
// ─────────────────────────────────────────────────────────────────────────────

export default function JourneyLessonScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useUser();
  const { progress, saveLesson } = useJourney();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const { lessonId } = useLocalSearchParams<{ lessonId?: string }>();
  const found = lessonId ? lessonById(lessonId) : undefined;

  const faithOn = faithEnabled(user?.faithPreference);
  const steps   = useMemo(() => (found ? stepsFor(found.lesson) : []), [found]);
  const [idx, setIdx] = useState(0);

  // Hydrate from what was written before, so a revisit is a revisit.
  const [answers, setAnswers]   = useState<Record<string, string>>({});
  const [takeaway, setTakeaway] = useState("");
  const [choice, setChoice]     = useState<string | null>(null);
  const hydrated = useRef(false);

  useEffect(() => {
    if (!found || hydrated.current) return;
    hydrated.current = true;
    setAnswers(savedAnswers(progress, found.lesson.id));
    setTakeaway(savedTakeaway(progress, found.lesson.id));
  }, [found, progress]);

  if (!found) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top + 20 }}>
        <Pressable onPress={() => router.back()} style={S.backBtn} hitSlop={14}>
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[S.body, { paddingHorizontal: 22 }]}>That lesson isn't available.</Text>
      </View>
    );
  }

  const { module: mod, lesson } = found;
  const area = becomingArea(mod.areaId);
  const tint = area?.tint ?? colors.primary;
  const step: LessonStep = steps[idx];
  const wasComplete = isLessonComplete(progress, lesson.id);

  /** Persist whatever exists right now. Called on every move, in both directions. */
  const persist = (completed?: boolean) =>
    saveLesson({
      areaId: mod.areaId, moduleId: mod.id, lessonId: lesson.id,
      completed, reflectionResponses: answers, takeaway,
    });

  const goBack = () => {
    persist();
    if (idx === 0) router.back();
    else { haptic("light"); setIdx(i => i - 1); }
  };

  const goNext = () => {
    haptic("light");
    if (idx < steps.length - 1) { persist(); setIdx(i => i + 1); return; }
    // Last step — mark complete and close.
    persist(true);
    if (mod.capstone === "becoming_statement" &&
        mod.lessons[mod.lessons.length - 1].id === lesson.id) {
      router.replace("/becoming-statement" as any);
    } else {
      router.back();
    }
  };

  const setAnswer = (id: string, v: string) => setAnswers(p => ({ ...p, [id]: v }));

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[S.header, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={goBack} style={S.backBtn} hitSlop={14}
          accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        <View style={S.dots} accessibilityRole="progressbar"
          accessibilityLabel={`${STEP_LABEL[step]}, step ${idx + 1} of ${steps.length}`}>
          {steps.map((s, i) => (
            <View key={s} style={[S.dot,
              i === idx && { backgroundColor: tint, width: 16 },
              i <  idx && { backgroundColor: tint + "66" }]} />
          ))}
        </View>
        <View style={S.backBtn} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={insets.top + 50}>
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: insets.bottom + 48 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={[S.stepLabel, { color: tint }]}>
            {STEP_LABEL[step].toUpperCase()}
            {wasComplete && step === "learn" ? "  ·  REVISITING" : ""}
          </Text>
          <Text style={S.title}>{lesson.title}</Text>

          {/* ── LEARN ────────────────────────────────────────────────── */}
          {step === "learn" && (
            <View style={{ marginTop: 6 }}>
              {learnBlocksFor(lesson, faithOn).map((b, i) => (
                <Block key={i} block={b} colors={colors} tint={tint} S={S} />
              ))}
            </View>
          )}

          {/* ── REFLECT ──────────────────────────────────────────────── */}
          {step === "reflect" && (
            <View style={{ marginTop: 18 }}>
              <Text style={S.privateNote}>{PRIVATE_NOTE}</Text>
              {(lesson.reflect ?? []).map(p => (
                <View key={p.id} style={{ marginTop: 26 }}>
                  <Text style={S.question}>{p.question}</Text>
                  {!!p.note && <Text style={S.questionNote}>{p.note}</Text>}
                  <TextInput
                    value={answers[p.id] ?? ""}
                    onChangeText={t => setAnswer(p.id, t)}
                    placeholder={p.placeholder}
                    placeholderTextColor={colors.mutedForeground + "88"}
                    style={S.input}
                    multiline
                    accessibilityLabel={p.question}
                  />
                </View>
              ))}
            </View>
          )}

          {/* ── APPLY ────────────────────────────────────────────────── */}
          {step === "apply" && !!lesson.apply && (
            <View style={{ marginTop: 22 }}>
              <Text style={S.applyAction}>{lesson.apply.action}</Text>
              <Text style={S.body}>{lesson.apply.why}</Text>
              <Pressable
                onPress={() => { persist(); router.push("/my-three" as any); }}
                style={[S.secondary, { borderColor: tint + "70" }]}
                accessibilityRole="button"
              >
                <Ionicons name="list-outline" size={17} color={tint} />
                <Text style={[S.secondaryText, { color: tint }]}>Put it into practice today</Text>
              </Pressable>
              <Text style={S.optionalNote}>Optional. The lesson counts either way.</Text>
            </View>
          )}

          {/* ── CHECK ────────────────────────────────────────────────── */}
          {step === "check" && !!lesson.check && (
            <View style={{ marginTop: 22 }}>
              <Text style={S.scenario}>{lesson.check.scenario}</Text>
              <Text style={S.question}>{lesson.check.question}</Text>
              {lesson.check.options.map(o => {
                const picked = choice === o.id;
                return (
                  <Pressable
                    key={o.id}
                    onPress={() => { haptic("light"); setChoice(o.id); }}
                    style={[S.option, picked && { borderColor: tint, backgroundColor: tint + "12" }]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: picked }}
                  >
                    <Text style={[S.optionText, picked && { color: tint, fontWeight: "700" }]}>
                      {o.label}
                    </Text>
                  </Pressable>
                );
              })}
              {!!choice && <Text style={S.explanation}>{lesson.check.explanation}</Text>}
            </View>
          )}

          {/* ── TAKEAWAY ─────────────────────────────────────────────── */}
          {step === "takeaway" && !!lesson.takeaway && (
            <View style={{ marginTop: 22 }}>
              <Text style={S.question}>{lesson.takeaway.prompt}</Text>
              <TextInput
                value={takeaway}
                onChangeText={setTakeaway}
                placeholder={lesson.takeaway.placeholder}
                placeholderTextColor={colors.mutedForeground + "88"}
                style={S.input}
                multiline
                accessibilityLabel={lesson.takeaway.prompt}
              />
              <Text style={S.privateNote}>{PRIVATE_NOTE}</Text>
            </View>
          )}

          <Pressable onPress={goNext} style={{ marginTop: 34 }} accessibilityRole="button">
            <LinearGradient
              colors={[tint, colors.primary]}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={S.cta}
            >
              <Text style={S.ctaText}>
                {idx < steps.length - 1 ? "Continue" : wasComplete ? "Save" : "Finish lesson"}
              </Text>
            </LinearGradient>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/** One LEARN block. Scripture and research are visually distinct by construction. */
function Block({ block, colors, tint, S }: {
  block: LearnBlock; colors: FullThemeColors; tint: string; S: any;
}) {
  switch (block.kind) {
    case "text":
      return <Text style={S.body}>{block.body}</Text>;
    case "list":
      return (
        <View style={{ marginTop: 18 }}>
          {!!block.intro && <Text style={S.body}>{block.intro}</Text>}
          {block.items.map((it, i) => (
            <View key={i} style={S.bulletRow}>
              <View style={[S.bullet, { backgroundColor: tint }]} />
              <Text style={S.bulletText}>{it}</Text>
            </View>
          ))}
        </View>
      );
    case "example":
      return (
        <View style={[S.calloutQuiet, { borderLeftColor: colors.border }]}>
          <Text style={S.calloutLabel}>FOR EXAMPLE</Text>
          <Text style={S.calloutBody}>{block.body}</Text>
        </View>
      );
    case "principle":
      return (
        <View style={[S.principle, { borderColor: tint + "40", backgroundColor: tint + "0E" }]}>
          <Text style={[S.principleText, { color: colors.foreground }]}>{block.body}</Text>
        </View>
      );
    case "scripture":
      return (
        <View style={[S.scripture, { borderColor: colors.purple + "35" }]}>
          <Text style={S.verse}>{block.text}</Text>
          <Text style={[S.reference, { color: colors.purple }]}>
            {block.reference} · {block.translation}
          </Text>
        </View>
      );
    case "faithPerspective":
      return (
        <View style={[S.calloutQuiet, { borderLeftColor: colors.purple }]}>
          <Text style={S.calloutLabel}>FAITH PERSPECTIVE</Text>
          <Text style={S.calloutBody}>{block.body}</Text>
        </View>
      );
    case "research":
      return (
        <View style={[S.calloutQuiet, { borderLeftColor: colors.mutedForeground }]}>
          <Text style={S.calloutLabel}>WHAT RESEARCH SHOWS</Text>
          <Text style={S.calloutBody}>{block.body}</Text>
        </View>
      );
  }
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header:  { paddingHorizontal: 16, paddingBottom: 6, flexDirection: "row", alignItems: "center" },
  backBtn: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },
  dots:    { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5 },
  dot:     { width: 5, height: 5, borderRadius: 3, backgroundColor: c.border },

  stepLabel: { fontSize: 10.5, fontWeight: "800", letterSpacing: 1.4, marginTop: 8 },
  title:     { fontSize: 27, fontWeight: "800", color: c.foreground, letterSpacing: -0.6, marginTop: 10, lineHeight: 34 },

  body:      { fontSize: 15.5, lineHeight: 25, color: c.foreground, marginTop: 18 },
  bulletRow: { flexDirection: "row", alignItems: "flex-start", gap: 11, marginTop: 11 },
  bullet:    { width: 5, height: 5, borderRadius: 3, marginTop: 9 },
  bulletText:{ flex: 1, fontSize: 15, lineHeight: 23, color: c.foreground },

  calloutQuiet: { borderLeftWidth: 2, paddingLeft: 15, marginTop: 22 },
  calloutLabel: { fontSize: 9.5, fontWeight: "800", color: c.mutedForeground, letterSpacing: 1.3 },
  calloutBody:  { fontSize: 15, lineHeight: 24, color: c.foreground, marginTop: 7 },

  principle:     { borderRadius: 14, borderWidth: 1, padding: 18, marginTop: 24 },
  principleText: { fontSize: 17, lineHeight: 26, fontWeight: "700", letterSpacing: -0.2 },

  scripture: {
    backgroundColor: c.card, borderRadius: 16, borderWidth: 1, padding: 18, marginTop: 24,
  },
  verse:     { fontSize: 16.5, lineHeight: 27, fontStyle: "italic", fontWeight: "600", color: c.foreground },
  reference: { fontSize: 12, fontWeight: "700", marginTop: 11 },

  privateNote: { fontSize: 12.5, color: c.mutedForeground, marginTop: 14 },
  question:    { fontSize: 17, lineHeight: 25, fontWeight: "700", color: c.foreground },
  questionNote:{ fontSize: 13, lineHeight: 20, color: c.mutedForeground, marginTop: 7 },
  input: {
    fontSize: 16, lineHeight: 24, color: c.foreground, minHeight: 74, marginTop: 12,
    borderBottomWidth: 1, borderBottomColor: c.border, paddingBottom: 10,
    textAlignVertical: "top",
  },

  applyAction: { fontSize: 21, lineHeight: 31, fontWeight: "700", color: c.foreground, letterSpacing: -0.3 },
  secondary: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9,
    borderWidth: 1, borderRadius: 14, paddingVertical: 15, marginTop: 26,
  },
  secondaryText: { fontSize: 15, fontWeight: "700" },
  optionalNote:  { fontSize: 12.5, color: c.mutedForeground, marginTop: 12, textAlign: "center" },

  scenario: {
    fontSize: 15.5, lineHeight: 24, color: c.foreground, marginBottom: 20,
    backgroundColor: c.surface, borderRadius: 14, padding: 16,
  },
  option: {
    borderWidth: 1, borderColor: c.border, borderRadius: 14,
    paddingVertical: 15, paddingHorizontal: 16, marginTop: 10,
  },
  optionText:  { fontSize: 15, lineHeight: 22, color: c.foreground },
  explanation: { fontSize: 14.5, lineHeight: 23, color: c.mutedForeground, marginTop: 20 },

  cta:     { alignItems: "center", justifyContent: "center", paddingVertical: 18, borderRadius: 16 },
  ctaText: { fontSize: 15.5, fontWeight: "700", color: "#fff", letterSpacing: 0.2 },
});
