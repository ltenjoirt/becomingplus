import React, { useMemo, useState } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, Modal, TextInput,
  KeyboardAvoidingView, Platform, Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTheme } from "../context/ThemeContext";
import { useCheatSheet } from "../context/CheatSheetContext";
import { CheatCategory, CheatItem, LabeledSuggestion, labelEmoji } from "../constants/cheatSheet";
import { ThemeColors } from "../constants/Themes";
import { FadeIn } from "./FadeIn";

// ── Shared "label → value" cheat-sheet category screen ─────────────────────────
// Powers any category whose items are a labeled value (Favorites-style): the user
// picks a suggested label (or a custom one) and fills a value; cards are tappable
// to edit. Used by Love & Connection (Phase 4) and Clothing & Sizes (Phase 5).

type Draft = { id?: string; label: string; value: string; custom: boolean };

export type CheatKeyValueScreenProps = {
  category: CheatCategory;
  accent: string;
  headerEmoji: string;
  headerTitle: string;
  subtitle: string;                 // already resolved (e.g. with the partner's name)
  suggestions: LabeledSuggestion[];
  fallbackEmoji: string;            // emoji for custom labels
  addSheetTitle: string;            // e.g. "Add to Love & Connection"
  valuePlaceholder?: string;
  customLabelPlaceholder?: string;
  valueMultiline?: boolean;         // default true
  valueLines?: number;              // card display lines (default 2)
  empty: { emoji: string; title: string; sub: string; cta: string };
};

