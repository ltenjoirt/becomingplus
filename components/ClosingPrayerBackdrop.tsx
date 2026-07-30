import React, { useEffect, useMemo, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import Svg, {
  Defs, LinearGradient as SvgLinearGradient, RadialGradient, Stop,
  Rect, Circle, Path,
} from "react-native-svg";

// ─────────────────────────────────────────────────────────────────────────────
// ClosingPrayerBackdrop — the immersive canvas behind the devotional Closing
// Prayer page. Deliberately the EVENING bookend to ScriptureBackdrop's sunrise:
// a dusk sky with the first stars appearing, a warm setting-sun glow low on a
// mountain horizon, and layered dark hills. Drawn entirely in code (no image
// assets); soft-violet/amber light and deep-blue dark variants both keep enough
// depth for near-white text (the caller also lays a readability scrim over this).
//
// Motion is a single slow parallax drift (native-driven, scaled up so the edge
// never shows), disabled under Reduce Motion. Memoized on [darkMode].
// ─────────────────────────────────────────────────────────────────────────────

type Palette = {
  skyTop: string; skyMid: string; skyLow: string; horizon: string;
  sun: string; star: string; hillBack: string; hillMid: string; hillFront: string;
};

const LIGHT: Palette = {
  skyTop: "#2A2A5A", skyMid: "#5A4A82", skyLow: "#9A6A72", horizon: "#EEA65C",
  sun: "#F7CE8E", star: "#FFFFFF", hillBack: "#4A3A66", hillMid: "#33284C", hillFront: "#221934",
};

const DARK: Palette = {
  skyTop: "#0A0A1E", skyMid: "#1E1838", skyLow: "#3E2440", horizon: "#9A5230",
  sun: "#F0B466", star: "#EAECFF", hillBack: "#211A38", hillMid: "#161028", hillFront: "#0C0819",
};

// Fixed star field (module constant so it never re-randomizes across renders).
const STARS = [
  { x: 16, y: 14, r: 0.7, o: 0.9 }, { x: 30, y: 22, r: 0.5, o: 0.6 },
  { x: 44, y: 12, r: 0.6, o: 0.8 }, { x: 62, y: 18, r: 0.5, o: 0.55 },
  { x: 78, y: 12, r: 0.8, o: 0.95 }, { x: 88, y: 24, r: 0.5, o: 0.6 },
  { x: 24, y: 32, r: 0.5, o: 0.5 }, { x: 70, y: 30, r: 0.6, o: 0.7 },
  { x: 52, y: 26, r: 0.45, o: 0.5 }, { x: 10, y: 26, r: 0.5, o: 0.6 },
];

const Scene = React.memo(function Scene({ dark }: { dark: boolean }) {
  const p = dark ? DARK : LIGHT;
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
      <Defs>
        <SvgLinearGradient id="csky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0"    stopColor={p.skyTop} />
          <Stop offset="0.42" stopColor={p.skyMid} />
          <Stop offset="0.72" stopColor={p.skyLow} />
          <Stop offset="0.9"  stopColor={p.horizon} />
        </SvgLinearGradient>
        <RadialGradient id="csun" cx="50%" cy="50%" r="50%">
          <Stop offset="0"    stopColor={p.sun} stopOpacity="0.95" />
          <Stop offset="0.5"  stopColor={p.sun} stopOpacity="0.4" />
          <Stop offset="1"    stopColor={p.sun} stopOpacity="0" />
        </RadialGradient>
        <SvgLinearGradient id="cdepth" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0"   stopColor="#000000" stopOpacity={dark ? 0.34 : 0.22} />
          <Stop offset="0.42" stopColor="#000000" stopOpacity="0" />
        </SvgLinearGradient>
      </Defs>

      {/* Dusk sky */}
      <Rect x="0" y="0" width="100" height="100" fill="url(#csky)" />
      <Rect x="0" y="0" width="100" height="100" fill="url(#cdepth)" />

      {/* First stars appearing in the upper sky */}
      {STARS.map((s, i) => (
        <Circle key={i} cx={s.x} cy={s.y} r={s.r} fill={p.star} opacity={dark ? s.o : s.o * 0.7} />
      ))}

      {/* Warm setting-sun glow low on the horizon */}
      <Circle cx="50" cy="80" r="30" fill="url(#csun)" />
      <Circle cx="50" cy="80" r="7"  fill={p.sun} opacity={dark ? 0.85 : 0.9} />

      {/* Layered evening hills (back → front) */}
      <Path d="M0 78 Q 26 70 50 75 T 100 72 L100 100 L0 100 Z" fill={p.hillBack}  opacity={0.92} />
      <Path d="M0 86 Q 30 79 56 84 T 100 82 L100 100 L0 100 Z" fill={p.hillMid}   opacity={0.96} />
      <Path d="M0 93 Q 34 87 62 91 T 100 90 L100 100 L0 100 Z" fill={p.hillFront} />
    </Svg>
  );
});

function ClosingPrayerBackdropBase({ darkMode, reducedMotion }: { darkMode: boolean; reducedMotion: boolean }) {
  const drift = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) { drift.setValue(0); return; }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, { toValue: 1, duration: 17000, useNativeDriver: true }),
        Animated.timing(drift, { toValue: 0, duration: 17000, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reducedMotion, drift]);

  const translateX = drift.interpolate({ inputRange: [0, 1], outputRange: [-4, 4] });
  const translateY = drift.interpolate({ inputRange: [0, 1], outputRange: [2, -2] });

  const scene = useMemo(() => <Scene dark={darkMode} />, [darkMode]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale: 1.08 }, { translateX }, { translateY }] }]}>
        {scene}
      </Animated.View>
    </View>
  );
}

export const ClosingPrayerBackdrop = React.memo(ClosingPrayerBackdropBase);
