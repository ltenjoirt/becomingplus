import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useGameSession, useGameSessionActions, PlayGameType } from "../context/GameSessionContext";
import { PLAY_GAME_META } from "../lib/playTogetherGames";
import { WouldYouRatherGameScreen } from "../components/WouldYouRatherGameScreen";
import { ThisOrThatGameScreen } from "../components/ThisOrThatGameScreen";
import { MostLikelyToGameScreen } from "../components/MostLikelyToGameScreen";
import { TruthOrDareGameScreen } from "../components/TruthOrDareGameScreen";
import { FinishTheSentenceGameScreen } from "../components/FinishTheSentenceGameScreen";
import { CaptionThisGameScreen } from "../components/CaptionThisGameScreen";
import { TwoTruthsGameScreen } from "../components/TwoTruthsGameScreen";
import { DrawTogetherGameScreen } from "../components/DrawTogetherGameScreen";
import { PhotoPromptGameScreen } from "../components/PhotoPromptGameScreen";
import { GameLoading } from "../components/play/GameLoading";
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

  // Session missing/deleted, or the current user isn't a member (rules deny the
  // read → session stays null). Friendly recovery back to Games — reached e.g.
  // by tapping an old notification whose session no longer exists.
  if (!session) {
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

  // The partner tapped "Start Over" — this session was discarded for both of us.
  // Don't leave the other player stuck inside it: tell them, and hop to the new
  // game in one tap. (The old session is terminal, so it never reopens.)
  if (session.abandoned) {
    return (
      <View style={[S.root, { backgroundColor: colors.background, alignItems: "center", justifyContent: "center", padding: 28, gap: 14 }]}>
        <Ionicons name="sparkles" size={44} color={colors.primary ?? "#EC4899"} />
        <Text style={{ fontSize: 18, fontWeight: "900", color: colors.foreground, textAlign: "center" }}>Your partner started a new game.</Text>
        <Text style={{ fontSize: 14, fontWeight: "500", color: colors.mutedForeground, textAlign: "center", lineHeight: 20 }}>This {session.title} game has ended. Jump into the fresh one together.</Text>
        {session.replacedBy ? (
          <Pressable onPress={() => router.replace({ pathname: "/play-game-session", params: { sessionId: session.replacedBy } } as any)} accessibilityRole="button" accessibilityLabel="Join the new game" style={{ marginTop: 6 }}>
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

  switch (session.gameType) {
    case "would_you_rather":
      return <WouldYouRatherGameScreen {...commonProps} onPlayAgain={() => handlePlayAgain("would_you_rather")} />;
    case "this_or_that":
      return <ThisOrThatGameScreen {...commonProps} onPlayAgain={() => handlePlayAgain("this_or_that")} />;
    case "most_likely":
      return <MostLikelyToGameScreen {...commonProps} onPlayAgain={() => handlePlayAgain("most_likely")} />;
    case "truth_or_dare":
      return <TruthOrDareGameScreen {...commonProps} onPlayAgain={() => handlePlayAgain("truth_or_dare")} />;
    case "finish_sentence":
      return <FinishTheSentenceGameScreen {...commonProps} onPlayAgain={() => handlePlayAgain("finish_sentence")} />;
    case "caption_this":
      return <CaptionThisGameScreen {...commonProps} onPlayAgain={() => handlePlayAgain("caption_this")} />;
    case "two_truths_a_lie":
      return <TwoTruthsGameScreen {...commonProps} onPlayAgain={() => handlePlayAgain("two_truths_a_lie")} />;
    case "draw_together":
      return <DrawTogetherGameScreen {...commonProps} onPlayAgain={() => handlePlayAgain("draw_together")} />;
    case "photo_prompt":
      return <PhotoPromptGameScreen {...commonProps} onPlayAgain={() => handlePlayAgain("photo_prompt")} />;
    case "tic_tac_toe":
      return <TicTacToeGameScreen {...commonProps} onPlayAgain={() => handlePlayAgain("tic_tac_toe")} />;
    case "connect_four":
      return <ConnectFourGameScreen {...commonProps} onPlayAgain={() => handlePlayAgain("connect_four")} />;
    case "dots_and_boxes":
      return <DotsAndBoxesGameScreen {...commonProps} onPlayAgain={() => handlePlayAgain("dots_and_boxes")} />;
    case "hangman":
      return <HangmanGameScreen {...commonProps} onPlayAgain={() => handlePlayAgain("hangman")} />;
    default:
      return null;
  }
}

const S = StyleSheet.create({
  root: { flex: 1 },
});
