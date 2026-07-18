import React, { useEffect, useRef } from "react";
import { View, Animated, Easing } from "react-native";
import Svg, { Path, Defs, ClipPath, G, Rect } from "react-native-svg";
import * as Haptics from "expo-haptics";
import { useReducedMotion } from "../lib/useReducedMotion";
import { UsPlusConfettiBurst } from "./UsPlusConfettiBurst";

const AnimatedG   = Animated.createAnimatedComponent(G);
const AnimatedRect = Animated.createAnimatedComponent(Rect);

// One trophy silhouette built from a bowl, a stem, a base/foot, and two
// handles — all reused verbatim by both the idle and celebrating states.
const BOWL_PATH   = "M22,14 L78,14 C80,40 68,52 58,54 L58,60 C58,66 42,66 42,60 L42,54 C32,52 20,40 22,14 Z";
const STEM_PATH   = "M46,60 L54,60 L56,72 L44,72 Z";
const BASE_PATH   = "M34,72 L66,72 L70,80 L30,80 Z";
const FOOT_PATH   = "M26,80 L74,80 L74,86 L26,86 Z";
const HANDLE_L    = "M22,22 C6,20 4,36 14,42 C20,45 24,38 22,30 Z";
const HANDLE_R    = "M78,22 C94,20 96,36 86,42 C80,45 76,38 78,30 Z";
// Tiny 4-point sparkle, reused at three positions around the trophy so
// twinkles feel scattered rather than a single fixed glint.
const SPARKLE_PATH = "M14,4 L16,10 L22,12 L16,14 L14,20 L12,14 L6,12 L12,10 Z";
const SPARKLE_SPOTS = [
  { dx: 0,  dy: 0,  scale: 1    },
  { dx: 58, dy: 4,  scale: 0.62 },
  { dx: 8,  dy: 58, scale: 0.48 },
];

// Us+ styling rather than yellow-emoji gold: soft champagne/metallic gold
// body, a deep navy-purple base (ties the piece back to the brand), and a
// pink/purple glow instead of a warm amber one.
const GOLD    = "#D9BA7D";
const GOLD_HI = "#F1DDB0"; // lighter gold for the handles, slight depth cue
const BASE_C  = "#312A4D"; // muted dark navy-purple
const GLOW    = "#B98BE8"; // subtle pink/purple accent glow

