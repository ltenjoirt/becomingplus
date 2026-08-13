import React, { useMemo, useState } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, TextInput, Modal,
  Alert, KeyboardAvoidingView, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useDatingToolkit } from "../context/DatingToolkitContext";
import { haptic } from "../lib/haptics";
import { formatMemoryDate } from "../lib/singleSeason";
import {
  REFLECTION_OPENING, REFLECTION_PROMPTS, REFLECTION_FEELINGS,
  REFLECTION_PRIVACY_NOTE, NO_SCORE_NOTE, REFLECTION_MAX,
} from "../constants/datingToolkitContent";
import { createReflection, sortReflections, type AfterDateReflection } from "../lib/datingToolkit";

// ─────────────────────────────────────────────────────────────────────────────
// After-Date Reflection.
//
// Optional, private, and deliberately not a scoring system. There is no rating
// field, no compatibility number, and no name field — because the moment this
// becomes a file on another person it stops being reflection and starts being
// surveillance.
//
// Every prompt is about the USER: what they felt, noticed, and want to pay
// attention to. Two of the eight ask about the other person at all, and both
// are about the user's own observation rather than a permanent record.
// ─────────────────────────────────────────────────────────────────────────────

export default function AfterDateReflectionScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const { reflections, saveReflection, removeReflection, newId } = useDatingToolkit();

  const [writing, setWriting] = useState(false);
  const [feeling, setFeeling] = useState<string>("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [notes, setNotes]     = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);

  const sorted = useMemo(() => sortReflections(reflections), [reflections]);

  const reset = () => { setFeeling(""); setAnswers({}); setNotes(""); };

  const onSave = async () => {
    const r = createReflection({ feeling, answers, notes }, newId());
    if (!r) { setWriting(false); return; }   // nothing written — nothing to save
    await saveReflection(r);
    haptic("success");
    setWriting(false);
    reset();
  };

  const onDelete = (r: AfterDateReflection) => {
    Alert.alert("Delete this reflection?", "This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => removeReflection(r.id) },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}
      >
        <View style={[S.header, { paddingTop: insets.top + 8 }]}>
          <Pressable onPress={() => router.back()} hitSlop={12} style={{ padding: 6 }}>
            <Ionicons name="chevron-back" size={26} color={colors.foreground} />
          </Pressable>
          <Text style={S.headerTitle}>After-Date Reflection</Text>
          <View style={{ width: 38 }} />
        </View>

        <View style={S.noteBlock}>
          <Ionicons name="lock-closed" size={14} color={colors.mutedForeground} />
          <Text style={S.noteText}>{REFLECTION_PRIVACY_NOTE}</Text>
        </View>

        <View style={[S.noteBlock, { marginTop: 10 }]}>
          <Ionicons name="remove-circle-outline" size={14} color={colors.mutedForeground} />
          <Text style={S.noteText}>{NO_SCORE_NOTE}</Text>
        </View>

        {sorted.length === 0 && (
          <View style={S.empty}>
            <Ionicons name="moon-outline" size={30} color={colors.mutedForeground} />
            <Text style={S.emptyText}>
              Nothing here yet. Write one when it's useful — this isn't something to do after every date.
            </Text>
          </View>
        )}

        <View style={{ paddingHorizontal: 20, gap: 12, marginTop: 24 }}>
          {sorted.map(r => {
            const open = expanded === r.id;
            // `answers` may be missing on a document written before the field
            // existed — Object.entries(undefined) throws.
            const answered = Object.entries(r.answers ?? {});
            return (
              <Pressable
                key={r.id}
                onPress={() => setExpanded(open ? null : r.id)}
                style={S.card}
              >
                <View style={S.cardHead}>
                  <View style={{ flex: 1 }}>
                    <Text style={S.cardDate}>{formatMemoryDate(r.date)}</Text>
                    {!!r.feeling && <Text style={S.cardFeeling}>{r.feeling}</Text>}
                  </View>
                  <Pressable onPress={() => onDelete(r)} hitSlop={10} style={{ paddingHorizontal: 6 }}>
                    <Ionicons name="trash-outline" size={16} color={colors.mutedForeground} />
                  </Pressable>
                  <Ionicons name={open ? "chevron-up" : "chevron-down"} size={16} color={colors.mutedForeground} />
                </View>

                {open && (
                  <View style={{ marginTop: 12, gap: 12 }}>
                    {answered.map(([key, value]) => {
                      const prompt = REFLECTION_PROMPTS.find(p => p.key === key);
                      return (
                        <View key={key}>
                          <Text style={S.answerLabel}>{prompt?.label ?? key}</Text>
                          <Text style={S.answerText}>{value}</Text>
                        </View>
                      );
                    })}
                    {!!r.notes && (
                      <View>
                        <Text style={S.answerLabel}>Private notes</Text>
                        <Text style={S.answerText}>{r.notes}</Text>
                      </View>
                    )}
                    {answered.length === 0 && !r.notes && (
                      <Text style={S.answerText}>Just the feeling.</Text>
                    )}
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <View style={[S.footer, { paddingBottom: insets.bottom + 14 }]}>
        <Pressable onPress={() => { reset(); setWriting(true); }}>
          <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={S.addBtn}>
            <Ionicons name="create-outline" size={18} color="#fff" />
            <Text style={S.addText}>NEW REFLECTION</Text>
          </LinearGradient>
        </Pressable>
      </View>

      {/* ── Write ─────────────────────────────────────────────────────────── */}
      <Modal visible={writing} animationType="slide" transparent onRequestClose={() => setWriting(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={S.backdrop}>
          <View style={[S.sheet, { paddingBottom: insets.bottom + 20 }]}>
            <View style={S.sheetHead}>
              <Text style={S.sheetTitle}>How was it?</Text>
              <Pressable onPress={() => setWriting(false)} hitSlop={12}>
                <Ionicons name="close" size={24} color={colors.foreground} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={S.opening}>{REFLECTION_OPENING}</Text>

              <View style={S.feelWrap}>
                {REFLECTION_FEELINGS.map(f => {
                  const on = feeling === f;
                  return (
                    <Pressable
                      key={f}
                      onPress={() => setFeeling(on ? "" : f)}
                      style={[S.feelChip, on && { backgroundColor: colors.primary + "16", borderColor: colors.primary }]}
                    >
                      <Text style={[S.feelText, on && { color: colors.primary, fontWeight: "800" }]}>{f}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={S.optionalHead}>Everything below is optional.</Text>

              {REFLECTION_PROMPTS.map(p => (
                <View key={p.key} style={{ marginTop: 18 }}>
                  <Text style={S.promptLabel}>{p.label}</Text>
                  <TextInput
                    value={answers[p.key] ?? ""}
                    onChangeText={t => setAnswers(a => ({ ...a, [p.key]: t.slice(0, REFLECTION_MAX) }))}
                    placeholder=""
                    placeholderTextColor={colors.mutedForeground}
                    style={S.input}
                    multiline
                  />
                </View>
              ))}

              <View style={{ marginTop: 22 }}>
                <Text style={S.promptLabel}>Private notes</Text>
                <TextInput
                  value={notes}
                  onChangeText={t => setNotes(t.slice(0, REFLECTION_MAX))}
                  placeholder="Anything else."
                  placeholderTextColor={colors.mutedForeground}
                  style={[S.input, { minHeight: 110 }]}
                  multiline
                />
              </View>

              <Pressable onPress={onSave} style={{ marginTop: 22, marginBottom: 10 }}>
                <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={S.addBtn}>
                  <Text style={S.addText}>SAVE</Text>
                </LinearGradient>
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14 },
  headerTitle: { fontSize: 17, fontWeight: "800", color: c.foreground },

  noteBlock: {
    flexDirection: "row", gap: 9, marginHorizontal: 20, marginTop: 14,
    padding: 14, borderRadius: 15, backgroundColor: c.surface,
  },
  noteText: { flex: 1, fontSize: 13, color: c.mutedForeground, lineHeight: 19 },

  empty: { alignItems: "center", gap: 12, paddingVertical: 46, paddingHorizontal: 40 },
  emptyText: { fontSize: 14.5, color: c.mutedForeground, textAlign: "center", lineHeight: 21 },

  card: { backgroundColor: c.card, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: c.border + "55" },
  cardHead:    { flexDirection: "row", alignItems: "center", gap: 4 },
  cardDate:    { fontSize: 15, fontWeight: "800", color: c.foreground },
  cardFeeling: { fontSize: 13.5, color: c.mutedForeground, marginTop: 3 },
  answerLabel: { fontSize: 11.5, fontWeight: "800", color: c.mutedForeground, letterSpacing: 0.4 },
  answerText:  { fontSize: 14.5, color: c.foreground, lineHeight: 21, marginTop: 3 },

  footer: {
    position: "absolute", left: 0, right: 0, bottom: 0,
    paddingHorizontal: 20, paddingTop: 12, backgroundColor: c.background + "F5",
  },
  addBtn:  { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16, borderRadius: 18 },
  addText: { fontSize: 15.5, fontWeight: "800", color: "#fff", letterSpacing: 0.4 },

  backdrop: { flex: 1, backgroundColor: "#00000066", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: c.background, borderTopLeftRadius: 26, borderTopRightRadius: 26,
    paddingHorizontal: 20, paddingTop: 18, maxHeight: "92%",
  },
  sheetHead:  { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  sheetTitle: { fontSize: 19, fontWeight: "800", color: c.foreground },

  opening:  { fontSize: 15.5, fontWeight: "700", color: c.foreground, lineHeight: 22, marginBottom: 14 },
  feelWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  feelChip: {
    paddingHorizontal: 13, paddingVertical: 9, borderRadius: 13,
    backgroundColor: c.surface, borderWidth: 1.5, borderColor: c.border,
  },
  feelText: { fontSize: 13.5, fontWeight: "600", color: c.foreground },

  optionalHead: { fontSize: 12.5, color: c.mutedForeground, marginTop: 22 },
  promptLabel:  { fontSize: 14, fontWeight: "700", color: c.foreground, marginBottom: 8 },
  input: {
    backgroundColor: c.surface, borderRadius: 14, padding: 13, fontSize: 15,
    color: c.foreground, borderWidth: 1, borderColor: c.border,
    minHeight: 56, textAlignVertical: "top",
  },
});
