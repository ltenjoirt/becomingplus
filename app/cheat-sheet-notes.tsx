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
import { CHEAT_CATEGORY_META, NOTE_PROMPTS, CheatItem } from "../constants/cheatSheet";
import { ThemeColors } from "../constants/Themes";
import { FadeIn } from "../components/FadeIn";

const ACCENT = CHEAT_CATEGORY_META.notes.color;

type Draft = { id?: string; title: string; body: string };

function relDate(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function CheatSheetNotesScreen() {
  const insets     = useSafeAreaInsets();
  const router     = useRouter();
  const { colors } = useTheme();
  const { itemsByCategory, addItem, updateItem, deleteItem } = useCheatSheet();

  const S = useMemo(() => makeStyles(colors), [colors]);
  const notes = itemsByCategory("notes");

  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);

  const sorted = useMemo(
    () => [...notes].sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "")),
    [notes]
  );

  const q = query.trim().toLowerCase();
  const filtered = q
    ? sorted.filter(n => `${n.title ?? ""} ${n.notes ?? ""}`.toLowerCase().includes(q))
    : sorted;

  const openNew    = (title = "") => setDraft({ title, body: "" });
  const openEdit   = (item: CheatItem) => setDraft({ id: item.id, title: item.title ?? "", body: item.notes ?? "" });

  const saveDraft = async () => {
    if (!draft) return;
    const title = draft.title.trim();
    const body  = draft.body.trim();
    if (!title && !body) return;
    const fields = { category: "notes" as const, title: title || undefined, notes: body || undefined };
    if (draft.id) await updateItem(draft.id, fields);
    else await addItem(fields);
    setDraft(null);
  };

  const confirmDelete = () => {
    if (!draft?.id) return;
    Alert.alert("Delete note?", "This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: async () => { await deleteItem(draft.id!); setDraft(null); } },
    ]);
  };

  const canSave = !!draft && (draft.title.trim().length > 0 || draft.body.trim().length > 0);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 100 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* Header */}
        <View style={[S.header, { paddingTop: insets.top + 12 }]}>
          <Pressable onPress={() => router.back()} hitSlop={12} style={S.backBtn}>
            <Ionicons name="chevron-back" size={24} color={colors.foreground} />
          </Pressable>
          <Pressable onPress={() => openNew()} hitSlop={12} style={[S.addTop, { backgroundColor: ACCENT + "18" }]}>
            <Ionicons name="add" size={22} color={ACCENT} />
          </Pressable>
        </View>

        {/* Title */}
        <View style={S.titleBlock}>
          <View style={S.titleRow}>
            <Text style={S.titleEmoji}>{CHEAT_CATEGORY_META.notes.emoji}</Text>
            <Text style={S.title}>Notes</Text>
          </View>
          <Text style={S.subtitle}>Anything worth remembering.</Text>
        </View>

        {/* Search */}
        {notes.length > 0 && (
          <View style={S.searchWrap}>
            <View style={[S.search, { backgroundColor: colors.card, borderColor: colors.border + "70" }]}>
              <Ionicons name="search" size={17} color={colors.mutedForeground} />
              <TextInput
                style={S.searchInput}
                value={query}
                onChangeText={setQuery}
                placeholder="Search notes"
                placeholderTextColor={colors.mutedForeground}
                autoCapitalize="none"
                returnKeyType="search"
              />
              {query.length > 0 && (
                <Pressable onPress={() => setQuery("")} hitSlop={8}>
                  <Ionicons name="close-circle" size={17} color={colors.mutedForeground} />
                </Pressable>
              )}
            </View>
          </View>
        )}

        {notes.length === 0 ? (
          <View style={S.empty}>
            <View style={[S.emptyIcon, { backgroundColor: ACCENT + "14" }]}><Text style={{ fontSize: 34 }}>📝</Text></View>
            <Text style={S.emptyTitle}>Nothing noted yet</Text>
            <Text style={S.emptySub}>Jot down anything worth remembering about yourself — a story, a value, a line you don't want to lose.</Text>
            <View style={S.promptWrap}>
              {NOTE_PROMPTS.map(p => (
                <Pressable key={p} style={[S.promptChip, { borderColor: colors.border + "70" }]} onPress={() => openNew(p)}>
                  <Text style={S.promptText}>{p}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : filtered.length === 0 ? (
          <View style={S.noResults}>
            <Ionicons name="search" size={26} color={colors.mutedForeground} />
            <Text style={S.noResultsText}>No notes match "{query.trim()}"</Text>
          </View>
        ) : (
          <View style={S.cards}>
            {filtered.map((item, i) => {
              const title = item.title?.trim();
              const body  = item.notes?.trim();
              return (
                <FadeIn key={item.id} delay={i * 35}>
                  <Pressable onPress={() => openEdit(item)} style={({ pressed }) => [S.card, pressed && { opacity: 0.9 }]}>
                    {title ? <Text style={S.cardTitle} numberOfLines={1}>{title}</Text> : null}
                    {body ? <Text style={[S.cardBody, !title && { fontWeight: "600", color: colors.foreground }]} numberOfLines={title ? 3 : 4}>{body}</Text> : null}
                    <Text style={S.cardDate}>{relDate(item.updatedAt)}</Text>
                  </Pressable>
                </FadeIn>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Editor */}
      <Modal visible={!!draft} animationType="slide" transparent onRequestClose={() => setDraft(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={S.overlay}>
          <Pressable style={{ flex: 1 }} onPress={() => setDraft(null)} />
          <View style={[S.sheet, { paddingBottom: insets.bottom + 20 }]}>
            <View style={S.handle} />
            <Text style={S.sheetTitle}>{draft?.id ? "Edit Note" : "New Note"}</Text>

            <TextInput
              style={S.titleInput}
              value={draft?.title}
              onChangeText={t => setDraft(d => d ? { ...d, title: t } : d)}
              placeholder="Title (optional)"
              placeholderTextColor={colors.mutedForeground}
            />
            <TextInput
              style={S.bodyInput}
              value={draft?.body}
              onChangeText={t => setDraft(d => d ? { ...d, body: t } : d)}
              placeholder="Write it down…"
              placeholderTextColor={colors.mutedForeground}
              multiline
              autoFocus={!draft?.id}
            />

            <Pressable style={[S.saveBtn, { backgroundColor: ACCENT }, !canSave && { opacity: 0.5 }]} onPress={saveDraft} disabled={!canSave}>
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

    searchWrap: { paddingHorizontal: 20, paddingTop: 12 },
    search: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, height: 46 },
    searchInput: { flex: 1, fontSize: 15, color: c.foreground },

    cards: { paddingHorizontal: 20, paddingTop: 16, gap: 12 },
    card: {
      backgroundColor: c.card, borderRadius: 20, padding: 18,
      borderWidth: 1, borderColor: c.border + "50", gap: 6,
      shadowColor: "#000", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.05, shadowRadius: 12, elevation: 2,
    },
    cardTitle: { fontSize: 16, fontWeight: "800", color: c.foreground },
    cardBody: { fontSize: 14, color: c.mutedForeground, lineHeight: 20 },
    cardDate: { fontSize: 11, color: c.mutedForeground, marginTop: 2 },

    empty: { alignItems: "center", paddingHorizontal: 32, paddingTop: 44, gap: 12 },
    emptyIcon: { width: 76, height: 76, borderRadius: 24, alignItems: "center", justifyContent: "center" },
    emptyTitle: { fontSize: 20, fontWeight: "800", color: c.foreground },
    emptySub: { fontSize: 14, color: c.mutedForeground, textAlign: "center", lineHeight: 21 },
    promptWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center", marginTop: 8 },
    promptChip: { paddingVertical: 9, paddingHorizontal: 13, borderRadius: 12, borderWidth: 1 },
    promptText: { fontSize: 13, fontWeight: "600", color: c.foreground },

    noResults: { alignItems: "center", paddingTop: 48, gap: 10 },
    noResultsText: { fontSize: 14, color: c.mutedForeground },

    overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" },
    sheet: { backgroundColor: c.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, gap: 8, maxHeight: "88%" },
    handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: c.border + "80", alignSelf: "center", marginBottom: 12 },
    sheetTitle: { fontSize: 20, fontWeight: "800", color: c.foreground, marginBottom: 8 },

    titleInput: { fontSize: 17, fontWeight: "700", color: c.foreground, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: c.border + "50" },
    bodyInput: { fontSize: 16, color: c.foreground, minHeight: 140, textAlignVertical: "top", paddingTop: 12, lineHeight: 23 },

    saveBtn: { borderRadius: 14, paddingVertical: 15, alignItems: "center", marginTop: 12 },
    saveText: { color: "#fff", fontSize: 15, fontWeight: "800" },
    deleteBtn: { alignItems: "center", paddingVertical: 14 },
    deleteText: { fontSize: 14, fontWeight: "700", color: "#EF4444" },
  });
