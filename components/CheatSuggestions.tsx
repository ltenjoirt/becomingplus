import React from "react";
import { View } from "react-native";
import { useCheatSheet } from "../context/CheatSheetContext";
import { CheatSuggestionCard } from "./CheatSuggestionCard";
import { CheatCategory } from "../constants/cheatSheet";

// ── Drop-in Smart Suggestions list (Phase 8) ───────────────────────────────────
// Reads pending suggestions from the store and renders a card for each, wired to
// accept/dismiss. A future surface (the Cheat Sheet home, a category screen, or a
// prompt after a check-in) can mount this anywhere. Nothing mounts it yet — the
// architecture is ready but intentionally not connected.
//
//   <CheatSuggestions />                       // all pending
//   <CheatSuggestions limit={1} />             // just the newest
//   <CheatSuggestions category="favorites" />  // scoped to one category

export function CheatSuggestions({
  limit, category, gap = 12,
}: {
  limit?: number;
  category?: CheatCategory;
  gap?: number;
}) {
  const { suggestions, acceptSuggestion, dismissSuggestion } = useCheatSheet();

  let list = category ? suggestions.filter(s => s.category === category) : suggestions;
  if (limit != null) list = list.slice(0, limit);
  if (list.length === 0) return null;

  return (
    <View style={{ gap }}>
      {list.map(s => (
        <CheatSuggestionCard
          key={s.id}
          suggestion={s}
          onAccept={() => acceptSuggestion(s.id)}
          onDismiss={() => dismissSuggestion(s.id)}
        />
      ))}
    </View>
  );
}
