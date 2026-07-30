import React from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { usePendingGameSessions } from "../context/GameSessionContext";
import {
  GAME_CATEGORIES, gamesByCategory, getFeaturedGame, type Game,
} from "../constants/playGames";
import { FeaturedGameCard } from "../components/play/FeaturedGameCard";
import { CategorySection } from "../components/play/CategorySection";

// ─────────────────────────────────────────────────────────────────────────────
// Play Together — Phase 1 browsing home. Title + subtitle, a daily featured hero,
// then one horizontally-scrolling section per category. Everything reads from
// constants/playGames. No game logic (Phase 2).
// ─────────────────────────────────────────────────────────────────────────────

const EDGE = 20;

export default function PlayTogetherScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, darkMode } = useTheme();
  const { user } = useUser();
  const myCode = user?.inviteCode ?? null;
  const pending = usePendingGameSessions(myCode);

  const featured = getFeaturedGame();

  const openGame = (game: Game) => {
    router.push({ pathname: "/game-details", params: { gameId: game.id } } as any);
  };

  const openSession = (sessionId: string) => {
    router.push({ pathname: "/play-game-session", params: { sessionId } } as any);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header — back on the left, Play History on the right. */}
      <View style={[S.navRow, { paddingTop: insets.top + 8, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={26} color={colors.foreground} />
        </Pressable>
        <Pressable
          onPress={() => router.push("/play-together-history" as any)}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Play History"
          style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border + "60" }}
        >
          <Ionicons name="time-outline" size={16} color={colors.foreground} />
          <Text style={{ fontSize: 13, fontWeight: "800", color: colors.foreground }}>History</Text>
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
      >
        {/* Title + subtitle */}
        <View style={{ paddingHorizontal: EDGE, paddingTop: 4, paddingBottom: 18 }}>
          <Text style={[S.title, { color: colors.foreground }]}>Play Together</Text>
          <Text style={[S.subtitle, { color: colors.mutedForeground }]}>Laugh. Compete. Grow. Together.</Text>
        </View>

        {/* Games in progress / results ready — the in-app indicator for
            asynchronous sessions. Tapping resumes play or opens the shared
            results (uses the existing session listener; no new system). */}
        {pending.length > 0 && (
          <View style={{ paddingHorizontal: EDGE, marginBottom: 26, gap: 10 }}>
            <Text style={[S.rowsLabel, { color: colors.mutedForeground }]}>CONTINUE PLAYING</Text>
            {pending.map(s => {
              const iFinished = !!myCode && s.completedBy.includes(myCode);
              const ready = s.status === "ready_to_compare";
              const statusText = ready ? "Results ready" : iFinished ? "Waiting on your partner" : "Your turn";
              const statusColor = ready ? "#22C55E" : iFinished ? colors.mutedForeground : colors.primary;
              const tint = ready ? "#22C55E" : colors.primary;
              return (
                <Pressable
                  key={s.id}
                  onPress={() => openSession(s.id)}
                  style={[S.pendingCard, { backgroundColor: colors.card, borderColor: tint + "40" }]}
                >
                  <View style={[S.pendingIcon, { backgroundColor: tint + "18" }]}>
                    <Ionicons name={ready ? "sparkles" : "game-controller-outline"} size={20} color={tint} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[S.pendingTitle, { color: colors.foreground }]} numberOfLines={1}>{s.title}</Text>
                    <Text style={[S.pendingStatus, { color: statusColor }]}>{statusText}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
                </Pressable>
              );
            })}
          </View>
        )}

        {/* Daily featured hero */}
        <View style={{ paddingHorizontal: EDGE, marginBottom: 30 }}>
          <FeaturedGameCard
            game={featured}
            onOpen={() => openGame(featured)}
            onPlay={() => openGame(featured)}
          />
        </View>

        {/* Category rows */}
        {GAME_CATEGORIES.map(cat => (
          <CategorySection
            key={cat}
            category={cat}
            games={gamesByCategory(cat)}
            onSelect={openGame}
            edgePadding={EDGE}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const S = StyleSheet.create({
  navRow: {
    paddingHorizontal: 12,
    paddingBottom: 4,
  },
  navBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 34,
    fontWeight: "900",
    letterSpacing: -0.8,
  },
  subtitle: {
    fontSize: 15,
    fontWeight: "600",
    marginTop: 6,
  },
  rowsLabel:     { fontSize: 12, fontWeight: "800", letterSpacing: 0.6 },
  pendingCard:   { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, borderWidth: 1, padding: 14 },
  pendingIcon:   { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  pendingTitle:  { fontSize: 15, fontWeight: "700" },
  pendingStatus: { fontSize: 12.5, fontWeight: "700", marginTop: 2 },
});
