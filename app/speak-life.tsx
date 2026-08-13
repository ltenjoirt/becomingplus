import React, { useMemo, useState } from "react";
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
import { useSpeakLife } from "../context/SpeakLifeContext";
import { useToday } from "../context/TodayContext";
import { haptic } from "../lib/haptics";
import { devNow } from "../lib/devClock";
import { useLocalDateKey } from "../lib/dailyCycle";
import { faithEnabled } from "../constants/onboardingContent";
import {
  affirmationToSpeak, spokenToday, savedAffirmations, savedAffirmation,
  isOwnAffirmation,
} from "../lib/speakLife";
import { SPEAK_LIFE_COPY, OWN_AFFIRMATION_MAX } from "../constants/speakLifeContent";

// ─────────────────────────────────────────────────────────────────────────────
// Speak Life — a short daily identity practice.
//
//   affirmation → SPEAK IT → "Spoken."        (~10 seconds)
//                └ Write My Own ─┘
//
// NOT a journal, a check-in, a gratitude exercise, or a task list. The user
// reads one true sentence about who they are becoming, and says it.
//
// ── The app trusts the user ──────────────────────────────────────────────────
//
// There is no microphone, no speech recognition, and no proof. Tapping SPEAK IT
// is a statement of intent, and the app takes it at face value — asking someone
// to prove they said a sentence out loud would poison the practice.
//
// ── One per calendar day ─────────────────────────────────────────────────────
//
// Completion is stored as a local date key, so it resets at local midnight and
// survives a restart. Re-opening after completing is allowed and shows the line
// they actually spoke — not a fresh draw, which would quietly erase the thing
// they committed to.
// ─────────────────────────────────────────────────────────────────────────────

type View_ = "today" | "write" | "spoken" | "saved";

