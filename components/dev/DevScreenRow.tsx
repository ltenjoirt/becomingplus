import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import type { DevRoute } from "../../utils/dev/devRoutes";

// ─────────────────────────────────────────────────────────────────────────────
// A single row in the dev Screen Picker. Presentational only — openability and
// the disabled reason are computed by the picker and passed in.
// ─────────────────────────────────────────────────────────────────────────────

export function DevScreenRow({
  route, openable, reason, onPress,
}: {
  route: DevRoute;
  openable: boolean;
  reason?: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      disabled={!openable}
      accessibilityRole="button"
      accessibilityState={{ disabled: !openable }}
      accessibilityLabel={openable ? `Open ${route.displayName}` : `${route.displayName} — ${reason ?? "unavailable"}`}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: colors.card, borderColor: colors.border },
        !openable && { opacity: 0.5 },
        pressed && openable && { opacity: 0.7 },
      ]}
    >
      <View style={styles.textWrap}>
        <Text style={[styles.label, { color: colors.foreground }]} numberOfLines={2}>
          {route.displayName}
        </Text>
        {openable ? (
          <Text style={[styles.path, { color: colors.mutedForeground }]} numberOfLines={1} ellipsizeMode="middle">
            {route.pathname}
          </Text>
        ) : (
          <Text style={[styles.reason, { color: colors.mutedForeground }]} numberOfLines={2}>
            {reason}
          </Text>
        )}
      </View>
      <Ionicons
        name={openable ? "chevron-forward" : "lock-closed-outline"}
        size={openable ? 16 : 15}
        color={colors.mutedForeground}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 56, // accessible touch target
  },
  textWrap: { flex: 1 },
  label: { fontSize: 15, fontWeight: "700" },
  path: { fontSize: 12, fontWeight: "500", marginTop: 2 },
  reason: { fontSize: 12, fontWeight: "600", marginTop: 2, fontStyle: "italic" },
});
