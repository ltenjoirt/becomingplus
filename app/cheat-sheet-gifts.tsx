import React, { useMemo, useState } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, Modal, TextInput,
  KeyboardAvoidingView, Platform, Alert, Image, Linking,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import * as FileSystem from "expo-file-system/legacy";
import { useUser } from "../context/UserContext";
import { useTheme } from "../context/ThemeContext";
import { useCheatSheet } from "../context/CheatSheetContext";
import { CHEAT_CATEGORY_META, CheatItem, CheatPriority, GiftStatus } from "../constants/cheatSheet";
import { ThemeColors } from "../constants/Themes";
import { FadeIn } from "../components/FadeIn";

const ACCENT = CHEAT_CATEGORY_META.gifts.color;

const PRIORITIES: { key: CheatPriority; label: string; color: string }[] = [
  { key: "low",    label: "Low",    color: "#94A3B8" },
  { key: "medium", label: "Medium", color: "#F59E0B" },
  { key: "high",   label: "High",   color: "#EF4444" },
];
const STATUSES: { key: GiftStatus; label: string; color: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: "idea",      label: "Idea",      color: "#8B5CF6", icon: "bulb-outline" },
  { key: "purchased", label: "Purchased", color: "#06B6D4", icon: "cart-outline" },
  { key: "gifted",    label: "Gifted",    color: "#22C55E", icon: "gift-outline" },
  { key: "hidden",    label: "Hidden",    color: "#94A3B8", icon: "eye-off-outline" },
];
const priorityMeta = (p?: CheatPriority) => PRIORITIES.find(x => x.key === p) ?? PRIORITIES[1];
const statusMeta   = (s?: GiftStatus)   => STATUSES.find(x => x.key === s) ?? STATUSES[0];

type Filter = "all" | GiftStatus;
const FILTERS: { key: Filter; label: string }[] = [
  { key: "all",       label: "All" },
  { key: "idea",      label: "Ideas" },
  { key: "purchased", label: "Purchased" },
  { key: "gifted",    label: "Gifted" },
  { key: "hidden",    label: "Hidden" },
];

type Draft = {
  id?: string;
  title: string;
  notes: string;
  link: string;
  priority: CheatPriority;
  status: GiftStatus;
  photoUri?: string;
  originalPhoto?: string; // to clean up a replaced/removed photo on save
};

function normalizeUrl(url: string): string {
  const t = url.trim();
  if (!t) return t;
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
}

// Persist a picked image into the app's document dir so it survives cache clears.
async function persistPhoto(uri: string): Promise<string> {
  const resized = await ImageManipulator.manipulateAsync(uri, [{ resize: { width: 1000 } }], {
    compress: 0.7, format: ImageManipulator.SaveFormat.JPEG,
  });
  const dir = FileSystem.documentDirectory + "cheatsheet/";
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
  const dest = `${dir}gift_${Date.now()}.jpg`;
  await FileSystem.copyAsync({ from: resized.uri, to: dest });
  return dest;
}
async function deletePhoto(uri?: string) {
  if (!uri || !uri.startsWith("file")) return;
  try { await FileSystem.deleteAsync(uri, { idempotent: true }); } catch {}
}

