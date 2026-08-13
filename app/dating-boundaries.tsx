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
  BOUNDARY_CATEGORIES, BOUNDARY_STEPS, BOUNDARIES_INTRO, BOUNDARY_MAX,
} from "../constants/datingToolkitContent";
import {
  createBoundary, canSaveBoundary, isBoundaryComplete, boundariesByCategory,
  type DatingBoundary, type BoundaryCategoryId,
} from "../lib/datingToolkit";

// ─────────────────────────────────────────────────────────────────────────────
// Dating Boundaries.
//
// Four questions, in order, and the fourth is the one that matters:
//
//   What's the boundary → why does it matter → what makes it hard → what will
//   I do when that happens
//
// A boundary without a decided response is a wish. The UI marks an unfinished
// one quietly rather than refusing to save it — a half-written boundary is
// still better than none, and nagging isn't the tone here.
// ─────────────────────────────────────────────────────────────────────────────

export default function DatingBoundariesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const { boundaries, saveBoundary, removeBoundary, newId } = useDatingToolkit();

  const [adding, setAdding] = useState(false);
  const [category, setCategory] = useState<BoundaryCategoryId>("physical");
  const [fields, setFields] = useState({ boundary: "", why: "", difficult: "", plan: "" });

  const grouped = useMemo(() => boundariesByCategory(boundaries), [boundaries]);

  const reset = () => { setFields({ boundary: "", why: "", difficult: "", plan: "" }); setCategory("physical"); };

  const onSave = async () => {
    if (!canSaveBoundary(fields.boundary)) return;
    const b = createBoundary({ category, ...fields }, newId());
    if (!b) return;
    await saveBoundary(b);
    haptic("success");
    setAdding(false);
    reset();
  };

  const onDelete = (b: DatingBoundary) => {
    Alert.alert("Remove this boundary?", b.boundary, [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => removeBoundary(b.id) },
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
          <Text style={S.headerTitle}>Dating Boundaries</Text>
          <View style={{ width: 38 }} />
        </View>

        <Text style={S.intro}>{BOUNDARIES_INTRO}</Text>

        {boundaries.length === 0 && (
          <View style={S.empty}>
            <Ionicons name="hand-left-outline" size={30} color={colors.mutedForeground} />
            <Text style={S.emptyText}>
              Nothing set yet. Start with the one you already know you'd struggle with.
            </Text>
          </View>
        )}

        {grouped.map(group => {
          const meta = BOUNDARY_CATEGORIES.find(c => c.id === group.id)!;
          return (
            <View key={group.id} style={{ marginTop: 26 }}>
              <View style={S.groupHead}>
                <Ionicons name={meta.icon as any} size={15} color={meta.color} />
                <Text style={[S.groupLabel, { color: meta.color }]}>{meta.label}</Text>
              </View>
              <View style={{ paddingHorizontal: 20, gap: 10 }}>
                {group.items.map(b => (
                  <View key={b.id} style={[S.card, { borderLeftColor: meta.color }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={S.cardText}>{b.boundary}</Text>
                      {!!b.why && <Field S={S} label="Why" value={b.why} />}
                      {!!b.difficult && <Field S={S} label="Hard when" value={b.difficult} />}
                      {!!b.plan && <Field S={S} label="I will" value={b.plan} />}
                      {!isBoundaryComplete(b) && (
                        <Text style={S.incomplete}>
                          Unfinished — a boundary holds better once you've decided what you'll do
                          when it's tested.
                        </Text>
                      )}
                    </View>
                    <Pressable onPress={() => onDelete(b)} hitSlop={10} style={{ paddingLeft: 8 }}>
                      <Ionicons name="close" size={18} color={colors.mutedForeground} />
                    </Pressable>
                  </View>
                ))}
              </View>
            </View>
          );
        })}
      </ScrollView>

      <View style={[S.footer, { paddingBottom: insets.bottom + 14 }]}>
        <Pressable onPress={() => { reset(); setAdding(true); }}>
          <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={S.addBtn}>
            <Ionicons name="add" size={19} color="#fff" />
            <Text style={S.addText}>SET A BOUNDARY</Text>
          </LinearGradient>
        </Pressable>
      </View>

      <Modal visible={adding} animationType="slide" transparent onRequestClose={() => setAdding(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={S.backdrop}>
          <View style={[S.sheet, { paddingBottom: insets.bottom + 20 }]}>
            <View style={S.sheetHead}>
              <Text style={S.sheetTitle}>Set a boundary</Text>
              <Pressable onPress={() => setAdding(false)} hitSlop={12}>
                <Ionicons name="close" size={24} color={colors.foreground} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={S.fieldLabel}>Category</Text>
              <View style={S.catWrap}>
                {BOUNDARY_CATEGORIES.map(cat => {
                  const on = cat.id === category;
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => setCategory(cat.id)}
                      style={[S.catChip, on && { backgroundColor: cat.color + "18", borderColor: cat.color }]}
                    >
                      <Ionicons name={cat.icon as any} size={13} color={on ? cat.color : colors.mutedForeground} />
                      <Text style={[S.catText, on && { color: cat.color, fontWeight: "800" }]}>{cat.label}</Text>
                    </Pressable>
                  );
                })}
              </View>

              {BOUNDARY_STEPS.map((step, i) => (
                <View key={step.key} style={{ marginTop: 20 }}>
                  <Text style={S.fieldLabel}>
                    {i + 1}. {step.label}
                    {i > 0 && <Text style={S.optional}>  Optional</Text>}
                  </Text>
                  <TextInput
                    value={(fields as any)[step.key]}
                    onChangeText={t => setFields(f => ({ ...f, [step.key]: t.slice(0, BOUNDARY_MAX) }))}
                    placeholder={step.placeholder}
                    placeholderTextColor={colors.mutedForeground}
                    style={[S.input, i > 0 && { minHeight: 74, textAlignVertical: "top" }]}
                    multiline
                  />
                </View>
              ))}

              <Pressable
                onPress={onSave}
                disabled={!canSaveBoundary(fields.boundary)}
                style={{ opacity: canSaveBoundary(fields.boundary) ? 1 : 0.5, marginTop: 22, marginBottom: 8 }}
              >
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

function Field({ S, label, value }: { S: any; label: string; value: string }) {
  return (
    <View style={{ marginTop: 9 }}>
      <Text style={S.fieldTag}>{label}</Text>
      <Text style={S.fieldValue}>{value}</Text>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14 },
  headerTitle: { fontSize: 17, fontWeight: "800", color: c.foreground },

  intro: { fontSize: 15, color: c.mutedForeground, lineHeight: 22, paddingHorizontal: 20, marginTop: 10 },

  empty: { alignItems: "center", gap: 12, paddingVertical: 46, paddingHorizontal: 40 },
  emptyText: { fontSize: 14.5, color: c.mutedForeground, textAlign: "center", lineHeight: 21 },

  groupHead:  { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 20, marginBottom: 11 },
  groupLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 1.1, textTransform: "uppercase" },

  card: {
    flexDirection: "row", backgroundColor: c.card, borderRadius: 16, padding: 15,
    borderLeftWidth: 3, borderWidth: 1, borderColor: c.border + "55",
  },
  cardText:   { fontSize: 15.5, fontWeight: "700", color: c.foreground, lineHeight: 21 },
  fieldTag:   { fontSize: 10, fontWeight: "800", color: c.mutedForeground, letterSpacing: 0.9, textTransform: "uppercase" },
  fieldValue: { fontSize: 14, color: c.foreground, lineHeight: 20, marginTop: 2 },
  incomplete: { fontSize: 12.5, color: c.mutedForeground, lineHeight: 18, marginTop: 11, fontStyle: "italic" },

  footer: {
    position: "absolute", left: 0, right: 0, bottom: 0,
    paddingHorizontal: 20, paddingTop: 12, backgroundColor: c.background + "F5",
  },
  addBtn:  { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16, borderRadius: 18 },
  addText: { fontSize: 15.5, fontWeight: "800", color: "#fff", letterSpacing: 0.4 },

  backdrop: { flex: 1, backgroundColor: "#00000066", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: c.background, borderTopLeftRadius: 26, borderTopRightRadius: 26,
    paddingHorizontal: 20, paddingTop: 18, maxHeight: "90%",
  },
  sheetHead:  { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  sheetTitle: { fontSize: 19, fontWeight: "800", color: c.foreground },

  fieldLabel: { fontSize: 13.5, fontWeight: "800", color: c.foreground, marginBottom: 9 },
  optional:   { fontSize: 12, fontWeight: "600", color: c.mutedForeground },
  input: {
    backgroundColor: c.surface, borderRadius: 14, padding: 14, fontSize: 15.5,
    color: c.foreground, borderWidth: 1, borderColor: c.border, minHeight: 50,
  },
  catWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  catChip: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 11, paddingVertical: 8, borderRadius: 12,
    backgroundColor: c.surface, borderWidth: 1.5, borderColor: c.border,
  },
  catText: { fontSize: 12.5, fontWeight: "600", color: c.foreground },
});
