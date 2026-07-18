import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useGameSessionActions, GameMode, GameSession, PlayGameType } from "../context/GameSessionContext";
import { PLAY_GAME_META } from "../lib/playTogetherGames";
import { WOULD_YOU_RATHER } from "../lib/playTogetherContent/wouldYouRather";
import { THIS_OR_THAT } from "../lib/playTogetherContent/thisOrThat";
import { NEVER_HAVE_I_EVER } from "../lib/playTogetherContent/neverHaveIEver";
import { MOST_LIKELY_TO } from "../lib/playTogetherContent/mostLikelyTo";

// Instant, no-invitation game entry: Play Together → this screen → Answer
// Separately or Play Together on This Phone → first question immediately.
// No "waiting for partner to join" anywhere in this flow — the session
// itself is created only once a mode is actually chosen, and starts
// "in_progress" right away regardless of whether a partner is paired.

// The full, fixed, ordered ID list for each answer-comparison game's
// content bank — stored on the session at creation so both partners always
// answer the identical questions in the identical order, never
// regenerated when the second partner opens the game.
const QUESTION_ID_BANKS: Partial<Record<PlayGameType, string[]>> = {
  would_you_rather:  WOULD_YOU_RATHER.map(q => q.id),
  this_or_that:      THIS_OR_THAT.map(q => q.id),
  never_have_i_ever: NEVER_HAVE_I_EVER.map(q => q.id),
  most_likely:       MOST_LIKELY_TO.map(q => q.id),
};