export default function SpeakLifeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useUser();
  const {
    data, speak, completedToday, saveAffirmation, unsaveAffirmation,
  } = useSpeakLife();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const dateKey = useLocalDateKey();        // re-renders when the local day rolls over
  const now     = devNow();
  const faithOn = faithEnabled(user?.faithPreference);

  const already = spokenToday(data, now);

  // Today's BECOME identity, from the same saved Foundation the rest of the app
  // runs on. Speak Life picks no category of its own.
  const { today } = useToday();

  // Recomputed only when the day rolls over, the identity changes, the pool
  // changes, or the faith preference changes — never mid-read.
  const daily = useMemo(
    () => affirmationToSpeak({
      data, identity: today?.identity, now: devNow(), faithEnabled: faithOn,
    }),
    [data, today?.identity, faithOn, dateKey],
  );

  // Re-opening after completing shows what was spoken, not a new draw.
  const shown = already?.text ?? daily?.text ?? "";


  // Opened from Me → Speak Life, which goes straight to what they are carrying.
  const { view: wantedView } = useLocalSearchParams<{ view?: string }>();
  const [view, setView] = useState<View_>(wantedView === "saved" ? "saved" : "today");
  const [own, setOwn]   = useState("");

  // A saved affirmation the user tapped to speak again. Cleared when they leave
  // the today view, so tomorrow opens on tomorrow's line.
  const [replaying, setReplaying] = useState<string | null>(null);

  const saved = savedAffirmations(data);
  const speaking = replaying ?? shown;
  const savedEntry = savedAffirmation(data, speaking);

  const onSpeak = async (text: string, source: "library" | "own") => {
    if (!text.trim()) return;
    haptic("success");
    await speak(text, source);
    setView("spoken");
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[S.header, { paddingTop: insets.top + 6 }]}>
        <Pressable
          onPress={() => {
            if (view === "write") return setView("today");
            // Speaking a saved line came from the saved list — go back to it.
            if (view === "today" && replaying) { setReplaying(null); return setView("saved"); }
            router.back();
          }}
          hitSlop={14} style={S.backBtn}
          accessibilityRole="button"
          accessibilityLabel={
            view === "write" ? "Back to today's affirmation"
            : view === "today" && replaying ? "Back to saved affirmations"
            : "Close Speak Life"
          }
        >
          {view !== "spoken" && <Ionicons name="chevron-back" size={24} color={colors.foreground} />}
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
          {/* ── TODAY ────────────────────────────────────────────────────── */}
          {view === "today" && (
            <>
              <Text style={S.title}>{SPEAK_LIFE_COPY.title}</Text>
              <Text style={S.subtitle}>{SPEAK_LIFE_COPY.subtitle}</Text>

              <View style={S.labelRow}>
                <Text style={[S.label, { marginTop: 0, marginBottom: 0 }]}>
                  {replaying ? SPEAK_LIFE_COPY.savedLabel : SPEAK_LIFE_COPY.todayLabel}
                </Text>
                {/* Save what speaks to you. Idempotent, so a second tap on an
                    already-saved line removes it rather than duplicating it. */}
                <Pressable
                  onPress={() => {
                    if (!speaking) return;
                    haptic("light");
                    if (savedEntry) unsaveAffirmation(savedEntry.id);
                    else saveAffirmation(speaking, already?.source === "own");
                  }}
                  hitSlop={14}
                  disabled={!speaking}
                  accessibilityRole="button"
                  accessibilityState={{ selected: !!savedEntry }}
                  accessibilityLabel={savedEntry
                    ? "Remove from saved affirmations"
                    : "Save this affirmation"}
                >
                  <Ionicons
                    name={savedEntry ? "bookmark" : "bookmark-outline"}
                    size={19}
                    color={savedEntry ? colors.primaryText : colors.mutedForeground}
                  />
                </Pressable>
              </View>

              <View style={[S.card, { borderColor: colors.primary + "30" }]}>
                <Text style={S.affirmation}>{speaking}</Text>
              </View>

              {completedToday && (
                <View style={S.alreadyRow}>
                  <Ionicons name="checkmark-circle" size={17} color={colors.primary} />
                  <Text style={S.alreadyText}>{SPEAK_LIFE_COPY.alreadyToday}</Text>
                </View>
              )}

              <Pressable
                onPress={() => onSpeak(speaking, already ? already.source : "library")}
                disabled={!speaking}
                style={{ marginTop: 30 }}
                accessibilityRole="button"
                accessibilityState={{ disabled: !speaking }}
              >
                <LinearGradient
                  colors={colors.ctaGradient}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                  style={S.cta}
                >
                  <Text style={S.ctaText}>{SPEAK_LIFE_COPY.speakIt}</Text>
                </LinearGradient>
              </Pressable>

              <Pressable
                onPress={() => { setOwn(""); setView("write"); }}
                style={S.secondary}
                accessibilityRole="button"
              >
                <Text style={[S.secondaryText, { color: colors.foreground }]}>
                  {SPEAK_LIFE_COPY.writeOwn}
                </Text>
              </Pressable>
            </>
          )}

          {/* ── WRITE MY OWN ─────────────────────────────────────────────── */}
          {view === "write" && (
            <>
              <Text style={S.title}>{SPEAK_LIFE_COPY.title}</Text>
              <Text style={S.question}>{SPEAK_LIFE_COPY.writePrompt}</Text>

              <TextInput
                value={own}
                onChangeText={setOwn}
                placeholder={SPEAK_LIFE_COPY.writePlaceholder}
                placeholderTextColor={colors.mutedForeground + "88"}
                maxLength={OWN_AFFIRMATION_MAX}
                style={S.input}
                multiline
                autoFocus
                accessibilityLabel={SPEAK_LIFE_COPY.writePrompt}
              />

              <Pressable
                onPress={() => onSpeak(own, "own")}
                disabled={!own.trim()}
                style={{ marginTop: 30 }}
                accessibilityRole="button"
                accessibilityState={{ disabled: !own.trim() }}
              >
                <LinearGradient
                  colors={own.trim()
                    ? colors.ctaGradient
                    : [colors.border, colors.border]}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                  style={S.cta}
                >
                  <Text style={[S.ctaText, !own.trim() && { color: colors.mutedForeground }]}>
                    {SPEAK_LIFE_COPY.speakIt}
                  </Text>
                </LinearGradient>
              </Pressable>
            </>
          )}

          {/* ── SAVED ────────────────────────────────────────────────────── */}
          {view === "saved" && (
            <>
              <Text style={S.title}>{SPEAK_LIFE_COPY.title}</Text>
              <Text style={S.subtitle}>{SPEAK_LIFE_COPY.savedSubtitle}</Text>

              {saved.length === 0 ? (
                <View style={S.emptyBlock}>
                  <Text style={S.emptyTitle}>{SPEAK_LIFE_COPY.emptyTitle}</Text>
                  <Text style={S.emptyBody}>{SPEAK_LIFE_COPY.emptyBody}</Text>
                </View>
              ) : (
                saved.map(item => (
                  <View key={item.id} style={S.savedCard}>
                    {/* Tap to carry it again — it opens on the speaking view
                        with this line in place of today's. */}
                    <Pressable
                      onPress={() => {
                        haptic("light");
                        setReplaying(item.text);
                        setView("today");
                      }}
                      style={S.savedTap}
                      accessibilityRole="button"
                      accessibilityLabel={`${item.text}. Speak this again`}
                    >
                      {isOwnAffirmation(item) && (
                        <Text style={S.ownLabel}>{SPEAK_LIFE_COPY.ownLabel}</Text>
                      )}
                      <Text style={S.savedText}>{item.text}</Text>
                    </Pressable>

                    <Pressable
                      onPress={() => { haptic("light"); unsaveAffirmation(item.id); }}
                      hitSlop={12}
                      style={S.savedRemove}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove "${item.text}" from saved`}
                    >
                      <Ionicons name="bookmark" size={18} color={colors.primaryText} />
                    </Pressable>
                  </View>
                ))
              )}
            </>
          )}

          {/* ── SPOKEN ───────────────────────────────────────────────────── */}
          {view === "spoken" && (
            <View style={S.spokenWrap}>
              <View style={[S.spokenIcon, { backgroundColor: colors.primary + "16" }]}>
                <Ionicons name="checkmark" size={40} color={colors.primary} />
              </View>
              <Text style={S.spokenTitle}>{SPEAK_LIFE_COPY.spokenTitle}</Text>
              <Text style={S.spokenBody}>{SPEAK_LIFE_COPY.spokenBody}</Text>

              <Pressable
                onPress={() => router.back()}
                style={{ marginTop: 44, alignSelf: "stretch" }}
                accessibilityRole="button"
              >
                <LinearGradient
                  colors={colors.ctaGradient}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                  style={S.cta}
                >
                  <Text style={S.ctaText}>{SPEAK_LIFE_COPY.done}</Text>
                </LinearGradient>
              </Pressable>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header:  { paddingHorizontal: 16, paddingBottom: 4, flexDirection: "row", alignItems: "center" },
  backBtn: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },

  title:    { fontSize: 30, fontWeight: "800", color: c.foreground, letterSpacing: -0.7, marginTop: 8 },
  subtitle: { fontSize: 15.5, lineHeight: 23, color: c.mutedForeground, marginTop: 12 },

  label: {
    fontSize: 10.5, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 1.4, marginTop: 34, marginBottom: 12,
  },
  // The label and the bookmark share a row, so saving sits with the thing it
  // saves rather than competing with SPEAK IT below the card.
  labelRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    marginTop: 34, marginBottom: 12,
  },

  // ── Saved ──────────────────────────────────────────────────────────────────
  // Same card language as the daily one: card fill, hairline border, 20 radius.
  savedCard: {
    flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: c.card, borderRadius: 20,
    borderWidth: 1, borderColor: c.border + "70",
    paddingVertical: 18, paddingLeft: 20, paddingRight: 14,
    marginTop: 12,
  },
  savedTap:    { flex: 1 },
  savedText:   { fontSize: 16.5, lineHeight: 25, fontWeight: "600", color: c.foreground },
  savedRemove: { padding: 4 },
  ownLabel: {
    fontSize: 9.5, fontWeight: "800", color: c.primaryText,
    letterSpacing: 1.3, marginBottom: 6,
  },

  emptyBlock: { marginTop: 44 },
  emptyTitle: { fontSize: 19, fontWeight: "700", color: c.foreground, letterSpacing: -0.3 },
  emptyBody:  { fontSize: 15.5, lineHeight: 24, color: c.mutedForeground, marginTop: 8 },

  card: {
    backgroundColor: c.card, borderRadius: 20, borderWidth: 1, padding: 24,
    shadowColor: "#000", shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04, shadowRadius: 10, elevation: 2,
  },
  affirmation: { fontSize: 21, lineHeight: 32, fontWeight: "700", color: c.foreground, letterSpacing: -0.3 },

  alreadyRow:  { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 16 },
  alreadyText: { fontSize: 13.5, color: c.mutedForeground },

  question: { fontSize: 18, lineHeight: 27, fontWeight: "700", color: c.foreground, marginTop: 30 },
  input: {
    fontSize: 18, lineHeight: 28, color: c.foreground, minHeight: 110, marginTop: 20,
    borderWidth: 1, borderColor: c.border, borderRadius: 18, padding: 18,
    textAlignVertical: "top", backgroundColor: c.card,
  },

  spokenWrap:  { alignItems: "center", paddingTop: 70 },
  spokenIcon:  { width: 84, height: 84, borderRadius: 42, alignItems: "center", justifyContent: "center" },
  spokenTitle: { fontSize: 30, fontWeight: "800", color: c.foreground, letterSpacing: -0.7, marginTop: 28 },
  spokenBody:  { fontSize: 16, lineHeight: 24, color: c.mutedForeground, marginTop: 12, textAlign: "center" },

  cta:     { alignItems: "center", justifyContent: "center", paddingVertical: 18, borderRadius: 16 },
  ctaText: { fontSize: 15.5, fontWeight: "700", color: "#fff", letterSpacing: 0.6 },

  secondary: {
    alignItems: "center", justifyContent: "center", paddingVertical: 16, marginTop: 12,
    borderRadius: 16, borderWidth: 1, borderColor: c.border,
  },
  secondaryText: { fontSize: 15, fontWeight: "700" },
});
