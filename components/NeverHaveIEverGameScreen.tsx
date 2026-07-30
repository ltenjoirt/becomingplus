import React from "react";
import { GameSession } from "../context/GameSessionContext";
import { RoundRevealGame } from "./RoundRevealGame";
import { NEVER_HAVE_I_EVER } from "../lib/playTogetherContent/neverHaveIEver";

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

export function NeverHaveIEverGameScreen({ session, ...rest }: Props) {
  return (
    <RoundRevealGame
      {...rest}
      session={session}
      title="Never Have I Ever"
      emoji="🙊"
      accentColor="#EC4899"
      accentColor2="#A855F7"
      rounds={NEVER_HAVE_I_EVER}
      unitLabel="Statement"
      autoAdvance
      resultsVariant="nhie"
      conversationStarters={[
        "Ask about one thing only one of you has done — how was it?",
        "Any “I have” answers that surprised you about each other?",
        "Pick a “never” you'd both like to try together someday.",
      ]}
    />
  );
}
