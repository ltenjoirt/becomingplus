import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from "react-native";

// ── Confetti (reusable multiplayer) ───────────────────────────────────────────
// A lightweight one-shot confetti burst (no external lib). Pieces fall, sway,
// rotate, and fade over a couple seconds. Overlay only (pointerEvents none), so
// it never blocks the screen underneath. Reusable for any celebration.
// ──────────────────────────────────────────────────────────────────────────────

const COLORS = ["#8B5CF6", "#EC4899", "#F59E0B", "#22C55E", "#3B82F6", "#FF5E7E"];

export function Confetti({ count = 26, colors = COLORS }: { count?: number; colors?: string[] }) {
  const { width, height } = useWindowDimensions();
  const pieces = useRef(
    Array.from({ length: count }, (_, i) => ({
      x: Math.random() * width,
      size: 7 + Math.random() * 8,
      delay: Math.random() * 250,
      dur: 1800 + Math.random() * 1000,
      sway: (Math.random() - 0.5) * 90,
      spin: 360 + Math.random() * 540,
      color: colors[i % colors.length],
      anim: new Animated.Value(0),
    })),
  ).current;

  useEffect(() => {
    Animated.parallel(pieces.map(p =>
      Animated.timing(p.anim, { toValue: 1, duration: p.dur, delay: p.delay, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    )).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {pieces.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: "absolute", left: p.x, top: -24, width: p.size, height: p.size, borderRadius: 2, backgroundColor: p.color,
            opacity: p.anim.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateY: p.anim.interpolate({ inputRange: [0, 1], outputRange: [0, height + 60] }) },
              { translateX: p.anim.interpolate({ inputRange: [0, 1], outputRange: [0, p.sway] }) },
              { rotate: p.anim.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${p.spin}deg`] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

export default Confetti;