export default function CheatSheetGiftsScreen() {
  const insets     = useSafeAreaInsets();
  const router     = useRouter();
  const { colors } = useTheme();
  const { partner } = useUser();
  const { itemsByCategory, addItem, updateItem, deleteItem } = useCheatSheet();

  const S = useMemo(() => makeStyles(colors), [colors]);

  const gifts = itemsByCategory("gifts");
  const firstName = partner?.name?.trim().split(/\s+/)[0];

  const [filter, setFilter] = useState<Filter>("all");
  const [draft, setDraft]   = useState<Draft | null>(null);
  const [savingPhoto, setSavingPhoto] = useState(false);

  const visible = gifts.filter(g =>
    filter === "all" ? g.status !== "hidden" : (g.status ?? "idea") === filter
  );

  const openNew  = () => setDraft({ title: "", notes: "", link: "", priority: "medium", status: "idea" });
  const openEdit = (item: CheatItem) => setDraft({
    id: item.id,
    title: item.title ?? "",
    notes: item.notes ?? "",
    link: item.link ?? "",
    priority: (item.priority as CheatPriority) ?? "medium",
    status: (item.status as GiftStatus) ?? "idea",
    photoUri: item.photoUri,
    originalPhoto: item.photoUri,
  });

  const pickPhoto = async () => {
    Alert.alert("Add Photo", undefined, [
      { text: "📷 Take Photo",           onPress: () => launchPhoto("camera") },
      { text: "🖼️ Choose From Library",  onPress: () => launchPhoto("library") },
      ...(draft?.photoUri ? [{ text: "🗑️ Remove Photo", style: "destructive" as const, onPress: () => setDraft(d => d ? { ...d, photoUri: undefined } : d) }] : []),
      { text: "Cancel", style: "cancel" as const },
    ]);
  };

  const launchPhoto = async (kind: "camera" | "library") => {
    const perm = kind === "camera"
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm.status !== "granted") {
      Alert.alert("Permission Needed", "Allow photo access to attach a picture.");
      return;
    }
    const res = kind === "camera"
      ? await ImagePicker.launchCameraAsync({ quality: 1 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: "images" as any, quality: 1 });
    if (res.canceled) return;
    setSavingPhoto(true);
    try {
      const persisted = await persistPhoto(res.assets[0].uri);
      setDraft(d => d ? { ...d, photoUri: persisted } : d);
    } catch {
      Alert.alert("Couldn't add photo", "Please try again.");
    } finally {
      setSavingPhoto(false);
    }
  };

  const saveDraft = async () => {
    if (!draft) return;
    const title = draft.title.trim();
    if (!title) return;
    // Clean up a photo the user replaced or removed.
    if (draft.originalPhoto && draft.originalPhoto !== draft.photoUri) await deletePhoto(draft.originalPhoto);

    const fields = {
      category: "gifts" as const,
      title,
      notes: draft.notes.trim() || undefined,
      link: draft.link.trim() ? normalizeUrl(draft.link) : undefined,
      priority: draft.priority,
      status: draft.status,
      photoUri: draft.photoUri,
    };
    if (draft.id) await updateItem(draft.id, fields);
    else await addItem(fields);
    setDraft(null);
  };

  const confirmDelete = () => {
    if (!draft?.id) return;
    Alert.alert("Delete gift idea?", draft.title ? `Remove "${draft.title}"?` : "Remove this gift idea?", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: async () => {
        await deletePhoto(draft.photoUri);
        await deleteItem(draft.id!);
        setDraft(null);
      } },
    ]);
  };

  const canSave = !!draft && draft.title.trim().length > 0;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 100 }} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={[S.header, { paddingTop: insets.top + 12 }]}>
          <Pressable onPress={() => router.back()} hitSlop={12} style={S.backBtn}>
            <Ionicons name="chevron-back" size={24} color={colors.foreground} />
          </Pressable>
          <Pressable onPress={openNew} hitSlop={12} style={[S.addTop, { backgroundColor: ACCENT + "18" }]}>
            <Ionicons name="add" size={22} color={ACCENT} />
          </Pressable>
        </View>

        {/* Title */}
        <View style={S.titleBlock}>
          <View style={S.titleRow}>
            <Text style={S.titleEmoji}>{CHEAT_CATEGORY_META.gifts.emoji}</Text>
            <Text style={S.title}>Gift Ideas</Text>
          </View>
          <View style={S.privateRow}>
            <Ionicons name="eye-outline" size={12} color={colors.mutedForeground} />
            <Text style={S.privateText}>
              Your wishlist{firstName ? ` — ${firstName} can see this to shop for you` : " — visible to your partner"}.
            </Text>
          </View>
        </View>

        {/* Filters */}
        {gifts.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={S.filterRow}>
            {FILTERS.map(f => {
              const active = filter === f.key;
              return (
                <Pressable key={f.key} onPress={() => setFilter(f.key)}
                  style={[S.filterChip, active ? { backgroundColor: ACCENT } : { backgroundColor: colors.card, borderColor: colors.border + "70", borderWidth: 1 }]}>
                  <Text style={[S.filterText, { color: active ? "#fff" : colors.mutedForeground }]}>{f.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {visible.length === 0 ? (
          <View style={S.empty}>
            <View style={[S.emptyIcon, { backgroundColor: ACCENT + "14" }]}>
              <Text style={{ fontSize: 34 }}>🎁</Text>
            </View>
            <Text style={S.emptyTitle}>{gifts.length === 0 ? "No gift ideas yet" : "Nothing here"}</Text>
            <Text style={S.emptySub}>
              {gifts.length === 0
                ? "Add things you'd love to receive — a wishlist item, a link, a size, an experience."
                : "No gifts match this filter."}
            </Text>
            {gifts.length === 0 && (
              <Pressable style={[S.cta, { backgroundColor: ACCENT }]} onPress={openNew}>
                <Ionicons name="add" size={18} color="#fff" />
                <Text style={S.ctaText}>Add a Gift Idea</Text>
              </Pressable>
            )}
          </View>
        ) : (
          <View style={S.cards}>
            {visible.map((item, idx) => {
              const pm = priorityMeta(item.priority as CheatPriority);
              const sm = statusMeta(item.status as GiftStatus);
              const showStatus = (item.status ?? "idea") !== "idea";
              return (
                <FadeIn key={item.id} delay={idx * 40}>
                <Pressable onPress={() => openEdit(item)} style={({ pressed }) => [S.card, pressed && { opacity: 0.9 }]}>
                  {item.photoUri ? (
                    <Image source={{ uri: item.photoUri }} style={S.thumb} />
                  ) : (
                    <View style={[S.iconTile, { backgroundColor: ACCENT + "14" }]}>
                      <Text style={S.iconEmoji}>🎁</Text>
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={S.cardTitle} numberOfLines={1}>{item.title}</Text>
                    {item.notes ? <Text style={S.cardNotes} numberOfLines={1}>{item.notes}</Text> : null}
                    <View style={S.badgeRow}>
                      <View style={[S.badge, { backgroundColor: pm.color + "1A" }]}>
                        <View style={[S.dot, { backgroundColor: pm.color }]} />
                        <Text style={[S.badgeText, { color: pm.color }]}>{pm.label}</Text>
                      </View>
                      {showStatus && (
                        <View style={[S.badge, { backgroundColor: sm.color + "1A" }]}>
                          <Ionicons name={sm.icon} size={11} color={sm.color} />
                          <Text style={[S.badgeText, { color: sm.color }]}>{sm.label}</Text>
                        </View>
                      )}
                      {item.link ? (
                        <Pressable onPress={() => Linking.openURL(normalizeUrl(item.link!)).catch(() => {})} style={[S.badge, { backgroundColor: colors.border + "40" }]}>
                          <Ionicons name="link" size={11} color={colors.mutedForeground} />
                          <Text style={[S.badgeText, { color: colors.mutedForeground }]}>Link</Text>
                        </Pressable>
                      ) : null}
                    </View>
                  </View>
                  <Ionicons name="create-outline" size={18} color={colors.mutedForeground} />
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
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={S.sheetTitle}>{draft?.id ? "Edit Gift Idea" : "New Gift Idea"}</Text>

              {/* Photo */}
              <Pressable style={[S.photoPicker, { borderColor: colors.border + "70" }]} onPress={pickPhoto}>
                {draft?.photoUri ? (
                  <Image source={{ uri: draft.photoUri }} style={S.photoPreview} />
                ) : (
                  <View style={S.photoPlaceholder}>
                    <Ionicons name={savingPhoto ? "hourglass-outline" : "image-outline"} size={22} color={colors.mutedForeground} />
                    <Text style={S.photoText}>{savingPhoto ? "Adding…" : "Add photo (optional)"}</Text>
                  </View>
                )}
              </Pressable>

              <Text style={S.fieldLabel}>TITLE</Text>
              <TextInput style={S.input} value={draft?.title} onChangeText={t => setDraft(d => d ? { ...d, title: t } : d)}
                placeholder="e.g. Kindle Paperwhite" placeholderTextColor={colors.mutedForeground} autoFocus={!draft?.id} />

              <Text style={S.fieldLabel}>NOTES (OPTIONAL)</Text>
              <TextInput style={[S.input, { minHeight: 60 }]} value={draft?.notes} onChangeText={t => setDraft(d => d ? { ...d, notes: t } : d)}
                placeholder="Size, color, or where to find it…" placeholderTextColor={colors.mutedForeground} multiline />

              <Text style={S.fieldLabel}>LINK (OPTIONAL)</Text>
              <TextInput style={S.input} value={draft?.link} onChangeText={t => setDraft(d => d ? { ...d, link: t } : d)}
                placeholder="Amazon, store, or wishlist URL" placeholderTextColor={colors.mutedForeground}
                autoCapitalize="none" autoCorrect={false} keyboardType="url" />

              <Text style={S.fieldLabel}>PRIORITY</Text>
              <View style={S.segRow}>
                {PRIORITIES.map(p => {
                  const active = draft?.priority === p.key;
                  return (
                    <Pressable key={p.key} onPress={() => setDraft(d => d ? { ...d, priority: p.key } : d)}
                      style={[S.seg, active ? { backgroundColor: p.color + "1A", borderColor: p.color } : { borderColor: colors.border + "70" }]}>
                      <View style={[S.dot, { backgroundColor: p.color }]} />
                      <Text style={[S.segText, { color: active ? p.color : colors.mutedForeground }]}>{p.label}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={S.fieldLabel}>STATUS</Text>
              <View style={S.segWrap}>
                {STATUSES.map(s => {
                  const active = (draft?.status ?? "idea") === s.key;
                  return (
                    <Pressable key={s.key} onPress={() => setDraft(d => d ? { ...d, status: s.key } : d)}
                      style={[S.seg, active ? { backgroundColor: s.color + "1A", borderColor: s.color } : { borderColor: colors.border + "70" }]}>
                      <Ionicons name={s.icon} size={13} color={active ? s.color : colors.mutedForeground} />
                      <Text style={[S.segText, { color: active ? s.color : colors.mutedForeground }]}>{s.label}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <Pressable style={[S.saveBtn, { backgroundColor: ACCENT }, !canSave && { opacity: 0.5 }]} onPress={saveDraft} disabled={!canSave}>
                <Text style={S.saveText}>Save</Text>
              </Pressable>
              {draft?.id ? (
                <Pressable style={S.deleteBtn} onPress={confirmDelete}><Text style={S.deleteText}>Delete</Text></Pressable>
              ) : (
                <Pressable style={S.deleteBtn} onPress={() => setDraft(null)}><Text style={[S.deleteText, { color: colors.mutedForeground }]}>Cancel</Text></Pressable>
              )}
            </ScrollView>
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

    titleBlock: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 6 },
    titleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
    titleEmoji: { fontSize: 26 },
    title: { fontSize: 28, fontWeight: "800", color: c.foreground, letterSpacing: -0.6 },
    privateRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 8 },
    privateText: { fontSize: 12.5, color: c.mutedForeground },

    filterRow: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 4, gap: 8 },
    filterChip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 12 },
    filterText: { fontSize: 13, fontWeight: "700" },

    cards: { paddingHorizontal: 20, paddingTop: 14, gap: 12 },
    card: {
      flexDirection: "row", alignItems: "center", gap: 14,
      backgroundColor: c.card, borderRadius: 20, padding: 16,
      borderWidth: 1, borderColor: c.border + "50",
      shadowColor: "#000", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.05, shadowRadius: 12, elevation: 2,
    },
    thumb: { width: 54, height: 54, borderRadius: 14, backgroundColor: c.border + "30" },
    iconTile: { width: 54, height: 54, borderRadius: 14, alignItems: "center", justifyContent: "center" },
    iconEmoji: { fontSize: 26 },
    cardTitle: { fontSize: 16, fontWeight: "700", color: c.foreground },
    cardNotes: { fontSize: 13, color: c.mutedForeground, marginTop: 2 },
    badgeRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6, marginTop: 8 },
    badge: { flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 3, paddingHorizontal: 8, borderRadius: 8 },
    badgeText: { fontSize: 11, fontWeight: "700" },
    dot: { width: 7, height: 7, borderRadius: 4 },

    empty: { alignItems: "center", paddingHorizontal: 40, paddingTop: 44, gap: 12 },
    emptyIcon: { width: 76, height: 76, borderRadius: 24, alignItems: "center", justifyContent: "center" },
    emptyTitle: { fontSize: 20, fontWeight: "800", color: c.foreground },
    emptySub: { fontSize: 14, color: c.mutedForeground, textAlign: "center", lineHeight: 21 },
    cta: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 14, paddingHorizontal: 24, borderRadius: 16, marginTop: 8 },
    ctaText: { color: "#fff", fontSize: 15, fontWeight: "700" },

    overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" },
    sheet: { backgroundColor: c.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, maxHeight: "88%" },
    handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: c.border + "80", alignSelf: "center", marginBottom: 12 },
    sheetTitle: { fontSize: 20, fontWeight: "800", color: c.foreground, marginBottom: 8 },

    photoPicker: { borderRadius: 16, borderWidth: 1, borderStyle: "dashed", overflow: "hidden", marginTop: 8 },
    photoPreview: { width: "100%", height: 150 },
    photoPlaceholder: { height: 84, alignItems: "center", justifyContent: "center", gap: 6, flexDirection: "row" },
    photoText: { fontSize: 14, color: c.mutedForeground, fontWeight: "600" },

    fieldLabel: { fontSize: 11, fontWeight: "700", color: c.mutedForeground, letterSpacing: 0.6, marginTop: 16, marginBottom: 6 },
    input: { backgroundColor: c.background, borderRadius: 14, borderWidth: 1, borderColor: c.border + "70", paddingHorizontal: 14, paddingVertical: 13, fontSize: 16, color: c.foreground },

    segRow: { flexDirection: "row", gap: 8 },
    segWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    seg: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1 },
    segText: { fontSize: 13, fontWeight: "700" },

    saveBtn: { borderRadius: 14, paddingVertical: 15, alignItems: "center", marginTop: 22 },
    saveText: { color: "#fff", fontSize: 15, fontWeight: "800" },
    deleteBtn: { alignItems: "center", paddingVertical: 14 },
    deleteText: { fontSize: 14, fontWeight: "700", color: "#EF4444" },
  });
