import React, { useMemo } from "react";
import { GameSession } from "../context/GameSessionContext";
import { RoundRevealGame } from "./RoundRevealGame";
import { MOST_LIKELY_TO, PARTNER_PLACEHOLDER } from "../lib/playTogetherContent/mostLikelyTo";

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

export function MostLikelyToGameScreen({ session, partnerName, ...rest }: Props) {
  // Content bank labels the "other person" side generically — swap in the
  // real partner name here since the static bank can't know it ahead of time.
  const rounds = useMemo(() => MOST_LIKELY_TO.map(r => ({
    ...r,
    right: { ...r.right, label: r.right.label === PARTNER_PLACEHOLDER ? partnerName : r.right.label },
  })), [partnerName]);

  return (
    <RoundRevealGame
      {...rest}
      partnerName={partnerName}
      session={session}
      title="Most Likely To..."
      emoji="🏆"
      accentColor="#22C55E"
      accentColor2="#0EA5E9"
      rounds={rounds}
      unitLabel="Question"
      allowBoth
    />
  );
}
