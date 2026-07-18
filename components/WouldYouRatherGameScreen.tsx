import React from "react";
import { GameSession } from "../context/GameSessionContext";
import { RoundRevealGame } from "./RoundRevealGame";
import { WOULD_YOU_RATHER } from "../lib/playTogetherContent/wouldYouRather";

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

export function WouldYouRatherGameScreen({ session, ...rest }: Props) {
  return (
    <RoundRevealGame
      {...rest}
      session={session}
      title="Would You Rather"
      emoji="🤔"
      accentColor="#6366F1"
      accentColor2="#22D3EE"
      rounds={WOULD_YOU_RATHER}
      promptPrefix="Would you rather..."
      unitLabel="Question"
    />
  );
}
