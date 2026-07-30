import React from "react";
import { ScrollView, Text, View, StyleSheet } from "react-native";
import { useTheme } from "../../context/ThemeContext";
import type { Game, GameCategory } from "../../constants/playGames";
import { CATEGORY_SUBTITLE } from "../../constants/playGames";
import { GameCard } from "./GameCard";

// ─────────────────────────────────────────────────────────────────────────────
// CategorySection — a section header (category + subtitle) above one horizontal
// row of GameCards. Scrolls naturally; each card fades/staggers in via GameCard.
// ─────────────────────────────────────────────────────────────────────────────

export function CategorySection({
  category, games, onSelect, edgePadding = 20,
}: {
  category: GameCategory;
  games: Game[];
  onSelect: (game: Game) => void;
  edgePadding?: number;
}) {
  const { colors } = useTheme();
  if (games.length === 0) return null;

  return (
    <View style={S.section}>
      <View style={[S.header, { paddingHorizontal: edgePadding }]}>
        <Text style={[S.title, { color: colors.foreground }]}>{category}</Text>
        <Text style={[S.subtitle, { color: colors.mutedForeground }]}>{CATEGORY_SUBTITLE[category]}</Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        contentContainerStyle={{ paddingHorizontal: edgePadding, gap: 14 }}
      >
        {games.map((game, i) => (
          <GameCard key={game.id} game={game} index={i} onPress={() => onSelect(game)} />
        ))}
      </ScrollView>
    </View>
  );
}

const S = StyleSheet.create({
  section: {
    marginBottom: 28,
  },
  header: {
    marginBottom: 12,
  },
  title: {
    fontSize: 19,
    fontWeight: "800",
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 12.5,
    fontWeight: "500",
    marginTop: 2,
  },
});

export default CategorySection;
