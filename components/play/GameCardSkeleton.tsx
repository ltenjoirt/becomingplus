import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { GAME_CARD_WIDTH } from "./GameCard";

// ─────────────────────────────────────────────────────────────────────────────
// GameCardSkeleton — a polished placeholder shown in a card's exact footprint
// while the hero artwork is preloading. A soft opacity pulse (shimmer) on the
// artwork panel + text lines, so the row never shows blank artwork; it swaps to
// the real card the instant every illustration is cached.
// ─────────────────────────────────────────────────────────────────────────────

function GameCardSkeletonBase() {
  const { colors, darkMode } = useTheme();
  const pulse = useRef(new Animated.Value(0.55)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.55, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, []);

  const block = colors.border + (darkMode ? "70" : "90");

  return (
    <View style={[S.card, { width: GAME_CARD_WIDTH, backgroundColor: colors.card, borderColor: colors.border + (darkMode ? "60" : "70") }]}>
      <Animated.View style={[S.art, { backgroundColor: block, opacity: pulse }]} />
      <View style={S.body}>
        <Animated.View style={[S.line, { width: "70%", backgroundColor: block, opacity: pulse }]} />
        <Animated.View style={[S.line, { width: "90%", height: 9, backgroundColor: block, opacity: pulse }]} />
        <Animated.View style={[S.badge, { backgroundColor: block, opacity: pulse }]} />
      </View>
    </View>
  );
}

export const GameCardSkeleton = React.memo(GameCardSkeletonBase);

const S = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: "hidden",
  },
  art: {
    height: 116,
    borderRadius: 16,
  },
  body: {
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 14,
    gap: 8,
  },
  line: {
    height: 12,
    borderRadius: 6,
  },
  badge: {
    width: 54,
    height: 16,
    borderRadius: 8,
    marginTop: 2,
  },
});

export default GameCardSkeleton;
