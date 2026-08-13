import React, { useEffect, useMemo, useRef } from "react";
import { View, StyleSheet, Animated, Easing, Platform } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import type { FullThemeColors } from "../context/ThemeContext";

// ─────────────────────────────────────────────────────────────────────────────
// The Foundation staircase.
//
// Eight steps, widest at the base, lighting from the bottom up in four stages:
//
//   LIVE     ▁▁▁▁        ← 100%
//   CARRY    ▁▁▁▁▁▁      ← 75%
//   RECEIVE  ▁▁▁▁▁▁▁▁    ← 50%
//   BECOME   ▁▁▁▁▁▁▁▁▁▁  ← 25%
//   ────────────────────  base glow
//
// Drawn from views rather than shipped as an image, because the point is that
// each step lights INDEPENDENTLY — a flat picture could not say "one step at a
// time", which is the only thing this graphic is for.
//
// ── Why it animates the way it does ──────────────────────────────────────────
//
// Only `opacity` moves, which the native driver can run on its own thread, and
// a step's glow is part of the same view — so raising the opacity brings the
// shadow with it and no shadow property has to be animated separately.
//
// It runs ONCE. A looping staircase would become decoration the eye stops
// reading; this is a sentence, and a sentence is said once.
// ─────────────────────────────────────────────────────────────────────────────

// Eight steps, and the bar-to-gap ratio of the reference artwork (~2.2:1) —
// thinner bars read as a ladder rather than a stair.
const STEPS = 8;
const STEP_H = 11;
const GAP = 5;
const TOP_W = 58;
const BASE_W = 200;

/** Bottom to top, so index 0 is the widest step. */
const STEP_WIDTHS = Array.from({ length: STEPS }, (_, i) =>
  BASE_W - ((BASE_W - TOP_W) * i) / (STEPS - 1));

/** How far a step is from being lit. Visible, but clearly not yet arrived. */
const DIM = 0.13;

/** One stage per formation step: BECOME, RECEIVE, CARRY, LIVE. */
const PER_STAGE = STEPS / 4;
const STAGE_MS = 380;
/** Small offset inside a stage so two steps read as a rise, not a switch. */
const WITHIN_STAGE_MS = 90;
const START_DELAY_MS = 260;

export function FoundationStaircase({ active, colors }: {
  /** Starts the sequence the first time the page is genuinely on screen. */
  active: boolean;
  colors: FullThemeColors;
}) {
  const S = useMemo(() => makeStyles(colors), [colors]);

  // One value per step, plus one for the settling pulse.
  const lit = useRef(STEP_WIDTHS.map(() => new Animated.Value(DIM))).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const played = useRef(false);

  useEffect(() => {
    if (!active || played.current) return;
    played.current = true;

    // Each stage raises its steps together, slightly offset within the stage.
    const stages = Array.from({ length: 4 }, (_, stage) =>
      Animated.stagger(
        WITHIN_STAGE_MS,
        Array.from({ length: PER_STAGE }, (_, k) =>
          Animated.timing(lit[stage * PER_STAGE + k], {
            toValue: 1,
            duration: STAGE_MS,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          })),
      ));

    const settle = Animated.sequence([
      Animated.timing(pulse, {
        toValue: 1, duration: 420,
        easing: Easing.out(Easing.quad), useNativeDriver: true,
      }),
      Animated.timing(pulse, {
        toValue: 0, duration: 620,
        easing: Easing.inOut(Easing.quad), useNativeDriver: true,
      }),
    ]);

    const run = Animated.sequence([Animated.delay(START_DELAY_MS), ...stages, settle]);
    run.start();
    return () => run.stop();
  }, [active, lit, pulse]);

  return (
    <View style={S.wrap} pointerEvents="none" accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {/* The staircase, drawn top step first so the widest sits at the bottom. */}
      <View style={S.stack}>
        {STEP_WIDTHS.map((w, i) => i).reverse().map(i => (
          <Animated.View
            key={i}
            style={[
              S.step,
              { width: STEP_WIDTHS[i], opacity: lit[i] },
            ]}
          />
        ))}
      </View>

      {/* The floor it stands on — brightest under the staircase, fading out to
          nothing at both ends, so the graphic sits in the dark rather than on a
          line drawn across it. */}
      <View style={S.baseWrap}>
        <LinearGradient
          colors={["transparent", colors.primary + "00", colors.primary, colors.primary + "00", "transparent"]}
          locations={[0, 0.18, 0.5, 0.82, 1]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={S.baseLine}
        />
        <Animated.View style={[S.baseBloom, { opacity: pulse, backgroundColor: colors.primary }]} />
      </View>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  wrap:  { alignItems: "center", alignSelf: "stretch" },
  stack: { alignItems: "center", gap: GAP },

  // The reference is white steps on black. `foreground` IS that white in dark
  // mode and near-black in light mode, so the same graphic stays legible either
  // way rather than disappearing into the app's default light background.
  // The glow is the brand blue in both.
  step: {
    height: STEP_H,
    borderRadius: 1.5,
    backgroundColor: c.foreground,
    shadowColor: c.primary,
    shadowOpacity: 0.9,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 0 },
    ...(Platform.OS === "android" ? { elevation: 6 } : null),
  },

  baseWrap: { width: BASE_W * 2.2, alignItems: "center", marginTop: 7 },
  baseLine: { width: "100%", height: 1 },
  // The single settling pulse. Sits under the base line and blooms once.
  baseBloom: {
    position: "absolute", top: -3, height: 7,
    width: BASE_W * 1.1, borderRadius: 4,
  },
});
