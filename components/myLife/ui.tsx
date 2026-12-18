import React from "react";
import { View, Text, Pressable, StyleSheet, ScrollView, type ViewStyle, type StyleProp } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../../context/ThemeContext";

// ─────────────────────────────────────────────────────────────────────────────
// My Life's building blocks. Not a new design language: the same header,
// hairlines, 16pt-radius cards, uppercase section labels and pill buttons as
// Saved and Settings, collected so every My Life screen draws them the same way.
// ─────────────────────────────────────────────────────────────────────────────

/** A full My Life screen: Saved's header (back, centred title, optional right action) over a scroll. */
export function MyLifeScreen({ title, right, children, footer, scroll = true }: {
  title: string;
  right?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  scroll?: boolean;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const body = (
    <View style={{ padding: 20, paddingBottom: insets.bottom + (footer ? 120 : 48), gap: 22 }}>{children}</View>
  );
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[S.header, { paddingTop: insets.top + 6, borderBottomColor: colors.border + "30" }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={S.backBtn}
          accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[S.headerTitle, { color: colors.foreground }]} numberOfLines={1}>{title}</Text>
        <View style={S.right}>{right ?? null}</View>
      </View>
      {scroll ? (
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{body}</ScrollView>
      ) : body}
      {footer ? (
        <View style={[S.footer, { paddingBottom: insets.bottom + 14, backgroundColor: colors.background, borderTopColor: colors.border + "30" }]}>
          {footer}
        </View>
      ) : null}
    </View>
  );
}

/** A small icon action for a header's right side. */
export function HeaderAction({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} hitSlop={12} style={S.headerAction} accessibilityRole="button" accessibilityLabel={label}>
      <Ionicons name={icon as any} size={20} color={colors.foreground} />
    </Pressable>
  );
}

/** Uppercase section label, as in Saved's filters and Settings' sections. */
export function SectionLabel({ children }: { children: string }) {
  const { colors } = useTheme();
  return <Text style={[S.section, { color: colors.mutedForeground }]}>{children}</Text>;
}

/** A card: the app's card surface with its hairline border. */
export function Card({ children, style, onPress, label }: {
  children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; label?: string;
}) {
  const { colors } = useTheme();
  const base = [S.card, { backgroundColor: colors.card, borderColor: colors.border }, style];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [base, pressed && { opacity: 0.85 }]}
      accessibilityRole="button" accessibilityLabel={label}>
      {children}
    </Pressable>
  );
}

/** The primary action: a filled pill in the brand blue. */
export function PrimaryButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled}
      style={({ pressed }) => [S.primary, { backgroundColor: colors.primary }, disabled && { opacity: 0.4 }, pressed && !disabled && { opacity: 0.85 }]}
      accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} accessibilityLabel={label}>
      <Text style={[S.primaryText, { color: colors.onPrimary }]}>{label}</Text>
    </Pressable>
  );
}

/** A selectable pill, as in Saved's filter row. */
export function Chip({ label, on, onPress, a11y }: { label: string; on: boolean; onPress: () => void; a11y?: string }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress}
      style={[S.chip, { backgroundColor: on ? colors.primary : "transparent", borderColor: on ? colors.primary : colors.border }]}
      accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={a11y ?? label}>
      <Text style={[S.chipText, { color: on ? colors.onPrimary : colors.mutedForeground }]}>{label}</Text>
    </Pressable>
  );
}

/**
 * A thin progress line. For measurable areas ONLY — never used for Faith
 * (lib/myLife/model `isMeasured`).
 */
export function ProgressLine({ value, max }: { value: number; max: number }) {
  const { colors } = useTheme();
  const frac = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <View style={[S.track, { backgroundColor: colors.border }]}>
      <View style={[S.fill, { backgroundColor: colors.primary, width: `${frac * 100}%` }]} />
    </View>
  );
}

export const myLifeStyles = StyleSheet.create({
  title: { fontSize: 16, fontWeight: "700", letterSpacing: -0.2 },
  body: { fontSize: 15, lineHeight: 23 },
  small: { fontSize: 13, lineHeight: 19 },
  big: { fontSize: 26, fontWeight: "800", letterSpacing: -0.5 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 15 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  iconBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
});

const S = StyleSheet.create({
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },
  right: { width: 40, alignItems: "flex-end" },
  headerAction: { width: 40, height: 40, alignItems: "flex-end", justifyContent: "center" },
  headerTitle: { fontSize: 17, fontWeight: "700", textAlign: "center", flex: 1 },
  section: { fontSize: 11, fontWeight: "800", letterSpacing: 0.8 },
  card: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 10 },
  primary: { paddingVertical: 14, paddingHorizontal: 22, borderRadius: 999, alignItems: "center" },
  primaryText: { fontSize: 15, fontWeight: "700" },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  chipText: { fontSize: 13, fontWeight: "700" },
  track: { height: 4, borderRadius: 2, overflow: "hidden" },
  fill: { height: 4, borderRadius: 2 },
  footer: {
    position: "absolute", left: 0, right: 0, bottom: 0,
    paddingTop: 12, paddingHorizontal: 20, gap: 8, borderTopWidth: StyleSheet.hairlineWidth,
  },
});