export default function CheatKeyValueScreen(props: CheatKeyValueScreenProps) {
  const {
    category, accent, headerEmoji, headerTitle, subtitle, suggestions, fallbackEmoji,
    addSheetTitle, valuePlaceholder = "Type it here…", customLabelPlaceholder = "Label",
    valueMultiline = true, valueLines = 2, empty,
  } = props;

  const insets     = useSafeAreaInsets();
  const router     = useRouter();
  const { colors } = useTheme();
  const { itemsByCategory, addItem, updateItem, deleteItem } = useCheatSheet();

  const S = useMemo(() => makeStyles(colors), [colors]);
  const items = itemsByCategory(category);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);

  const savedLabels = new Set(items.map(f => (f.label ?? "").trim().toLowerCase()));
  const available = suggestions.filter(s => !savedLabels.has(s.label.toLowerCase()));

  const openEdit = (item: CheatItem) => {
    const isSuggested = suggestions.some(s => s.label.toLowerCase() === (item.label ?? "").toLowerCase());
    setDraft({ id: item.id, label: item.label ?? "", value: item.value ?? "", custom: !isSuggested });
  };
  const pickSuggestion = (label: string) => { setPickerOpen(false); setDraft({ label, value: "", custom: false }); };
  const pickCustom = () => { setPickerOpen(false); setDraft({ label: "", value: "", custom: true }); };

  const saveDraft = async () => {
    if (!draft) return;
    const label = draft.label.trim();
    const value = draft.value.trim();
    if (!label || !value) return;
    if (draft.id) await updateItem(draft.id, { label, value });
    else await addItem({ category, label, value });
    setDraft(null);
  };

  const confirmDelete = () => {
    if (!draft?.id) return;
    Alert.alert("Delete this?", `Remove "${draft.label}"?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: async () => { await deleteItem(draft.id!); setDraft(null); } },
    ]);
  };

  const canSave = !!draft && draft.label.trim().length > 0 && draft.value.trim().length > 0;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 100 }} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={[S.header, { paddingTop: insets.top + 12 }]}>
          <Pressable onPress={() => router.back()} hitSlop={12} style={S.backBtn}>
            <Ionicons name="chevron-back" size={24} color={colors.foreground} />
          </Pressable>
          <Pressable onPress={() => setPickerOpen(true)} hitSlop={12} style={[S.addTop, { backgroundColor: accent + "18" }]}>
            <Ionicons name="add" size={22} color={accent} />
          </Pressable>
        </View>

        {/* Title */}
        <View style={S.titleBlock}>
          <View style={S.titleRow}>
            <Text style={S.titleEmoji}>{headerEmoji}</Text>
            <Text style={S.title}>{headerTitle}</Text>
          </View>
          <Text style={S.subtitle}>{subtitle}</Text>
        </View>

        {items.length === 0 ? (
          <View style={S.empty}>
            <View style={[S.emptyIcon, { backgroundColor: accent + "14" }]}>
              <Text style={{ fontSize: 34 }}>{empty.emoji}</Text>
            </View>
            <Text style={S.emptyTitle}>{empty.title}</Text>
            <Text style={S.emptySub}>{empty.sub}</Text>
            <Pressable style={[S.cta, { backgroundColor: accent }]} onPress={() => setPickerOpen(true)}>
              <Ionicons name="add" size={18} color="#fff" />
              <Text style={S.ctaText}>{empty.cta}</Text>
            </Pressable>
          </View>
        ) : (
          <View style={S.cards}>
            {items.map((item, i) => (
              <FadeIn key={item.id} delay={i * 40}>
                <Pressable onPress={() => openEdit(item)} style={({ pressed }) => [S.card, pressed && { opacity: 0.9 }]}>
                  <View style={[S.iconTile, { backgroundColor: accent + "14" }]}>
                    <Text style={S.iconEmoji}>{labelEmoji(suggestions, item.label, fallbackEmoji)}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={S.cardLabel}>{(item.label ?? "").toUpperCase()}</Text>
                    <Text style={S.cardValue} numberOfLines={valueLines}>{item.value}</Text>
                  </View>
                  <Ionicons name="create-outline" size={18} color={colors.mutedForeground} />
                </Pressable>
              </FadeIn>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Picker */}
      <Modal visible={pickerOpen} animationType="slide" transparent onRequestClose={() => setPickerOpen(false)}>
        <Pressable style={S.overlay} onPress={() => setPickerOpen(false)}>
          <Pressable style={[S.sheet, { paddingBottom: insets.bottom + 20 }]} onPress={e => e.stopPropagation()}>
            <View style={S.handle} />
            <Text style={S.sheetTitle}>{addSheetTitle}</Text>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
              <View style={S.chipWrap}>
                {available.map(s => (
                  <Pressable key={s.label} style={S.chip} onPress={() => pickSuggestion(s.label)}>
                    <Text style={{ fontSize: 16 }}>{s.emoji}</Text>
                    <Text style={S.chipText}>{s.label}</Text>
                  </Pressable>
                ))}
                <Pressable style={[S.chip, { borderStyle: "dashed" }]} onPress={pickCustom}>
                  <Ionicons name="add" size={16} color={colors.mutedForeground} />
                  <Text style={S.chipText}>Custom</Text>
                </Pressable>
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Editor */}
      <Modal visible={!!draft} animationType="slide" transparent onRequestClose={() => setDraft(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={S.overlay}>
          <Pressable style={{ flex: 1 }} onPress={() => setDraft(null)} />
          <View style={[S.sheet, { paddingBottom: insets.bottom + 20 }]}>
            <View style={S.handle} />
            <View style={S.editorHead}>
              <Text style={S.editorEmoji}>{labelEmoji(suggestions, draft?.label, fallbackEmoji)}</Text>
              <Text style={S.sheetTitle}>{draft?.id ? "Edit" : draft?.custom ? "Custom" : draft?.label}</Text>
            </View>

            {draft?.custom && (
              <>
                <Text style={S.fieldLabel}>LABEL</Text>
                <TextInput style={S.input} value={draft?.label}
                  onChangeText={t => setDraft(d => d ? { ...d, label: t } : d)}
                  placeholder={customLabelPlaceholder} placeholderTextColor={colors.mutedForeground} />
              </>
            )}

            <Text style={S.fieldLabel}>{draft?.custom ? "VALUE" : (draft?.label ?? "").toUpperCase()}</Text>
            <TextInput
              style={[S.input, valueMultiline && { minHeight: 96, textAlignVertical: "top" }]}
              value={draft?.value}
              onChangeText={t => setDraft(d => d ? { ...d, value: t } : d)}
              placeholder={valuePlaceholder} placeholderTextColor={colors.mutedForeground}
              autoFocus={!draft?.custom} multiline={valueMultiline}
            />

            <Pressable style={[S.saveBtn, { backgroundColor: accent }, !canSave && { opacity: 0.5 }]} onPress={saveDraft} disabled={!canSave}>
              <Text style={S.saveText}>Save</Text>
            </Pressable>
            {draft?.id ? (
              <Pressable style={S.deleteBtn} onPress={confirmDelete}><Text style={S.deleteText}>Delete</Text></Pressable>
            ) : (
              <Pressable style={S.deleteBtn} onPress={() => setDraft(null)}><Text style={[S.deleteText, { color: colors.mutedForeground }]}>Cancel</Text></Pressable>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    header: { paddingHorizontal: 20, paddingBottom: 4, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    backBtn: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },
    addTop: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },

    titleBlock: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 8 },
    titleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
    titleEmoji: { fontSize: 26 },
    title: { fontSize: 28, fontWeight: "800", color: c.foreground, letterSpacing: -0.6 },
    subtitle: { fontSize: 15, color: c.mutedForeground, marginTop: 6 },

    cards: { paddingHorizontal: 20, paddingTop: 18, gap: 12 },
    card: {
      flexDirection: "row", alignItems: "center", gap: 16,
      backgroundColor: c.card, borderRadius: 20, padding: 18,
      borderWidth: 1, borderColor: c.border + "50",
      shadowColor: "#000", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.05, shadowRadius: 12, elevation: 2,
    },
    iconTile: { width: 52, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center" },
    iconEmoji: { fontSize: 26 },
    cardLabel: { fontSize: 11, fontWeight: "700", color: c.mutedForeground, letterSpacing: 0.6 },
    cardValue: { fontSize: 16, fontWeight: "600", color: c.foreground, marginTop: 3, lineHeight: 22 },

    empty: { alignItems: "center", paddingHorizontal: 40, paddingTop: 48, gap: 12 },
    emptyIcon: { width: 76, height: 76, borderRadius: 24, alignItems: "center", justifyContent: "center" },
    emptyTitle: { fontSize: 20, fontWeight: "800", color: c.foreground },
    emptySub: { fontSize: 14, color: c.mutedForeground, textAlign: "center", lineHeight: 21 },
    cta: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 14, paddingHorizontal: 24, borderRadius: 16, marginTop: 8 },
    ctaText: { color: "#fff", fontSize: 15, fontWeight: "700" },

    overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" },
    sheet: { backgroundColor: c.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, gap: 8, maxHeight: "80%" },
    handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: c.border + "80", alignSelf: "center", marginBottom: 12 },
    sheetTitle: { fontSize: 20, fontWeight: "800", color: c.foreground },

    chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 8 },
    chip: {
      flexDirection: "row", alignItems: "center", gap: 7,
      paddingVertical: 10, paddingHorizontal: 14, borderRadius: 14,
      backgroundColor: c.background, borderWidth: 1, borderColor: c.border + "70",
    },
    chipText: { fontSize: 14, fontWeight: "600", color: c.foreground },

    editorHead: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 4 },
    editorEmoji: { fontSize: 24 },
    fieldLabel: { fontSize: 11, fontWeight: "700", color: c.mutedForeground, letterSpacing: 0.6, marginTop: 12, marginBottom: 6 },
    input: {
      backgroundColor: c.background, borderRadius: 14, borderWidth: 1, borderColor: c.border + "70",
      paddingHorizontal: 14, paddingVertical: 13, fontSize: 16, color: c.foreground, minHeight: 48,
    },
    saveBtn: { borderRadius: 14, paddingVertical: 15, alignItems: "center", marginTop: 18 },
    saveText: { color: "#fff", fontSize: 15, fontWeight: "800" },
    deleteBtn: { alignItems: "center", paddingVertical: 14 },
    deleteText: { fontSize: 14, fontWeight: "700", color: "#EF4444" },
  });
