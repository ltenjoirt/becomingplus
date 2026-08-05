import React from "react";
import { useUser } from "../context/UserContext";
import CheatKeyValueScreen from "../components/CheatKeyValueScreen";
import { CHEAT_CATEGORY_META, LOVE_SUGGESTIONS } from "../constants/cheatSheet";

export default function CheatSheetLoveScreen() {
  const { partner } = useUser();
  const firstName = partner?.name?.trim().split(/\s+/)[0];

  return (
    <CheatKeyValueScreen
      category="love"
      accent={CHEAT_CATEGORY_META.love.color}
      headerEmoji={CHEAT_CATEGORY_META.love.emoji}
      headerTitle="Love & Connection"
      subtitle={firstName ? `What makes ${firstName} feel loved.` : "What makes them feel loved."}
      suggestions={LOVE_SUGGESTIONS}
      fallbackEmoji="💗"
      addSheetTitle="Add to Love & Connection"
      valuePlaceholder="Write what you want to remember…"
      valueMultiline
      valueLines={3}
      empty={{
        emoji: "💕",
        title: "Understand them deeply",
        sub: "Capture how they feel loved, what they're praying for, and the little things that make them smile.",
        cta: "Add Something",
      }}
    />
  );
}
