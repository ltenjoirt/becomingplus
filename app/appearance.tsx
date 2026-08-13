import React, { useMemo, useState } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTheme } from "../context/ThemeContext";
import { USPLUS_THEME, ThemeColors } from "../constants/Themes";

// ─────────────────────────────────────────────────────────────────────────────
// Appearance — Us+ has one official theme (Us+ Classic). The only choice here is
// Light vs Dark. Kept intentionally clean and native-iOS: a single "Display
// Mode" section with two options, each showing a small preview of that mode
// (background / card / brand accents) so the choice is self-demonstrating, and
// the selected one marked with the Us+ pink accent + a checkmark.
// ─────────────────────────────────────────────────────────────────────────────

function ModeOption({
  dark, selected, onPress, colors, S,
}: {
  dark: boolean;
  selected: boolean;
  onPress: () => void;
  colors: ThemeColors;
  S: ReturnType<typeof makeStyles>;
}) {
  // The actual Us+ Classic colors for this mode — so the little preview shows
  // exactly what the app looks like in Light vs Dark.
  const t = dark ? USPLUS_THEME.dark : USPLUS_THEME.light;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${dark ? "Dark" : "Light"} appearance`}
      style={({ pressed }) => [
        S.modeCard,
        {
          backgroundColor: colors.card,
          borderColor: selected ? colors.primary : colors.border + "60",
          borderWidth: selected ? 2 : 1,
        },
        pressed && { opacity: 0.85 },
      ]}
    >
      {/* Mini preview of this display mode */}
      <View style={[S.miniPreview, { backgroundColor: t.background }]}>
        <View style={[S.miniCard, { backgroundColor: t.card, borderColor: t.border }]}>
          <LinearGradient
            colors={t.gradient}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={S.miniBar}
          />
          <View style={[S.miniLine, { width: "72%", backgroundColor: t.foreground + "33" }]} />
          <View style={[S.miniLine, { width: "46%", backgroundColor: t.mutedForeground + "45" }]} />
        </View>
      </View>

      {/* Label + selection indicator */}
      <View style={S.modeFooter}>
        <Ionicons
          name={dark ? "moon" : "sunny"}
          size={15}
          color={selected ? colors.primary : colors.mutedForeground}
        />
        <Text style={[S.modeLabel, { color: selected ? colors.primary : colors.foreground }]}>
          {dark ? "Dark" : "Light"}
        </Text>
        <View style={{ flex: 1 }} />
        {selected ? (
          <View style={[S.check, { backgroundColor: colors.primary }]}>
            <Ionicons name="checkmark" size={11} color="#fff" />
          </View>
        ) : (
          <View style={[S.radio, { borderColor: colors.border }]} />
        )}
      </View>
    </Pressable>
  );
}

export default function AppearanceScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, darkMode, setDarkMode } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const [savedIndicator, setSavedIndicator] = useState(false);

  const select = (dark: boolean) => {
    if (dark === darkMode) return;
    setDarkMode(dark);
    setSavedIndicator(true);
    setTimeout(() => setSavedIndicator(false), 1800);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <View style={[S.header, { paddingTop: insets.top + 16 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="arrow-back" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={S.headerTitle}>Appearance</Text>
        {savedIndicator ? (
          <View style={[S.savedBadge, { backgroundColor: colors.progress + "1A" }]}>
            <Ionicons name="checkmark-circle" size={14} color={colors.progress} />
            <Text style={[S.savedBadgeText, { color: colors.progress }]}>Saved</Text>
          </View>
        ) : (
          <View style={{ width: 60 }} />
        )}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
      >
        <View style={S.section}>
          <Text style={S.sectionLabel}>DISPLAY MODE</Text>
          <View style={S.modeRow}>
            <ModeOption dark={false} selected={!darkMode} onPress={() => select(false)} colors={colors} S={S} />
            <ModeOption dark={true}  selected={darkMode}  onPress={() => select(true)}  colors={colors} S={S} />
          </View>
          <Text style={[S.hint, { color: colors.mutedForeground }]}>
            Choose how Becoming+ looks. Your Becoming+ brand colors stay the same in both Light and Dark.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

// ── Theme-driven styles ───────────────────────────────────────────────────────

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 16,
    gap: 12,
  },
  headerTitle: {
    flex: 1,
    fontSize: 22,
    fontWeight: "800",
    color: c.foreground,
    letterSpacing: -0.3,
  },
  savedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  savedBadgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  section: {
    paddingHorizontal: 20,
    marginTop: 8,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.2,
    color: c.mutedForeground,
    marginBottom: 12,
  },
  modeRow: {
    flexDirection: "row",
    gap: 12,
  },
  modeCard: {
    flex: 1,
    borderRadius: 18,
    padding: 10,
    gap: 10,
    overflow: "hidden",
  },
  miniPreview: {
    height: 96,
    borderRadius: 12,
    overflow: "hidden",
    padding: 12,
    justifyContent: "center",
  },
  miniCard: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 9,
    gap: 6,
  },
  miniBar: {
    height: 6,
    width: "52%",
    borderRadius: 3,
    marginBottom: 1,
  },
  miniLine: {
    height: 5,
    borderRadius: 3,
  },
  modeFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 2,
  },
  modeLabel: {
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  check: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
  },
  hint: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 16,
  },
});
