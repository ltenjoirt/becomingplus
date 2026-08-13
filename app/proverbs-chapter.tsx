import React, { useMemo, useState, useEffect, useRef } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, TextInput,
  KeyboardAvoidingView, Platform, ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useWisdom, noteDateKey } from "../context/WisdomContext";
import { getChapterText } from "../lib/bibleTextSource";
import { chapterForDate } from "../lib/proverbOfTheDay";
import { DEFAULT_TRANSLATION_ID, translation } from "../constants/bibleTranslations";
import { PROVERBS_CHAPTER_COUNT } from "../constants/proverbs";

// ─────────────────────────────────────────────────────────────────────────────
// Proverbs chapter reading screen.
//
// Two tabs: the passage itself, and the reader's own notes — kept apart so
// Scripture and personal writing never blur into one another.
//
// The reading pane shows ONLY verses the app genuinely holds. Where the full
// chapter isn't bundled, it says so plainly and gives the reference, rather
// than paraphrasing or filling gaps. See lib/bibleTextSource for why, and for
// how to connect a complete translation.
// ─────────────────────────────────────────────────────────────────────────────

type Tab = "passage" | "notes";

export default function ProverbsChapterScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ chapter?: string }>();
  const S = useMemo(() => makeStyles(colors), [colors]);

  // Defaults to today's chapter when opened without one.
  const requested = Number(params.chapter);
  const chapter = Number.isFinite(requested)
    ? Math.min(Math.max(requested, 1), PROVERBS_CHAPTER_COUNT)
    : chapterForDate();

  const { noteFor, saveNote, loading } = useWisdom();
  const [tab, setTab] = useState<Tab>("passage");
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const hydrated = useRef(false);
  const today = noteDateKey();

  const existing = noteFor(chapter, today);

  // Hydrate the editor once the stored note arrives, without stomping on
  // anything the user has already typed.
  useEffect(() => {
    if (hydrated.current) return;
    if (loading) return;
    setDraft(existing?.text ?? "");
    hydrated.current = true;
  }, [loading, existing?.text]);

  const chapterText = useMemo(() => getChapterText(chapter), [chapter]);
  const tr = translation(DEFAULT_TRANSLATION_ID);

  const persist = async () => {
    setStatus("saving");
    await saveNote(chapter, draft, today);
    setStatus("saved");
    setTimeout(() => setStatus("idle"), 1600);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[S.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={14} style={S.backBtn}
          accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={S.headerTitle}>Proverbs {chapter}</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* ── Passage | My Notes ── */}
      <View style={S.tabRow}>
        {(["passage", "notes"] as Tab[]).map(t => (
          <Pressable
            key={t}
            onPress={() => setTab(t)}
            style={[S.tab, tab === t && { borderBottomColor: colors.primary }]}
            accessibilityRole="button"
            accessibilityState={{ selected: tab === t }}
          >
            <Text style={[S.tabText, { color: tab === t ? colors.foreground : colors.mutedForeground }]}>
              {t === "passage" ? "Passage" : "My Notes"}
            </Text>
          </Pressable>
        ))}
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 22, paddingTop: 20, paddingBottom: insets.bottom + 48 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {tab === "passage" ? (
            <>
              {chapterText && chapterText.verses.length > 0 ? (
                <View style={{ gap: 18 }}>
                  {chapterText.verses.map(v => (
                    <View key={v.verse} style={S.verseRow}>
                      <Text style={S.verseNum}>{v.verse}</Text>
                      <Text style={S.verseText}>{v.text}</Text>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={S.body}>No text is available for this chapter yet.</Text>
              )}

              {/* Honest about coverage — never implies the chapter is complete. */}
              {chapterText?.partial && (
                <View style={S.noticeCard}>
                  <Ionicons name="information-circle-outline" size={18} color={colors.mutedForeground} />
                  <Text style={S.noticeText}>
                    {chapterText.verses.length > 0
                      ? `Showing ${chapterText.verses.length} of ${chapterText.totalVerses} verses. `
                      : ""}
                    The full text of Proverbs {chapter} isn't bundled in the app yet — read the
                    complete chapter in your own Bible.
                  </Text>
                </View>
              )}

              {!!tr && chapterText && chapterText.verses.length > 0 && (
                <Text style={S.credit}>{tr.attribution}</Text>
              )}
            </>
          ) : (
            <View style={{ gap: 14 }}>
              <Text style={S.notePrompt}>What stood out to you?</Text>
              {loading && !hydrated.current ? (
                <ActivityIndicator color={colors.primary} />
              ) : (
                <TextInput
                  value={draft}
                  onChangeText={setDraft}
                  onBlur={persist}
                  placeholder="Write it down while it's fresh..."
                  placeholderTextColor={colors.mutedForeground + "99"}
                  multiline
                  style={[S.noteInput, {
                    color: colors.foreground,
                    borderColor: colors.border + "70",
                    backgroundColor: colors.card,
                  }]}
                  accessibilityLabel="Your notes on this chapter"
                />
              )}

              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <Pressable onPress={persist} style={[S.saveBtn, { borderColor: colors.primary }]}
                  accessibilityRole="button">
                  <Text style={[S.saveBtnText, { color: colors.primary }]}>
                    {status === "saving" ? "Saving…" : "Save note"}
                  </Text>
                </Pressable>
                {status === "saved" && (
                  <Text style={S.savedHint}>Saved</Text>
                )}
              </View>

              <Text style={S.noteMeta}>
                Notes are private to you, and kept per chapter and date — this one is
                filed under Proverbs {chapter}, {today}.
              </Text>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header: {
    paddingHorizontal: 20, paddingBottom: 8,
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
  },
  backBtn:     { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },
  headerTitle: { fontSize: 17, fontWeight: "800", color: c.foreground, letterSpacing: -0.3 },

  tabRow: { flexDirection: "row", paddingHorizontal: 22, gap: 24, borderBottomWidth: 1, borderBottomColor: c.border + "40" },
  tab:    { paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: "transparent" },
  tabText:{ fontSize: 14.5, fontWeight: "700" },

  verseRow:  { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  verseNum:  { fontSize: 11, fontWeight: "800", color: c.mutedForeground, marginTop: 6, minWidth: 20 },
  verseText: { flex: 1, fontSize: 18, lineHeight: 30, color: c.foreground },

  body: { fontSize: 15.5, lineHeight: 24, color: c.mutedForeground },

  noticeCard: {
    flexDirection: "row", gap: 10, alignItems: "flex-start",
    marginTop: 28, padding: 16, borderRadius: 16,
    backgroundColor: c.card, borderWidth: 1, borderColor: c.border + "50",
  },
  noticeText: { flex: 1, fontSize: 13.5, lineHeight: 20, color: c.mutedForeground },
  credit:     { fontSize: 11, color: c.mutedForeground, marginTop: 20 },

  notePrompt: { fontSize: 20, fontWeight: "700", color: c.foreground, letterSpacing: -0.3 },
  noteInput: {
    borderRadius: 16, borderWidth: 1, padding: 16,
    fontSize: 16, lineHeight: 24, minHeight: 200, textAlignVertical: "top",
  },
  saveBtn:     { paddingVertical: 12, paddingHorizontal: 20, borderRadius: 14, borderWidth: 1 },
  saveBtnText: { fontSize: 14.5, fontWeight: "700" },
  savedHint:   { fontSize: 13, fontWeight: "600", color: c.mutedForeground },
  noteMeta:    { fontSize: 12, lineHeight: 18, color: c.mutedForeground, marginTop: 4 },
});
