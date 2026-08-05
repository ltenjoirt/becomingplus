import React, { useEffect, useRef } from "react";
import { Animated, ViewStyle, StyleProp } from "react-native";

// ── FadeIn — subtle mount entrance (Phase 9 polish) ────────────────────────────
// Fades + lifts its children in once, on mount. Because React keeps instances by
// key, existing list rows never re-animate on state changes — only newly added
// rows (and a fresh screen entrance) play. Transform + opacity → native-driven.

export function FadeIn({
  children, delay = 0, duration = 320, offset = 8, style,
}: {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  offset?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const v = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration, delay, useNativeDriver: true }).start();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Animated.View
      style={[
        style,
        { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [offset, 0] }) }] },
      ]}
    >
      {children}
    </Animated.View>
  );
}
