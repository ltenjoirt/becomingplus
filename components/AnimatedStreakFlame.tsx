import React, { useEffect, useRef } from "react";
import { View, Animated, Easing } from "react-native";
import Svg, { Path, Defs, LinearGradient as SvgGradient, Stop } from "react-native-svg";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { useReducedMotion } from "../lib/useReducedMotion";
import { UsPlusConfettiBurst } from "./UsPlusConfettiBurst";

const AnimatedPath = Animated.createAnimatedComponent(Path);

// One flame silhouette, reused at three nested scales (anchored at the same
// bottom-tip point, 50,96) so the three color layers always stay perfectly
// concentric — this is what makes it read as one flame with a hot core,
// rather than three unrelated shapes. A slight rightward lean and an
// asymmetric belly give it some organic, hand-drawn character.
const FLAME_PATH = "M54,6 C74,32 84,52 82,70 C80,88 64,96 50,96 C35,96 19,89 17,70 C15,52 26,34 40,18 C45,13 50,10 54,6 Z";
const anchoredScale = (s: number) => `translate(50, 96) scale(${s}) translate(-50, -96)`;

// Us+ signature flame palette — fixed brand colors, not theme-reactive
// (same convention as the app's other fixed brand accents), so the flame
// always reads the same distinctive blue-purple-pink identity regardless of
// theme. The outer layer is a true gradient (electric blue at the base,
// purple through the body, pink at the tip) rather than a flat fill, so all
// three brand colors read in one silhouette instead of three flat layers.
const BASE_BLUE   = "#4FA3FF"; // electric blue — flame's base, also the middle layer's flat fill
const MID_PURPLE  = "#7C3AED"; // purple — flame's body
const TIP_PINK    = "#F0427A"; // pink — flame's tip, also the glow's pink half
const INNER  = "#E0F2FE"; // white/cyan inner core

type Ember = { tx: Animated.Value; ty: Animated.Value; opacity: Animated.Value; scale: Animated.Value };

