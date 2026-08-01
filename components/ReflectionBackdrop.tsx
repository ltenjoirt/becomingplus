import React, { useEffect, useMemo, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import Svg, {
  Defs, LinearGradient as SvgLinearGradient, RadialGradient, Stop,
  Rect, Path, Ellipse, G,
} from "react-native-svg";

// ─────────────────────────────────────────────────────────────────────────────
// ReflectionBackdrop — the immersive canvas behind the devotional Reflection page.
//
// A cooler, contemplative counterpart to ScriptureBackdrop's sunrise: soft light
// shafts falling over a misty layered valley with a faint path winding toward the
// horizon — a quiet "sit with this" mood. Drawn entirely in code (no image
// assets), it scales crisply on every iPhone and has warm-light / deep-dark
// variants that both keep enough tonal depth for near-white text on top (the
// caller also lays a readability scrim over this).
//
// Motion is a single slow parallax drift of the whole scene (cheap, native-
// driven, scaled up so the edge never shows), fully disabled under Reduce Motion.
// The vector scene is memoized on [darkMode] so scrolling never rebuilds it.
// ─────────────────────────────────────────────────────────────────────────────

type Palette = {
  skyTop: string; skyMid: string; skyLow: string; horizon: string;
  ray: string; hillBack: string; hillMid: string; hillFront: string; mist: string;
};

const LIGHT: Palette = {
  skyTop: "#3B5A73", skyMid: "#6E7BA6", skyLow: "#B096AE", horizon: "#E7C39A",
  ray: "#FFF6E2", hillBack: "#70849A", hillMid: "#4F6479", hillFront: "#33475A", mist: "#FFFFFF",
};

const DARK: Palette = {
  skyTop: "#0C1626", skyMid: "#1E2A44", skyLow: "#38334E", horizon: "#6E5240",
  ray: "#FFE9C6", hillBack: "#233343", hillMid: "#16222F", hillFront: "#0C141E", mist: "#8CA0B4",
};

const Scene = React.memo(function Scene({ dark }: { dark: boolean }) {
  const p = dark ? DARK : LIGHT;
  const rayOp  = dark ? 0.07 : 0.11;
  const mistOp = dark ? 0.05 : 0.10;
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
      <Defs>
        <SvgLinearGradient id="rsky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0"    stopColor={p.skyTop} />
          <Stop offset="0.44" stopColor={p.skyMid} />
          <Stop offset="0.72" stopColor={p.skyLow} />
          <Stop offset="0.92" stopColor={p.horizon} />
        </SvgLinearGradient>
        <RadialGradient id="rglow" cx="50%" cy="34%" r="55%">
          <Stop offset="0"   stopColor={p.ray} stopOpacity={dark ? 0.22 : 0.34} />
          <Stop offset="1"   stopColor={p.ray} stopOpacity="0" />
        </RadialGradient>
        <SvgLinearGradient id="rdepth" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0"   stopColor="#000000" stopOpacity={dark ? 0.26 : 0.14} />
          <Stop offset="0.4" stopColor="#000000" stopOpacity="0" />
        </SvgLinearGradient>
      </Defs>

      {/* Sky + a soft glow high overhead where the light originates */}
      <Rect x="0" y="0" width="100" height="100" fill="url(#rsky)" />
      <Rect x="0" y="0" width="100" height="100" fill="url(#rglow)" />
      <Rect x="0" y="0" width="100" height="100" fill="url(#rdepth)" />

      {/* Light shafts falling from above (god-rays) */}
      <G opacity={rayOp}>
        <Path d="M40 -6 L52 -6 L34 106 L12 106 Z"  fill={p.ray} />
        <Path d="M52 -6 L60 -6 L76 106 L54 106 Z"  fill={p.ray} />
        <Path d="M46 -6 L50 -6 L50 106 L40 106 Z"  fill={p.ray} />
      </G>

      {/* Drifting mist bands */}
      <Ellipse cx="34" cy="52" rx="40" ry="4.5" fill={p.mist} opacity={mistOp} />
      <Ellipse cx="70" cy="60" rx="30" ry="3.4" fill={p.mist} opacity={mistOp * 0.8} />

      {/* Layered misty valley (back → front) */}
      <Path d="M0 66 Q 28 58 52 63 T 100 60 L100 100 L0 100 Z" fill={p.hillBack}  opacity={0.9} />
      <Path d="M0 76 Q 30 69 55 74 T 100 71 L100 100 L0 100 Z" fill={p.hillMid}   opacity={0.95} />
      <Path d="M0 88 Q 34 81 60 86 T 100 84 L100 100 L0 100 Z" fill={p.hillFront} />

      {/* A faint path winding up toward the light */}
      <Path
        d="M50 100 C 46 92 55 86 50 80 C 46 75 52 71 50 66"
        stroke={p.ray} strokeWidth="1.1" fill="none" opacity={dark ? 0.16 : 0.24} strokeLinecap="round"
      />
    </Svg>
  );
});

function ReflectionBackdropBase({ darkMode, reducedMotion }: { darkMode: boolean; reducedMotion: boolean }) {
  const drift = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) { drift.setValue(0); return; }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, { toValue: 1, duration: 18000, useNativeDriver: true }),
        Animated.timing(drift, { toValue: 0, duration: 18000, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reducedMotion, drift]);

  const translateX = drift.interpolate({ inputRange: [0, 1], outputRange: [4, -4] });
  const translateY = drift.interpolate({ inputRange: [0, 1], outputRange: [-3, 3] });

  const scene = useMemo(() => <Scene dark={darkMode} />, [darkMode]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale: 1.08 }, { translateX }, { translateY }] }]}>
        {scene}
      </Animated.View>
    </View>
  );
}

export const ReflectionBackdrop = React.memo(ReflectionBackdropBase);
