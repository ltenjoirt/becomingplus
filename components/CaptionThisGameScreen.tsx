import React from "react";
import { GameSession } from "../context/GameSessionContext";
import { FreeTextRevealGame } from "./FreeTextRevealGame";
import { CAPTION_THIS } from "../lib/playTogetherContent/captionThis";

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

export function CaptionThisGameScreen({ session, ...rest }: Props) {
  return (
    <FreeTextRevealGame
      {...rest}
      session={session}
      title="Caption This"
      emoji="💬"
      accentColor="#8B5CF6"
      accentColor2="#B98BF8"
      prompts={CAPTION_THIS}
      placeholder="Write your funniest caption…"
      unitLabel="Round"
      charLimit={120}
      reactions={[
        { id: "funniest",   label: "Funniest",      icon: "happy-outline" },
        { id: "creative",   label: "Most creative", icon: "color-palette-outline" },
        { id: "unexpected", label: "Unexpected",    icon: "flash-outline" },
      ]}
      conversationStarters={[
        "Read your captions back to back — whose made you laugh harder?",
        "Give a reaction to your favorite caption for each round.",
        "Pick the funniest one and turn it into your inside joke.",
      ]}
    />
  );
}
