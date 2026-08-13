import React, { useMemo, useState } from "react";
import {
  View, Text, ScrollView, Pressable, TextInput, StyleSheet,
  KeyboardAvoidingView, Platform,
} from "react-native";

import type { FullThemeColors } from "../context/ThemeContext";
import { haptic } from "../lib/haptics";
import { actionById } from "../constants/becomingActions";
import {
  DID_LIVE_IT_OPTIONS, REFLECTION_MAX_LENGTH, canFinishReflection,
  ASKED_PROMPTS,
  type DidLiveIt, type EveningAnswers, type EveningPromptId, type TodayState,
} from "../lib/todayFlow";

/** The question, from the one place it is written. */
function promptFor(id: EveningPromptId): string {
  return ASKED_PROMPTS.find(p => p.id === id)?.question ?? "";
}

// ─────────────────────────────────────────────────────────────────────────────
// Reflection — one screen, and the end of the day.
//
//   YOU'RE BECOMING / YOU CARRIED / TODAY'S ACTION
//   How did you live this today?      ← the one required answer
//   What do you want to remember?     ← optional
//   CLOSE THE DAY
//
// ── Why it is one screen ─────────────────────────────────────────────────────
//
// It used to be three question pages, a summary and a completion page: five
// screens for a sixty-second act. Worse, the questions were generic — they
// could have been asked by any app, on any day. This screen shows the day the
// user actually built and asks one thing about it.
//
// ── Why there is no "did you do the action?" checkbox ────────────────────────
//
// The three answers already say. "I lived it" and "I tried" both mean they
// engaged with it; "I missed it" means they did not. `withEveningReflection`
// writes `actionCompleted` from the answer, so the fact is still recorded for
// the weekly attention view — it is just not asked for twice.
//
// ── It is not part of the morning ────────────────────────────────────────────
//
// `reflect_*` is deliberately outside STEP_ORDER. Finishing LIVE never opens
// this; it is reached from Home once the user's chosen hour has passed, or from
// the archive when they want to change an answer.
// ─────────────────────────────────────────────────────────────────────────────

export type EveningReflectionProps = {
  /** The day being reflected on. Today's record, or a past one from the archive. */
  state: TodayState;
  /** Persist and close the day. */
  onFinish: (answers: EveningAnswers) => void;
  /** Leave without saving. */
  onExit: () => void;
  colors: FullThemeColors;
  topInset: number;
  bottomInset: number;
};

