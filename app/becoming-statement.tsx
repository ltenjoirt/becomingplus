import React, { useMemo, useState, useEffect } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, TextInput,
  KeyboardAvoidingView, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useJourney } from "../context/JourneyContext";
import { useSpeakLife } from "../context/SpeakLifeContext";
import { haptic } from "../lib/haptics";
import { speakLifeCandidates } from "../lib/journey";
import { makeCustomStatement, canAdd } from "../lib/speakLife";
import { BECOMING_STATEMENT_COPY, BECOMING_STATEMENT_MAX } from "../constants/journeyContent";

// ─────────────────────────────────────────────────────────────────────────────
// My Becoming Statement.
//
// The user's own words about who they are becoming. Nothing generates it,
// nothing suggests it, and nothing rewrites it — the examples are shown as
// examples and are never prefilled into the field.
//
// ── Two handoffs, both opt-in ────────────────────────────────────────────────
//
// **Speak Life.** After saving, the statement is split into candidate lines and
// offered. A line becomes an affirmation ONLY when the user taps it. Existing
// Speak Life statements are never replaced, reordered, or removed here.
//
// **My 3.** A plain link to today's priorities, because identity needs action.
// It navigates; it does not write anything.
// ─────────────────────────────────────────────────────────────────────────────

export default function BecomingStatementScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { statement, saveStatement } = useJourney();
  const speakLife = useSpeakLife();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const [text, setText]   = useState("");
  const [saved, setSaved] = useState(false);
  const [added, setAdded] = useState<string[]>([]);

  // Load an existing statement so this screen edits rather than replaces.
  useEffect(() => {
    if (statement?.text) { setText(statement.text); setSaved(true); }
  }, [statement?.text]);

  const trimmed    = text.trim();
  const canSave    = trimmed.length >= 10;
  const candidates = useMemo(() => (saved ? speakLifeCandidates(trimmed) : []), [saved, trimmed]);

  const onSave = async () => {
    if (!canSave) return;
    haptic("success");
    await saveStatement(trimmed);
    setSaved(true);
  };

  const onAddToSpeakLife = async (line: string) => {
    const existing = speakLife.data.statements;
    if (!canAdd(existing)) return;
    const made = makeCustomStatement(line);
    if (!made) return;                       // empty after trimming — nothing to add
    haptic("light");
    // Append only. Nothing already in Speak Life is touched.
    await speakLife.setStatements([...existing, made]);
    setAdded(prev => [...prev, line]);
  };

  const speakLifeFull = !canAdd(speakLife.data.statements);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[S.header, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={() => router.back()} style={S.backBtn} hitSlop={14}
          accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={insets.top + 50}>
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: insets.bottom + 48 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={S.title}>{BECOMING_STATEMENT_COPY.title}</Text>
          <Text style={S.intro}>{BECOMING_STATEMENT_COPY.intro}</Text>

          <TextInput
            value={text}
            onChangeText={t => { setText(t); setSaved(false); }}
            placeholder={BECOMING_STATEMENT_COPY.placeholder}
            placeholderTextColor={colors.mutedForeground + "88"}
            maxLength={BECOMING_STATEMENT_MAX}
            style={S.input}
            multiline
            accessibilityLabel="My Becoming Statement"
          />

          {/* Examples, never prefilled — this has to be the user's own words. */}
          <Text style={S.examplesLabel}>SOME EXAMPLES</Text>
          {BECOMING_STATEMENT_COPY.examples.map((e, i) => (
            <Text key={i} style={S.example}>“{e}”</Text>
          ))}

          <Pressable onPress={onSave} disabled={!canSave || saved}
            style={{ marginTop: 30 }} accessibilityRole="button"
            accessibilityState={{ disabled: !canSave || saved }}>
            <LinearGradient
              colors={!canSave || saved
                ? [colors.border, colors.border]
                : colors.ctaGradient}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={S.cta}
            >
              <Text style={[S.ctaText, (!canSave || saved) && { color: colors.mutedForeground }]}>
                {saved ? "Saved" : "Save my statement"}
              </Text>
            </LinearGradient>
          </Pressable>

          {saved && (
            <>
              {/* ── Speak Life handoff — opt-in, per line ──────────────── */}
              {candidates.length > 0 && (
                <View style={S.section}>
                  <Text style={S.sectionTitle}>{BECOMING_STATEMENT_COPY.speakLifeOffer}</Text>
                  <Text style={S.sectionNote}>{BECOMING_STATEMENT_COPY.speakLifeNote}</Text>

                  {candidates.map((line, i) => {
                    const isAdded = added.includes(line);
                    return (
                      <Pressable
                        key={i}
                        onPress={() => !isAdded && !speakLifeFull && onAddToSpeakLife(line)}
                        disabled={isAdded || speakLifeFull}
                        style={[S.candidate, isAdded && { borderColor: colors.primary, opacity: 0.8 }]}
                        accessibilityRole="button"
                        accessibilityState={{ disabled: isAdded || speakLifeFull }}
                        accessibilityLabel={`Add "${line}" to Speak Life`}
                      >
                        <Ionicons
                          name={isAdded ? "checkmark-circle" : "add-circle-outline"}
                          size={19}
                          color={isAdded ? colors.primary : colors.mutedForeground}
                        />
                        <Text style={S.candidateText}>{line}</Text>
                      </Pressable>
                    );
                  })}

                  {speakLifeFull && (
                    <Text style={S.sectionNote}>
                      Speak Life is full. You can swap one out there first.
                    </Text>
                  )}
                </View>
              )}

              {/* ── My 3 handoff — navigation only ─────────────────────── */}
              <View style={S.section}>
                <Text style={S.sectionTitle}>Identity needs action</Text>
                <Text style={S.sectionNote}>{BECOMING_STATEMENT_COPY.myThreeNote}</Text>
                <Pressable
                  onPress={() => router.push("/my-three" as any)}
                  style={[S.secondary, { borderColor: colors.primary + "70" }]}
                  accessibilityRole="button"
                >
                  <Ionicons name="list-outline" size={17} color={colors.primary} />
                  <Text style={[S.secondaryText, { color: colors.primary }]}>
                    {BECOMING_STATEMENT_COPY.myThreeOffer}
                  </Text>
                </Pressable>
              </View>

              <Text style={S.editNote}>
                You can come back and change this whenever it stops being true.
              </Text>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header:  { paddingHorizontal: 16, paddingBottom: 4, flexDirection: "row", alignItems: "center" },
  backBtn: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },

  title: { fontSize: 29, fontWeight: "800", color: c.foreground, letterSpacing: -0.7, marginTop: 8, lineHeight: 36 },
  intro: { fontSize: 15.5, lineHeight: 24, color: c.mutedForeground, marginTop: 12 },

  input: {
    fontSize: 17, lineHeight: 27, color: c.foreground, minHeight: 110, marginTop: 26,
    borderWidth: 1, borderColor: c.border, borderRadius: 16, padding: 16,
    textAlignVertical: "top", backgroundColor: c.card,
  },

  examplesLabel: {
    fontSize: 10, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 1.3, marginTop: 26, marginBottom: 10,
  },
  example: { fontSize: 14, lineHeight: 22, color: c.mutedForeground, fontStyle: "italic", marginBottom: 10 },

  section: {
    marginTop: 36, paddingTop: 26,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border,
  },
  sectionTitle: { fontSize: 17, fontWeight: "700", color: c.foreground },
  sectionNote:  { fontSize: 13.5, lineHeight: 21, color: c.mutedForeground, marginTop: 6 },

  candidate: {
    flexDirection: "row", alignItems: "center", gap: 11, marginTop: 12,
    borderWidth: 1, borderColor: c.border, borderRadius: 14, padding: 14,
  },
  candidateText: { flex: 1, fontSize: 14.5, lineHeight: 22, color: c.foreground },

  secondary: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9,
    borderWidth: 1, borderRadius: 14, paddingVertical: 15, marginTop: 16,
  },
  secondaryText: { fontSize: 15, fontWeight: "700" },

  editNote: { fontSize: 13, color: c.mutedForeground, marginTop: 32, textAlign: "center" },

  cta:     { alignItems: "center", justifyContent: "center", paddingVertical: 18, borderRadius: 16 },
  ctaText: { fontSize: 15.5, fontWeight: "700", color: "#fff", letterSpacing: 0.2 },
});
