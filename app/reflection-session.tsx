import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View, Text, Pressable, StyleSheet, Animated, TextInput,
  KeyboardAvoidingView, Platform, Keyboard,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { getReflectionPrompts, ReflectionPrompt } from "../lib/reflectionContent";
import { saveReflectionEntry, shareReflectionEntry, ReflectionEntry } from "../lib/reflectionService";

const SESSION_LENGTH = 5;
const ACCENT = "#6366F1";

function haptic(style: "light" | "medium" | "success") {
  try {
    if (style === "success") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else Haptics.impactAsync(style === "medium" ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
  } catch {}
}

type Phase = "prompt" | "complete";

export default function ReflectionSessionScreen() {
  const insets  = useSafeAreaInsets();
  const router  = useRouter();
  const { colors } = useTheme();
  const { user, partner, mode } = useUser();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const coupleId = user?.inviteCode
    ? (partner?.inviteCode ? [user.inviteCode, partner.inviteCode].sort().join("_") : user.inviteCode)
    : null;

  const [sessionKey, setSessionKey] = useState(0);
  const prompts = useMemo<ReflectionPrompt[]>(() => getReflectionPrompts(SESSION_LENGTH), [sessionKey]);

  const [phase, setPhase] = useState<Phase>("prompt");
  const [index, setIndex] = useState(0);
  const [notesOpen, setNotesOpen] = useState(false);
  const [notes, setNotes]         = useState("");
  const [saving, setSaving]       = useState(false);
  const [written, setWritten]     = useState<ReflectionEntry[]>([]);
  const [sharedIds, setSharedIds] = useState<Record<string, boolean>>({});

  const current = prompts[index];
  const canComplete = notes.trim().length > 0;
  // Tracks "did the user actually write anything this session" synchronously —
  // `written` (state) can't be read reliably right after the setWritten call
  // that adds to it, since React batches the update. goNext() needs the
  // accurate value in the same tick to decide whether finishing the last
  // prompt is a real completion or just a no-op dismiss.
  const hasWrittenRef = useRef(false);

  // ── Motion ───────────────────────────────────────────────────────────────────
  const cardOpacity = useRef(new Animated.Value(0)).current;
  const cardY        = useRef(new Animated.Value(14)).current;
  const notesAnim     = useRef(new Animated.Value(0)).current;
  const completeScale = useRef(new Animated.Value(0.85)).current;
  const completeOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    cardOpacity.setValue(0); cardY.setValue(14);
    Animated.parallel([
      Animated.timing(cardOpacity, { toValue: 1, duration: 260, useNativeDriver: true }),
      Animated.spring(cardY, { toValue: 0, speed: 16, bounciness: 6, useNativeDriver: true }),
    ]).start();
  }, [index, phase]);

  useEffect(() => {
    if (phase !== "complete") return;
    completeScale.setValue(0.85); completeOpacity.setValue(0);
    Animated.parallel([
      Animated.spring(completeScale, { toValue: 1, speed: 14, bounciness: 8, useNativeDriver: true }),
      Animated.timing(completeOpacity, { toValue: 1, duration: 300, useNativeDriver: true }),
    ]).start();
    haptic("success");
  }, [phase]);

  const openNotes = () => {
    haptic("light");
    setNotesOpen(true);
    Animated.timing(notesAnim, { toValue: 1, duration: 220, useNativeDriver: false }).start();
  };

  const resetPromptState = () => {
    setNotesOpen(false);
    notesAnim.setValue(0);
    setNotes("");
  };

  const goNext = () => {
    Keyboard.dismiss();
    if (index + 1 >= prompts.length) {
      // Only celebrate/complete if something was actually written this
      // session — skipping through every prompt just dismisses quietly,
      // with nothing marked done and nothing left to "undo" later.
      if (hasWrittenRef.current) setPhase("complete");
      else router.back();
    } else {
      cardOpacity.setValue(0);
      setIndex(i => i + 1);
      resetPromptState();
    }
  };

  // Skip never saves anything and never counts as completing today's
  // reflection — it just moves on (or, on the last prompt, dismisses).
  const handleSkip = () => {
    haptic("light");
    goNext();
  };

  const handleMarkComplete = async () => {
    if (!user?.inviteCode || saving || !canComplete) return;
    haptic("success");
    setSaving(true);
    try {
      const id = await saveReflectionEntry(user.inviteCode, current, notes);
      hasWrittenRef.current = true;
      setWritten(w => [...w, {
        id, userId: user.inviteCode!, promptId: current.id, promptText: current.text,
        notes: notes.trim(), createdAt: new Date().toISOString(), shared: false,
      }]);
    } catch {}
    setSaving(false);
    goNext();
  };

  const toggleShare = async (entry: ReflectionEntry) => {
    if (!user?.inviteCode || !coupleId || mode !== "paired") return;
    haptic("light");
    setSharedIds(s => ({ ...s, [entry.id]: true }));
    await shareReflectionEntry(user.inviteCode, coupleId, entry, user?.name ?? "Your partner").catch(() => {});
  };

  const anotherReflection = () => {
    haptic("medium");
    setSessionKey(k => k + 1);
    setIndex(0);
    setWritten([]);
    hasWrittenRef.current = false;
    setSharedIds({});
    resetPromptState();
    setPhase("prompt");
  };

  const backHome = () => router.replace("/reflection" as any);

  const notesHeight = notesAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 140] });
  const progress = prompts.length > 0 ? index / prompts.length : 0;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={[S.root, { backgroundColor: colors.background }]}>
        <View style={[S.header, { paddingTop: insets.top + 8 }]}>
          <Pressable onPress={() => router.back()} hitSlop={16} style={S.headerBtn}>
            <Ionicons name="close" size={22} color={colors.foreground} />
          </Pressable>
          {phase === "prompt" && <Text style={S.headerTitle}>Reflection</Text>}
          <View style={S.headerBtn} />
        </View>

        {phase === "prompt" && (
          <View style={S.progressWrap}>
            <View style={[S.progressTrack, { backgroundColor: colors.border + "30" }]}>
              <Animated.View style={[S.progressFill, { backgroundColor: ACCENT, width: `${Math.round(progress * 100)}%` }]} />
            </View>
            <Text style={S.progressText}>Prompt {index + 1} of {prompts.length}</Text>
          </View>
        )}

        {phase === "prompt" && current && (
          <View style={S.body}>
            <Animated.View style={{ opacity: cardOpacity, transform: [{ translateY: cardY }], width: "100%", alignItems: "center", gap: 18 }}>
              <Text style={S.promptText}>{current.text}</Text>

              {!notesOpen ? (
                <Pressable onPress={openNotes} style={S.writeBtn}>
                  <Ionicons name="create-outline" size={16} color={ACCENT} />
                  <Text style={[S.writeBtnText, { color: ACCENT }]}>Write Reflection</Text>
                </Pressable>
              ) : (
                <Animated.View style={{ width: "100%", height: notesHeight, overflow: "hidden" }}>
                  <TextInput
                    style={S.notesInput}
                    placeholder="Just for you — write as much or as little as you'd like…"
                    placeholderTextColor={colors.mutedForeground}
                    value={notes}
                    onChangeText={setNotes}
                    multiline
                    textAlignVertical="top"
                    autoFocus
                  />
                </Animated.View>
              )}
            </Animated.View>
          </View>
        )}

        {phase === "prompt" && (
          <View style={[S.footer, { paddingBottom: insets.bottom + 20 }]}>
            <Pressable style={S.skipBtn} onPress={handleSkip} disabled={saving}>
              <Text style={S.skipBtnText}>Skip</Text>
            </Pressable>
            <Pressable
              style={[S.nextBtn, { backgroundColor: ACCENT }, (saving || !canComplete) && { opacity: 0.4 }]}
              onPress={handleMarkComplete}
              disabled={saving || !canComplete}
            >
              <Ionicons name="checkmark" size={18} color="#fff" />
              <Text style={S.nextBtnText}>Mark Complete</Text>
            </Pressable>
          </View>
        )}

        {phase === "complete" && (
          <Animated.View style={[S.body, { opacity: completeOpacity, transform: [{ scale: completeScale }] }]}>
            <View style={[S.completeIconWrap, { backgroundColor: ACCENT + "18" }]}>
              <Ionicons name="checkmark-circle" size={44} color={ACCENT} />
            </View>
            <Text style={S.completeTitle}>Reflection Complete</Text>
            <Text style={S.completeBody}>
              Whatever you wrote stays private — unless you choose to share it below.
            </Text>

            {written.length > 0 && (
              <View style={{ width: "100%", gap: 10, marginTop: 20 }}>
                {written.map(entry => {
                  const isShared = !!sharedIds[entry.id];
                  return (
                    <View key={entry.id} style={S.writtenCard}>
                      <Text style={S.writtenPrompt} numberOfLines={2}>{entry.promptText}</Text>
                      <Text style={S.writtenNotes} numberOfLines={3}>{entry.notes}</Text>
                      {mode === "paired" && (
                        <Pressable
                          onPress={() => !isShared && toggleShare(entry)}
                          style={[S.shareBtn, isShared && { backgroundColor: ACCENT + "18" }]}
                          disabled={isShared}
                        >
                          <Ionicons name={isShared ? "checkmark-circle" : "share-outline"} size={14} color={ACCENT} />
                          <Text style={[S.shareBtnText, { color: ACCENT }]}>{isShared ? "Shared with partner" : "Share with partner"}</Text>
                        </Pressable>
                      )}
                    </View>
                  );
                })}
              </View>
            )}

            <View style={{ width: "100%", gap: 10, marginTop: 28 }}>
              <Pressable style={[S.nextBtn, { backgroundColor: ACCENT, width: "100%" }]} onPress={anotherReflection}>
                <Ionicons name="refresh" size={17} color="#fff" />
                <Text style={S.nextBtnText}>Another Reflection</Text>
              </Pressable>
              <Pressable style={S.backHomeBtn} onPress={backHome}>
                <Text style={S.backHomeBtnText}>Back Home</Text>
              </Pressable>
            </View>
          </Animated.View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingBottom: 8 },
  headerBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 14, fontWeight: "700", color: c.mutedForeground, flex: 1, textAlign: "center" },

  progressWrap: { paddingHorizontal: 24, gap: 8, marginBottom: 8 },
  progressTrack: { height: 4, borderRadius: 2, overflow: "hidden" },
  progressFill: { height: 4, borderRadius: 2 },
  progressText: { fontSize: 12, fontWeight: "600", color: c.mutedForeground, textAlign: "center" },

  body: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28 },
  promptText: { fontSize: 25, fontWeight: "800", color: c.foreground, textAlign: "center", lineHeight: 33, letterSpacing: -0.3 },

  writeBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 20, backgroundColor: c.card, borderWidth: 1, borderColor: c.border + "50" },
  writeBtnText: { fontSize: 13, fontWeight: "700" },
  notesInput: {
    flex: 1, backgroundColor: c.card, borderRadius: 16, padding: 14, fontSize: 15, color: c.foreground,
    borderWidth: 1, borderColor: c.border + "50", lineHeight: 21,
  },

  footer: { flexDirection: "row", gap: 12, paddingHorizontal: 24, paddingTop: 8 },
  skipBtn: { flex: 1, alignItems: "center", justifyContent: "center", borderRadius: 16, paddingVertical: 17, backgroundColor: c.card, borderWidth: 1, borderColor: c.border + "60" },
  skipBtnText: { fontSize: 15, fontWeight: "700", color: c.mutedForeground },
  nextBtn: { flex: 2, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 16, paddingVertical: 17 },
  nextBtnText: { fontSize: 15, fontWeight: "800", color: "#fff" },

  completeIconWrap: { width: 84, height: 84, borderRadius: 42, alignItems: "center", justifyContent: "center", marginBottom: 18 },
  completeTitle: { fontSize: 24, fontWeight: "800", color: c.foreground, textAlign: "center", letterSpacing: -0.3 },
  completeBody: { fontSize: 14, color: c.mutedForeground, textAlign: "center", lineHeight: 21, marginTop: 10, paddingHorizontal: 12 },

  writtenCard: { width: "100%", backgroundColor: c.card, borderRadius: 16, padding: 14, gap: 8, borderWidth: 1, borderColor: c.border + "30" },
  writtenPrompt: { fontSize: 13, fontWeight: "700", color: c.foreground },
  writtenNotes: { fontSize: 13, color: c.mutedForeground, lineHeight: 18 },
  shareBtn: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10, backgroundColor: c.background },
  shareBtnText: { fontSize: 12, fontWeight: "700" },

  backHomeBtn: { alignItems: "center", justifyContent: "center", paddingVertical: 15 },
  backHomeBtnText: { fontSize: 15, fontWeight: "700", color: c.mutedForeground },
});
