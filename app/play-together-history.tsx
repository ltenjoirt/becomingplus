import React from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useGameHistory, GameHistoryEntry, PlayTogetherGameType } from "../lib/gameHistoryService";

const GAME_META: Record<PlayTogetherGameType, { label: string; emoji: string; color: string }> = {
  would_you_rather:   { label: "Would You Rather",   emoji: "🤔", color: "#6366F1" },
  this_or_that:       { label: "This or That",       emoji: "⚡️", color: "#F97316" },
  never_have_i_ever:  { label: "Never Have I Ever",  emoji: "🙊", color: "#EC4899" },
  most_likely:        { label: "Most Likely To...",  emoji: "🏆", color: "#22C55E" },
  truth_or_dare:      { label: "Truth or Dare",       emoji: "🔥", color: "#EF4444" },
};

function formatCompletedAt(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const date = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return `${date} · ${time}`;
}

export default function PlayTogetherHistoryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { user, partner } = useUser();
  const S = makeStyles(colors);

  const coupleId = user && partner
    ? [user.inviteCode, partner.inviteCode].sort().join("_")
    : user?.inviteCode ?? null;

  const { history, loading } = useGameHistory(coupleId);

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <View style={[S.header, { paddingTop: insets.top + 10 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={S.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[S.headerTitle, { color: colors.foreground }]}>Game History</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 40, gap: 10 }}>
        {!loading && history.length === 0 && (
          <View style={S.emptyWrap}>
            <Text style={{ fontSize: 48 }}>🎲</Text>
            <Text style={[S.emptyTitle, { color: colors.foreground }]}>No games yet</Text>
            <Text style={[S.emptySub, { color: colors.mutedForeground }]}>
              Play a round of Would You Rather, This or That, or any Play Together game — your results will show up here.
            </Text>
          </View>
        )}
        {history.map((entry: GameHistoryEntry) => {
          const meta = GAME_META[entry.gameType] ?? { label: entry.title, emoji: "🎮", color: colors.primary };
          return (
            <View key={entry.id} style={[S.card, { backgroundColor: colors.card, borderColor: colors.border + "30" }]}>
              <View style={[S.iconTile, { backgroundColor: meta.color + "18" }]}>
                <Text style={{ fontSize: 22 }}>{meta.emoji}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[S.cardTitle, { color: colors.foreground }]}>{meta.label}</Text>
                <Text style={[S.cardSummary, { color: colors.mutedForeground }]} numberOfLines={2}>{entry.resultSummary}</Text>
                <Text style={[S.cardDate, { color: colors.mutedForeground }]}>{formatCompletedAt(entry.completedAt)}</Text>
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 12, paddingBottom: 10,
  },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 17, fontWeight: "800" },

  emptyWrap: { alignItems: "center", justifyContent: "center", paddingTop: 80, paddingHorizontal: 20, gap: 8 },
  emptyTitle: { fontSize: 17, fontWeight: "800", marginTop: 4 },
  emptySub: { fontSize: 13, textAlign: "center", lineHeight: 19 },

  card: {
    flexDirection: "row", alignItems: "center", gap: 14,
    borderRadius: 18, borderWidth: 1, padding: 16,
  },
  iconTile: { width: 48, height: 48, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  cardTitle: { fontSize: 15, fontWeight: "800" },
  cardSummary: { fontSize: 13, fontWeight: "600", marginTop: 2, lineHeight: 18 },
  cardDate: { fontSize: 11, fontWeight: "600", marginTop: 4 },
});
