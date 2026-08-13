import React, { useCallback, useMemo, useState } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, TextInput, Image,
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useSingleSeason } from "../context/SingleSeasonContext";
import { useGrowthWheel } from "../context/GrowthWheelContext";
import { CalendarPickerModal } from "../components/CalendarPickerModal";
import { uploadMemoryPhoto } from "../lib/singleSeasonPhotos";
import { haptic } from "../lib/haptics";
import {
  emptyDraft, draftFrom, draftFromWheelEntry, canSaveMemory, formatMemoryDate,
  type MemoryDraft, type MemoryCategoryId,
} from "../lib/singleSeason";
import {
  MEMORY_CATEGORIES, REFLECTION_PROMPT, TITLE_MAX, REFLECTION_MAX,
  MILESTONE_LABEL, MILESTONE_HINT,
} from "../constants/singleSeasonContent";

// ─────────────────────────────────────────────────────────────────────────────
// Add / edit a memory.
//
// One screen for both, because the fields are identical. Params:
//   memoryId  — edit an existing memory
//   wheelId   — prefill from a completed Growth Wheel entry
//
// Only TITLE is required. Photo, category, and reflection are all optional and
// none of them nag: a memory with just a title and a date is a complete memory.
//
// The photo is uploaded before the document is written, against a
// pre-allocated memory id, so a failed upload never leaves a document pointing
// at an object that doesn't exist.
// ─────────────────────────────────────────────────────────────────────────────

