import React, { useEffect, useMemo, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import Svg, {
  Defs, LinearGradient as SvgLinearGradient, RadialGradient, Stop,
  Rect, Circle, Path, Ellipse, G,
} from "react-native-svg";

// ─────────────────────────────────────────────────────────────────────────────
// ScriptureBackdrop — the immersive canvas behind the devotional Scripture page.
//
// A quiet sunrise over layered hills, drawn entirely in code (SVG gradients +
// silhouettes + a soft radial sun glow) so it needs no image assets and scales
// crisply on every iPhone. It is its own reverent "dawn" theme with a warmer
// light variant and a deeper night-dawn dark variant — both keep enough tonal
// depth that near-white scripture text stays high-contrast on top (the caller
// also lays a readability scrim over this).
//
// Motion is a single slow parallax drift of the whole scene (cheap, native-
// driven, never reveals the card edge because the scene is scaled up slightly).
// It is fully disabled when Reduce Motion is on. The rendered scene is memoized
// on [darkMode] so scrolling / re-renders never rebuild the vector artwork.
// ─────────────────────────────────────────────────────────────────────────────

type Palette = {
  skyTop: string; skyMid: string; skyLow: string;
  horizon: string; sunCore: string; sunEdge: string;
  hillBack: string; hillMid: string; hillFront: string;
  haze: string;
};

const LIGHT: Palette = {
  skyTop:  "#2E3C6E", skyMid: "#6C5A9E", skyLow: "#B77BA0",
  horizon: "#F2AE6A", sunCore: "#FFE9B8", sunEdge: "#F7B55E",
  hillBack: "#7B5D92", hillMid: "#573F73", hillFront: "#3B2B54",
  haze: "#F4C078",
};

const DARK: Palette = {
  skyTop:  "#0B1026", skyMid: "#241A3E", skyLow: "#4A2C4E",
  horizon: "#9A4A2E", sunCore: "#FFD79A", sunEdge: "#E8863C",
  hillBack: "#2A1F42", hillMid: "#1B1433", hillFront: "#100B22",
  haze: "#7A3B2A",
};

// The vector scene is static per palette — memoized so it is built once, not on
// every parent render / carousel scroll frame.
const Scene = React.memo(function Scene({ dark }: { dark: boolean }) {
  const p = dark ? DARK : LIGHT;
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
      <Defs>
        <SvgLinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0"    stopColor={p.skyTop} />
          <Stop offset="0.45" stopColor={p.skyMid} />
          <Stop offset="0.72" stopColor={p.skyLow} />
          <Stop offset="0.9"  stopColor={p.horizon} />
        </SvgLinearGradient>
        <RadialGradient id="sun" cx="50%" cy="50%" r="50%">
          <Stop offset="0"    stopColor={p.sunCore} stopOpacity="1" />
          <Stop offset="0.5"  stopColor={p.sunEdge} stopOpacity="0.55" />
          <Stop offset="1"    stopColor={p.sunEdge} stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id="haze" cx="50%" cy="50%" r="50%">
          <Stop offset="0"   stopColor={p.haze} stopOpacity="0.55" />
          <Stop offset="1"   stopColor={p.haze} stopOpacity="0" />
        </RadialGradient>
        {/* Vertical depth so the top of the sky reads a touch darker. */}
        <SvgLinearGradient id="depth" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0"   stopColor="#000000" stopOpacity={dark ? "0.28" : "0.16"} />
          <Stop offset="0.4" stopColor="#000000" stopOpacity="0" />
        </SvgLinearGradient>
      </Defs>

      {/* Sky */}
      <Rect x="0" y="0" width="100" height="100" fill="url(#sky)" />
      <Rect x="0" y="0" width="100" height="100" fill="url(#depth)" />

      {/* Soft light bands drifting across the upper sky (clouds) */}
      <Ellipse cx="30" cy="26" rx="34" ry="4.2" fill="#FFFFFF" opacity={dark ? 0.05 : 0.10} />
      <Ellipse cx="72" cy="38" rx="26" ry="3.2" fill="#FFFFFF" opacity={dark ? 0.04 : 0.08} />

      {/* Sun glow + core, low on the horizon so the hills rise in front of it */}
      <Circle cx="50" cy="70" r="34" fill="url(#sun)" />
      <Circle cx="50" cy="70" r="9"  fill={p.sunCore} opacity={dark ? 0.9 : 0.95} />

      {/* Warm haze where the sun meets the land */}
      <Ellipse cx="50" cy="74" rx="60" ry="10" fill="url(#haze)" />

      {/* Layered hills (back → front, receding tints) */}
      <Path d="M0 73 Q 26 63 50 69 T 100 65 L100 100 L0 100 Z" fill={p.hillBack}  opacity={0.92} />
      <Path d="M0 81 Q 32 71 56 79 T 100 75 L100 100 L0 100 Z" fill={p.hillMid}   opacity={0.96} />
      <Path d="M0 91 Q 36 83 63 89 T 100 87 L100 100 L0 100 Z" fill={p.hillFront} />

      {/* A faint path of light down the centre — a quiet "way forward" */}
      <G opacity={dark ? 0.14 : 0.20}>
        <Path d="M48 100 L50 78 L52 100 Z" fill={p.sunCore} />
      </G>
    </Svg>
  );
});

function ScriptureBackdropBase({ darkMode, reducedMotion }: { darkMode: boolean; reducedMotion: boolean }) {
  const drift = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) { drift.setValue(0); return; }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, { toValue: 1, duration: 16000, useNativeDriver: true }),
        Animated.timing(drift, { toValue: 0, duration: 16000, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reducedMotion, drift]);

  const translateX = drift.interpolate({ inputRange: [0, 1], outputRange: [-4, 4] });
  const translateY = drift.interpolate({ inputRange: [0, 1], outputRange: [3, -3] });

  const scene = useMemo(() => <Scene dark={darkMode} />, [darkMode]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          // Slight upscale so the parallax drift never exposes the card edge.
          { transform: [{ scale: 1.08 }, { translateX }, { translateY }] },
        ]}
      >
        {scene}
      </Animated.View>
    </View>
  );
}

export const ScriptureBackdrop = React.memo(ScriptureBackdropBase);
