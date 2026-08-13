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
import {
  STANDARD_LEVELS, STANDARDS_INTRO, DEALBREAKER_CAUTION,
  MIRROR_HEADLINE, STANDARD_MAX,
} from "../constants/datingToolkitContent";
import {
  createStandard, sortStandards, countByLevel, shouldCautionDealbreakers,
  mirrorQuestionFor, withMirrorNote, withStandardLevel, canSaveStandard,
  type Standard, type StandardLevel,
} from "../lib/datingToolkit";

// ─────────────────────────────────────────────────────────────────────────────
// My Standards.
//
// The teaching is the five levels, and the reason the level picker shows the
// DEFINITION rather than just the label: most people have never separated "I'd
// like this" from "I couldn't continue past this", and collapsing the two is
// how good relationships get discarded over preferences.
//
// Every standard carries the Mirror Question. The user is never blocked from
// setting a standard they don't meet — they're just asked.
// ─────────────────────────────────────────────────────────────────────────────

export default function MyStandardsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const { standards, saveStandard, removeStandard, newId } = useDatingToolkit();

  const [adding, setAdding]   = useState(false);
  const [text, setText]       = useState("");
  const [level, setLevel]     = useState<StandardLevel>("value");
  const [mirrorFor, setMirrorFor] = useState<Standard | null>(null);
  const [mirrorNote, setMirrorNote] = useState("");

  const sorted = useMemo(() => sortStandards(standards), [standards]);
  const counts = countByLevel(standards);
  const caution = shouldCautionDealbreakers(standards);

  const onAdd = async () => {
    if (!canSaveStandard(text)) return;
    const s = createStandard(text, level, newId());
    if (!s) return;
    await saveStandard(s);
    haptic("success");
    setText("");
    setAdding(false);
    // Straight into the mirror — the point of the feature, not an afterthought.
    setMirrorNote("");
    setMirrorFor(s);
  };

  const onSaveMirror = async () => {
    if (!mirrorFor) return;
    await saveStandard(withMirrorNote(mirrorFor, mirrorNote));
    haptic("success");
    setMirrorFor(null);
    setMirrorNote("");
  };

  const onDelete = (s: Standard) => {
    Alert.alert("Remove this standard?", s.text, [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => removeStandard(s.id) },
    ]);
  };

  const cycleLevel = async (s: Standard) => {
    const i = STANDARD_LEVELS.findIndex(l => l.id === s.level);
    const next = STANDARD_LEVELS[(i + 1) % STANDARD_LEVELS.length].id;
    haptic("light");
    await saveStandard(withStandardLevel(s, next));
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
          <Text style={S.headerTitle}>My Standards</Text>
          <View style={{ width: 38 }} />
        </View>

        <Text style={S.intro}>{STANDARDS_INTRO}</Text>

        {/* The five levels — the teaching, always visible */}
        <View style={S.levelsBlock}>
          {STANDARD_LEVELS.map(l => (
            <View key={l.id} style={S.levelRow}>
              <View style={[S.levelDot, { backgroundColor: l.color }]} />
              <View style={{ flex: 1 }}>
                <Text style={S.levelLabel}>
                  {l.label}
                  {counts[l.id] > 0 && <Text style={{ color: l.color }}>  ·  {counts[l.id]}</Text>}
                </Text>
                <Text style={S.levelDef}>{l.definition}</Text>
                <Text style={S.levelEx}>e.g. {l.example}</Text>
              </View>
            </View>
          ))}
        </View>

        {caution && (
          <View style={S.cautionBlock}>
            <Ionicons name="information-circle-outline" size={17} color={colors.gold} />
            <Text style={S.cautionText}>{DEALBREAKER_CAUTION}</Text>
          </View>
        )}

        {/* The list */}
        <View style={{ paddingHorizontal: 20, gap: 10, marginTop: 26 }}>
          {sorted.map(s => {
            const meta = STANDARD_LEVELS.find(l => l.id === s.level)!;
            return (
              <View key={s.id} style={[S.card, { borderLeftColor: meta.color }]}>
                <View style={{ flex: 1 }}>
                  <Text style={S.cardText}>{s.text}</Text>
                  <Pressable onPress={() => cycleLevel(s)} hitSlop={8} style={{ alignSelf: "flex-start" }}>
                    <Text style={[S.cardLevel, { color: meta.color }]}>{meta.label} ▾</Text>
                  </Pressable>

                  {/* Mirror */}
                  <Pressable
                    onPress={() => { setMirrorNote(s.mirrorNote ?? ""); setMirrorFor(s); }}
                    style={S.mirrorRow}
                  >
                    <Ionicons
                      name={s.mirrorNote ? "checkmark-circle" : "return-down-back"}
                      size={14}
                      color={s.mirrorNote ? colors.primary : colors.mutedForeground}
                    />
                    <Text style={[S.mirrorLabel, s.mirrorNote && { color: colors.primary }]} numberOfLines={2}>
                      {s.mirrorNote ? s.mirrorNote : mirrorQuestionFor(s.text)}
                    </Text>
                  </Pressable>
                </View>
                <Pressable onPress={() => onDelete(s)} hitSlop={10} style={{ paddingLeft: 8 }}>
                  <Ionicons name="close" size={18} color={colors.mutedForeground} />
                </Pressable>
              </View>
            );
          })}

          {sorted.length === 0 && (
            <View style={S.empty}>
              <Text style={S.emptyText}>
                Nothing written yet. Start with one thing that genuinely matters to you —
                and be honest about which of the five it actually is.
              </Text>
            </View>
          )}
        </View>

        {standards.length > 0 && (
          <Text style={S.mirrorHeadline}>{MIRROR_HEADLINE}</Text>
        )}
      </ScrollView>

      {/* Add */}
      <View style={[S.footer, { paddingBottom: insets.bottom + 14 }]}>
        <Pressable onPress={() => { setText(""); setLevel("value"); setAdding(true); }}>
          <LinearGradient
            colors={colors.gradient}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            style={S.addBtn}
          >
            <Ionicons name="add" size={19} color="#fff" />
            <Text style={S.addText}>ADD A STANDARD</Text>
          </LinearGradient>
        </Pressable>
      </View>

      {/* ── Add sheet ─────────────────────────────────────────────────────── */}
      <Modal visible={adding} animationType="slide" transparent onRequestClose={() => setAdding(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={S.backdrop}>
          <View style={[S.sheet, { paddingBottom: insets.bottom + 20 }]}>
            <View style={S.sheetHead}>
              <Text style={S.sheetTitle}>Add a standard</Text>
              <Pressable onPress={() => setAdding(false)} hitSlop={12}>
                <Ionicons name="close" size={24} color={colors.foreground} />
              </Pressable>
            </View>

            <TextInput
              value={text}
              onChangeText={t => setText(t.slice(0, STANDARD_MAX))}
              placeholder="Financial responsibility"
              placeholderTextColor={colors.mutedForeground}
              style={S.input}
              autoFocus
              multiline
            />

            <Text style={S.pickLabel}>What is this, honestly?</Text>
            <View style={{ gap: 8 }}>
              {STANDARD_LEVELS.map(l => {
                const on = l.id === level;
                return (
                  <Pressable
                    key={l.id}
                    onPress={() => setLevel(l.id)}
                    style={[S.levelPick, on && { borderColor: l.color, backgroundColor: l.color + "12" }]}
                  >
                    <View style={[S.levelDot, { backgroundColor: l.color }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={[S.levelPickLabel, on && { color: l.color }]}>{l.label}</Text>
                      <Text style={S.levelPickDef}>{l.definition}</Text>
                    </View>
                    {on && <Ionicons name="checkmark-circle" size={19} color={l.color} />}
                  </Pressable>
                );
              })}
            </View>

            <Pressable onPress={onAdd} disabled={!canSaveStandard(text)} style={{ opacity: canSaveStandard(text) ? 1 : 0.5, marginTop: 18 }}>
              <LinearGradient
                colors={colors.gradient}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={S.addBtn}
              >
                <Text style={S.addText}>SAVE</Text>
              </LinearGradient>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── The Mirror Question ───────────────────────────────────────────── */}
      <Modal visible={!!mirrorFor} animationType="fade" transparent onRequestClose={() => setMirrorFor(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={S.backdropCenter}>
          <View style={S.mirrorCard}>
            <Text style={S.mirrorWant}>You want:</Text>
            <Text style={S.mirrorStandard}>{mirrorFor?.text}</Text>

            <View style={S.mirrorDivider} />

            <Text style={S.mirrorQ}>{mirrorFor ? mirrorQuestionFor(mirrorFor.text) : ""}</Text>

            <TextInput
              value={mirrorNote}
              onChangeText={setMirrorNote}
              placeholder="Answer honestly. Only you will read this."
              placeholderTextColor={colors.mutedForeground}
              style={[S.input, { minHeight: 100, textAlignVertical: "top", marginTop: 16 }]}
              multiline
            />

            <Pressable onPress={onSaveMirror} style={{ marginTop: 16 }}>
              <LinearGradient
                colors={colors.gradient}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={S.addBtn}
              >
                <Text style={S.addText}>SAVE</Text>
              </LinearGradient>
            </Pressable>
            <Pressable onPress={() => setMirrorFor(null)} hitSlop={8} style={{ marginTop: 12 }}>
              <Text style={S.skip}>Not now</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14 },
  headerTitle: { fontSize: 17, fontWeight: "800", color: c.foreground },

  intro: { fontSize: 15, color: c.mutedForeground, lineHeight: 22, paddingHorizontal: 20, marginTop: 10 },

  levelsBlock: { marginHorizontal: 20, marginTop: 22, padding: 16, borderRadius: 18, backgroundColor: c.surface, gap: 16 },
  levelRow:   { flexDirection: "row", gap: 12 },
  levelDot:   { width: 9, height: 9, borderRadius: 5, marginTop: 6 },
  levelLabel: { fontSize: 14.5, fontWeight: "800", color: c.foreground },
  levelDef:   { fontSize: 13.5, color: c.mutedForeground, marginTop: 2, lineHeight: 19 },
  levelEx:    { fontSize: 12.5, color: c.mutedForeground, marginTop: 3, fontStyle: "italic" },

  cautionBlock: {
    flexDirection: "row", gap: 10, marginHorizontal: 20, marginTop: 18,
    padding: 15, borderRadius: 16, backgroundColor: c.goldTint,
  },
  cautionText: { flex: 1, fontSize: 13.5, color: c.foreground, lineHeight: 19 },

  card: {
    flexDirection: "row", backgroundColor: c.card, borderRadius: 16,
    padding: 15, borderLeftWidth: 3, borderWidth: 1, borderColor: c.border + "55",
  },
  cardText:  { fontSize: 15.5, fontWeight: "700", color: c.foreground, lineHeight: 21 },
  cardLevel: { fontSize: 12, fontWeight: "800", marginTop: 5 },
  mirrorRow: { flexDirection: "row", alignItems: "flex-start", gap: 7, marginTop: 11 },
  mirrorLabel: { flex: 1, fontSize: 12.5, color: c.mutedForeground, lineHeight: 17 },

  empty:     { paddingVertical: 30, paddingHorizontal: 6 },
  emptyText: { fontSize: 14.5, color: c.mutedForeground, textAlign: "center", lineHeight: 21 },

  mirrorHeadline: {
    fontSize: 15, fontWeight: "800", color: c.mutedForeground,
    textAlign: "center", marginTop: 34, paddingHorizontal: 40,
  },

  footer: {
    position: "absolute", left: 0, right: 0, bottom: 0,
    paddingHorizontal: 20, paddingTop: 12, backgroundColor: c.background + "F5",
  },
  addBtn:  { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16, borderRadius: 18 },
  addText: { fontSize: 15.5, fontWeight: "800", color: "#fff", letterSpacing: 0.4 },

  backdrop:       { flex: 1, backgroundColor: "#00000066", justifyContent: "flex-end" },
  backdropCenter: { flex: 1, backgroundColor: "#00000088", justifyContent: "center", paddingHorizontal: 22 },
  sheet: {
    backgroundColor: c.background, borderTopLeftRadius: 26, borderTopRightRadius: 26,
    paddingHorizontal: 20, paddingTop: 18, maxHeight: "90%",
  },
  sheetHead:  { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 },
  sheetTitle: { fontSize: 19, fontWeight: "800", color: c.foreground },

  input: {
    backgroundColor: c.surface, borderRadius: 14, padding: 14, fontSize: 16,
    color: c.foreground, borderWidth: 1, borderColor: c.border, minHeight: 50,
  },
  pickLabel: { fontSize: 13.5, fontWeight: "800", color: c.foreground, marginTop: 20, marginBottom: 10 },
  levelPick: {
    flexDirection: "row", alignItems: "center", gap: 11,
    padding: 13, borderRadius: 14, borderWidth: 1.5, borderColor: c.border, backgroundColor: c.card,
  },
  levelPickLabel: { fontSize: 14.5, fontWeight: "800", color: c.foreground },
  levelPickDef:   { fontSize: 12.5, color: c.mutedForeground, marginTop: 1 },

  mirrorCard:     { backgroundColor: c.card, borderRadius: 22, padding: 22 },
  mirrorWant:     { fontSize: 12, fontWeight: "800", color: c.mutedForeground, letterSpacing: 1, textTransform: "uppercase" },
  mirrorStandard: { fontSize: 19, fontWeight: "800", color: c.foreground, marginTop: 7, lineHeight: 26 },
  mirrorDivider:  { height: 1, backgroundColor: c.border, marginVertical: 18 },
  mirrorQ:        { fontSize: 17, fontWeight: "700", color: c.foreground, lineHeight: 25 },
  skip:           { fontSize: 14, fontWeight: "600", color: c.mutedForeground, textAlign: "center" },
});
