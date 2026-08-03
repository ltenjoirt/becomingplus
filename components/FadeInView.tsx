import React, { useEffect, useRef } from "react";
import { Animated, Easing, ViewStyle } from "react-native";

// Shared subtle mount entrance — fade + gentle rise. Used across the Grow
// category screens so the whole experience feels like one cohesive platform
// rather than a set of separate pages. Native-driven; respects an optional
// stagger delay for sequential reveals.
export function FadeInView({
  children, delay = 0, rise = 10, style,
}: {
  children: React.ReactNode;
  delay?: number;
  rise?: number;
  style?: ViewStyle | ViewStyle[];
}) {
  const opacity    = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(rise)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity,    { toValue: 1, duration: 320, delay, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 300, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Animated.View style={[style as any, { opacity, transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );
}
