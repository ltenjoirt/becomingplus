import React from "react";
import { useUser } from "../context/UserContext";
import CheatKeyValueScreen from "../components/CheatKeyValueScreen";
import { CHEAT_CATEGORY_META, CLOTHING_SUGGESTIONS } from "../constants/cheatSheet";

export default function CheatSheetClothingScreen() {
  const { partner } = useUser();
  const firstName = partner?.name?.trim().split(/\s+/)[0];

  return (
    <CheatKeyValueScreen
      category="clothing"
      accent={CHEAT_CATEGORY_META.clothing.color}
      headerEmoji={CHEAT_CATEGORY_META.clothing.emoji}
      headerTitle="Clothing & Sizes"
      subtitle={firstName ? `Everything to shop for ${firstName} with ease.` : "Everything to shop with ease."}
      suggestions={CLOTHING_SUGGESTIONS}
      fallbackEmoji="🧵"
      addSheetTitle="Add a Size or Detail"
      valuePlaceholder="e.g. Medium, 10.5, Nike…"
      valueMultiline
      valueLines={2}
      empty={{
        emoji: "👕",
        title: "Make gifting effortless",
        sub: "Save their sizes, favorite brands, and go-to stores so you're always ready to surprise them.",
        cta: "Add a Detail",
      }}
    />
  );
}
