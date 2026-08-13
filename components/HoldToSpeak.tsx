import React, { useEffect, useRef, useState } from "react";
import { View, Text, Pressable, StyleSheet, Animated, Easing } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useTheme, FullThemeColors } from "../context/ThemeContext";

// ─────────────────────────────────────────────────────────────────────────────
// Hold-to-speak control.
//
// The user presses and holds while saying the statement out loud. The hold is
// an act of INTENTION, not verification: no microphone permission is requested,
// no audio is captured, and the app makes no claim about what was actually
// said. The bar simply requires the user to stay with the statement for a
// moment rather than tapping past it.
//
// Releasing early rewinds rather than failing — nothing here should feel like a
// test the user can get wrong.
// ─────────────────────────────────────────────────────────────────────────────

export const HOLD_DURATION_MS = 2600;

export function HoldToSpeak({ onComplete, label = "HOLD WHILE YOU SAY IT" }: {
  onComplete: () => void;
  label?: string;
}) {
  const { colors } = useTheme();
  const S = React.useMemo(() => makeStyles(colors), [colors]);

  const progress = useRef(new Animated.Value(0)).current;
  const scale    = useRef(new Animated.Value(1)).current;
  const [holding, setHolding] = useState(false);
  const [done,    setDone]    = useState(false);
  const anim = useRef<Animated.CompositeAnimation | null>(null);

  // Reset whenever the control is reused for the next statement.
  useEffect(() => () => { anim.current?.stop(); }, []);

  const start = () => {
    if (done) return;
    setHolding(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    Animated.spring(scale, { toValue: 0.98, useNativeDriver: true, speed: 40, bounciness: 4 }).start();

    anim.current = Animated.timing(progress, {
      toValue: 1,
      duration: HOLD_DURATION_MS * (1 - ((progress as any).__getValue?.() ?? 0)),
      easing: Easing.linear,
      useNativeDriver: false,   // width interpolation
    });
    anim.current.start(({ finished }) => {
      if (!finished) return;
      setDone(true);
      setHolding(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 20, bounciness: 8 }).start();
      onComplete();
    });
  };

  const cancel = () => {
    if (done) return;
    setHolding(false);
    anim.current?.stop();
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 30, bounciness: 6 }).start();
    // Rewind rather than fail — releasing early isn't a mistake.
    Animated.timing(progress, { toValue: 0, duration: 220, easing: Easing.out(Easing.ease), useNativeDriver: false }).start();
  };

  return (
    <View style={{ gap: 12 }}>
      <Text style={[S.hint, { color: colors.mutedForeground }]}>
        {done ? "SPOKEN" : holding ? "KEEP GOING…" : label}
      </Text>

      <Pressable
        onPressIn={start}
        onPressOut={cancel}
        disabled={done}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint="Press and hold while you say the statement out loud"
      >
        <Animated.View style={[S.track, { borderColor: colors.border + "70" }, { transform: [{ scale }] }]}>
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              { width: progress.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) },
            ]}
          >
            <LinearGradient
              colors={[colors.primary, colors.purple]}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>

          <View style={S.trackInner}>
            <Ionicons
              name={done ? "checkmark-circle" : "mic-outline"}
              size={20}
              color={done ? "#fff" : colors.foreground}
            />
            <Text style={[S.trackText, { color: done ? "#fff" : colors.foreground }]}>
              {done ? "Said it" : "Hold"}
            </Text>
          </View>
        </Animated.View>
      </Pressable>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  hint: { fontSize: 10, fontWeight: "800", letterSpacing: 1.2, textAlign: "center" },
  track: {
    height: 62, borderRadius: 18, overflow: "hidden",
    borderWidth: 1, backgroundColor: c.card,
    alignItems: "center", justifyContent: "center",
  },
  trackInner: { flexDirection: "row", alignItems: "center", gap: 10 },
  trackText:  { fontSize: 16, fontWeight: "700" },
});
