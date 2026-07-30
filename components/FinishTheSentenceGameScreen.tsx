import React from "react";
import { GameSession } from "../context/GameSessionContext";
import { FreeTextRevealGame } from "./FreeTextRevealGame";
import { FINISH_THE_SENTENCE } from "../lib/playTogetherContent/finishTheSentence";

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

export function FinishTheSentenceGameScreen({ session, ...rest }: Props) {
  return (
    <FreeTextRevealGame
      {...rest}
      session={session}
      title="Finish the Sentence"
      emoji="✍️"
      accentColor="#FF4FA3"
      accentColor2="#FF7AC0"
      prompts={FINISH_THE_SENTENCE}
      placeholder="Finish the sentence…"
      unitLabel="Prompt"
      charLimit={200}
      reactions={[
        { id: "smile", label: "Made me smile", icon: "happy-outline" },
        { id: "love",  label: "I love this",   icon: "heart-outline" },
        { id: "talk",  label: "Let's talk",    icon: "chatbubble-outline" },
      ]}
      conversationStarters={[
        "Read each other's answers out loud — which one surprised you most?",
        "Pick your favorite thing your partner wrote and tell them why.",
        "Was there a prompt you both saw completely differently?",
      ]}
    />
  );
}
