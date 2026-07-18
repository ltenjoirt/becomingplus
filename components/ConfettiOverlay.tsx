import React, { useEffect, useRef } from "react";
import { Animated, Dimensions, StyleSheet, View } from "react-native";

// Palette-driven, full-screen falling-confetti overlay. Extracted from
// OutcomeFlow.tsx so every Play Together game (and anything else) can fire
// the same celebratory effect with its own theme colors.
export function ConfettiOverlay({ active, palette }: { active: boolean; palette: string[] }) {
  const { width } = Dimensions.get("window");
  const particles = useRef(Array.from({ length: 16 }, () => ({
    x: new Animated.Value(Math.random() * width),
    y: new Animated.Value(-30),
    opacity: new Animated.Value(0),
    color: palette[Math.floor(Math.random() * palette.length)],
    size: 5 + Math.random() * 6,
    drift: (Math.random() - 0.5) * 90,
  }))).current;

  useEffect(() => {
    if (!active) return;
    particles.forEach(p => { p.y.setValue(-30); p.opacity.setValue(0); });
    Animated.parallel(particles.map((p, i) =>
      Animated.sequence([
        Animated.delay(i * 90),
        Animated.parallel([
          Animated.timing(p.y,       { toValue: 820, duration: 3400 + Math.random() * 1600, useNativeDriver: true }),
          Animated.timing(p.x,       { toValue: (p.x as any)._value + p.drift, duration: 3400 + Math.random() * 1600, useNativeDriver: true }),
          Animated.sequence([
            Animated.timing(p.opacity, { toValue: 0.85, duration: 220, useNativeDriver: true }),
            Animated.timing(p.opacity, { toValue: 0,    duration: 1200, delay: 1800, useNativeDriver: true }),
          ]),
        ]),
      ])
    )).start();
  }, [active]);

  if (!active) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {particles.map((p, i) => (
        <Animated.View key={i} style={{
          position: "absolute", width: p.size, height: p.size,
          borderRadius: p.size / 2, backgroundColor: p.color,
          transform: [{ translateX: p.x }, { translateY: p.y }], opacity: p.opacity,
        }} />
      ))}
    </View>
  );
}
