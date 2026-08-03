import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useGameSession, useGameSessionActions, PlayGameType } from "../context/GameSessionContext";
import { PLAY_GAME_META, RETIRED_GAME_TYPES } from "../lib/playTogetherGames";
import { MostLikelyToGameScreen } from "../components/MostLikelyToGameScreen";
import { TruthOrDareGameScreen } from "../components/TruthOrDareGameScreen";
import { FinishSentenceGame } from "../components/finishSentence/FinishSentenceGame";
import { RankItGame } from "../components/rankIt/RankItGame";
import { ReadyGate } from "../components/ReadyGate";
import { CaptionThisGameScreen } from "../components/CaptionThisGameScreen";
import { DrawTogetherGame } from "../components/drawTogether/DrawTogetherGame";
import { PhotoPromptGameScreen } from "../components/PhotoPromptGameScreen";
import { GameLoading } from "../components/play/GameLoading";
import { replacementTarget, isReplaced } from "../lib/gameSession/restartNav";
import { useGamePresence } from "../lib/gamePresence";
import { TicTacToeGameScreen } from "../components/TicTacToeGameScreen";
import { ConnectFourGameScreen } from "../components/ConnectFourGameScreen";
import { DotsAndBoxesGameScreen } from "../components/DotsAndBoxesGameScreen";
import { HangmanGameScreen } from "../components/HangmanGameScreen";

// Universal Play Together session screen — one route for all 5 instant
// conversation games. Opening this screen (from play-game-setup, from a
// "your turn" push, or from resuming a pending session) always drops
// straight into the game itself. There is no waiting room, no invitation
// to accept, and no partner-online requirement anywhere in this flow —
// each game component (RoundRevealGame for the 4 answer-comparison games,
// TruthOrDareGameScreen for the fifth) figures out on its own whether the
// current user still has questions left, is waiting on their partner, is
// mid-handoff, or can see results, purely from the live session doc.

