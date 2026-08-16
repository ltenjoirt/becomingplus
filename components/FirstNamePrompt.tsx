import React, { useState } from "react";
import { View, Text, TextInput, Pressable, StyleSheet, Platform } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { haptic } from "../lib/haptics";
import { NAME_COPY, cleanFirstName, isUsableFirstName } from "../constants/onboardingFlow";

// ─────────────────────────────────────────────────────────────────────────────
// "What should we call you?"
//
// ONE component, used in both places the question can be asked:
//
//   1. app/onboarding.tsx   — as a step in the first-run flow
//   2. app/_layout.tsx      — as a one-time gate for someone who onboarded on
//                             a build that never asked (see startupRouting)
//
// Kept as one component on purpose. The two callers are a horizontal pager page
// and a full screen, so it would have been easy to write the field twice — and
// then have the copy, the trimming rule and the "must enter something" rule
// drift apart between them. The copy itself lives in constants/onboardingFlow
// so it is data, not markup.
//
// ── First name only ──────────────────────────────────────────────────────────
//
// One field, `autoComplete="given-name"`, and `cleanFirstName` keeps only the
// first token. Someone who types "Andrew McKenzie" is greeted "Good morning,
// Andrew" rather than by their full name — the brief asks for a first name and
// this makes that true no matter what gets typed.
// ─────────────────────────────────────────────────────────────────────────────

export function FirstNamePrompt({ initial, onSubmit, autoFocus = true }: {
  /** Prefill, when re-asking someone who has something stored. */
  initial?: string | null;
  /** Receives the cleaned first name. Only called when it is usable. */
  onSubmit: (firstName: string) => void;
  autoFocus?: boolean;
}) {
  const { colors } = useTheme();
  const S = React.useMemo(() => makeStyles(colors), [colors]);
  const [value, setValue] = useState(initial?.trim() ?? "");

  const ready = isUsableFirstName(value);

  const submit = () => {
    if (!ready) return;
    haptic("light");
    onSubmit(cleanFirstName(value));
  };

  return (
    <View style={S.wrap}>
      <Text style={S.title}>{NAME_COPY.title}</Text>
      <Text style={S.lead}>{NAME_COPY.lead}</Text>

      <TextInput
        value={value}
        onChangeText={setValue}
        placeholder={NAME_COPY.placeholder}
        placeholderTextColor={colors.mutedForeground}
        style={S.field}
        autoFocus={autoFocus}
        autoCapitalize="words"
        autoCorrect={false}
        autoComplete="given-name"
        textContentType="givenName"
        returnKeyType="done"
        maxLength={NAME_COPY.maxLength}
        onSubmitEditing={submit}
        accessibilityLabel={NAME_COPY.placeholder}
      />

      {/* Disabled until something usable is typed — the brief requires a name
          before continuing, so the control says so rather than the tap failing
          silently. */}
      <Pressable
        onPress={submit}
        disabled={!ready}
        accessibilityRole="button"
        accessibilityState={{ disabled: !ready }}
        accessibilityLabel={NAME_COPY.cta}
        style={{ marginTop: 26 }}
      >
        <LinearGradient
          colors={ready ? colors.ctaGradient : [colors.border, colors.border]}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          style={S.cta}
        >
          <Text style={[S.ctaText, !ready && { color: colors.mutedForeground }]}>
            {NAME_COPY.cta}
          </Text>
        </LinearGradient>
      </Pressable>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  wrap:  { width: "100%", alignItems: "center" },
  title: {
    fontSize: 26, fontWeight: "800", color: c.foreground,
    letterSpacing: -0.6, textAlign: "center",
  },
  lead: {
    fontSize: 15, color: c.mutedForeground, textAlign: "center",
    marginTop: 10, lineHeight: 22, paddingHorizontal: 8,
  },
  field: {
    width: "100%", marginTop: 28,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border,
    paddingVertical: Platform.OS === "ios" ? 14 : 8,
    fontSize: 22, fontWeight: "700", color: c.foreground,
    textAlign: "center", letterSpacing: -0.3,
  },
  cta: {
    height: 54, borderRadius: 27, alignItems: "center", justifyContent: "center",
    paddingHorizontal: 44,
  },
  ctaText: {
    fontSize: 13, fontWeight: "800", color: "#fff", letterSpacing: 1.4,
  },
});
