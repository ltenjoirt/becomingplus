import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import type { GameHistoryEntry } from "../../lib/gameHistoryService";
import { historyMeta } from "../../constants/playHistoryMeta";
import { GameArtwork } from "./GameArtwork";

// ── HistoryCard (Phase 7A) ────────────────────────────────────────────────────
// One reusable card for EVERY completed game type — artwork scene, title,
// natural result summary, completion time, category chip, a favorite star, and
// tap-to-reopen (the completed session's read-only results/reveal/replay). No
// game-specific cards. Reuses summaries only — never eagerly loads drawings or
// photos (previews are lazy / on-demand at reopen).
// ──────────────────────────────────────────────────────────────────────────────

function timeLabel(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  return sameDay
    ? d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
    : d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function HistoryCard({
  entry, favorited, onToggleFavorite, onOpen,
}: {
  entry: GameHistoryEntry;
  favorited: boolean;
  onToggleFavorite: () => void;
  onOpen?: () => void;
}) {
  const { colors, darkMode } = useTheme();
  const meta = historyMeta(entry.gameType);
  const openable = !!onOpen;

  return (
    <Pressable
      onPress={onOpen}
      disabled={!openable}
      accessibilityRole={openable ? "button" : "text"}
      accessibilityLabel={`${meta.label}. ${entry.resultSummary}. ${timeLabel(entry.completedAt)}.${openable ? " Tap to reopen results." : ""}`}
      style={({ pressed }) => [
        S.card,
        { backgroundColor: colors.card, borderColor: colors.border + (darkMode ? "55" : "70"), opacity: pressed && openable ? 0.85 : 1 },
      ]}
    >
      <GameArtwork
        icon="game-controller-outline"
        accent={meta.accent}
        gameId={meta.sceneId}
        category={meta.sceneId ? undefined : meta.sceneCategory}
        radius={14}
        iconSize={26}
        darkMode={darkMode}
        style={{ width: 60, height: 60 }}
      />

      <View style={S.body}>
        <Text numberOfLines={1} style={[S.title, { color: colors.foreground }]}>{meta.label}</Text>
        <Text numberOfLines={2} style={[S.summary, { color: colors.mutedForeground }]}>{entry.resultSummary}</Text>
        <View style={S.metaRow}>
          <View style={[S.chip, { backgroundColor: meta.accent + (darkMode ? "26" : "18") }]}>
            <Text style={[S.chipText, { color: meta.accent }]}>{meta.filter}</Text>
          </View>
          <Text style={[S.time, { color: colors.mutedForeground }]}>{timeLabel(entry.completedAt)}</Text>
        </View>
      </View>

      <Pressable
        onPress={onToggleFavorite}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel={favorited ? "Remove from favorites" : "Add to favorites"}
        accessibilityState={{ selected: favorited }}
        style={S.star}
      >
        <Ionicons name={favorited ? "star" : "star-outline"} size={20} color={favorited ? "#F5A623" : colors.mutedForeground} />
      </Pressable>
    </Pressable>
  );
}

const S = StyleSheet.create({
  card: {
    flexDirection: "row", alignItems: "center", gap: 13,
    borderRadius: 18, borderWidth: 1, padding: 12,
  },
  body: { flex: 1, gap: 3 },
  title: { fontSize: 15, fontWeight: "800", letterSpacing: -0.2 },
  summary: { fontSize: 12.5, fontWeight: "500", lineHeight: 17 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 3 },
  chip: { paddingHorizontal: 8, paddingVertical: 2.5, borderRadius: 7 },
  chipText: { fontSize: 10, fontWeight: "800", letterSpacing: 0.2, textTransform: "uppercase" },
  time: { fontSize: 11.5, fontWeight: "600" },
  star: { width: 34, height: 34, alignItems: "center", justifyContent: "center" },
});

export default HistoryCard;
