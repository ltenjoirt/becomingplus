import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import { useTheme } from "../../context/ThemeContext";

// ── ReadyCountdown (reusable multiplayer) ─────────────────────────────────────
// A premium "get ready" countdown. While `active`, it ticks from `seconds` to 0
// with a soft scale/opacity pop per tick, then fires onComplete once. If `active`
// goes false (e.g. a partner drops), it resets and holds — so the game only
// starts when both are still connected. Reusable by any multiplayer lobby.
// ──────────────────────────────────────────────────────────────────────────────

export function ReadyCountdown({ active, seconds = 3, accent, onComplete, goLabel = "Go!" }: {
  active: boolean; seconds?: number; accent: string; onComplete: () => void; goLabel?: string;
}) {
  const { colors } = useTheme();
  const [n, setN] = useState(seconds);
  const scale = useRef(new Animated.Value(0.6)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const firedRef = useRef(false);

  useEffect(() => {
    if (!active) { setN(seconds); firedRef.current = false; return; }
    let current = seconds;
    setN(current);
    const pop = () => {
      scale.setValue(0.6); opacity.setValue(0);
      Animated.parallel([
        Animated.spring(scale, { toValue: 1, speed: 14, bounciness: 8, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      ]).start();
    };
    pop();
    const iv = setInterval(() => {
      current -= 1;
      if (current <= 0) {
        clearInterval(iv);
        setN(0);
        if (!firedRef.current) { firedRef.current = true; onComplete(); }
        return;
      }
      setN(current);
      pop();
    }, 850);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, seconds]);

  return (
    <View style={S.wrap} accessibilityRole="timer" accessibilityLabel={`Starting in ${n}`}>
      <Text style={[S.label, { color: colors.mutedForeground }]}>Starting in</Text>
      <Animated.View style={[S.ring, { borderColor: accent, opacity, transform: [{ scale }] }]}>
        <Text style={[S.num, { color: accent }]}>{n > 0 ? n : goLabel}</Text>
      </Animated.View>
    </View>
  );
}

const S = StyleSheet.create({
  wrap: { alignItems: "center", gap: 12, marginTop: 22 },
  label: { fontSize: 13, fontWeight: "700", letterSpacing: 0.4 },
  ring: { width: 96, height: 96, borderRadius: 48, borderWidth: 4, alignItems: "center", justifyContent: "center" },
  num: { fontSize: 42, fontWeight: "900" },
});

export default ReadyCountdown;
