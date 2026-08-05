import React, { useEffect, useRef } from "react";
import { Animated, Pressable, Text, View, StyleSheet } from "react-native";
import * as Haptics from "expo-haptics";
import { useTheme } from "../../context/ThemeContext";
import type { Game } from "../../constants/playGames";
import { GameArtwork } from "./GameArtwork";

// ─────────────────────────────────────────────────────────────────────────────
// GameCard — a premium recommendation card (Apple Music vibe): large artwork,
// title, one-line description, and a small badge. Fades in on mount and lifts
// gently on touch. Presentational only.
// ─────────────────────────────────────────────────────────────────────────────

export const GAME_CARD_WIDTH = 170;

function GameCardBase({ game, onSelect, index = 0 }: { game: Game; onSelect: (game: Game) => void; index?: number }) {
  const { colors, darkMode } = useTheme();
  const onPress = () => onSelect(game);

  const scale = useRef(new Animated.Value(1)).current;
  const fade  = useRef(new Animated.Value(0)).current;
  const rise  = useRef(new Animated.Value(12)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 320, delay: Math.min(index, 6) * 45, useNativeDriver: true }),
      Animated.timing(rise, { toValue: 0, duration: 360, delay: Math.min(index, 6) * 45, useNativeDriver: true }),
    ]).start();
  }, []);

  const pressIn  = () => { Haptics.selectionAsync().catch(() => {}); Animated.spring(scale, { toValue: 0.96, speed: 40, bounciness: 0, useNativeDriver: true }).start(); };
  const pressOut = () => Animated.spring(scale, { toValue: 1, speed: 26, bounciness: 6, useNativeDriver: true }).start();

  return (
    <Animated.View style={{ width: GAME_CARD_WIDTH, opacity: fade, transform: [{ translateY: rise }, { scale }] }}>
      <Pressable
        onPress={onPress}
        onPressIn={pressIn}
        onPressOut={pressOut}
        accessibilityRole="button"
        accessibilityLabel={`${game.title}. ${game.description}`}
        style={[S.card, { backgroundColor: colors.card, borderColor: colors.border + (darkMode ? "60" : "70") }]}
      >
        <GameArtwork icon={game.icon} accent={game.accent} gameId={game.id} category={game.category} radius={16} iconSize={40} darkMode={darkMode} style={{ height: 116 }} />
        <View style={S.body}>
          <Text numberOfLines={1} style={[S.title, { color: colors.foreground }]}>{game.title}</Text>
          <Text numberOfLines={1} style={[S.desc, { color: colors.mutedForeground }]}>{game.description}</Text>
          <View style={[S.badge, { backgroundColor: game.accent + (darkMode ? "24" : "18"), borderColor: game.accent + "33" }]}>
            <Text style={[S.badgeText, { color: game.accent }]}>{game.badge}</Text>
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

// Memoized so a parent re-render (e.g. a live-session update) never re-renders a
// card whose game/handler are unchanged.
export const GameCard = React.memo(GameCardBase);

const S = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  body: {
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 12,
    gap: 4,
  },
  title: {
    fontSize: 14.5,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  desc: {
    fontSize: 11.5,
    fontWeight: "500",
    lineHeight: 15,
  },
  badge: {
    alignSelf: "flex-start",
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 9.5,
    fontWeight: "800",
    letterSpacing: 0.3,
    textTransform: "uppercase",
  },
});

export default GameCard;
