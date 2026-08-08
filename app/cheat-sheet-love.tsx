import React from "react";
import CheatKeyValueScreen from "../components/CheatKeyValueScreen";
import { CHEAT_CATEGORY_META, LOVE_SUGGESTIONS } from "../constants/cheatSheet";

export default function CheatSheetLoveScreen() {
  return (
    <CheatKeyValueScreen
      category="love"
      accent={CHEAT_CATEGORY_META.love.color}
      headerEmoji={CHEAT_CATEGORY_META.love.emoji}
      headerTitle="Love & Connection"
      subtitle="What makes you feel loved."
      suggestions={LOVE_SUGGESTIONS}
      fallbackEmoji="💗"
      addSheetTitle="Add to Love & Connection"
      valuePlaceholder="Write what you want them to know…"
      valueMultiline
      valueLines={3}
      empty={{
        emoji: "💕",
        title: "Help them understand you",
        sub: "Share how you feel loved, what you're praying for, and the little things that make you smile.",
        cta: "Add Something",
      }}
    />
  );
}
