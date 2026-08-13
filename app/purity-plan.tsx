import React, { useMemo, useState } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, TextInput,
  KeyboardAvoidingView, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useDatingToolkit } from "../context/DatingToolkitContext";
import { haptic } from "../lib/haptics";
import {
  PURITY_INTRO, PURITY_STEPS, PURITY_GRACE_NOTE, PURITY_FIELD_MAX,
} from "../constants/datingToolkitContent";
import { withPurityField, purityProgress, type PurityField } from "../lib/datingToolkit";

// ─────────────────────────────────────────────────────────────────────────────
// Purity Plan.
//
// Six fields, all optional, saved as you write. The single design constraint
// that shapes everything here:
//
//   This screen never asks about the past, and never sorts anyone into a
//   category. It works identically for someone who has never had sex, someone
//   who has, and someone changing course — because the only question it asks
//   is "what do you want to choose from here?"
//
// No "pure/impure", no progress framed as worth, no shame anywhere. The
// progress counter counts FIELDS WRITTEN, not compliance.
// ─────────────────────────────────────────────────────────────────────────────

export default function PurityPlanScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const { purityPlan, savePurityPlan } = useDatingToolkit();
  const plan = purityPlan!;

  // Local draft so typing isn't round-tripped through Firestore on every key.
  const [draft, setDraft] = useState<Record<string, string>>(() => {
    const d: Record<string, string> = {};
    for (const step of PURITY_STEPS) d[step.key] = (plan as any)[step.key] ?? "";
    return d;
  });

  const progress = purityProgress(plan);

  const commit = (field: PurityField) => {
    const value = draft[field] ?? "";
    if ((plan as any)[field] === (value.trim() || undefined)) return;
    savePurityPlan(withPurityField(plan, field, value));
    if (value.trim()) haptic("light");
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: insets.bottom + 60 }}
      >
        <View style={[S.header, { paddingTop: insets.top + 8 }]}>
          <Pressable onPress={() => router.back()} hitSlop={12} style={{ padding: 6 }}>
            <Ionicons name="chevron-back" size={26} color={colors.foreground} />
          </Pressable>
          <Text style={S.headerTitle}>Purity Plan</Text>
          <View style={{ width: 38 }} />
        </View>

        <View style={{ paddingHorizontal: 20 }}>
          <Text style={S.intro}>{PURITY_INTRO}</Text>

          <View style={S.privacyRow}>
            <Ionicons name="lock-closed" size={13} color={colors.mutedForeground} />
            <Text style={S.privacyText}>Private to your account. Saved as you write.</Text>
          </View>

          {progress.done > 0 && (
            <Text style={S.progress}>{progress.done} of {progress.total} written</Text>
          )}

          {PURITY_STEPS.map((step, i) => (
            <View key={step.key} style={{ marginTop: 26 }}>
              <Text style={S.stepLabel}>{step.label}</Text>
              <Text style={S.stepPrompt}>{step.prompt}</Text>
              <TextInput
                value={draft[step.key]}
                onChangeText={t => setDraft(d => ({ ...d, [step.key]: t.slice(0, PURITY_FIELD_MAX) }))}
                onBlur={() => commit(step.key as PurityField)}
                placeholder={step.placeholder}
                placeholderTextColor={colors.mutedForeground}
                style={S.input}
                multiline
              />
            </View>
          ))}

          <View style={S.graceBlock}>
            <Text style={S.graceText}>{PURITY_GRACE_NOTE}</Text>
          </View>

          <Pressable onPress={() => router.push("/dating-boundaries" as any)} style={S.linkRow}>
            <Ionicons name="hand-left-outline" size={16} color={colors.primary} />
            <Text style={S.linkText}>Turn these into dating boundaries</Text>
            <Ionicons name="chevron-forward" size={15} color={colors.primary} />
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14 },
  headerTitle: { fontSize: 17, fontWeight: "800", color: c.foreground },

  intro: { fontSize: 15.5, color: c.foreground, lineHeight: 23, marginTop: 10 },

  privacyRow:  { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 16 },
  privacyText: { fontSize: 12.5, color: c.mutedForeground },
  progress:    { fontSize: 12.5, fontWeight: "800", color: c.primary, marginTop: 10 },

  stepLabel:  { fontSize: 15, fontWeight: "800", color: c.foreground },
  stepPrompt: { fontSize: 13.5, color: c.mutedForeground, marginTop: 4, marginBottom: 10, lineHeight: 19 },
  input: {
    backgroundColor: c.surface, borderRadius: 16, padding: 15, fontSize: 15.5,
    color: c.foreground, borderWidth: 1, borderColor: c.border,
    minHeight: 92, textAlignVertical: "top", lineHeight: 22,
  },

  graceBlock: { marginTop: 32, padding: 17, borderRadius: 18, backgroundColor: c.brandTint },
  graceText:  { fontSize: 14.5, color: c.foreground, lineHeight: 21 },

  linkRow: {
    flexDirection: "row", alignItems: "center", gap: 9, marginTop: 22,
    paddingVertical: 15, paddingHorizontal: 16, borderRadius: 16,
    backgroundColor: c.surface, borderWidth: 1, borderColor: c.border,
  },
  linkText: { flex: 1, fontSize: 14.5, fontWeight: "700", color: c.primary },
});
