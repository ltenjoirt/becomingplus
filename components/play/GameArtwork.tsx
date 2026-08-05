import React from "react";
import { View, StyleSheet, ViewStyle } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import type { GameCategory } from "../../constants/playGames";
import { GameSceneSvg, makeTones } from "./gameArt";

// Darken a hex accent toward black by `factor` (0 = black, 1 = unchanged). Used
// to build each category's deep, premium gradient FROM its own accent — so the
// palette stays per-category automatically (pink → deep magenta/burgundy, coral
// → rich red/burgundy, purple → deep purple) with no hardcoded color tables.
function darken(hex: string, factor: number): string {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map(c => c + c).join("") : h;
  const n = parseInt(full, 16);
  const r = Math.round(((n >> 16) & 255) * factor);
  const g = Math.round(((n >> 8) & 255) * factor);
  const b = Math.round((n & 255) * factor);
  return `rgb(${r}, ${g}, ${b})`;
}

// Per-game hero illustrations. A game listed here uses its own artwork (an
// Image) instead of the code-drawn scene. The source is a single high-resolution
// PNG — displayed far below its native size, so it stays crisp on Retina without
// needing @2x/@3x variants. Add a game by dropping its PNG in assets/play/ and
// mapping it here.
// Active entries render a game's own 3D artwork (assets/play/<gameId>.png).
// Games NOT listed fall back to the code-drawn scene, so no card ever goes blank.
//
// To give another card real artwork — the same flow used for Rank It &
// Finish the Sentence:
//   1. Save a TRANSPARENT PNG to assets/play/<gameId>.png (subject cropped
//      tight, roughly the card's landscape-ish aspect, high-res for Retina).
//   2. Uncomment that game's line below.
// That's the only change — the sizing, contain-fit, soft shadow, gradient
// panel, and vignette are already handled for every entry.
export const GAME_HERO_IMAGES: Partial<Record<string, number>> = {
  // ── Conversation ──
  "rank-it":             require("../../assets/play/rank-it.png"),
  "finish-sentence":     require("../../assets/play/finish-sentence.png"),
  "know-your-partner":   require("../../assets/play/know-your-partner.png"),

  // ── Competition ──
  "tic-tac-toe":         require("../../assets/play/tic-tac-toe.png"),
  "connect-four":        require("../../assets/play/connect-four.png"),
  "dots-and-boxes":      require("../../assets/play/dots-and-boxes.png"),
  "hangman":             require("../../assets/play/hangman.png"),
  // "rock-paper-scissors": require("../../assets/play/rock-paper-scissors.png"),

  // ── Creative ──
  "draw-together":       require("../../assets/play/draw-together.png"),
  "sketch-and-guess":    require("../../assets/play/sketch-and-guess.png"),
  "photo-prompt":        require("../../assets/play/photo-prompt.png"),
};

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

function GameArtworkBase({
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
  const heroImage = gameId ? GAME_HERO_IMAGES[gameId] : undefined;
  const hasScene = !!(gameId || category);

  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[{ borderRadius: radius, overflow: "hidden", backgroundColor: darken(accent, 0.3) }, style]}
    >
      {/* Clean deep gradient — a subtle top→bottom transition in the category's
          own palette. Replaces the old decorative glow circles. */}
      <LinearGradient
        colors={[darken(accent, 0.6), darken(accent, 0.42), darken(accent, 0.3)]}
        locations={[0, 0.55, 1]}
        start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {/* Subtle vignette (darker edges) for depth — two soft edge gradients
          instead of decorative shapes. Vertical darkens top+bottom, horizontal
          darkens left+right; together they frame the artwork gently. */}
      <LinearGradient
        pointerEvents="none"
        colors={["rgba(0,0,0,0.22)", "rgba(0,0,0,0)", "rgba(0,0,0,0)", "rgba(0,0,0,0.26)"]}
        locations={[0, 0.28, 0.72, 1]}
        start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        pointerEvents="none"
        colors={["rgba(0,0,0,0.16)", "rgba(0,0,0,0)", "rgba(0,0,0,0)", "rgba(0,0,0,0.16)"]}
        locations={[0, 0.24, 0.76, 1]}
        start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        {heroImage
          // Custom hero artwork: fills ~76% of the panel (aspect preserved via
          // `contain`, so the podium + floating cards are never cropped), with a
          // soft grounding shadow. On iOS the shadow follows the PNG's alpha; on
          // Android elevation gives a soft drop beneath it.
          ? <View
              style={{
                width: "88%", height: "76%",
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 7 },
                shadowOpacity: darkMode ? 0.4 : 0.22,
                shadowRadius: 9,
                elevation: 6,
              }}
            >
              <Image
                source={heroImage}
                contentFit="contain"
                cachePolicy="memory-disk"
                transition={0}
                style={{ width: "100%", height: "100%" }}
              />
            </View>
          : hasScene
            ? <GameSceneSvg gameId={gameId} category={category} tones={tones} size={sceneSize} />
            : <Ionicons name={icon} size={iconSize} color={accent} />}
      </View>
    </View>
  );
}

// Memoized: its props are stable primitives from the (constant) game data, so a
// parent re-render never re-runs the gradients / image decode.
export const GameArtwork = React.memo(GameArtworkBase);

export default GameArtwork;
