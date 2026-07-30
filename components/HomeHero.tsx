import React, { useEffect, useRef } from "react";
import { Animated, Text, View, StyleSheet, Easing } from "react-native";
import type { FullThemeColors } from "../context/ThemeContext";
import type { HeroResult } from "../lib/homeHero";
import { HomeLayout } from "../constants/homeLayout";

// ─────────────────────────────────────────────────────────────────────────────
// Home Hero — the emotional centerpiece.
//
// Presentational only: it renders whatever HeroResult the config engine
// (lib/homeHero.ts) selects — a large dynamic headline, a soft supporting line,
// and an optional stat chip. Subtle premium motion: the block fades in and rises
// slightly on mount, and re-plays that gentle entrance whenever the selected
// Hero changes (e.g. after a check-in), so content transitions smoothly.
//
// Theme tokens only (foreground / mutedForeground / surface / primary) — adapts
// to light and dark. No hearts, no emojis, no bouncing.
// ─────────────────────────────────────────────────────────────────────────────

export function HomeHero({ hero, colors }: { hero: HeroResult; colors: FullThemeColors }) {
  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(12)).current;

  // Entrance on mount, and a smooth re-entrance when the Hero changes.
  useEffect(() => {
    fade.setValue(0);
    rise.setValue(12);
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 450, useNativeDriver: true }),
      Animated.timing(rise, { toValue: 0, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
  }, [hero.id, hero.headline]);

  return (
    <Animated.View
      style={[styles.wrap, { opacity: fade, transform: [{ translateY: rise }] }]}
      accessible
      accessibilityRole="header"
      accessibilityLabel={[hero.headline, hero.subtitle, hero.stat].filter(Boolean).join(". ")}
    >
      <Text style={[styles.headline, { color: colors.foreground }]} numberOfLines={2}>
        {hero.headline}
      </Text>

      {!!hero.subtitle && (
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]} numberOfLines={2}>
          {hero.subtitle}
        </Text>
      )}

      {!!hero.stat && (
        <View style={[styles.statChip, { backgroundColor: colors.surface }]}>
          <Text style={[styles.statText, { color: colors.primary }]}>{hero.stat}</Text>
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: HomeLayout.pagePadding,
    alignItems: "center",
    gap: 7,
    marginTop: 10,
    marginBottom: 4,
  },
  headline: {
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: -0.6,
    lineHeight: 31,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14.5,
    fontWeight: "600",
    lineHeight: 20,
    textAlign: "center",
  },
  statChip: {
    marginTop: 3,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  statText: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
});
