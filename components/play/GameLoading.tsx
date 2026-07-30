import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import Svg, { Rect, Circle, Line } from "react-native-svg";
import { useTheme } from "../../context/ThemeContext";

// ─────────────────────────────────────────────────────────────────────────────
// GameLoading — a premium replacement for the generic spinner: three game
// pieces (an X, an O tile, and a checker) that gently "assemble" in a loop,
// tinted in the Us+ accent. Purely decorative; the label carries the a11y text.
// Used wherever a Play Together session/board is loading.
// ─────────────────────────────────────────────────────────────────────────────

export function GameLoading({ label = "Setting up…", accent }: { label?: string; accent?: string }) {
  const { colors } = useTheme();
  const tint = accent ?? colors.primary ?? "#EC4899";
  const a = [useRef(new Animated.Value(0.35)).current, useRef(new Animated.Value(0.35)).current, useRef(new Animated.Value(0.35)).current];

  useEffect(() => {
    const seq = a.map((v, i) =>
      Animated.sequence([
        Animated.delay(i * 180),
        Animated.loop(Animated.sequence([
          Animated.timing(v, { toValue: 1, duration: 480, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(v, { toValue: 0.35, duration: 480, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        ])),
      ])
    );
    Animated.parallel(seq).start();
    return () => a.forEach(v => v.stopAnimation());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const piece = (i: number, node: React.ReactNode) => (
    <Animated.View style={{ opacity: a[i], transform: [{ scale: a[i].interpolate({ inputRange: [0.35, 1], outputRange: [0.9, 1] }) }] }}>
      <Svg width={38} height={38} viewBox="0 0 40 40">{node}</Svg>
    </Animated.View>
  );

  return (
    <View style={S.wrap} accessibilityRole="progressbar" accessibilityLabel={label}>
      <View style={S.row}>
        {piece(0, <>
          <Line x1={10} y1={10} x2={30} y2={30} stroke={tint} strokeWidth={6} strokeLinecap="round" />
          <Line x1={30} y1={10} x2={10} y2={30} stroke={tint} strokeWidth={6} strokeLinecap="round" />
        </>)}
        {piece(1, <Rect x={7} y={7} width={26} height={26} rx={7} fill="none" stroke={tint} strokeWidth={6} />)}
        {piece(2, <Circle cx={20} cy={20} r={13} fill={tint} />)}
      </View>
      <Text style={[S.label, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

const S = StyleSheet.create({
  wrap: { alignItems: "center", justifyContent: "center", gap: 16 },
  row: { flexDirection: "row", alignItems: "center", gap: 14 },
  label: { fontSize: 14, fontWeight: "600" },
});

export default GameLoading;
