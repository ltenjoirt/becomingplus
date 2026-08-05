import React from "react";
import { View, Text, ScrollView, Pressable, StyleSheet, Alert, ActivityIndicator } from "react-native";
import { Swipeable } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { usePendingGameSessions, useGameSessionActions, type GameSession } from "../context/GameSessionContext";
import {
  GAME_CATEGORIES, gamesByCategory, type Game,
} from "../constants/playGames";
import { CATALOG_GAME_TYPE, PLAY_GAME_META, buildSessionQuestionIds } from "../lib/playTogetherGames";
import { CategorySection } from "../components/play/CategorySection";
import { usePlayArtworkReady } from "../lib/playArtwork";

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
  const { deleteGameSession, findActiveSession, startSession, findOrStartSession } = useGameSessionActions();
  const [launchingId, setLaunchingId] = React.useState<string | null>(null);
  // Stable guards read inside the memoized handlers (so cards don't re-render
  // when `pending`/`launchingId` change on a live-session update).
  const launchingRef = React.useRef(false);
  const pendingRef = React.useRef(pending);
  React.useEffect(() => { pendingRef.current = pending; }, [pending]);

  // Preload every game illustration before the cards show artwork.
  const artworkReady = usePlayArtworkReady();

  const openSession = React.useCallback((sessionId: string) => {
    router.push({ pathname: "/play-game-session", params: { sessionId } } as any);
  }, [router]);

  // Tapping a game card drops straight into gameplay — no details/landing page.
  // If the couple already has an unfinished session for this game, resume it;
  // otherwise create a fresh session and open it. (Sketch & Guess and Know Your
  // Partner keep their own dedicated screens + match models.) Memoized so the
  // GameCards it's passed to stay memoized.
  const openGame = React.useCallback(async (game: Game) => {
    if (launchingRef.current) return;
    if (game.id === "sketch-and-guess") { router.push("/sketch-guess" as any); return; }
    if (game.id === "know-your-partner") { router.push("/partner-quiz" as any); return; }
    const gameType = CATALOG_GAME_TYPE[game.id];
    if (!gameType) { Alert.alert(game.title, "This game is coming soon."); return; }
    // Instant resume from the live, couple-scoped set of unfinished sessions
    // (already in memory) — zero network round-trip, no loading screen.
    const live = pendingRef.current.find(s => s.gameType === gameType);
    if (live) { openSession(live.id); return; }
    // Nothing in progress locally → race-safe find-or-create against the couple's
    // shared pointer, so two simultaneous taps converge on ONE session.
    launchingRef.current = true;
    setLaunchingId(game.id);
    try {
      const qids = buildSessionQuestionIds(gameType);
      const sessionId = gameType === "finish_sentence"
        ? (await findActiveSession(gameType))?.id ?? await startSession(gameType, PLAY_GAME_META[gameType].label, "separate", qids)
        : await findOrStartSession(gameType, PLAY_GAME_META[gameType].label, "separate", qids);
      if (sessionId) router.push({ pathname: "/play-game-session", params: { sessionId } } as any);
    } finally {
      launchingRef.current = false;
      setLaunchingId(null);
    }
  }, [router, openSession, findActiveSession, startSession, findOrStartSession]);

  // Present-only status for the hero card, derived purely from the live session
  // doc (no new Firestore reads): results ready → resume to compare; you've
  // finished → waiting on your partner; otherwise → it's your turn.
  const statusFor = (s: GameSession): { text: string; color: string; icon: keyof typeof Ionicons.glyphMap } => {
    if (s.status === "ready_to_compare") return { text: "Ready to Resume", color: "#22C55E", icon: "sparkles" };
    if (!!myCode && s.completedBy.includes(myCode)) return { text: "Waiting on Partner", color: colors.mutedForeground, icon: "hourglass-outline" };
    return { text: "Your Turn", color: colors.primary, icon: "play" };
  };

  // Swipe-to-delete → confirm → soft-delete for BOTH partners (the pending
  // listener drops the card on both devices). On failure the card is untouched
  // (nothing was written), so it simply stays put and we surface an error.
  const confirmDelete = (s: GameSession) => {
    Alert.alert(
      "Delete this game?",
      "This unfinished game will be removed for both you and your partner.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete", style: "destructive",
          onPress: async () => {
            const ok = await deleteGameSession(s.id, s.gameType);
            if (!ok) Alert.alert("Couldn't delete", "Please check your connection and try again.");
          },
        },
      ],
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header — back on the left, Play History on the right. */}
      <View style={[S.navRow, { paddingTop: insets.top + 8, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={26} color={colors.foreground} />
        </Pressable>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Pressable
            onPress={() => router.push("/draw-together-gallery" as any)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Draw Together Gallery"
            style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border + "60" }}
          >
            <Ionicons name="images-outline" size={16} color={colors.foreground} />
            <Text style={{ fontSize: 13, fontWeight: "800", color: colors.foreground }}>Gallery</Text>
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

        {/* Continue Playing — the hero of this screen. One card per unfinished
            game: its own icon + title + current status. Tapping resumes the live
            session instantly (existing listener; no new system). Hidden entirely
            when there's nothing in progress. */}
        {pending.length > 0 && (
          <View style={{ paddingHorizontal: EDGE, marginBottom: 30, gap: 12 }}>
            <Text style={[S.rowsLabel, { color: colors.mutedForeground }]}>CONTINUE PLAYING</Text>
            {pending.map(s => {
              const meta   = PLAY_GAME_META[s.gameType];
              const accent = meta?.color ?? colors.primary;
              const st     = statusFor(s);
              return (
                <Swipeable
                  key={s.id}
                  overshootRight={false}
                  rightThreshold={40}
                  renderRightActions={() => (
                    <Pressable
                      onPress={() => confirmDelete(s)}
                      style={S.deleteAction}
                      accessibilityRole="button"
                      accessibilityLabel={`Delete ${s.title}`}
                    >
                      <Ionicons name="trash-outline" size={22} color="#fff" />
                      <Text style={S.deleteActionText}>Delete</Text>
                    </Pressable>
                  )}
                >
                  <Pressable
                    onPress={() => openSession(s.id)}
                    style={[S.heroCard, { backgroundColor: colors.card, borderColor: accent + "40" }]}
                    accessibilityRole="button"
                    accessibilityLabel={`Resume ${s.title}. ${st.text}.`}
                  >
                    <View style={[S.heroIcon, { backgroundColor: accent + "1F" }]}>
                      <Ionicons name={(meta?.icon ?? "game-controller-outline") as any} size={26} color={accent} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[S.heroTitle, { color: colors.foreground }]} numberOfLines={1}>{s.title}</Text>
                      <View style={S.heroStatusRow}>
                        <View style={[S.statusDot, { backgroundColor: st.color }]} />
                        <Text style={[S.heroStatus, { color: st.color }]}>{st.text}</Text>
                      </View>
                    </View>
                    <View style={[S.resumeChip, { backgroundColor: accent + "18" }]}>
                      <Ionicons name={st.icon} size={18} color={accent} />
                    </View>
                  </Pressable>
                </Swipeable>
              );
            })}
          </View>
        )}

        {/* Category rows */}
        {GAME_CATEGORIES.map(cat => (
          <CategorySection
            key={cat}
            category={cat}
            games={gamesByCategory(cat)}
            onSelect={openGame}
            edgePadding={EDGE}
            ready={artworkReady}
          />
        ))}
      </ScrollView>

      {/* Brief launching overlay while the session is looked up / created. */}
      {launchingId && (
        <View style={S.launchOverlay} pointerEvents="auto">
          <ActivityIndicator size="large" color="#fff" />
        </View>
      )}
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
  heroCard:      { flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 20, borderWidth: 1, padding: 16 },
  heroIcon:      { width: 56, height: 56, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  heroTitle:     { fontSize: 17, fontWeight: "800", letterSpacing: -0.3 },
  heroStatusRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 5 },
  statusDot:     { width: 8, height: 8, borderRadius: 4 },
  heroStatus:    { fontSize: 13.5, fontWeight: "700" },
  resumeChip:    { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  deleteAction:  { backgroundColor: "#EF4444", width: 84, borderRadius: 16, marginLeft: 8, alignItems: "center", justifyContent: "center", gap: 4 },
  deleteActionText: { color: "#fff", fontSize: 12, fontWeight: "800" },
  launchOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.35)", alignItems: "center", justifyContent: "center", zIndex: 50 },
});
