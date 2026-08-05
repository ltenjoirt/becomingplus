import React, { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { useTheme } from "../../context/ThemeContext";

// ── GameTimer (reusable multiplayer) ──────────────────────────────────────────
// A smooth countdown bar + seconds label driven by a shared `startedAt` (ISO)
// and a duration, so both devices show the same clock. Depletes fluidly, turns
// to a warning color under ~10s, and fires onExpire exactly once. Reusable for
// any timed multiplayer round.
// ──────────────────────────────────────────────────────────────────────────────

export function GameTimer({ startedAt, durationSec, accent, onExpire, stopped }: {
  startedAt: string | null;
  durationSec: number;
  accent: string;
  onExpire?: () => void;
  // When true the countdown is CANCELLED — the interval is torn down and onExpire
  // can never fire. Used to end a round the instant it's solved, so a correct
  // guess never has to wait for (or be overridden by) the clock.
  stopped?: boolean;
}) {
  const { colors } = useTheme();
  const startMs = startedAt ? Date.parse(startedAt) : Date.now();
  const [remaining, setRemaining] = useState(durationSec);
  const width = useRef(new Animated.Value(1)).current;
  const firedRef = useRef(false);

  useEffect(() => {
    if (stopped) return;                 // cancelled — no ticking, no expire callback
    firedRef.current = false;
    const tick = () => {
      const elapsed = (Date.now() - startMs) / 1000;
      const left = Math.max(0, durationSec - elapsed);
      setRemaining(left);
      Animated.timing(width, { toValue: left / durationSec, duration: 240, useNativeDriver: false }).start();
      if (left <= 0 && !firedRef.current) { firedRef.current = true; onExpire?.(); }
    };
    tick();
    const iv = setInterval(tick, 250);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startedAt, durationSec, stopped]);

  const secs = Math.ceil(remaining);
  const warn = secs <= 10;
  const barColor = warn ? "#E1607E" : accent;

  // Heartbeat pulse on the seconds label once we cross into the warning window.
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!warn) { pulse.setValue(1); return; }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1.22, duration: 300, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 1, duration: 500, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [warn, pulse]);

  return (
    <View style={S.wrap}>
      <View style={[S.track, { backgroundColor: colors.border + "40" }]}>
        <Animated.View style={[S.fill, { backgroundColor: barColor, width: width.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) }]} />
      </View>
      <Animated.Text style={[S.secs, { color: warn ? "#E1607E" : colors.foreground, transform: [{ scale: pulse }] }]}>{secs}s</Animated.Text>
    </View>
  );
}

const S = StyleSheet.create({
  wrap: { flexDirection: "row", alignItems: "center", gap: 10, width: "100%" },
  track: { flex: 1, height: 8, borderRadius: 4, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 4 },
  secs: { fontSize: 15, fontWeight: "900", minWidth: 40, textAlign: "right" },
});

export default GameTimer;