export function EveningReflection({
  state, onFinish, onExit, colors, topInset, bottomInset,
}: EveningReflectionProps) {
  const S = useMemo(() => makeStyles(colors), [colors]);

  // Seeded from anything already written, so re-opening a finished reflection
  // from the archive finds the answers rather than a blank form.
  const [answers, setAnswers] = useState<EveningAnswers>(() => ({
    didLiveItAnswer:   state.reflection?.didLiveItAnswer,
    didLiveItNotes:    state.reflection?.didLiveItNotes ?? "",
    memorableMoment:   state.reflection?.memorableMoment ?? "",
    carryIntoTomorrow: state.reflection?.carryIntoTomorrow ?? "",
  }));
  const set = <K extends keyof EveningAnswers>(k: K, v: EveningAnswers[K]) =>
    setAnswers(prev => ({ ...prev, [k]: v }));

  const action = state.actionId ? actionById(state.actionId) : undefined;
  const editing = !!state.reflection?.reflectionCompleted;

  const finish = () => {
    if (!canFinishReflection(answers)) return;
    haptic("success");
    onFinish(answers);
  };

  return (
    <View style={{ flex: 1 }}>
      <Header onBack={onExit} colors={colors} S={S} topInset={topInset} />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={topInset + 50}
      >
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: bottomInset + 48 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={S.title}>{editing ? "Edit your reflection" : "How did today go?"}</Text>

          {/* The day the user built this morning, in the order they built it.
              Reflection is about THIS day, so it says what this day was. */}
          <View style={S.foundation}>
            {!!state.identity && <RecapRow label="YOU'RE BECOMING" value={state.identity} S={S} />}
            {!!state.truth    && <RecapRow label="YOU CARRIED"     value={state.truth} S={S} />}
            {!!action         && <RecapRow label="TODAY'S ACTION"  value={action.action} S={S} />}
          </View>

          <Text style={S.question}>{promptFor("didLiveItAnswer")}</Text>
          <View style={S.options}>
            {DID_LIVE_IT_OPTIONS.map(o => {
              const on = answers.didLiveItAnswer === o.id;
              return (
                <Pressable
                  key={o.id}
                  onPress={() => { haptic("light"); set("didLiveItAnswer", o.id as DidLiveIt); }}
                  style={[S.option, on && {
                    borderColor: colors.primary, borderWidth: 2,
                    backgroundColor: colors.primarySoft,
                  }]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={o.label}
                >
                  <Text style={[S.optionText, on && { color: colors.primaryText, fontWeight: "800" }]}>
                    {o.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={S.question}>{promptFor("memorableMoment")}</Text>
          <Field
            value={answers.memorableMoment ?? ""}
            onChangeText={v => set("memorableMoment", v)}
            placeholder="Optional. A moment, a decision, a small thing."
            colors={colors} S={S}
          />

          <CTA
            label={editing ? "SAVE CHANGES" : "CLOSE THE DAY"}
            onPress={finish}
            disabled={!canFinishReflection(answers)}
            colors={colors} S={S}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function Header({ onBack, colors, S, topInset }: {
  onBack: () => void; colors: FullThemeColors;
  S: ReturnType<typeof makeStyles>; topInset: number;
}) {
  return (
    <View style={[S.header, { paddingTop: topInset + 6 }]}>
      <Pressable
        onPress={onBack} hitSlop={14} style={S.backBtn}
        accessibilityRole="button"
        accessibilityLabel="Back to today"
      >
        <Text style={S.backChevron}>‹</Text>
      </Pressable>
      <View style={S.backBtn} />
    </View>
  );
}

function Field({ value, onChangeText, placeholder, colors, S }: {
  value: string; onChangeText: (v: string) => void; placeholder: string;
  colors: FullThemeColors; S: ReturnType<typeof makeStyles>;
}) {
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={colors.mutedForeground}
      multiline
      maxLength={REFLECTION_MAX_LENGTH}
      style={S.input}
      textAlignVertical="top"
    />
  );
}

function CTA({ label, onPress, disabled, colors, S }: {
  label: string; onPress: () => void; disabled?: boolean;
  colors: FullThemeColors; S: ReturnType<typeof makeStyles>;
}) {
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      style={[S.cta, disabled && { opacity: 0.4 }]}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      accessibilityLabel={label}
    >
      <Text style={S.ctaText}>{label}</Text>
    </Pressable>
  );
}

function RecapRow({ label, value, S }: {
  label: string; value: string; S: ReturnType<typeof makeStyles>;
}) {
  if (!value.trim()) return null;
  return (
    <View style={S.recapRow}>
      <Text style={S.recapLabel}>{label}</Text>
      <Text style={S.recapValue}>{value}</Text>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header:  { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 6 },
  backBtn: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },
  backChevron: { fontSize: 30, lineHeight: 32, color: c.foreground, fontWeight: "300" },

  title: {
    fontSize: 28, lineHeight: 35, fontWeight: "800",
    color: c.foreground, letterSpacing: -0.7, marginTop: 8,
  },

  // The day being reflected on, in the order it was built.
  foundation: {
    marginTop: 24, paddingTop: 20, paddingBottom: 4,
    borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: c.border,
  },

  question: {
    fontSize: 26, lineHeight: 36, fontWeight: "800", color: c.foreground,
    letterSpacing: -0.5, marginTop: 16,
  },
  options: { gap: 10, marginTop: 16 },
  option: {
    paddingVertical: 16, paddingHorizontal: 18, borderRadius: 16,
    borderWidth: 1, borderColor: c.border, backgroundColor: c.card,
  },
  optionText: { fontSize: 16, fontWeight: "700", color: c.foreground },

  input: {
    marginTop: 14, minHeight: 130, borderRadius: 18,
    borderWidth: 1, borderColor: c.border, backgroundColor: c.card,
    paddingHorizontal: 16, paddingVertical: 14,
    fontSize: 16, lineHeight: 24, color: c.foreground,
  },

  cta: {
    marginTop: 34, paddingVertical: 17, borderRadius: 18,
    backgroundColor: c.primary, alignItems: "center",
  },
  ctaText: { fontSize: 13.5, fontWeight: "800", color: c.onPrimary, letterSpacing: 1.1 },

  recapRow:   { paddingVertical: 14 },
  recapLabel: { fontSize: 9.5, fontWeight: "800", color: c.mutedForeground, letterSpacing: 1.2 },
  recapValue: { fontSize: 15.5, lineHeight: 24, color: c.foreground, marginTop: 7 },
});
