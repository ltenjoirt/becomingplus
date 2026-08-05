import React from "react";
import { useUser } from "../context/UserContext";
import CheatKeyValueScreen from "../components/CheatKeyValueScreen";
import { CHEAT_CATEGORY_META, FAVORITE_SUGGESTIONS } from "../constants/cheatSheet";

export default function CheatSheetFavoritesScreen() {
  const { partner } = useUser();
  const firstName = partner?.name?.trim().split(/\s+/)[0];

  return (
    <CheatKeyValueScreen
      category="favorites"
      accent={CHEAT_CATEGORY_META.favorites.color}
      headerEmoji={CHEAT_CATEGORY_META.favorites.emoji}
      headerTitle="Favorites"
      subtitle={firstName ? `The things ${firstName} loves.` : "The things they love."}
      suggestions={FAVORITE_SUGGESTIONS}
      fallbackEmoji="⭐"
      addSheetTitle="Add a Favorite"
      valuePlaceholder="Type it here…"
      valueMultiline={false}
      valueLines={1}
      empty={{
        emoji: "❤️",
        title: "No favorites yet",
        sub: "Save the little things — their coffee order, favorite flower, the movie they'll always rewatch.",
        cta: "Add a Favorite",
      }}
    />
  );
}
