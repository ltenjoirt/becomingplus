import React from "react";
import { View, ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import type { GameCategory } from "../../constants/playGames";
import { GameSceneSvg, makeTones } from "./gameArt";

// ─────────────────────────────────────────────────────────────────────────────
// GameArtwork — premium per-game vector artwork for a card.
//
// An accent-tinted panel with a soft glow and the game's own code-drawn scene
// centered on top (see gameArt.tsx). The accent carries the category color (Us+
// pink / coral / purple only). Decorative: marked no-hide-descendants so screen
// readers skip it and read the card's title + description. Falls back to the
// Ionicons motif if no gameId/category is given. Used by GameCard, HistoryCard,
// and the Partner Quiz intro — one look, several sizes via iconSize.
// ─────────────────────────────────────────────────────────────────────────────

export function GameArtwork({
  icon, accent, gameId, category, radius = 20, iconSize = 44, style, darkMode,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  accent: string;
  gameId?: string;
  category?: GameCategory;
  radius?: number;
  iconSize?: number;
  style?: ViewStyle;
  darkMode?: boolean;
}) {
  const tones = makeTones(accent, darkMode);
  const sceneSize = Math.round(iconSize * 1.95);
  const hasScene = !!(gameId || category);

  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[{ borderRadius: radius, overflow: "hidden", backgroundColor: accent + (darkMode ? "22" : "12") }, style]}
    >
      <LinearGradient
        colors={[accent + (darkMode ? "3A" : "28"), accent + (darkMode ? "12" : "08")]}
        start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }}
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
      />
      {/* soft glow blobs */}
      <View pointerEvents="none" style={{ position: "absolute", top: -34, right: -24, width: 120, height: 120, borderRadius: 60, backgroundColor: accent + (darkMode ? "2E" : "24") }} />
      <View pointerEvents="none" style={{ position: "absolute", bottom: -34, left: -26, width: 104, height: 104, borderRadius: 52, backgroundColor: accent + (darkMode ? "1E" : "16") }} />
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        {hasScene
          ? <GameSceneSvg gameId={gameId} category={category} tones={tones} size={sceneSize} />
          : <Ionicons name={icon} size={iconSize} color={accent} />}
      </View>
    </View>
  );
}

export default GameArtwork;
