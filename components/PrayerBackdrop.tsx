import React, { useEffect, useMemo, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import Svg, {
  Defs, LinearGradient as SvgLinearGradient, RadialGradient, Stop,
  Rect, Circle, Path, Ellipse, G,
} from "react-native-svg";

// ─────────────────────────────────────────────────────────────────────────────
// PrayerBackdrop — the immersive canvas behind the devotional Prayer page.
//
// The Prayer page is the QUIETEST chapter of the same journey, so it stays in the
// exact same sunrise landscape as ScriptureBackdrop — same sky gradient, horizon,
// layered hills, and central path of light (shared LIGHT/DARK palettes) — just
// calmer: a gentler sun glow, soft rays, drifting fog, a few floating light motes,
// and a slight vignette. No cross, no candle — the atmosphere alone carries the
// mood so the prayer card stays the focal point.
//
// Motion is a single slow parallax drift (native-driven, scaled up so the edge
// never shows), disabled under Reduce Motion. Memoized on [darkMode].
// ─────────────────────────────────────────────────────────────────────────────

type Palette = {
  skyTop: string; skyMid: string; skyLow: string; horizon: string;
  sunCore: string; sunEdge: string;
  hillBack: string; hillMid: string; hillFront: string;
  haze: string; mote: string;
};

// Same palettes as ScriptureBackdrop so this reads as the same world.
const LIGHT: Palette = {
  skyTop: "#2E3C6E", skyMid: "#6C5A9E", skyLow: "#B77BA0", horizon: "#F2AE6A",
  sunCore: "#FFE9B8", sunEdge: "#F7B55E",
  hillBack: "#7B5D92", hillMid: "#573F73", hillFront: "#3B2B54",
  haze: "#F4C078", mote: "#FFF3D6",
};

const DARK: Palette = {
  skyTop: "#0B1026", skyMid: "#241A3E", skyLow: "#4A2C4E", horizon: "#9A4A2E",
  sunCore: "#FFD79A", sunEdge: "#E8863C",
  hillBack: "#2A1F42", hillMid: "#1B1433", hillFront: "#100B22",
  haze: "#7A3B2A", mote: "#FFE9C6",
};

// Fixed floating light motes (module constant so they never re-randomize).
const MOTES = [
  { x: 20, y: 30, r: 0.8, o: 0.5 }, { x: 34, y: 21, r: 0.6, o: 0.4 },
  { x: 50, y: 33, r: 0.7, o: 0.45 }, { x: 66, y: 23, r: 0.6, o: 0.4 },
  { x: 80, y: 31, r: 0.8, o: 0.5 }, { x: 44, y: 15, r: 0.5, o: 0.35 },
];

const Scene = React.memo(function Scene({ dark }: { dark: boolean }) {
  const p = dark ? DARK : LIGHT;
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
      <Defs>
        <SvgLinearGradient id="prsky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0"    stopColor={p.skyTop} />
          <Stop offset="0.45" stopColor={p.skyMid} />
          <Stop offset="0.72" stopColor={p.skyLow} />
          <Stop offset="0.9"  stopColor={p.horizon} />
        </SvgLinearGradient>
        {/* Calmer sun glow than Scripture — softer falloff */}
        <RadialGradient id="prsun" cx="50%" cy="50%" r="50%">
          <Stop offset="0"    stopColor={p.sunCore} stopOpacity={dark ? 0.85 : 0.92} />
          <Stop offset="0.5"  stopColor={p.sunEdge} stopOpacity="0.4" />
          <Stop offset="1"    stopColor={p.sunEdge} stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id="prhaze" cx="50%" cy="50%" r="50%">
          <Stop offset="0"   stopColor={p.haze} stopOpacity="0.5" />
          <Stop offset="1"   stopColor={p.haze} stopOpacity="0" />
        </RadialGradient>
        <SvgLinearGradient id="prdepth" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0"   stopColor="#000000" stopOpacity={dark ? 0.3 : 0.18} />
          <Stop offset="0.42" stopColor="#000000" stopOpacity="0" />
        </SvgLinearGradient>
        {/* Slight vignette to seat the readable content */}
        <RadialGradient id="prvign" cx="50%" cy="52%" r="72%">
          <Stop offset="0.58" stopColor="#000000" stopOpacity="0" />
          <Stop offset="1"    stopColor="#000000" stopOpacity={dark ? 0.42 : 0.26} />
        </RadialGradient>
      </Defs>

      {/* Sky */}
      <Rect x="0" y="0" width="100" height="100" fill="url(#prsky)" />
      <Rect x="0" y="0" width="100" height="100" fill="url(#prdepth)" />

      {/* Gentle rays fanning up from the sun (very soft) */}
      <G opacity={dark ? 0.05 : 0.08}>
        <Path d="M50 72 L40 6 L60 6 Z" fill={p.sunCore} />
        <Path d="M50 72 L18 20 L34 8 Z" fill={p.sunCore} />
        <Path d="M50 72 L82 20 L66 8 Z" fill={p.sunCore} />
      </G>

      {/* Floating light motes drifting in the sky */}
      {MOTES.map((m, i) => (
        <Circle key={i} cx={m.x} cy={m.y} r={m.r} fill={p.mote} opacity={dark ? m.o * 0.7 : m.o} />
      ))}

      {/* Soft warm sun glow, low on the horizon so the hills rise in front */}
      <Circle cx="50" cy="72" r="32" fill="url(#prsun)" />
      <Circle cx="50" cy="72" r="8"  fill={p.sunCore} opacity={dark ? 0.8 : 0.88} />

      {/* Warm fog band where the sun meets the land */}
      <Ellipse cx="50" cy="76" rx="64" ry="11" fill="url(#prhaze)" />
      <Ellipse cx="38" cy="70" rx="30" ry="3.4" fill={p.mote} opacity={dark ? 0.05 : 0.09} />
      <Ellipse cx="70" cy="73" rx="26" ry="3.0" fill={p.mote} opacity={dark ? 0.04 : 0.07} />

      {/* Layered hills — hazier/softer than Scripture for a calmer, more distant feel */}
      <Path d="M0 74 Q 26 65 50 70 T 100 67 L100 100 L0 100 Z" fill={p.hillBack}  opacity={0.82} />
      <Path d="M0 82 Q 32 73 56 80 T 100 76 L100 100 L0 100 Z" fill={p.hillMid}   opacity={0.9} />
      <Path d="M0 91 Q 36 84 63 90 T 100 88 L100 100 L0 100 Z" fill={p.hillFront} opacity={0.96} />

      {/* The same faint path of light down the centre — a quiet way forward */}
      <G opacity={dark ? 0.13 : 0.18}>
        <Path d="M48 100 L50 79 L52 100 Z" fill={p.sunCore} />
      </G>

      {/* Slight vignette */}
      <Rect x="0" y="0" width="100" height="100" fill="url(#prvign)" />
    </Svg>
  );
});

function PrayerBackdropBase({ darkMode, reducedMotion }: { darkMode: boolean; reducedMotion: boolean }) {
  const drift = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) { drift.setValue(0); return; }
    // Slower than the other pages — the calmest chapter breathes gently.
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, { toValue: 1, duration: 20000, useNativeDriver: true }),
        Animated.timing(drift, { toValue: 0, duration: 20000, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reducedMotion, drift]);

  const translateX = drift.interpolate({ inputRange: [0, 1], outputRange: [-3, 3] });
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

export const PrayerBackdrop = React.memo(PrayerBackdropBase);