export default function MemoryEditScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { accountId } = useUser();
  const { width } = useWindowDimensions();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const { memoryId, wheelId } = useLocalSearchParams<{ memoryId?: string; wheelId?: string }>();
  const { memories, addMemory, updateMemory, newMemoryId } = useSingleSeason();
  const { entries } = useGrowthWheel();

  const existing = memoryId ? memories.find(m => m.id === memoryId) ?? null : null;
  const wheelEntry = wheelId ? entries.find(e => e.id === wheelId) ?? null : null;

  const [draft, setDraft] = useState<MemoryDraft>(() => {
    if (existing)   return draftFrom(existing);
    if (wheelEntry) return draftFromWheelEntry(wheelEntry);
    return emptyDraft();
  });
  // Held separately from the draft: a local file URI is not a saved photoUrl,
  // and must never be written to Firestore as one.
  const [localPhoto, setLocalPhoto] = useState<{ uri: string; width?: number; height?: number } | null>(null);
  const [showCal, setShowCal]   = useState(false);
  const [busy, setBusy]         = useState(false);
  const [error, setError]       = useState<string | null>(null);

  const isEdit    = !!existing;
  const canSave   = canSaveMemory(draft) && !busy;
  const shownPhoto = localPhoto?.uri ?? draft.photoUrl ?? null;
  const PHOTO_W   = width - 40;

  const set = <K extends keyof MemoryDraft>(k: K, v: MemoryDraft[K]) =>
    setDraft(d => ({ ...d, [k]: v }));

  // ── Photo ──────────────────────────────────────────────────────────────────

  const pickFrom = useCallback(async (source: "camera" | "library") => {
    setError(null);
    const perm = source === "camera"
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError(source === "camera"
        ? "Camera access is needed to take a photo. You can enable it in Settings."
        : "Photo access is needed to add a picture. You can enable it in Settings.");
      return;
    }
    const res = source === "camera"
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"] as any, quality: 0.9 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"] as any, quality: 0.9 });
    if (res.canceled || !res.assets?.[0]?.uri) return;
    const a = res.assets[0];
    setLocalPhoto({ uri: a.uri, width: a.width, height: a.height });
  }, []);

  const onPhotoPress = useCallback(() => {
    haptic("light");
    const options: any[] = [
      { text: "Take Photo",           onPress: () => pickFrom("camera") },
      { text: "Choose from Library",  onPress: () => pickFrom("library") },
    ];
    if (shownPhoto) {
      options.push({
        text: "Remove Photo", style: "destructive",
        onPress: () => { setLocalPhoto(null); set("photoUrl", undefined); set("photoPath", undefined); },
      });
    }
    options.push({ text: "Cancel", style: "cancel" });
    Alert.alert("Photo", undefined, options);
  }, [pickFrom, shownPhoto]);

  // ── Save ───────────────────────────────────────────────────────────────────

  const onSave = useCallback(async () => {
    if (!canSave || !accountId) return;
    setBusy(true);
    setError(null);
    try {
      let next = { ...draft };

      if (localPhoto) {
        const id = existing?.id ?? newMemoryId();
        const uploaded = await uploadMemoryPhoto(accountId, id, localPhoto.uri, localPhoto.width, localPhoto.height);
        if (!uploaded) {
          // The memory itself is fine — only the photo failed. Say so plainly
          // and let them save without it rather than losing what they typed.
          setError("That photo couldn't be uploaded. You can save without it, or try another.");
          setBusy(false);
          return;
        }
        next = { ...next, photoUrl: uploaded.url, photoPath: uploaded.path, photoAspect: uploaded.aspect };
        if (!existing) {
          // Write under the id the photo was uploaded against, so the document
          // and its Storage object can never drift apart.
          await addMemory(next, id);
          haptic("success");
          router.back();
          return;
        }
      }

      if (existing) await updateMemory(existing, next);
      else          await addMemory(next);
      haptic("success");
      router.back();
    } catch {
      setError("Something went wrong saving that. Please try again.");
      setBusy(false);
    }
  }, [canSave, accountId, draft, localPhoto, existing, addMemory, updateMemory, newMemoryId, router]);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={[S.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={{ padding: 6 }}>
          <Ionicons name="close" size={26} color={colors.foreground} />
        </Pressable>
        <Text style={S.headerTitle}>{isEdit ? "Edit Memory" : "Add a Memory"}</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 120 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Photo — optional, and it says so */}
        <Pressable onPress={onPhotoPress} style={S.photoWrap}>
          {shownPhoto ? (
            <Image
              source={{ uri: shownPhoto }}
              style={{ width: PHOTO_W, height: PHOTO_W * 0.68, borderRadius: 20 }}
              resizeMode="cover"
            />
          ) : (
            <View style={[S.photoEmpty, { width: PHOTO_W, height: PHOTO_W * 0.44 }]}>
              <Ionicons name="camera-outline" size={28} color={colors.mutedForeground} />
              <Text style={S.photoEmptyText}>Add a photo</Text>
              <Text style={S.optionalText}>Optional</Text>
            </View>
          )}
        </Pressable>

        {/* Title — the only required field */}
        <Text style={S.label}>What happened?</Text>
        <TextInput
          value={draft.title}
          onChangeText={t => set("title", t.slice(0, TITLE_MAX))}
          placeholder="Tried a restaurant I've never been to"
          placeholderTextColor={colors.mutedForeground}
          style={S.input}
          multiline
        />

        {/* Date */}
        <Text style={S.label}>When</Text>
        <Pressable onPress={() => setShowCal(true)} style={S.dateRow}>
          <Ionicons name="calendar-outline" size={18} color={colors.primary} />
          <Text style={S.dateText}>{formatMemoryDate(draft.date)}</Text>
          <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
        </Pressable>

        {/* Category — optional */}
        <View style={S.labelRow}>
          <Text style={S.label}>Category</Text>
          <Text style={S.optionalText}>Optional</Text>
        </View>
        <View style={S.chipWrap}>
          {MEMORY_CATEGORIES.map(c => {
            const on = draft.category === c.id;
            return (
              <Pressable
                key={c.id}
                onPress={() => set("category", (on ? undefined : c.id) as MemoryCategoryId | undefined)}
                style={[S.chip, on && { backgroundColor: c.color + "1E", borderColor: c.color }]}
              >
                <Ionicons name={c.icon as any} size={13} color={on ? c.color : colors.mutedForeground} />
                <Text style={[S.chipText, on && { color: c.color, fontWeight: "800" }]}>{c.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Reflection — optional */}
        <View style={S.labelRow}>
          <Text style={S.label}>{REFLECTION_PROMPT}</Text>
          <Text style={S.optionalText}>Optional</Text>
        </View>
        <TextInput
          value={draft.reflection ?? ""}
          onChangeText={t => set("reflection", t.slice(0, REFLECTION_MAX))}
          placeholder="A line for your own memory."
          placeholderTextColor={colors.mutedForeground}
          style={[S.input, { minHeight: 110, textAlignVertical: "top" }]}
          multiline
        />

        {/* Milestone */}
        <Pressable
          onPress={() => { haptic("light"); set("isMilestone", !draft.isMilestone); }}
          style={[S.milestoneRow, draft.isMilestone && { borderColor: colors.gold, backgroundColor: colors.goldTint }]}
        >
          <Ionicons
            name={draft.isMilestone ? "star" : "star-outline"}
            size={20}
            color={draft.isMilestone ? colors.gold : colors.mutedForeground}
          />
          <View style={{ flex: 1 }}>
            <Text style={S.milestoneTitle}>{MILESTONE_LABEL}</Text>
            <Text style={S.milestoneHint}>{MILESTONE_HINT}</Text>
          </View>
        </Pressable>

        {!!error && <Text style={S.error}>{error}</Text>}
      </ScrollView>

      {/* Save */}
      <View style={[S.footer, { paddingBottom: insets.bottom + 14 }]}>
        <Pressable onPress={onSave} disabled={!canSave} style={{ opacity: canSave ? 1 : 0.5 }}>
          <LinearGradient
            colors={colors.gradient}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            style={S.saveBtn}
          >
            {busy
              ? <ActivityIndicator color="#fff" />
              : <Text style={S.saveText}>{isEdit ? "SAVE CHANGES" : "SAVE MEMORY"}</Text>}
          </LinearGradient>
        </Pressable>
      </View>

      <CalendarPickerModal
        visible={showCal}
        onClose={() => setShowCal(false)}
        onSave={r => {
          const picked = r.dates?.[0];
          if (picked) set("date", picked);
          setShowCal(false);
        }}
        initialDates={[draft.date]}
        title="When was this?"
        defaultMode="single"
        allowPast
        colors={colors}
      />
    </KeyboardAvoidingView>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 14, paddingBottom: 6,
  },
  headerTitle: { fontSize: 18, fontWeight: "800", color: c.foreground },

  photoWrap:  { alignItems: "center", marginBottom: 24 },
  photoEmpty: {
    borderRadius: 20, borderWidth: 1.5, borderStyle: "dashed", borderColor: c.border,
    backgroundColor: c.surface, alignItems: "center", justifyContent: "center", gap: 6,
  },
  photoEmptyText: { fontSize: 15, fontWeight: "700", color: c.foreground },

  label:    { fontSize: 14, fontWeight: "800", color: c.foreground, marginBottom: 9 },
  labelRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 24 },
  optionalText: { fontSize: 12, color: c.mutedForeground, marginBottom: 9 },

  input: {
    backgroundColor: c.surface, borderRadius: 16, padding: 15, fontSize: 16,
    color: c.foreground, borderWidth: 1, borderColor: c.border, minHeight: 54,
  },

  dateRow: {
    flexDirection: "row", alignItems: "center", gap: 11,
    backgroundColor: c.surface, borderRadius: 16, padding: 15,
    borderWidth: 1, borderColor: c.border,
  },
  dateText: { flex: 1, fontSize: 16, fontWeight: "600", color: c.foreground },

  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 12, paddingVertical: 9, borderRadius: 14,
    backgroundColor: c.surface, borderWidth: 1.5, borderColor: c.border,
  },
  chipText: { fontSize: 13, fontWeight: "600", color: c.foreground },

  milestoneRow: {
    flexDirection: "row", alignItems: "center", gap: 12, marginTop: 26,
    padding: 16, borderRadius: 18, borderWidth: 1.5, borderColor: c.border,
    backgroundColor: c.surface,
  },
  milestoneTitle: { fontSize: 15, fontWeight: "800", color: c.foreground },
  milestoneHint:  { fontSize: 12.5, color: c.mutedForeground, marginTop: 2 },

  error: { fontSize: 13.5, color: "#DC2626", marginTop: 18, lineHeight: 19 },

  footer: {
    paddingHorizontal: 20, paddingTop: 12,
    backgroundColor: c.background, borderTopWidth: 1, borderTopColor: c.border + "60",
  },
  saveBtn:  { paddingVertical: 17, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  saveText: { fontSize: 16, fontWeight: "800", color: "#fff", letterSpacing: 0.4 },
});
