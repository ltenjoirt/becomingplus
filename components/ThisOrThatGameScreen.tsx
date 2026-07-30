import React from "react";
import { GameSession } from "../context/GameSessionContext";
import { RoundRevealGame } from "./RoundRevealGame";
import { THIS_OR_THAT } from "../lib/playTogetherContent/thisOrThat";

interface Props {
  visible:     boolean;
  session:     GameSession | null;
  myCode:      string;
  myName:      string;
  partnerName: string;
  hasPartner:  boolean;
  onClose:     () => void;
  onPlayAgain?: () => void;
  onGameCompleted?: () => void;
}

export function ThisOrThatGameScreen({ session, ...rest }: Props) {
  return (
    <RoundRevealGame
      {...rest}
      session={session}
      title="This or That"
      emoji="⚡️"
      accentColor="#FF4FA3"
      accentColor2="#FF7AC0"
      rounds={THIS_OR_THAT}
      unitLabel="Prompt"
      autoAdvance
      resultsVariant="match"
      conversationStarters={[
        "For the ones you picked differently — which surprised you most?",
        "Pick a difference and take turns defending your choice.",
        "Any match make you smile? Tell each other why.",
      ]}
    />
  );
}
