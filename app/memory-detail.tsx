import React, { useMemo, useState } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, Image, Alert, useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useSingleSeason } from "../context/SingleSeasonContext";
import { FullscreenPhotoViewer } from "../components/FullscreenPhotoViewer";
import { haptic } from "../lib/haptics";
import { formatMemoryDate, categoryOf, sourceLabel } from "../lib/singleSeason";
import { MILESTONE_LABEL } from "../constants/singleSeasonContent";

// ─────────────────────────────────────────────────────────────────────────────
// Memory detail.
//
// Everything the memory holds, plus the three things you can do to it: mark it
// as a milestone, edit it, delete it. Deleting asks first and says what will
// happen — a memory with a photo is gone from Storage too, and that is not
// recoverable.
// ─────────────────────────────────────────────────────────────────────────────

export default function MemoryDetailScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const { memoryId } = useLocalSearchParams<{ memoryId?: string }>();
  const { memories, toggleMilestone, removeMemory } = useSingleSeason();
  const memory = memories.find(m => m.id === memoryId) ?? null;

  const [viewerOpen, setViewerOpen] = useState(false);

  // Deleted from under us (or opened from a stale link) — say so plainly.
  if (!memory) {
    return (
      <View style={[S.missing, { paddingTop: insets.top + 60 }]}>
        <Ionicons name="image-outline" size={34} color={colors.mutedForeground} />
        <Text style={S.missingText}>That memory is no longer here.</Text>
        <Pressable onPress={() => router.back()} style={S.missingBtn}>
          <Text style={S.missingBtnText}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  const cat    = categoryOf(memory);
  const source = sourceLabel(memory);
  const photoH = Math.round(width / Math.min(Math.max(memory.photoAspect ?? 1.4, 0.7), 1.8));

  const onDelete = () => {
    haptic("warning");
    Alert.alert(
      "Delete this memory?",
      memory.photoUrl
        ? "This memory and its photo will be permanently deleted. This can't be undone."
        : "This memory will be permanently deleted. This can't be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete", style: "destructive",
          onPress: async () => { await removeMemory(memory); router.back(); },
        },
      ],
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
      >
        <View style={[S.header, { paddingTop: insets.top + 8 }]}>
          <Pressable onPress={() => router.back()} hitSlop={12} style={{ padding: 6 }}>
            <Ionicons name="chevron-back" size={26} color={colors.foreground} />
          </Pressable>
          <Pressable
            onPress={() => router.push({ pathname: "/memory-edit", params: { memoryId: memory.id } } as any)}
            hitSlop={12}
            style={{ padding: 6 }}
          >
            <Text style={S.editText}>Edit</Text>
          </Pressable>
        </View>

        {!!memory.photoUrl && (
          <Pressable onPress={() => setViewerOpen(true)} style={S.photoWrap}>
            <Image
              source={{ uri: memory.photoUrl }}
              style={{ width: width - 40, height: photoH, borderRadius: 22 }}
              resizeMode="cover"
            />
          </Pressable>
        )}

        <View style={S.body}>
          <View style={S.chipRow}>
            {!!cat && (
              <View style={[S.chip, { backgroundColor: cat.color + "18" }]}>
                <Ionicons name={cat.icon as any} size={12} color={cat.color} />
                <Text style={[S.chipText, { color: cat.color }]}>{cat.label}</Text>
              </View>
            )}
            {memory.isMilestone && (
              <View style={[S.chip, { backgroundColor: colors.gold + "1E" }]}>
                <Ionicons name="star" size={12} color={colors.gold} />
                <Text style={[S.chipText, { color: colors.gold }]}>{MILESTONE_LABEL}</Text>
              </View>
            )}
          </View>

          <Text style={S.title}>{memory.title}</Text>
          <Text style={S.date}>{formatMemoryDate(memory.date)}</Text>

          {!!memory.reflection && (
            <View style={S.reflectionBlock}>
              <Text style={S.reflection}>{memory.reflection}</Text>
            </View>
          )}

          {!!source && (
            <View style={S.sourceRow}>
              <Ionicons name="link-outline" size={14} color={colors.mutedForeground} />
              <Text style={S.sourceText}>{source}</Text>
            </View>
          )}

          {/* Actions */}
          <Pressable
            onPress={() => { haptic("light"); toggleMilestone(memory); }}
            style={[S.action, memory.isMilestone && { borderColor: colors.gold, backgroundColor: colors.goldTint }]}
          >
            <Ionicons
              name={memory.isMilestone ? "star" : "star-outline"}
              size={19}
              color={memory.isMilestone ? colors.gold : colors.foreground}
            />
            <Text style={S.actionText}>
              {memory.isMilestone ? "Marked as a milestone" : `Mark as ${MILESTONE_LABEL.toLowerCase()}`}
            </Text>
          </Pressable>

          <Pressable onPress={onDelete} style={[S.action, { borderColor: "#DC262640" }]}>
            <Ionicons name="trash-outline" size={19} color="#DC2626" />
            <Text style={[S.actionText, { color: "#DC2626" }]}>Delete memory</Text>
          </Pressable>
        </View>
      </ScrollView>

      <FullscreenPhotoViewer
        visible={viewerOpen}
        uri={memory.photoUrl}
        name={memory.title}
        onClose={() => setViewerOpen(false)}
      />
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14 },
  editText: { fontSize: 16, fontWeight: "700", color: c.primary },

  photoWrap: { paddingHorizontal: 20, paddingTop: 8 },

  body: { paddingHorizontal: 20, paddingTop: 22 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  chip: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 11, paddingVertical: 6, borderRadius: 12,
  },
  chipText: { fontSize: 12, fontWeight: "800" },

  title: { fontSize: 25, fontWeight: "800", color: c.foreground, lineHeight: 32, letterSpacing: -0.4 },
  date:  { fontSize: 14, color: c.mutedForeground, marginTop: 8 },

  reflectionBlock: {
    marginTop: 22, padding: 17, borderRadius: 18,
    backgroundColor: c.surface, borderLeftWidth: 3, borderLeftColor: c.primary,
  },
  reflection: { fontSize: 16, color: c.foreground, lineHeight: 24 },

  sourceRow:  { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 18 },
  sourceText: { fontSize: 13, fontWeight: "600", color: c.mutedForeground },

  action: {
    flexDirection: "row", alignItems: "center", gap: 12, marginTop: 14,
    paddingVertical: 15, paddingHorizontal: 17, borderRadius: 18,
    borderWidth: 1.5, borderColor: c.border, backgroundColor: c.card,
  },
  actionText: { fontSize: 15, fontWeight: "700", color: c.foreground },

  missing: { flex: 1, alignItems: "center", gap: 14, paddingHorizontal: 40, backgroundColor: c.background },
  missingText: { fontSize: 16, color: c.mutedForeground, textAlign: "center" },
  missingBtn: {
    marginTop: 8, paddingVertical: 13, paddingHorizontal: 26,
    borderRadius: 16, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border,
  },
  missingBtnText: { fontSize: 15, fontWeight: "700", color: c.foreground },
});