export default function PlayGameSetupScreen() {
  const { gameType: gameTypeParam } = useLocalSearchParams<{ gameType: string }>();
  const gameType = gameTypeParam as PlayGameType;
  const router  = useRouter();
  const insets  = useSafeAreaInsets();
  const { colors } = useTheme();
  const { partner } = useUser();
  const { findActiveSession, startSession } = useGameSessionActions();

  const meta = PLAY_GAME_META[gameType];
  const hasPartner = !!partner;

  const [checking, setChecking] = useState(true);
  const [activeSession, setActiveSession] = useState<GameSession | null>(null);
  const [confirmNewOpen, setConfirmNewOpen] = useState(false);
  const [launching, setLaunching] = useState(false);

  useEffect(() => {
    let cancelled = false;
    findActiveSession(gameType).then(s => { if (!cancelled) { setActiveSession(s); setChecking(false); } });
    return () => { cancelled = true; };
  }, [gameType, findActiveSession]);

  const questionIds = useMemo(() => QUESTION_ID_BANKS[gameType] ?? [], [gameType]);

  const launch = async (mode: GameMode) => {
    if (launching) return;
    setLaunching(true);
    const id = await startSession(gameType, meta.label, mode, questionIds);
    setLaunching(false);
    if (id) router.replace({ pathname: "/play-game-session", params: { sessionId: id } } as any);
  };

  const resumeExisting = () => {
    if (!activeSession) return;
    router.replace({ pathname: "/play-game-session", params: { sessionId: activeSession.id } } as any);
  };

  const startNewConfirmed = () => {
    setConfirmNewOpen(false);
    setActiveSession(null);
    // Falls through to the normal mode-selection screen below.
  };

  if (checking) {
    return (
      <View style={[S.root, { backgroundColor: colors.background, alignItems: "center", justifyContent: "center" }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={16} style={S.navBtn}>
          <Ionicons name="close" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[S.navTitle, { color: colors.foreground }]} numberOfLines={1}>{meta.label}</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={S.body}>
        <Text style={{ fontSize: 64 }}>{meta.emoji}</Text>
        <Text style={[S.title, { color: colors.foreground }]}>{meta.label}</Text>
        <Text style={[S.desc, { color: colors.mutedForeground }]}>{meta.description}</Text>
        <Text style={[S.rounds, { color: meta.color }]}>{meta.total} question{meta.total === 1 ? "" : "s"}</Text>

        {activeSession ? (
          // Duplicate-session protection — an unfinished game already
          // exists for this couple + game type. Resuming it is the
          // default; starting fresh requires an explicit confirmation.
          <View style={{ width: "100%", gap: 12, marginTop: 28 }}>
            <Pressable style={S.optionCardWrap} onPress={resumeExisting}>
              <LinearGradient colors={[meta.color, meta.color + "CC"]} style={S.optionCard} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Text style={S.optionTitleLight}>Resume Game</Text>
                <Text style={S.optionDescLight}>Pick up where you left off.</Text>
              </LinearGradient>
            </Pressable>
            <Pressable style={[S.optionCard, { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border + "50" }]} onPress={() => setConfirmNewOpen(true)}>
              <Text style={[S.optionTitle, { color: colors.foreground }]}>Start New Game</Text>
              <Text style={[S.optionDesc, { color: colors.mutedForeground }]}>Your current progress on this game will be left behind.</Text>
            </Pressable>
          </View>
        ) : (
          <View style={{ width: "100%", gap: 12, marginTop: 28 }}>
            <Pressable style={S.optionCardWrap} onPress={() => launch("separate")} disabled={launching}>
              <LinearGradient colors={[meta.color, meta.color + "CC"]} style={S.optionCard} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Text style={S.optionTitleLight}>Answer Separately</Text>
                <Text style={S.optionDescLight}>Answer on your own. Your results stay hidden until you both finish.</Text>
              </LinearGradient>
            </Pressable>
            {hasPartner && (
              <Pressable
                style={[S.optionCard, { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border + "50" }]}
                onPress={() => launch("local")}
                disabled={launching}
              >
                <Text style={[S.optionTitle, { color: colors.foreground }]}>Play Together on This Phone</Text>
                <Text style={[S.optionDesc, { color: colors.mutedForeground }]}>Pass the phone back and forth and compare answers at the end.</Text>
              </Pressable>
            )}
          </View>
        )}
      </View>

      <Modal visible={confirmNewOpen} transparent animationType="fade" onRequestClose={() => setConfirmNewOpen(false)}>
        <View style={S.confirmOverlay}>
          <View style={[S.confirmCard, { backgroundColor: colors.background }]}>
            <Text style={[S.confirmTitle, { color: colors.foreground }]}>Start a new game?</Text>
            <Text style={[S.confirmBody, { color: colors.mutedForeground }]}>
              You have an unfinished {meta.label} game. Starting a new one won't delete it, but you'll lose your place in it.
            </Text>
            <View style={S.confirmBtns}>
              <Pressable style={S.confirmCancelBtn} onPress={() => setConfirmNewOpen(false)}>
                <Text style={{ fontSize: 14, fontWeight: "700", color: colors.mutedForeground }}>Cancel</Text>
              </Pressable>
              <Pressable style={[S.confirmNewBtn, { backgroundColor: meta.color }]} onPress={startNewConfirmed}>
                <Text style={{ fontSize: 14, fontWeight: "800", color: "#fff" }}>Start New Game</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const S = StyleSheet.create({
  root: { flex: 1 },
  nav: {
    flexDirection: "row", alignItems: "center", gap: 10,
    paddingHorizontal: 20, paddingBottom: 12,
  },
  navBtn:   { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navTitle: { flex: 1, fontSize: 16, fontWeight: "700", textAlign: "center", paddingHorizontal: 4 },

  body: { flex: 1, alignItems: "center", paddingHorizontal: 28, paddingTop: 12 },
  title: { fontSize: 24, fontWeight: "900", letterSpacing: -0.5, marginTop: 8, textAlign: "center" },
  desc:  { fontSize: 14, lineHeight: 20, textAlign: "center", marginTop: 8 },
  rounds: { fontSize: 13, fontWeight: "800", marginTop: 10 },

  optionCardWrap: { borderRadius: 20, overflow: "hidden" },
  optionCard: { borderRadius: 20, padding: 20, gap: 4 },
  optionTitle: { fontSize: 16, fontWeight: "800" },
  optionDesc:  { fontSize: 13, lineHeight: 18 },
  optionTitleLight: { fontSize: 16, fontWeight: "800", color: "#fff" },
  optionDescLight:  { fontSize: 13, lineHeight: 18, color: "rgba(255,255,255,0.85)" },

  confirmOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center", paddingHorizontal: 28 },
  confirmCard: { width: "100%", borderRadius: 22, padding: 24, gap: 10 },
  confirmTitle: { fontSize: 18, fontWeight: "800" },
  confirmBody:  { fontSize: 13, lineHeight: 19 },
  confirmBtns:  { flexDirection: "row", gap: 10, marginTop: 8 },
  confirmCancelBtn: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 13 },
  confirmNewBtn:    { flex: 1, alignItems: "center", justifyContent: "center", borderRadius: 14, paddingVertical: 13 },
});