export function AnimatedStreakTrophy({ size = 40, celebrate = false }: {
  size?: number;
  /** Set true for one render pass when a new longest streak is achieved. */
  celebrate?: boolean;
}) {
  const reducedMotion = useReducedMotion();
  const animate = !reducedMotion;

  const tilt      = useRef(new Animated.Value(0)).current; // -1..1, tiny rotation
  const pulse     = useRef(new Animated.Value(0)).current; // 0..1, gentle scale
  const float     = useRef(new Animated.Value(0)).current; // 0..1, gentle vertical bob
  const shineX    = useRef(new Animated.Value(-40)).current;
  const sparkleOps = useRef(SPARKLE_SPOTS.map(() => new Animated.Value(0))).current;
  // "Very slight bounce when opened" — settles from a touch smaller than
  // full size the moment the trophy first mounts (e.g. the streak sheet opens).
  const entranceScale = useRef(new Animated.Value(0.86)).current;

  const celebrateScale = useRef(new Animated.Value(1)).current;
  const glowPulse       = useRef(new Animated.Value(0.5)).current;

  // ── Idle loops: tilt, scale pulse, float bob, periodic shine sweep, occasional sparkle.
  useEffect(() => {
    if (!animate) return;

    const tiltLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(tilt, { toValue: 1,  duration: 2600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(tilt, { toValue: -1, duration: 2600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(float, { toValue: 1, duration: 2000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(float, { toValue: 0, duration: 2000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    // Shine sweeps across, then rests ~4-6s before sweeping again.
    const shineLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(shineX, { toValue: 140, duration: 900, easing: Easing.out(Easing.ease), useNativeDriver: true }),
        Animated.timing(shineX, { toValue: -40, duration: 0, useNativeDriver: true }),
        Animated.delay(4200 + Math.random() * 1600),
      ]),
    );
    const sparkleLoops = sparkleOps.map((op, i) => Animated.loop(
      Animated.sequence([
        Animated.delay(2200 + i * 900),
        Animated.timing(op, { toValue: 1, duration: 240, useNativeDriver: true }),
        Animated.timing(op, { toValue: 0, duration: 400, useNativeDriver: true }),
        Animated.delay(2600 + i * 700),
      ]),
    ));

    entranceScale.setValue(0.86);
    Animated.spring(entranceScale, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true }).start();

    tiltLoop.start(); pulseLoop.start(); floatLoop.start(); shineLoop.start();
    sparkleLoops.forEach(l => l.start());
    return () => {
      tiltLoop.stop(); pulseLoop.stop(); floatLoop.stop(); shineLoop.stop();
      sparkleLoops.forEach(l => l.stop());
    };
  }, [animate]);

  // ── Celebration: scale 0.9 -> 1.12 -> settle at 1.0, shine sweep, sparks, haptic.
  useEffect(() => {
    if (!celebrate) return;
    try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); } catch {}

    celebrateScale.setValue(0.9);
    Animated.sequence([
      Animated.timing(celebrateScale, { toValue: 1.12, duration: 220, easing: Easing.out(Easing.ease), useNativeDriver: true }),
      Animated.spring(celebrateScale, { toValue: 1, friction: 6, tension: 120, useNativeDriver: true }),
    ]).start();

    if (animate) {
      shineX.setValue(-40);
      Animated.timing(shineX, { toValue: 140, duration: 750, easing: Easing.out(Easing.ease), useNativeDriver: true }).start();
    }

    glowPulse.setValue(1);
    Animated.timing(glowPulse, { toValue: 0.5, duration: 900, easing: Easing.out(Easing.ease), useNativeDriver: true }).start();
  }, [celebrate]);

  // Static fallback for Reduce Motion — polished but motionless.
  if (!animate) {
    return (
      <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Path d={HANDLE_L} fill={GOLD_HI} />
          <Path d={HANDLE_R} fill={GOLD_HI} />
          <Path d={BOWL_PATH} fill={GOLD} />
          <Path d={STEM_PATH} fill={GOLD} />
          <Path d={BASE_PATH} fill={BASE_C} />
          <Path d={FOOT_PATH} fill={BASE_C} />
        </Svg>
      </View>
    );
  }

  const rotateZ = tilt.interpolate({ inputRange: [-1, 1], outputRange: ["-2deg", "2deg"] });
  const scale   = Animated.multiply(
    Animated.multiply(
      pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] }),
      celebrateScale,
    ),
    entranceScale,
  );
  const glowOpacity = glowPulse.interpolate({ inputRange: [0.5, 1], outputRange: [0.14, 0.3] });
  const glowScale    = glowPulse.interpolate({ inputRange: [0.5, 1], outputRange: [1, 1.18] });
  const floatY = float.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.06] });

  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Animated.View
        pointerEvents="none"
        style={{
          position: "absolute", width: size * 0.9, height: size * 0.9, borderRadius: size * 0.45,
          backgroundColor: GLOW, opacity: glowOpacity, transform: [{ scale: glowScale }, { translateY: floatY }],
        }}
      />

      <UsPlusConfettiBurst trigger={celebrate} size={size} />

      <Animated.View style={{ transform: [{ translateY: floatY }, { rotate: rotateZ }, { scale }] }}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            <ClipPath id="trophyClip">
              <Path d={BOWL_PATH} />
              <Path d={STEM_PATH} />
              <Path d={BASE_PATH} />
              <Path d={FOOT_PATH} />
              <Path d={HANDLE_L} />
              <Path d={HANDLE_R} />
            </ClipPath>
          </Defs>

          <Path d={HANDLE_L} fill={GOLD_HI} />
          <Path d={HANDLE_R} fill={GOLD_HI} />
          <Path d={BOWL_PATH} fill={GOLD} />
          <Path d={STEM_PATH} fill={GOLD} />
          <Path d={BASE_PATH} fill={BASE_C} />
          <Path d={FOOT_PATH} fill={BASE_C} />

          {/* Shine sweep, clipped to the trophy silhouette */}
          <G clipPath="url(#trophyClip)">
            <AnimatedRect x={shineX as any} y={-10} width={18} height={120} fill="#FFFFFF" opacity={0.55} transform="rotate(20 50 50)" />
          </G>

          {/* Tiny twinkling sparkles, scattered around the trophy */}
          {SPARKLE_SPOTS.map((spot, i) => (
            <AnimatedG key={i} opacity={sparkleOps[i]} transform={`translate(${spot.dx}, ${spot.dy}) scale(${spot.scale})`}>
              <Path d={SPARKLE_PATH} fill="#FFFFFF" />
            </AnimatedG>
          ))}
        </Svg>
      </Animated.View>
    </View>
  );
}
