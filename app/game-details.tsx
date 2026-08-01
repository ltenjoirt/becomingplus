import React, { useEffect, useRef, useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet, Animated, ActivityIndicator, Modal } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { getGameById } from "../constants/playGames";
import { GameArtwork } from "../components/play/GameArtwork";
import { useGameSessionActions, GameSession } from "../context/GameSessionContext";
import { useUser } from "../context/UserContext";
import { CATALOG_GAME_TYPE, PLAY_GAME_META, buildSessionQuestionIds } from "../lib/playTogetherGames";
import { deleteDraft } from "../lib/drawTogetherDraft";
import { deletePhotoDraft } from "../lib/photoPromptDraft";

// ─────────────────────────────────────────────────────────────────────────────
// Game details — Phase 1 placeholder. Large artwork, title, description, the
// meta chips (time / players / difficulty), and Play + Rules buttons. No game
// logic yet: Play (and Rules) surface a gentle "Coming in Phase 2" note.
// ─────────────────────────────────────────────────────────────────────────────

const triggerHaptic = () => {
  try { const H = require("expo-haptics"); H.impactAsync(H.ImpactFeedbackStyle.Light).catch(() => {}); } catch {}
};

export default function GameDetailsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, darkMode } = useTheme();
  const { gameId } = useLocalSearchParams<{ gameId?: string }>();
  const game = getGameById(gameId);
  const { findActiveSession, startSession, abandonSession } = useGameSessionActions();
  const { user } = useUser();
  const [launching, setLaunching] = useState(false);
  const [activeSession, setActiveSession] = useState<GameSession | null>(null);
  const [resumeOpen, setResumeOpen] = useState(false);
  const [confirmStartOver, setConfirmStartOver] = useState(false);
  const gameType = game ? CATALOG_GAME_TYPE[game.id] : undefined;

  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(14)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 380, useNativeDriver: true }),
      Animated.timing(rise, { toValue: 0, duration: 420, useNativeDriver: true }),
    ]).start();
  }, []);

  // "Coming in Phase 2" note
  const [note, setNote] = useState<string | null>(null);
  const noteOp = useRef(new Animated.Value(0)).current;
  const showNote = (msg: string) => {
    triggerHaptic();
    setNote(msg);
    Animated.sequence([
      Animated.timing(noteOp, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.delay(2200),
      Animated.timing(noteOp, { toValue: 0, duration: 260, useNativeDriver: true }),
    ]).start(() => setNote(null));
  };

  // Start a brand-new asynchronous ("separate") session with a fresh capped set
  // of prompts and drop straight in — no countdown, no waiting room, no setup.
  const launchNew = async () => {
    if (!gameType) return;
    setLaunching(true);
    try {
      const sessionId = await startSession(gameType, PLAY_GAME_META[gameType].label, "separate", buildSessionQuestionIds(gameType));
      if (sessionId) router.push({ pathname: "/play-game-session", params: { sessionId } } as any);
    } finally {
      setLaunching(false);
    }
  };

  // Play: if the couple already has an unfinished session for this game, offer
  // Continue Game / Start Over (both partners join the SAME active session —
  // findActiveSession is the duplicate-session guard). Otherwise begin instantly.
  const onPlay = async () => {
    if (!game || launching) return;
    // Sketch & Guess has its OWN navigation + match model (not the shared
    // gameSessions flow), so it routes to its dedicated screen.
    if (game.id === "sketch-and-guess") { router.push("/sketch-guess" as any); return; }
    // How Well Do You Know Your Partner? — its OWN module + match model
    // (partnerQuizMatches), not the shared gameSessions flow.
    if (game.id === "know-your-partner") { router.push("/partner-quiz" as any); return; }
    if (!gameType) { showNote("Coming soon"); return; }
    setLaunching(true);
    let existing: GameSession | null = null;
    try { existing = await findActiveSession(gameType); }
    finally { setLaunching(false); }
    if (existing) { setActiveSession(existing); setResumeOpen(true); }
    else { await launchNew(); }
  };

  const continueGame = () => {
    setResumeOpen(false);
    if (activeSession) router.push({ pathname: "/play-game-session", params: { sessionId: activeSession.id } } as any);
  };
  const doStartOver = async () => {
    setConfirmStartOver(false);
    setResumeOpen(false);
    // Remove the OLD session's local draft on confirmed Start Over, so it can
    // never resurface in the new session: Draw Together strokes (3C) or the
    // Photo Prompt durable image + metadata (4C).
    if (activeSession && user?.inviteCode) {
      if (gameType === "draw_together") await deleteDraft(user.inviteCode, activeSession.id).catch(() => {});
      if (gameType === "photo_prompt")  await deletePhotoDraft(user.inviteCode, activeSession.id).catch(() => {});
    }
    if (!gameType) return;
    setLaunching(true);
    try {
      // Create the fresh session FIRST, then discard the old one for BOTH players
      // (marking it terminal + pointing it at the replacement). This guarantees
      // the old game can never block or be reopened, and the partner still inside
      // it is bounced straight to the new game.
      const newId = await startSession(gameType, PLAY_GAME_META[gameType].label, "separate", buildSessionQuestionIds(gameType));
      if (activeSession) await abandonSession(activeSession.id, newId ?? null);
      if (newId) router.push({ pathname: "/play-game-session", params: { sessionId: newId } } as any);
    } finally {
      setLaunching(false);
    }
  };

  if (!game) {
    return (
      <View style={[S.screen, { backgroundColor: colors.background, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 }]}>
        <Ionicons name="game-controller-outline" size={40} color={colors.mutedForeground} />
        <Text style={{ fontSize: 16, fontWeight: "700", color: colors.foreground }}>Game not found</Text>
        <Pressable onPress={() => router.back()}><Text style={{ fontSize: 14, fontWeight: "700", color: colors.primary }}>Go Back</Text></Pressable>
      </View>
    );
  }

  const meta: { icon: keyof typeof Ionicons.glyphMap; label: string }[] = [
    { icon: "time-outline",   label: game.time },
    { icon: "people-outline", label: game.players },
    { icon: "podium-outline", label: game.difficulty },
  ];

  return (
    <View style={[S.screen, { backgroundColor: colors.background }]}>
      {/* Floating back button over the artwork */}
      <View style={[S.navRow, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={[S.navBtn, { backgroundColor: darkMode ? "rgba(0,0,0,0.28)" : "rgba(255,255,255,0.5)" }]} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={24} color={darkMode ? "#fff" : colors.foreground} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}>
        {/* Large artwork */}
        <GameArtwork icon={game.icon} accent={game.accent} gameId={game.id} category={game.category} radius={0} iconSize={96} darkMode={darkMode} style={{ height: 300 } as any} />

        <Animated.View style={{ opacity: fade, transform: [{ translateY: rise }], paddingHorizontal: 22, paddingTop: 22 }}>
          <View style={[S.catChip, { backgroundColor: game.accent + (darkMode ? "24" : "18"), borderColor: game.accent + "33" }]}>
            <Text style={[S.catChipText, { color: game.accent }]}>{game.category.toUpperCase()}</Text>
          </View>
          <Text style={[S.title, { color: colors.foreground }]}>{game.title}</Text>
          <Text style={[S.desc, { color: colors.mutedForeground }]}>{game.description}</Text>

          {/* Meta chips */}
          <View style={S.metaRow}>
            {meta.map(m => (
              <View key={m.label} style={[S.metaChip, { backgroundColor: colors.card, borderColor: colors.border + (darkMode ? "60" : "70") }]}>
                <Ionicons name={m.icon} size={15} color={game.accent} />
                <Text style={[S.metaText, { color: colors.foreground }]}>{m.label}</Text>
              </View>
            ))}
          </View>
        </Animated.View>
      </ScrollView>

      {/* Bottom action bar */}
      <View style={[S.actionBar, { paddingBottom: insets.bottom + 14, backgroundColor: colors.background, borderTopColor: colors.border + "50" }]}>
        {note && (
          <Animated.View style={[S.note, { opacity: noteOp, backgroundColor: game.accent + (darkMode ? "24" : "16"), borderColor: game.accent + "33" }]}>
            <Ionicons name="sparkles-outline" size={14} color={game.accent} />
            <Text style={[S.noteText, { color: game.accent }]}>{note}</Text>
          </Animated.View>
        )}
        <View style={S.actionRow}>
          <Pressable
            onPress={onPlay}
            disabled={launching}
            style={S.playBtn}
            accessibilityRole="button"
            accessibilityLabel={`Play ${game.title}`}
          >
            <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.playInner}>
              {launching ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="play" size={18} color="#fff" />
                  <Text style={S.playText}>Play</Text>
                </>
              )}
            </LinearGradient>
          </Pressable>
          <Pressable
            onPress={() => showNote("Rules coming in Phase 2")}
            style={[S.rulesBtn, { borderColor: colors.border + (darkMode ? "80" : "90") }]}
            accessibilityRole="button"
            accessibilityLabel="Rules"
          >
            <Ionicons name="book-outline" size={17} color={colors.foreground} />
            <Text style={[S.rulesText, { color: colors.foreground }]}>Rules</Text>
          </Pressable>
        </View>
      </View>

      {/* Continue / Start Over — shown only when an unfinished session exists. */}
      <Modal visible={resumeOpen} transparent animationType="fade" onRequestClose={() => setResumeOpen(false)}>
        <View style={S.resumeOverlay}>
          <View style={[S.resumeCard, { backgroundColor: colors.card }]}>
            <Text style={[S.resumeTitle, { color: colors.foreground }]}>Continue your game?</Text>
            <Text style={[S.resumeSub, { color: colors.mutedForeground }]}>
              You have an unfinished {game.title} game. Pick up where you left off, or start over with new prompts.
            </Text>
            <Pressable style={S.resumePrimary} onPress={continueGame}>
              <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.resumePrimaryInner}>
                <Text style={S.resumePrimaryText}>Continue Game</Text>
              </LinearGradient>
            </Pressable>
            <Pressable style={[S.resumeSecondary, { borderColor: colors.border + "80" }]} onPress={() => setConfirmStartOver(true)}>
              <Text style={[S.resumeSecondaryText, { color: colors.foreground }]}>Start Over</Text>
            </Pressable>
            <Pressable style={{ alignSelf: "center", paddingVertical: 8, marginTop: 2 }} onPress={() => setResumeOpen(false)}>
              <Text style={{ fontSize: 14, fontWeight: "600", color: colors.mutedForeground }}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal visible={confirmStartOver} transparent animationType="fade" onRequestClose={() => setConfirmStartOver(false)}>
        <View style={S.resumeOverlay}>
          <View style={[S.resumeCard, { backgroundColor: colors.card }]}>
            <Text style={[S.resumeTitle, { color: colors.foreground }]}>Start a new game?</Text>
            <Text style={[S.resumeSub, { color: colors.mutedForeground }]}>
              This will permanently end the current {game.title} game for both players and cannot be undone.
            </Text>
            <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
              <Pressable style={[S.resumeSecondary, { flex: 1, borderColor: colors.border + "80" }]} onPress={() => setConfirmStartOver(false)}>
                <Text style={[S.resumeSecondaryText, { color: colors.foreground }]}>Keep Current Game</Text>
              </Pressable>
              <Pressable style={[S.resumePrimary, { flex: 1 }]} onPress={doStartOver}>
                <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.resumePrimaryInner}>
                  <Text style={S.resumePrimaryText}>Start New Game</Text>
                </LinearGradient>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const S = StyleSheet.create({
  screen: { flex: 1 },
  resumeOverlay:  { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center", paddingHorizontal: 28 },
  resumeCard:     { width: "100%", borderRadius: 24, padding: 22, gap: 12 },
  resumeTitle:    { fontSize: 19, fontWeight: "800" },
  resumeSub:      { fontSize: 14, lineHeight: 20 },
  resumePrimary:  { borderRadius: 16, overflow: "hidden" },
  resumePrimaryInner: { paddingVertical: 15, alignItems: "center" },
  resumePrimaryText:  { fontSize: 15, fontWeight: "800", color: "#fff" },
  resumeSecondary:    { borderRadius: 16, borderWidth: 1.5, paddingVertical: 14, alignItems: "center" },
  resumeSecondaryText: { fontSize: 15, fontWeight: "800" },
  navRow: {
    position: "absolute", top: 0, left: 0, right: 0, zIndex: 10,
    paddingHorizontal: 12, paddingBottom: 4,
  },
  navBtn: {
    width: 40, height: 40, borderRadius: 20,
    alignItems: "center", justifyContent: "center",
  },
  catChip: {
    alignSelf: "flex-start",
    paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 10, borderWidth: 1,
    marginBottom: 12,
  },
  catChipText: {
    fontSize: 10, fontWeight: "800", letterSpacing: 0.8,
  },
  title: {
    fontSize: 30, fontWeight: "900", letterSpacing: -0.6,
  },
  desc: {
    fontSize: 15.5, fontWeight: "500", lineHeight: 23, marginTop: 8,
  },
  metaRow: {
    flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 20,
  },
  metaChip: {
    flexDirection: "row", alignItems: "center", gap: 7,
    paddingHorizontal: 13, paddingVertical: 10,
    borderRadius: 14, borderWidth: 1,
  },
  metaText: {
    fontSize: 13, fontWeight: "700",
  },
  actionBar: {
    position: "absolute", left: 0, right: 0, bottom: 0,
    paddingHorizontal: 20, paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  note: {
    flexDirection: "row", alignItems: "center", gap: 7,
    alignSelf: "center",
    paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: 20, borderWidth: 1,
  },
  noteText: {
    fontSize: 13, fontWeight: "800",
  },
  actionRow: {
    flexDirection: "row", gap: 12,
  },
  playBtn: {
    flex: 1, borderRadius: 18, overflow: "hidden",
  },
  playInner: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, paddingVertical: 17,
  },
  playText: {
    fontSize: 17, fontWeight: "800", color: "#fff",
  },
  rulesBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, paddingHorizontal: 22, paddingVertical: 17,
    borderRadius: 18, borderWidth: 1.5,
  },
  rulesText: {
    fontSize: 15, fontWeight: "800",
  },
});
