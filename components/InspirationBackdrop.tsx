import React, { useEffect, useMemo, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import Svg, {
  Defs, RadialGradient, LinearGradient as SvgLinearGradient, Stop, Circle, Ellipse, Path,
} from "react-native-svg";

// ─────────────────────────────────────────────────────────────────────────────
// InspirationBackdrop — abstract, editorial brand backdrop for the Today's
// Inspiration card (replaces the old per-category illustration).
//
// No objects, no clip art. Just soft, oversized brand shapes drawn with radial /
// linear gradients — a large blurred pink circle off the top-right, a purple arc
// in the opposite corner, a translucent glass blob near the bottom, and a faint
// radial glow behind the quote. Everything sits at 3–8% opacity so the written
// inspiration is always the hero. Us+ colors only (pink / purple / warm magenta).
//
// Motion is very subtle & ambient: the two large glows slowly float in opposite
// directions and the quote glow gently breathes. Disabled under Reduce Motion.
// Purely decorative: pointerEvents="none".
// ─────────────────────────────────────────────────────────────────────────────

const PINK    = "#FF4FA3"; // Us+ pink
const MAGENTA = "#E85AA0"; // subtle warm magenta
const PURPLE  = "#8B5CF6"; // Us+ purple

function Scene({ dark }: { dark: boolean }) {
  // Center opacities tuned so the visible tint lands around 3–8%.
  const pinkO   = dark ? 0.11 : 0.08;
  const magO    = dark ? 0.09 : 0.06;
  const purpO   = dark ? 0.10 : 0.07;
  const glassO  = dark ? 0.06 : 0.05;
  const glowO   = dark ? 0.08 : 0.055;
  const arcO    = dark ? 0.14 : 0.10;

  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
      <Defs>
        <RadialGradient id="pinkCircle" cx="50%" cy="50%" r="50%">
          <Stop offset="0"   stopColor={PINK} stopOpacity={pinkO} />
          <Stop offset="0.55" stopColor={MAGENTA} stopOpacity={pinkO * 0.4} />
          <Stop offset="1"   stopColor={PINK} stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id="purpleGlow" cx="50%" cy="50%" r="50%">
          <Stop offset="0"   stopColor={PURPLE} stopOpacity={purpO} />
          <Stop offset="1"   stopColor={PURPLE} stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id="quoteGlow" cx="50%" cy="50%" r="50%">
          <Stop offset="0"   stopColor={MAGENTA} stopOpacity={glowO} />
          <Stop offset="1"   stopColor={MAGENTA} stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id="glassBlob" cx="50%" cy="42%" r="60%">
          <Stop offset="0"   stopColor="#FFFFFF" stopOpacity={dark ? 0.05 : 0.16} />
          <Stop offset="0.5" stopColor={PINK} stopOpacity={glassO} />
          <Stop offset="1"   stopColor={PINK} stopOpacity="0" />
        </RadialGradient>
        <SvgLinearGradient id="arc" x1="0" y1="1" x2="1" y2="0">
          <Stop offset="0"   stopColor={PURPLE} stopOpacity="0" />
          <Stop offset="0.5" stopColor={PURPLE} stopOpacity={arcO} />
          <Stop offset="1"   stopColor={MAGENTA} stopOpacity="0" />
        </SvgLinearGradient>
      </Defs>

      {/* Faint radial glow behind the quote (upper-left) */}
      <Circle cx="20" cy="16" r="34" fill="url(#quoteGlow)" />

      {/* Large blurred pink circle, partially off the top-right corner */}
      <Circle cx="96" cy="6" r="58" fill="url(#pinkCircle)" />

      {/* Purple glow in the opposite (bottom-left) corner */}
      <Circle cx="4" cy="98" r="48" fill="url(#purpleGlow)" />

      {/* A thin gradient arc sweeping the bottom-left */}
      <Path d="M -12 116 A 78 78 0 0 1 74 128" stroke="url(#arc)" strokeWidth="1.4" fill="none" strokeLinecap="round" />

      {/* Translucent glass blob near the bottom */}
      <Ellipse cx="56" cy="94" rx="46" ry="20" fill="url(#glassBlob)" />
    </Svg>
  );
}

export function InspirationBackdrop({ darkMode, reducedMotion }: { darkMode: boolean; reducedMotion: boolean }) {
  const floatA = useRef(new Animated.Value(0)).current; // pink circle drift
  const floatB = useRef(new Animated.Value(0)).current; // purple glow drift (opposite)
  const breathe = useRef(new Animated.Value(1)).current; // quote-glow breathing

  useEffect(() => {
    if (reducedMotion) { floatA.setValue(0); floatB.setValue(0); breathe.setValue(1); return; }
    const loops = [
      Animated.loop(Animated.sequence([
        Animated.timing(floatA, { toValue: 1, duration: 9000, useNativeDriver: true }),
        Animated.timing(floatA, { toValue: 0, duration: 9000, useNativeDriver: true }),
      ])),
      Animated.loop(Animated.sequence([
        Animated.timing(floatB, { toValue: 1, duration: 11000, useNativeDriver: true }),
        Animated.timing(floatB, { toValue: 0, duration: 11000, useNativeDriver: true }),
      ])),
      Animated.loop(Animated.sequence([
        Animated.timing(breathe, { toValue: 1, duration: 4200, useNativeDriver: true }),
        Animated.timing(breathe, { toValue: 0.72, duration: 4200, useNativeDriver: true }),
      ])),
    ];
    loops.forEach(l => l.start());
    return () => loops.forEach(l => l.stop());
  }, [reducedMotion]);

  const scene = useMemo(() => <Scene dark={darkMode} />, [darkMode]);

  const aX = floatA.interpolate({ inputRange: [0, 1], outputRange: [-4, 4] });
  const aY = floatA.interpolate({ inputRange: [0, 1], outputRange: [-3, 3] });
  const bX = floatB.interpolate({ inputRange: [0, 1], outputRange: [3, -3] });
  const bY = floatB.interpolate({ inputRange: [0, 1], outputRange: [2, -2] });

  // The two drifting glow layers reuse the same scene, offset & masked by opacity
  // so only their large shapes read; the base scene carries the crisp arc/blob.
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: breathe }]}>
        {scene}
      </Animated.View>
      {/* Gentle parallax drift on two soft copies for ambient motion */}
      {!reducedMotion && (
        <>
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: 0.5, transform: [{ translateX: aX }, { translateY: aY }] }]}>
            <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
              <Defs>
                <RadialGradient id="driftPink" cx="50%" cy="50%" r="50%">
                  <Stop offset="0" stopColor={PINK} stopOpacity={darkMode ? 0.06 : 0.045} />
                  <Stop offset="1" stopColor={PINK} stopOpacity="0" />
                </RadialGradient>
              </Defs>
              <Circle cx="96" cy="6" r="58" fill="url(#driftPink)" />
            </Svg>
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: 0.5, transform: [{ translateX: bX }, { translateY: bY }] }]}>
            <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
              <Defs>
                <RadialGradient id="driftPurple" cx="50%" cy="50%" r="50%">
                  <Stop offset="0" stopColor={PURPLE} stopOpacity={darkMode ? 0.055 : 0.04} />
                  <Stop offset="1" stopColor={PURPLE} stopOpacity="0" />
                </RadialGradient>
              </Defs>
              <Circle cx="4" cy="98" r="48" fill="url(#driftPurple)" />
            </Svg>
          </Animated.View>
        </>
      )}
    </View>
  );
}

export default InspirationBackdrop;
