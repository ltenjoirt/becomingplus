import React, { useMemo } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, Image, useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useSingleSeason } from "../context/SingleSeasonContext";
import {
  timelineSections, formatMemoryDate, categoryOf, summaryLine,
  type Memory,
} from "../lib/singleSeason";
import {
  SEASON_TITLE, SEASON_TAGLINE, SEASON_SUBHEAD,
  EMPTY_BODY, EMPTY_CTA, EMPTY_SECONDARY, ADD_CTA,
} from "../constants/singleSeasonContent";

// ─────────────────────────────────────────────────────────────────────────────
// My Single Season — the timeline.
//
// A private record, grouped by month, newest first. Photo-forward where photos
// exist; a memory without one still gets a real card rather than a placeholder
// apologising for the missing image.
//
// Deliberately NOT a feed. There are no likes, no counts, no followers, no
// comments, no sharing — and no code path that could add them, because there is
// no reader other than the person who wrote it.
// ─────────────────────────────────────────────────────────────────────────────

export default function SingleSeasonScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const { memories, loading } = useSingleSeason();
  const sections = useMemo(() => timelineSections(memories), [memories]);
  const CARD_W = width - 40;

  const openMemory = (m: Memory) =>
    router.push({ pathname: "/memory-detail", params: { memoryId: m.id } } as any);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}
      >
        {/* Header */}
        <View style={[S.header, { paddingTop: insets.top + 8 }]}>
          <Pressable onPress={() => router.back()} hitSlop={12} style={{ padding: 6 }}>
            <Ionicons name="chevron-back" size={26} color={colors.foreground} />
          </Pressable>
          <View style={{ width: 38 }} />
        </View>

        <View style={S.titleBlock}>
          <Text style={S.title}>{SEASON_TITLE}</Text>
          <Text style={S.subhead}>{SEASON_SUBHEAD}</Text>
          {memories.length > 0 && <Text style={S.summary}>{summaryLine(memories)}</Text>}
        </View>

        {memories.length === 0 && !loading ? (
          <EmptyState S={S} colors={colors} router={router} />
        ) : (
          sections.map(section => (
            <View key={section.key} style={{ marginTop: 26 }}>
              <Text style={S.monthLabel}>{section.label}</Text>
              <View style={{ paddingHorizontal: 20, gap: 14 }}>
                {section.memories.map(m => (
                  <MemoryCard key={m.id} memory={m} width={CARD_W} S={S} colors={colors} onPress={() => openMemory(m)} />
                ))}
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Add — always reachable, never in the way */}
      {memories.length > 0 && (
        <View style={[S.fabWrap, { paddingBottom: insets.bottom + 16 }]}>
          <Pressable onPress={() => router.push("/memory-edit" as any)}>
            <LinearGradient
              colors={colors.gradient}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
              style={S.fab}
            >
              <Ionicons name="add" size={20} color="#fff" />
              <Text style={S.fabText}>{ADD_CTA}</Text>
            </LinearGradient>
          </Pressable>
        </View>
      )}
    </View>
  );
}

// ── Empty state ──────────────────────────────────────────────────────────────
// An invitation, not a void. It never implies something is missing from the
// user's life — only that nothing has been written down yet.

function EmptyState({ S, colors, router }: { S: any; colors: FullThemeColors; router: any }) {
  return (
    <View style={S.empty}>
      <View style={[S.emptyIcon, { backgroundColor: colors.primary + "14" }]}>
        <Ionicons name="images-outline" size={34} color={colors.primary} />
      </View>
      <Text style={S.emptyTagline}>{SEASON_TAGLINE}</Text>
      <Text style={S.emptyBody}>{EMPTY_BODY}</Text>

      <Pressable onPress={() => router.push("/memory-edit" as any)} style={{ width: "100%", marginTop: 26 }}>
        <LinearGradient
          colors={colors.gradient}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={S.emptyCta}
        >
          <Text style={S.emptyCtaText}>{EMPTY_CTA}</Text>
        </LinearGradient>
      </Pressable>

      <Pressable onPress={() => router.push("/growth-wheel" as any)} style={S.emptySecondary}>
        <Ionicons name="disc-outline" size={17} color={colors.foreground} />
        <Text style={S.emptySecondaryText}>{EMPTY_SECONDARY}</Text>
      </Pressable>
    </View>
  );
}

// ── Card ─────────────────────────────────────────────────────────────────────

function MemoryCard({
  memory, width, S, colors, onPress,
}: { memory: Memory; width: number; S: any; colors: FullThemeColors; onPress: () => void }) {
  const cat = categoryOf(memory);
  const hasPhoto = !!memory.photoUrl;
  // Respect the photo's own shape where we know it, clamped so one very tall
  // image can't take over the whole timeline.
  const photoH = Math.round(width / Math.min(Math.max(memory.photoAspect ?? 1.5, 0.75), 1.9));

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${memory.title}. ${formatMemoryDate(memory.date)}${cat ? `. ${cat.label}` : ""}`}
      style={({ pressed }) => [S.card, { opacity: pressed ? 0.92 : 1 }]}
    >
      {hasPhoto && (
        <View>
          <Image source={{ uri: memory.photoUrl }} style={{ width: "100%", height: photoH }} resizeMode="cover" />
          {memory.isMilestone && (
            <View style={S.milestoneBadge}>
              <Ionicons name="star" size={11} color="#fff" />
              <Text style={S.milestoneBadgeText}>Milestone</Text>
            </View>
          )}
        </View>
      )}

      <View style={S.cardBody}>
        <View style={S.cardMetaRow}>
          {!!cat && (
            <View style={[S.catChip, { backgroundColor: cat.color + "18" }]}>
              <Ionicons name={cat.icon as any} size={11} color={cat.color} />
              <Text style={[S.catChipText, { color: cat.color }]}>{cat.label}</Text>
            </View>
          )}
          {!hasPhoto && memory.isMilestone && (
            <View style={[S.catChip, { backgroundColor: colors.gold + "1E" }]}>
              <Ionicons name="star" size={11} color={colors.gold} />
              <Text style={[S.catChipText, { color: colors.gold }]}>Milestone</Text>
            </View>
          )}
        </View>

        <Text style={S.cardTitle} numberOfLines={3}>{memory.title}</Text>
        <Text style={S.cardDate}>{formatMemoryDate(memory.date)}</Text>
        {!!memory.reflection && (
          <Text style={S.cardReflection} numberOfLines={hasPhoto ? 2 : 4}>{memory.reflection}</Text>
        )}
      </View>
    </Pressable>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14 },

  titleBlock: { paddingHorizontal: 20, paddingTop: 6 },
  title:   { fontSize: 30, fontWeight: "800", color: c.foreground, letterSpacing: -0.7 },
  subhead: { fontSize: 15.5, color: c.mutedForeground, marginTop: 7, lineHeight: 22 },
  summary: { fontSize: 13, fontWeight: "700", color: c.primary, marginTop: 12 },

  monthLabel: {
    fontSize: 11, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 1.3, textTransform: "uppercase",
    paddingHorizontal: 20, marginBottom: 12,
  },

  card: {
    backgroundColor: c.card, borderRadius: 22, overflow: "hidden",
    borderWidth: 1, borderColor: c.border + "55",
    shadowColor: "#000", shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06, shadowRadius: 14, elevation: 3,
  },
  cardBody:    { padding: 16 },
  cardMetaRow: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginBottom: 9 },
  catChip: {
    flexDirection: "row", alignItems: "center", gap: 5,
    paddingHorizontal: 9, paddingVertical: 5, borderRadius: 10,
  },
  catChipText:    { fontSize: 11, fontWeight: "800" },
  cardTitle:      { fontSize: 17.5, fontWeight: "800", color: c.foreground, lineHeight: 24 },
  cardDate:       { fontSize: 12.5, color: c.mutedForeground, marginTop: 5 },
  cardReflection: { fontSize: 14.5, color: c.mutedForeground, lineHeight: 21, marginTop: 10 },

  milestoneBadge: {
    position: "absolute", top: 12, left: 12,
    flexDirection: "row", alignItems: "center", gap: 5,
    backgroundColor: "#00000099", paddingHorizontal: 9, paddingVertical: 5, borderRadius: 10,
  },
  milestoneBadgeText: { fontSize: 11, fontWeight: "800", color: "#fff" },

  empty: { alignItems: "center", paddingHorizontal: 32, paddingTop: 44 },
  emptyIcon: {
    width: 78, height: 78, borderRadius: 39,
    alignItems: "center", justifyContent: "center", marginBottom: 22,
  },
  emptyTagline: { fontSize: 19, fontWeight: "800", color: c.foreground, textAlign: "center" },
  emptyBody: {
    fontSize: 15, color: c.mutedForeground, textAlign: "center",
    lineHeight: 22, marginTop: 10,
  },
  emptyCta:     { paddingVertical: 17, borderRadius: 20, alignItems: "center" },
  emptyCtaText: { fontSize: 16, fontWeight: "800", color: "#fff", letterSpacing: 0.3 },
  emptySecondary: {
    flexDirection: "row", alignItems: "center", gap: 8,
    marginTop: 16, paddingVertical: 13, paddingHorizontal: 20,
    borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface,
  },
  emptySecondaryText: { fontSize: 14.5, fontWeight: "700", color: c.foreground },

  fabWrap: {
    position: "absolute", left: 0, right: 0, bottom: 0,
    paddingHorizontal: 20, paddingTop: 12,
    backgroundColor: c.background + "F2",
  },
  fab: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    paddingVertical: 16, borderRadius: 20,
  },
  fabText: { fontSize: 15.5, fontWeight: "800", color: "#fff", letterSpacing: 0.3 },
});
