import React, { useMemo, useState } from "react";
import { View, Text, Pressable, StyleSheet, TextInput, Alert } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import {
  suggestionsFor, fromSuggestion, makeCustomStatement, listError,
  canAdd, canRemove, isValidList, MIN_STATEMENTS, MAX_STATEMENTS,
  CUSTOM_STATEMENT_MAX, type SpeakLifeStatement,
} from "../lib/speakLife";
import { SPEAK_LIFE_CATEGORY_LABEL } from "../constants/speakLifeContent";
import type { FaithPreference } from "../constants/onboardingContent";

// ─────────────────────────────────────────────────────────────────────────────
// Choose / manage Speak Life statements.
//
// One component serves both first-run setup and later management, because they
// are the same task: land on a valid list of 3-5. Suggested and custom
// statements mix freely.
//
// The minimum is enforced at the point of REMOVAL, not just on save — a user
// can't quietly end up below three and discover it later. Removing the third
// statement is refused with an explanation rather than silently ignored.
//
// Faith suggestions follow faithPreference (see suggestionsFor): they lead for
// "yes", sit below the others for "sometimes", and aren't suggested for "no".
// A faith statement already on the list is never removed by that rule.
// ─────────────────────────────────────────────────────────────────────────────

export function StatementPicker({
  initial, faithPreference, onSave, onCancel,
}: {
  initial:        SpeakLifeStatement[];
  faithPreference?: FaithPreference | null;
  onSave:         (next: SpeakLifeStatement[]) => void | Promise<void>;
  /** Absent during first-run setup, where there is nothing to go back to. */
  onCancel?:      () => void;
}) {
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const [chosen, setChosen] = useState<SpeakLifeStatement[]>(initial);
  const [draft, setDraft]   = useState("");
  const [saving, setSaving] = useState(false);

  const suggestions = useMemo(() => suggestionsFor(faithPreference), [faithPreference]);
  const chosenIds   = useMemo(() => new Set(chosen.map(c => c.id)), [chosen]);
  const error       = listError(chosen);

  const toggleSuggestion = (id: string) => {
    const existing = chosen.find(c => c.id === id);
    if (existing) {
      if (!canRemove(chosen)) {
        Alert.alert(
          "Keep at least three",
          `Speak Life works with ${MIN_STATEMENTS}-${MAX_STATEMENTS} statements. Add another before removing this one.`,
        );
        return;
      }
      setChosen(chosen.filter(c => c.id !== id));
      Haptics.selectionAsync().catch(() => {});
      return;
    }
    if (!canAdd(chosen)) {
      Alert.alert("That's five", `You can carry up to ${MAX_STATEMENTS} at a time. Remove one to add another.`);
      return;
    }
    const src = suggestions.find(s => s.id === id);
    if (!src) return;
    setChosen([...chosen, fromSuggestion(src)]);
    Haptics.selectionAsync().catch(() => {});
  };

  const addCustom = () => {
    if (!canAdd(chosen)) {
      Alert.alert("That's five", `You can carry up to ${MAX_STATEMENTS} at a time. Remove one to add another.`);
      return;
    }
    const s = makeCustomStatement(draft);
    if (!s) return;
    setChosen([...chosen, s]);
    setDraft("");
    Haptics.selectionAsync().catch(() => {});
  };

  const removeChosen = (id: string) => {
    if (!canRemove(chosen)) {
      Alert.alert(
        "Keep at least three",
        `Speak Life works with ${MIN_STATEMENTS}-${MAX_STATEMENTS} statements. Add another before removing this one.`,
      );
      return;
    }
    setChosen(chosen.filter(c => c.id !== id));
  };

  const save = async () => {
    if (!isValidList(chosen) || saving) return;
    setSaving(true);
    try { await onSave(chosen); } finally { setSaving(false); }
  };

  return (
    <View style={{ gap: 20, paddingBottom: 20 }}>
      <View style={{ gap: 6 }}>
        <Text style={S.title}>Your statements</Text>
        <Text style={S.sub}>
          Choose {MIN_STATEMENTS} to {MAX_STATEMENTS}. Mix ours with your own.
        </Text>
      </View>

      {/* ── Current list ────────────────────────────────────────────── */}
      <View style={{ gap: 10 }}>
        <Text style={S.label}>MINE · {chosen.length} OF {MAX_STATEMENTS}</Text>
        {chosen.length === 0 && <Text style={S.empty}>Nothing chosen yet.</Text>}
        {chosen.map(c => (
          <View key={c.id} style={S.chosenRow}>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={S.chosenText}>{c.text}</Text>
              <Text style={S.chosenMeta}>
                {c.isCustom ? "YOURS" : SPEAK_LIFE_CATEGORY_LABEL[c.category]}
                {c.echoes ? ` · inspired by ${c.echoes}` : ""}
              </Text>
            </View>
            <Pressable onPress={() => removeChosen(c.id)} hitSlop={10}
              accessibilityRole="button" accessibilityLabel={`Remove: ${c.text}`}>
              <Ionicons name="close-circle" size={20} color={colors.mutedForeground} />
            </Pressable>
          </View>
        ))}
      </View>

      {/* ── Write your own ──────────────────────────────────────────── */}
      <View style={{ gap: 10 }}>
        <Text style={S.label}>WRITE YOUR OWN</Text>
        <TextInput
          value={draft}
          onChangeText={t => setDraft(t.slice(0, CUSTOM_STATEMENT_MAX))}
          placeholder="I will..."
          placeholderTextColor={colors.mutedForeground + "99"}
          maxLength={CUSTOM_STATEMENT_MAX}
          multiline
          style={[S.input, { color: colors.foreground, borderColor: colors.border + "70", backgroundColor: colors.card }]}
          accessibilityLabel="Write your own statement"
        />
        <Pressable
          onPress={addCustom}
          disabled={!draft.trim()}
          style={[S.addBtn, { borderColor: colors.border + "70", opacity: draft.trim() ? 1 : 0.4 }]}
          accessibilityRole="button"
        >
          <Ionicons name="add" size={16} color={colors.primary} />
          <Text style={[S.addBtnText, { color: colors.primary }]}>Add this statement</Text>
        </Pressable>
      </View>

      {/* ── Suggestions ─────────────────────────────────────────────── */}
      <View style={{ gap: 10 }}>
        <Text style={S.label}>SUGGESTIONS</Text>
        {suggestions.map(s => {
          const on = chosenIds.has(s.id);
          return (
            <Pressable
              key={s.id}
              onPress={() => toggleSuggestion(s.id)}
              style={[S.suggestion, on && { borderColor: colors.primary, backgroundColor: colors.primary + "0E" }]}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
            >
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={S.suggestionText}>{s.text}</Text>
                <Text style={S.chosenMeta}>
                  {SPEAK_LIFE_CATEGORY_LABEL[s.category]}
                  {s.echoes ? ` · inspired by ${s.echoes}` : ""}
                </Text>
              </View>
              <Ionicons
                name={on ? "checkmark-circle" : "ellipse-outline"}
                size={22}
                color={on ? colors.primary : colors.mutedForeground + "80"}
              />
            </Pressable>
          );
        })}
      </View>

      {!!error && <Text style={[S.error, { color: colors.mutedForeground }]}>{error}</Text>}

      <View style={{ gap: 10 }}>
        <Pressable onPress={save} disabled={!!error || saving} accessibilityRole="button">
          <LinearGradient
            colors={[colors.primary, colors.purple]}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={[S.saveBtn, { opacity: error ? 0.4 : 1 }]}
          >
            <Text style={S.saveBtnText}>{saving ? "Saving…" : "Save my statements"}</Text>
          </LinearGradient>
        </Pressable>
        {!!onCancel && (
          <Pressable onPress={onCancel} style={{ alignItems: "center", paddingVertical: 12 }}
            accessibilityRole="button">
            <Text style={[S.addBtnText, { color: colors.mutedForeground }]}>Cancel</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  title: { fontSize: 24, fontWeight: "800", color: c.foreground, letterSpacing: -0.5 },
  sub:   { fontSize: 14.5, lineHeight: 21, color: c.mutedForeground },
  label: { fontSize: 10, fontWeight: "800", color: c.mutedForeground, letterSpacing: 1.2 },
  empty: { fontSize: 14, color: c.mutedForeground, fontStyle: "italic" },

  chosenRow: {
    flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: c.card, borderRadius: 16, padding: 16,
    borderWidth: 1, borderColor: c.border + "50",
  },
  chosenText: { fontSize: 15, fontWeight: "600", lineHeight: 21, color: c.foreground },
  chosenMeta: { fontSize: 10.5, fontWeight: "700", letterSpacing: 0.6, color: c.mutedForeground },

  input: {
    borderRadius: 16, borderWidth: 1, padding: 16,
    fontSize: 15, lineHeight: 21, minHeight: 76, textAlignVertical: "top",
  },
  addBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    paddingVertical: 13, borderRadius: 14, borderWidth: 1,
  },
  addBtnText: { fontSize: 14.5, fontWeight: "700" },

  suggestion: {
    flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: c.card, borderRadius: 16, padding: 16,
    borderWidth: 1, borderColor: c.border + "50",
  },
  suggestionText: { fontSize: 15, fontWeight: "600", lineHeight: 21, color: c.foreground },

  error: { fontSize: 13.5, textAlign: "center" },

  saveBtn:     { alignItems: "center", justifyContent: "center", paddingVertical: 18, borderRadius: 16 },
  saveBtnText: { fontSize: 16, fontWeight: "700", color: "#fff" },
});
