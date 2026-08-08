import React from "react";
import CheatKeyValueScreen from "../components/CheatKeyValueScreen";
import { CHEAT_CATEGORY_META, FAVORITE_SUGGESTIONS } from "../constants/cheatSheet";

export default function CheatSheetFavoritesScreen() {
  return (
    <CheatKeyValueScreen
      category="favorites"
      accent={CHEAT_CATEGORY_META.favorites.color}
      headerEmoji={CHEAT_CATEGORY_META.favorites.emoji}
      headerTitle="Favorites"
      subtitle="The things you love."
      suggestions={FAVORITE_SUGGESTIONS}
      fallbackEmoji="⭐"
      addSheetTitle="Add a Favorite"
      valuePlaceholder="Type it here…"
      valueMultiline={false}
      valueLines={1}
      empty={{
        emoji: "❤️",
        title: "No favorites yet",
        sub: "Add the little things — your coffee order, favorite flower, the movie you'll always rewatch.",
        cta: "Add a Favorite",
      }}
    />
  );
}
