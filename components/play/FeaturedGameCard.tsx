import React, { useEffect, useRef } from "react";
import { Animated, Pressable, Text, View, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useTheme } from "../../context/ThemeContext";
import type { Game } from "../../constants/playGames";
import { GameArtwork } from "./GameArtwork";

// ─────────────────────────────────────────────────────────────────────────────
// FeaturedGameCard — the daily hero. Large artwork with the "Today's Featured
// Game" label + title overlaid, a one-line description, and a large Play button.
// Fades in on mount; the card and Play button lift on touch.
// ─────────────────────────────────────────────────────────────────────────────

export function FeaturedGameCard({ game, onOpen, onPlay }: { game: Game; onOpen: () => void; onPlay: () => void }) {
  const { colors, darkMode } = useTheme();

  const fade  = useRef(new Animated.Value(0)).current;
  const rise  = useRef(new Animated.Value(14)).current;
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 420, useNativeDriver: true }),
      Animated.timing(rise, { toValue: 0, duration: 460, useNativeDriver: true }),
    ]).start();
  }, []);

  const pressIn  = () => { Haptics.selectionAsync().catch(() => {}); Animated.spring(scale, { toValue: 0.985, speed: 40, bounciness: 0, useNativeDriver: true }).start(); };
  const pressOut = () => Animated.spring(scale, { toValue: 1, speed: 24, bounciness: 5, useNativeDriver: true }).start();

  return (
    <Animated.View style={{ opacity: fade, transform: [{ translateY: rise }, { scale }] }}>
      <Pressable
        onPress={onOpen}
        onPressIn={pressIn}
        onPressOut={pressOut}
        accessibilityRole="button"
        accessibilityLabel={`Today's featured game: ${game.title}. ${game.description}`}
        style={[S.card, { backgroundColor: colors.card, borderColor: colors.border + (darkMode ? "60" : "70") }]}
      >
        {/* Artwork with overlaid label + title */}
        <View style={{ height: 196 }}>
          <GameArtwork icon={game.icon} accent={game.accent} gameId={game.id} category={game.category} radius={0} iconSize={68} darkMode={darkMode} style={StyleSheet.absoluteFillObject as any} />
          <LinearGradient
            pointerEvents="none"
            colors={["transparent", "rgba(0,0,0,0.06)", "rgba(0,0,0,0.34)"]}
            style={StyleSheet.absoluteFill}
          />
          <View style={S.overlay}>
            <View style={[S.kicker, { backgroundColor: "rgba(255,255,255,0.18)" }]}>
              <Ionicons name="sparkles" size={11} color="#fff" />
              <Text style={S.kickerText}>TODAY'S FEATURED GAME</Text>
            </View>
            <Text style={S.heroTitle} numberOfLines={1}>{game.title}</Text>
          </View>
        </View>

        {/* Description + Play */}
        <View style={S.footer}>
          <Text numberOfLines={2} style={[S.desc, { color: colors.mutedForeground }]}>{game.description}</Text>
          <Pressable onPress={onPlay} style={S.playBtn} accessibilityRole="button" accessibilityLabel={`Play ${game.title}`}>
            <LinearGradient
              colors={colors.gradient}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={S.playInner}
            >
              <Ionicons name="play" size={17} color="#fff" />
              <Text style={S.playText}>Play</Text>
            </LinearGradient>
          </Pressable>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const S = StyleSheet.create({
  card: {
    borderRadius: 24,
    borderWidth: 1,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.10,
    shadowRadius: 20,
    elevation: 6,
  },
  overlay: {
    position: "absolute",
    left: 18,
    right: 18,
    bottom: 16,
    gap: 8,
  },
  kicker: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  kickerText: {
    fontSize: 9.5,
    fontWeight: "800",
    letterSpacing: 0.8,
    color: "#fff",
  },
  heroTitle: {
    fontSize: 26,
    fontWeight: "900",
    letterSpacing: -0.5,
    color: "#fff",
  },
  footer: {
    padding: 16,
    gap: 14,
  },
  desc: {
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 20,
  },
  playBtn: {
    borderRadius: 16,
    overflow: "hidden",
  },
  playInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 15,
  },
  playText: {
    fontSize: 16,
    fontWeight: "800",
    color: "#fff",
  },
});

export default FeaturedGameCard;
