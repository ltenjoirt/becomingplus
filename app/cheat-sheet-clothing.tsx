import React from "react";
import CheatKeyValueScreen from "../components/CheatKeyValueScreen";
import { CHEAT_CATEGORY_META, CLOTHING_SUGGESTIONS } from "../constants/cheatSheet";

export default function CheatSheetClothingScreen() {
  return (
    <CheatKeyValueScreen
      category="clothing"
      accent={CHEAT_CATEGORY_META.clothing.color}
      headerEmoji={CHEAT_CATEGORY_META.clothing.emoji}
      headerTitle="Clothing & Sizes"
      subtitle="Your sizes, brands & the stores you love."
      suggestions={CLOTHING_SUGGESTIONS}
      fallbackEmoji="🧵"
      addSheetTitle="Add a Size or Detail"
      valuePlaceholder="e.g. Medium, 10.5, Nike…"
      valueMultiline
      valueLines={2}
      empty={{
        emoji: "👕",
        title: "Make gifting effortless",
        sub: "Add your sizes, favorite brands, and go-to stores so your partner can shop for you with ease.",
        cta: "Add a Detail",
      }}
    />
  );
}
