import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useGameSession, useGameSessionActions, PlayGameType } from "../context/GameSessionContext";
import { PLAY_GAME_META } from "../lib/playTogetherGames";
import { WouldYouRatherGameScreen } from "../components/WouldYouRatherGameScreen";
import { ThisOrThatGameScreen } from "../components/ThisOrThatGameScreen";
import { NeverHaveIEverGameScreen } from "../components/NeverHaveIEverGameScreen";
import { MostLikelyToGameScreen } from "../components/MostLikelyToGameScreen";
import { TruthOrDareGameScreen } from "../components/TruthOrDareGameScreen";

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

  const handleClose = () => router.back();

  const handlePlayAgain = async (gameType: PlayGameType) => {
    router.replace({ pathname: "/play-game-setup", params: { gameType } } as any);
  };

  if (loading || !session) {
    return (
      <View style={[S.root, { backgroundColor: colors.background, alignItems: "center", justifyContent: "center", gap: 14 }]}>
        <Ionicons name="hourglass-outline" size={32} color={colors.mutedForeground} />
        <Text style={{ fontSize: 14, fontWeight: "600", color: colors.mutedForeground }}>Loading...</Text>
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
    case "never_have_i_ever":
      return <NeverHaveIEverGameScreen {...commonProps} onPlayAgain={() => handlePlayAgain("never_have_i_ever")} />;
    case "most_likely":
      return <MostLikelyToGameScreen {...commonProps} onPlayAgain={() => handlePlayAgain("most_likely")} />;
    case "truth_or_dare":
      return <TruthOrDareGameScreen {...commonProps} onPlayAgain={() => handlePlayAgain("truth_or_dare")} />;
    default:
      return null;
  }
}

const S = StyleSheet.create({
  root: { flex: 1 },
});
