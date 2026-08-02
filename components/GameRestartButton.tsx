import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

// Subtle in-game "Start Over" affordance for a game header — icon-only so it
// doesn't clutter. Pair with the shared hook:
//   const { restart, restarting } = useGameRestart(session.id);
export function GameRestartButton({ onPress, color, disabled }: { onPress: () => void; color: string; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={12}
      style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}
      accessibilityRole="button"
      accessibilityLabel="Start over"
    >
      <Ionicons name="refresh" size={22} color={color} />
    </Pressable>
  );
}

// "Starting Over…" progress overlay. A plain View (not a Modal), so it's safe to
// render inside a game screen that is itself a full-screen Modal and never blocks
// the navigation into the fresh session.
export function StartingOverOverlay({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <View style={oS.overlay}>
      <ActivityIndicator size="large" color="#fff" />
      <Text style={oS.text}>Starting Over…</Text>
    </View>
  );
}

const oS = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.6)", alignItems: "center", justifyContent: "center", gap: 14, zIndex: 50 },
  text: { fontSize: 16, fontWeight: "800", color: "#fff" },
});