export function AnimatedStreakFlame({ size = 40, active = true, celebrate = false }: {
  size?: number;
  /** Whether the flame is "lit" — false renders a dim, static unlit flame (e.g. streak is 0). */
  active?: boolean;
  /** Set true for one render pass right after today's qualifying activity completes. */
  celebrate?: boolean;
}) {
  const reducedMotion = useReducedMotion();
  const animate = active && !reducedMotion;

  // Idle loop values
  const breathe = useRef(new Animated.Value(0)).current; // upward stretch + glow breathe
  const sway    = useRef(new Animated.Value(0)).current; // left/right lean
  const flicker = useRef(new Animated.Value(1)).current; // core brightness flicker

  // Celebration values
  const burst = useRef(new Animated.Value(0)).current; // 0 -> 1 -> 0 scale/glow spike

  // Ambient embers — independent of `celebrate`, these drift up and fade on
  // their own random cadence so the flame occasionally throws off 1-2 tiny
  // glowing particles even when nothing has just happened.
  const embers = useRef<Ember[]>(
    Array.from({ length: 2 }, () => ({
      tx: new Animated.Value(0), ty: new Animated.Value(0),
      opacity: new Animated.Value(0), scale: new Animated.Value(0.4),
    }))
  ).current;

  useEffect(() => {
    if (!animate) return;
    // Full breathe cycle (up + down) is 2000ms, matching "loop every 2 seconds".
    const breatheLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, { toValue: 1, duration: 1000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(breathe, { toValue: 0, duration: 1000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    const swayLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(sway, { toValue: 1,  duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(sway, { toValue: -1, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    const flickerLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(flicker, { toValue: 0.8, duration: 320, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(flicker, { toValue: 1,   duration: 420, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(flicker, { toValue: 0.88,duration: 260, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(flicker, { toValue: 1,   duration: 500, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    breatheLoop.start(); swayLoop.start(); flickerLoop.start();

    // Each ember schedules its own next appearance after it finishes, on a
    // randomized 3.2-6.4s cadence, staggered per-particle so they never rise
    // in sync.
    let cancelled = false;
    const timeouts: ReturnType<typeof setTimeout>[] = [];
    const scheduleEmber = (e: Ember, delay: number) => {
      const id = setTimeout(() => {
        if (cancelled) return;
        e.tx.setValue((Math.random() - 0.5) * 8);
        e.ty.setValue(0); e.opacity.setValue(0); e.scale.setValue(0.4);
        Animated.parallel([
          Animated.timing(e.ty, { toValue: -size * 0.95, duration: 1500, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(e.scale, { toValue: 1, duration: 300, useNativeDriver: true }),
          Animated.sequence([
            Animated.timing(e.opacity, { toValue: 1, duration: 220, useNativeDriver: true }),
            Animated.timing(e.opacity, { toValue: 0, duration: 900, delay: 300, useNativeDriver: true }),
          ]),
        ]).start(() => scheduleEmber(e, 3200 + Math.random() * 3200));
      }, delay);
      timeouts.push(id);
    };
    embers.forEach((e, i) => scheduleEmber(e, 1400 + i * 2400 + Math.random() * 1200));

    return () => {
      cancelled = true;
      timeouts.forEach(clearTimeout);
      breatheLoop.stop(); swayLoop.stop(); flickerLoop.stop();
    };
  }, [animate]);

  useEffect(() => {
    if (!celebrate) return;
    try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); } catch {}

    burst.setValue(0);
    Animated.sequence([
      Animated.timing(burst, { toValue: 1, duration: 180, easing: Easing.out(Easing.ease), useNativeDriver: true }),
      Animated.timing(burst, { toValue: 0, duration: 420, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
    ]).start();
  }, [celebrate]);

  // Static fallback: reduced motion, or not active (unlit) — no loops running.
  if (!active) {
    return (
      <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center", opacity: 0.35 }}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Path d={FLAME_PATH} fill="#94A3B8" transform={anchoredScale(1)} />
          <Path d={FLAME_PATH} fill="#CBD5E1" transform={anchoredScale(0.68)} />
        </Svg>
      </View>
    );
  }

  const scaleY   = breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.045] });
  // Tiny horizontal squeeze/stretch tied to the flicker, so the silhouette
  // itself subtly deforms rather than just scaling uniformly — "small shape
  // changes like a real flame."
  const scaleX   = flicker.interpolate({ inputRange: [0.8, 1], outputRange: [0.965, 1.02] });
  const rotateZ  = sway.interpolate({ inputRange: [-1, 1], outputRange: ["-3deg", "3deg"] });
  const glowOpacity = breathe.interpolate({ inputRange: [0, 1], outputRange: [0.22, 0.36] });
  const glowScale   = Animated.add(
    breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }),
    burst.interpolate({ inputRange: [0, 1], outputRange: [0, 0.3] }),
  );
  const burstScale = burst.interpolate({ inputRange: [0, 1], outputRange: [1, 1.15] });

  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      {/* Soft glow behind — a pink-to-blue gradient halo rather than a flat
          tinted circle, faking blur the same reliable way (low-opacity
          layered shape) while still reading as a genuine two-tone glow. */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: "absolute", width: size * 0.85, height: size * 0.85, borderRadius: size * 0.425,
          overflow: "hidden", opacity: glowOpacity, transform: [{ scale: glowScale }],
        }}
      >
        <LinearGradient
          colors={[TIP_PINK, BASE_BLUE]}
          start={{ x: 0.15, y: 0.1 }}
          end={{ x: 0.85, y: 0.9 }}
          style={{ width: "100%", height: "100%" }}
        />
      </Animated.View>

      {/* Us+ themed confetti — celebration only, invisible otherwise */}
      <UsPlusConfettiBurst trigger={celebrate} size={size} />

      {/* Ambient embers — tiny glowing particles that occasionally drift up
          from the tip and fade, independent of any celebration. */}
      <View pointerEvents="none" style={{ position: "absolute", width: 0, height: 0, top: size * 0.18, alignSelf: "center" }}>
        {embers.map((e, i) => (
          <Animated.View
            key={i}
            style={{
              position: "absolute", width: 5, height: 5, borderRadius: 2.5,
              backgroundColor: i % 2 === 0 ? INNER : TIP_PINK,
              opacity: e.opacity,
              transform: [{ translateX: e.tx }, { translateY: e.ty }, { scale: e.scale }],
            }}
          />
        ))}
      </View>

      <Animated.View style={{ transform: [{ scaleY }, { scaleX }, { rotate: rotateZ }, { scale: burstScale }] }}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            <SvgGradient id="flameBody" gradientUnits="userSpaceOnUse" x1="50" y1="96" x2="50" y2="6">
              <Stop offset="0"    stopColor={BASE_BLUE} />
              <Stop offset="0.55" stopColor={MID_PURPLE} />
              <Stop offset="1"    stopColor={TIP_PINK} />
            </SvgGradient>
          </Defs>
          <Path d={FLAME_PATH} fill="url(#flameBody)" transform={anchoredScale(1)} />
          <AnimatedPath d={FLAME_PATH} fill={BASE_BLUE} opacity={flicker} transform={anchoredScale(0.68)} />
          <AnimatedPath
            d={FLAME_PATH}
            fill={INNER}
            opacity={flicker.interpolate({ inputRange: [0.8, 1], outputRange: [0.85, 1] })}
            transform={anchoredScale(0.38)}
          />
        </Svg>
      </Animated.View>
    </View>
  );
}