export default function PlayGameSessionScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const router  = useRouter();
  const { colors } = useTheme();
  const { user, partner } = useUser();
  const { session, loading } = useGameSession(sessionId ?? null);
  const { startSession } = useGameSessionActions();

  const myCode = user?.inviteCode ?? "";
  const partnerName = partner?.name ?? "Partner";
  const hasPartner = !!partner;

  // Shared presence for EVERY game (one place): marks this player as viewing
  // this exact session so the server-side notification framework skips them.
  useGamePresence(session?.gameType ?? "", sessionId ?? null);

  // Start Over: when THIS session is discarded for a replacement (by EITHER
  // partner), move straight into the fresh session — for BOTH the initiator and
  // the partner. This is the ONE navigation authority (the restart handler no
  // longer navigates), and it's guarded so it fires exactly once per session:
  // that removes the double-navigation that trapped the initiator on a dead
  // "partner started a new game" screen.
  const hoppedFromRef = React.useRef<string | null>(null);
  const goToReplacement = React.useCallback(() => {
    const target = replacementTarget(session, sessionId ?? null, hoppedFromRef.current);
    if (!target) return;
    hoppedFromRef.current = sessionId ?? null;   // never hop away from this session twice
    router.replace({ pathname: "/play-game-session", params: { sessionId: target } } as any);
  }, [session?.abandoned, session?.replacedBy, sessionId, router]);

  React.useEffect(() => { goToReplacement(); }, [goToReplacement]);

  const handleClose = () => router.back();

  const handlePlayAgain = async (gameType: PlayGameType) => {
    router.replace({ pathname: "/play-game-setup", params: { gameType } } as any);
  };

  if (loading) {
    return (
      <View style={[S.root, { backgroundColor: colors.background, alignItems: "center", justifyContent: "center" }]}>
        <GameLoading label="Setting up your game…" />
      </View>
    );
  }

  // Session missing/deleted, the current user isn't a member (rules deny the
  // read → session stays null), OR the session is a RETIRED game type (an old
  // stored Would You Rather / This or That / Two Truths session). Friendly
  // recovery back to Games — never crash or render blank.
  if (!session || RETIRED_GAME_TYPES.includes(session.gameType)) {
    return (
      <View style={[S.root, { backgroundColor: colors.background, alignItems: "center", justifyContent: "center", padding: 28, gap: 14 }]}>
        <Ionicons name="game-controller-outline" size={44} color={colors.mutedForeground} />
        <Text style={{ fontSize: 17, fontWeight: "800", color: colors.foreground, textAlign: "center" }}>This game isn't available anymore.</Text>
        <Text style={{ fontSize: 14, fontWeight: "500", color: colors.mutedForeground, textAlign: "center", lineHeight: 20 }}>It may have ended or been removed. Start a new one from Play Together.</Text>
        <Pressable onPress={() => router.replace("/play-together" as any)} accessibilityRole="button" accessibilityLabel="Back to Play Together" style={{ marginTop: 6, paddingVertical: 12, paddingHorizontal: 24 }}>
          <Text style={{ fontSize: 15, fontWeight: "800", color: colors.primary ?? "#EC4899" }}>Back to Play Together</Text>
        </Pressable>
      </View>
    );
  }

  // This session was discarded for both of us. There are two cases, told apart by
  // `replacedBy`: a Start Over (a replacement exists → offer to hop into it) vs a
  // Delete (no replacement → the game was removed). Either way, don't leave the
  // other player stuck inside a terminal session.
  if (session.abandoned) {
    const replaced = isReplaced(session);
    // Replacement exists (Start Over) → the guarded effect above is already
    // navigating BOTH partners into the fresh session; show a neutral "starting"
    // state (never "your partner started" — the initiator must not be treated as
    // the non-initiating partner) with a manual Join as a reliable fallback if
    // the auto-hop is slow. No replacement (Delete) → just offer Back to Games.
    return (
      <View style={[S.root, { backgroundColor: colors.background, alignItems: "center", justifyContent: "center", padding: 28, gap: 14 }]}>
        {replaced
          ? <ActivityIndicator size="large" color={colors.primary ?? "#EC4899"} />
          : <Ionicons name="checkmark-done-outline" size={44} color={colors.primary ?? "#EC4899"} />}
        <Text style={{ fontSize: 18, fontWeight: "900", color: colors.foreground, textAlign: "center" }}>
          {replaced ? "Starting a fresh game…" : "This game was ended."}
        </Text>
        <Text style={{ fontSize: 14, fontWeight: "500", color: colors.mutedForeground, textAlign: "center", lineHeight: 20 }}>
          {replaced
            ? `Your new ${session.title} game is ready — dropping you both in now.`
            : `This ${session.title} game was removed. Head back to Play Together to start another.`}
        </Text>
        {replaced ? (
          <Pressable onPress={goToReplacement} accessibilityRole="button" accessibilityLabel="Join the new game" style={{ marginTop: 6 }}>
            <View style={{ paddingVertical: 13, paddingHorizontal: 28, borderRadius: 16, backgroundColor: colors.primary ?? "#EC4899" }}>
              <Text style={{ fontSize: 15, fontWeight: "800", color: "#fff" }}>Join New Game</Text>
            </View>
          </Pressable>
        ) : null}
        <Pressable onPress={() => router.replace("/play-together" as any)} accessibilityRole="button" accessibilityLabel="Back to Play Together" style={{ paddingVertical: 10, paddingHorizontal: 24 }}>
          <Text style={{ fontSize: 14, fontWeight: "700", color: colors.mutedForeground }}>Back to Games</Text>
        </Pressable>
      </View>
    );
  }

  const commonProps = {
    visible: true,
    session,
    myCode, myName: user?.name ?? "You", partnerName, hasPartner,
    onClose: handleClose,
  };

  // Synchronous games (both partners present at once) start behind the shared
  // two-player Ready gate: "I'm Ready" → waiting → 3·2·1 → the board/game unlocks
  // for both at once, so no one moves before the countdown finishes.
  const gated = (title: string, node: React.ReactNode) => (
    <ReadyGate session={session} myCode={myCode} partnerName={partnerName} title={title} onClose={handleClose}>
      {node}
    </ReadyGate>
  );

  const gameScreen = (() => {
    switch (session.gameType) {
      case "most_likely":
        return <MostLikelyToGameScreen {...commonProps} onPlayAgain={() => handlePlayAgain("most_likely")} />;
      case "truth_or_dare":
        return <TruthOrDareGameScreen {...commonProps} onPlayAgain={() => handlePlayAgain("truth_or_dare")} />;
      case "finish_sentence":
        return <FinishSentenceGame {...commonProps} onPlayAgain={() => handlePlayAgain("finish_sentence")} />;
      case "rank_it":
        return <RankItGame {...commonProps} onPlayAgain={() => handlePlayAgain("rank_it")} />;
      case "caption_this":
        return <CaptionThisGameScreen {...commonProps} onPlayAgain={() => handlePlayAgain("caption_this")} />;
      case "draw_together":
        return <DrawTogetherGame {...commonProps} onPlayAgain={() => handlePlayAgain("draw_together")} />;
      case "photo_prompt":
        return <PhotoPromptGameScreen {...commonProps} onPlayAgain={() => handlePlayAgain("photo_prompt")} />;
      case "tic_tac_toe":
        return gated("Tic Tac Toe", <TicTacToeGameScreen {...commonProps} onPlayAgain={() => handlePlayAgain("tic_tac_toe")} />);
      case "connect_four":
        return gated("Connect Four", <ConnectFourGameScreen {...commonProps} onPlayAgain={() => handlePlayAgain("connect_four")} />);
      case "dots_and_boxes":
        return gated("Dots & Boxes", <DotsAndBoxesGameScreen {...commonProps} onPlayAgain={() => handlePlayAgain("dots_and_boxes")} />);
      case "hangman":
        return gated("Hangman", <HangmanGameScreen {...commonProps} onPlayAgain={() => handlePlayAgain("hangman")} />);
      default:
        return null;
    }
  })();

  // Key the game by session id: when the session changes under this one route —
  // Start Over, Play Again, or a partner's restart — React remounts the game
  // fresh instead of reusing the old instance, so no stale round/draft/board
  // state can ever bleed into the new game.
  return <React.Fragment key={session.id}>{gameScreen}</React.Fragment>;
}

const S = StyleSheet.create({
  root: { flex: 1 },
});
