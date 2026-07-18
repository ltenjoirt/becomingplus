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
      accentColor="#F97316"
      accentColor2="#FACC15"
      rounds={THIS_OR_THAT}
      unitLabel="Round"
    />
  );
}
