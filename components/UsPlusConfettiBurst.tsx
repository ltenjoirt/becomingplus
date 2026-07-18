import React, { useEffect, useRef } from "react";
import { Animated, Easing, View } from "react-native";
import Svg, { Path } from "react-native-svg";

// Small heart and 4-point sparkle silhouettes, reused for the "Us+" themed
// confetti burst so streak celebrations never fall back to generic
// dots-and-rects confetti.
const HEART_PATH = "M10,17 C10,17 2,11.5 2,6.8 C2,3.8 4.2,2 6.6,2 C8.2,2 9.4,2.9 10,4.1 C10.6,2.9 11.8,2 13.4,2 C15.8,2 18,3.8 18,6.8 C18,11.5 10,17 10,17 Z";
const SPARKLE_PATH = "M9,0 L11,7 L18,9 L11,11 L9,18 L7,11 L0,9 L7,7 Z";

type ParticleKind = "heart" | "confetti" | "sparkle" | "dot";

type Particle = {
  kind: ParticleKind;
  color: string;
  tx: Animated.Value;
  ty: Animated.Value;
  opacity: Animated.Value;
  scale: Animated.Value;
  rotate: Animated.Value;
  angle: number;
  dist: number;
  rotateTo: number;
};

// Pink hearts, purple confetti, blue sparkles, white dots — one of each pair
// repeated so the burst reads as "full" without feeling busy.
const PALETTE: { kind: ParticleKind; color: string }[] = [
  { kind: "heart", color: "#F0427A" },
  { kind: "confetti", color: "#8B5CF6" },
  { kind: "sparkle", color: "#4FA3FF" },
  { kind: "dot", color: "#FFFFFF" },
  { kind: "heart", color: "#F0427A" },
  { kind: "confetti", color: "#5B3DF5" },
  { kind: "sparkle", color: "#4FA3FF" },
  { kind: "dot", color: "#FFFFFF" },
];

/**
 * Elegant, brand-colored confetti burst (<1s) used by both the streak flame
 * (today's check-in) and the streak trophy (new longest streak). `trigger`
 * should flip true for exactly one render pass, same convention as the
 * `celebrate` props on the flame/trophy components.
 */
export function UsPlusConfettiBurst({ trigger, size = 40 }: { trigger: boolean; size?: number }) {
  const particles = useRef<Particle[]>(
    PALETTE.map((p, i) => ({
      ...p,
      tx: new Animated.Value(0),
      ty: new Animated.Value(0),
      opacity: new Animated.Value(0),
      scale: new Animated.Value(0.3),
      rotate: new Animated.Value(0),
      angle: (360 / PALETTE.length) * i + (Math.random() * 20 - 10) - 90,
      dist: 20 + Math.random() * 14,
      rotateTo: Math.random() * 360 - 180,
    }))
  ).current;

  useEffect(() => {
    if (!trigger) return;
    particles.forEach(p => {
      const rad = (p.angle * Math.PI) / 180;
      p.tx.setValue(0); p.ty.setValue(0); p.opacity.setValue(0); p.scale.setValue(0.3); p.rotate.setValue(0);
      Animated.parallel([
        Animated.timing(p.tx, { toValue: Math.cos(rad) * p.dist, duration: 620, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(p.ty, { toValue: Math.sin(rad) * p.dist + 6, duration: 620, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(p.scale, { toValue: 1, duration: 160, easing: Easing.out(Easing.ease), useNativeDriver: true }),
        Animated.timing(p.rotate, { toValue: p.rotateTo, duration: 620, easing: Easing.out(Easing.ease), useNativeDriver: true }),
        Animated.sequence([
          Animated.timing(p.opacity, { toValue: 1, duration: 90, useNativeDriver: true }),
          Animated.timing(p.opacity, { toValue: 0, duration: 380, delay: 150, useNativeDriver: true }),
        ]),
      ]).start();
    });
  }, [trigger]);

  return (
    <View pointerEvents="none" style={{ position: "absolute", width: 0, height: 0, top: size * 0.3, alignSelf: "center" }}>
      {particles.map((p, i) => {
        const rotateStr = p.rotate.interpolate({ inputRange: [-180, 180], outputRange: ["-180deg", "180deg"] });
        const transform = [{ translateX: p.tx }, { translateY: p.ty }, { scale: p.scale }, { rotate: rotateStr }];

        if (p.kind === "confetti") {
          return (
            <Animated.View
              key={i}
              style={{ position: "absolute", width: 5, height: 5, borderRadius: 1, backgroundColor: p.color, opacity: p.opacity, transform }}
            />
          );
        }
        if (p.kind === "dot") {
          return (
            <Animated.View
              key={i}
              style={{ position: "absolute", width: 3.5, height: 3.5, borderRadius: 1.75, backgroundColor: p.color, opacity: p.opacity, transform }}
            />
          );
        }
        const path = p.kind === "heart" ? HEART_PATH : SPARKLE_PATH;
        return (
          <Animated.View key={i} style={{ position: "absolute", opacity: p.opacity, transform }}>
            <Svg width={9} height={9} viewBox="0 0 20 20">
              <Path d={path} fill={p.color} />
            </Svg>
          </Animated.View>
        );
      })}
    </View>
  );
}
