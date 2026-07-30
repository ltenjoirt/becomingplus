import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";

// ── RoleReveal (reusable multiplayer) ─────────────────────────────────────────
// An exciting spring-in reveal of the player's role for the round. Reusable for
// any role-based multiplayer game (artist/guesser, attacker/defender, …).
// Fires onDone after the reveal settles so the caller can advance.
// ──────────────────────────────────────────────────────────────────────────────

export function RoleReveal({ icon, title, subtitle, accent, roundLabel, onDone }: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  accent: string;
  roundLabel?: string;
  onDone?: () => void;
}) {
  const { colors } = useTheme();
  const scale = useRef(new Animated.Value(0.7)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, speed: 12, bounciness: 10, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(rise, { toValue: 0, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
    const t = setTimeout(() => onDone?.(), 1600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Animated.View style={[S.wrap, { opacity, transform: [{ translateY: rise }] }]}>
      {!!roundLabel && <Text style={[S.round, { color: colors.mutedForeground }]}>{roundLabel}</Text>}
      <Animated.View style={[S.badge, { backgroundColor: accent + "1A", borderColor: accent + "40", transform: [{ scale }] }]}>
        <Ionicons name={icon} size={46} color={accent} />
      </Animated.View>
      <Text style={[S.title, { color: colors.foreground }]}>{title}</Text>
      <Text style={[S.subtitle, { color: colors.mutedForeground }]}>{subtitle}</Text>
    </Animated.View>
  );
}

const S = StyleSheet.create({
  wrap: { alignItems: "center", gap: 10, paddingHorizontal: 20 },
  round: { fontSize: 13, fontWeight: "800", letterSpacing: 1.2, textTransform: "uppercase" },
  badge: { width: 96, height: 96, borderRadius: 30, borderWidth: 1.5, alignItems: "center", justifyContent: "center", marginVertical: 4 },
  title: { fontSize: 25, fontWeight: "900", letterSpacing: -0.5, textAlign: "center" },
  subtitle: { fontSize: 15, fontWeight: "600", lineHeight: 21, textAlign: "center" },
});

export default RoleReveal;
