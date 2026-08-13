import React, { useMemo } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { haptic } from "../lib/haptics";

// ─────────────────────────────────────────────────────────────────────────────
// Shared chrome for the Challenge Yourself screens.
//
// Six screens with the same header, the same card, the same button. Putting it
// here once means they cannot drift apart, and each screen is left containing
// only what makes it different.
//
// Everything is a theme token, so light and dark both work without either being
// designed separately.
// ─────────────────────────────────────────────────────────────────────────────

export function useChallengeStyles() {
  const { colors } = useTheme();
  return { colors, S: useMemo(() => makeStyles(colors), [colors]) };
}

/** Header + scrolling body. Back always returns to wherever you came from. */
export function ChallengeScreen({ title, children, onBack }: {
  title?: string; children: React.ReactNode; onBack?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, S } = useChallengeStyles();

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[S.header, { paddingTop: insets.top + 6 }]}>
        <Pressable
          onPress={() => (onBack ? onBack() : router.back())}
          hitSlop={14} style={S.backBtn}
          accessibilityRole="button" accessibilityLabel="Back"
        >
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        {!!title && <Text style={S.headerTitle} numberOfLines={1}>{title}</Text>}
        <View style={S.backBtn} />
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: insets.bottom + 48 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    </View>
  );
}

export function Eyebrow({ children }: { children: React.ReactNode }) {
  const { S } = useChallengeStyles();
  return <Text style={S.eyebrow}>{children}</Text>;
}

export function Title({ children }: { children: React.ReactNode }) {
  const { S } = useChallengeStyles();
  return <Text style={S.title}>{children}</Text>;
}

export function Lead({ children }: { children: React.ReactNode }) {
  const { S } = useChallengeStyles();
  return <Text style={S.lead}>{children}</Text>;
}

/** A selectable row. Used for every list of options in the feature. */
export function OptionRow({ label, selected, onPress, sub }: {
  label: string; selected?: boolean; onPress: () => void; sub?: string;
}) {
  const { colors, S } = useChallengeStyles();
  return (
    <Pressable
      onPress={() => { haptic("light"); onPress(); }}
      style={[S.option, selected && { borderColor: colors.primary, backgroundColor: colors.primarySoft }]}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
    >
      <View style={{ flex: 1 }}>
        <Text style={[S.optionText, selected && { color: colors.primaryText, fontWeight: "800" }]}>
          {label}
        </Text>
        {!!sub && <Text style={S.optionSub}>{sub}</Text>}
      </View>
      {selected && <Ionicons name="checkmark" size={17} color={colors.primaryText} />}
    </Pressable>
  );
}

export function PrimaryButton({ label, onPress, disabled }: {
  label: string; onPress: () => void; disabled?: boolean;
}) {
  const { S } = useChallengeStyles();
  return (
    <Pressable
      onPress={disabled ? undefined : () => { haptic("light"); onPress(); }}
      disabled={disabled}
      style={[S.cta, disabled && { opacity: 0.4 }]}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      accessibilityLabel={label}
    >
      <Text style={S.ctaText}>{label}</Text>
    </Pressable>
  );
}

export function QuietButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { S } = useChallengeStyles();
  return (
    <Pressable onPress={() => { haptic("light"); onPress(); }} style={S.quiet}
      accessibilityRole="button" accessibilityLabel={label}>
      <Text style={S.quietText}>{label}</Text>
    </Pressable>
  );
}

/** The standard bordered surface every panel in the feature sits on. */
export function Panel({ children, style }: { children: React.ReactNode; style?: object }) {
  const { S } = useChallengeStyles();
  return <View style={[S.panel, style]}>{children}</View>;
}

export const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header:  { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 6 },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: {
    flex: 1, textAlign: "center", fontSize: 16, fontWeight: "800",
    color: c.foreground, letterSpacing: -0.2,
  },

  eyebrow: { fontSize: 10, fontWeight: "800", color: c.mutedForeground, letterSpacing: 1.4, marginTop: 14 },
  title: {
    fontSize: 28, lineHeight: 37, fontWeight: "800",
    color: c.foreground, letterSpacing: -0.7, marginTop: 14,
  },
  lead: { fontSize: 16, lineHeight: 25, color: c.mutedForeground, marginTop: 14 },

  option: {
    flexDirection: "row", alignItems: "center", gap: 12,
    paddingVertical: 16, paddingHorizontal: 18, borderRadius: 16,
    borderWidth: 1, borderColor: c.border, backgroundColor: c.card,
  },
  optionText: { fontSize: 16, fontWeight: "700", color: c.foreground },
  optionSub:  { fontSize: 13, color: c.mutedForeground, marginTop: 3 },

  panel: {
    backgroundColor: c.card, borderRadius: 22,
    borderWidth: 1, borderColor: c.border + "70",
    paddingHorizontal: 20, paddingVertical: 20,
  },

  cta: {
    marginTop: 30, paddingVertical: 17, borderRadius: 18,
    backgroundColor: c.primary, alignItems: "center",
  },
  ctaText: { fontSize: 13, fontWeight: "800", color: c.onPrimary, letterSpacing: 1.2 },

  quiet:     { marginTop: 14, alignItems: "center", paddingVertical: 10 },
  quietText: { fontSize: 12.5, fontWeight: "800", color: c.mutedForeground, letterSpacing: 1.1 },
});
