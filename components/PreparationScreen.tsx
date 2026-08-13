import React from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { FullThemeColors } from "../context/ThemeContext";

// ─────────────────────────────────────────────────────────────────────────────
// A destination for a Before+ preparation area whose content isn't built yet.
//
// This is NOT a "Coming Soon" screen. It states what the area is for, what it
// will ask of the user, and — where there is one — gives them something real to
// do right now. The design language is the app's own: same theme colours, card
// radius, shadow treatment, and typography as every other screen.
//
// It exists so Home's priority cards lead somewhere coherent while the
// curriculum is built, and so each area has a real route from day one rather
// than a dead tap.
// ─────────────────────────────────────────────────────────────────────────────

export type PreparationAction = {
  label: string;
  onPress: () => void;
  /** Rendered as the filled primary action. At most one per screen. */
  primary?: boolean;
};

export function PreparationScreen({
  title, subtitle, icon, iconFamily = "ionicons", accent,
  intro, points, footnote, actions = [],
}: {
  title:    string;
  subtitle: string;
  icon:     string;
  iconFamily?: "ionicons" | "mci";
  accent:   string;
  /** One short paragraph: what this area is for. */
  intro:    string;
  /** What working through this area will actually involve. */
  points:   string[];
  /** Optional closing line, e.g. how this connects to the rest of Before+. */
  footnote?: string;
  actions?: PreparationAction[];
}) {
  const insets   = useSafeAreaInsets();
  const router   = useRouter();
  const { colors } = useTheme();
  const S = React.useMemo(() => makeStyles(colors), [colors]);
  const Glyph = iconFamily === "mci" ? MaterialCommunityIcons : Ionicons;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[S.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={14} style={S.backBtn} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 40 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={[S.iconTile, { backgroundColor: accent + "16" }]}>
          <Glyph name={icon as any} size={26} color={accent} />
        </View>

        <Text style={S.title}>{title}</Text>
        <Text style={[S.subtitle, { color: accent }]}>{subtitle}</Text>

        <View style={S.card}>
          <Text style={S.intro}>{intro}</Text>
        </View>

        <Text style={S.sectionLabel}>WHAT THIS INVOLVES</Text>
        <View style={S.card}>
          {points.map((p, i) => (
            <View key={p} style={[S.point, i > 0 && { marginTop: 14 }]}>
              <View style={[S.dot, { backgroundColor: accent }]} />
              <Text style={S.pointText}>{p}</Text>
            </View>
          ))}
        </View>

        {!!footnote && <Text style={S.footnote}>{footnote}</Text>}

        {actions.length > 0 && (
          <View style={{ gap: 12, marginTop: 24 }}>
            {actions.map(a => a.primary ? (
              <Pressable key={a.label} onPress={a.onPress} accessibilityRole="button">
                <LinearGradient
                  colors={[accent, colors.purple]}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                  style={S.primaryBtn}
                >
                  <Text style={S.primaryBtnText}>{a.label}</Text>
                  <Ionicons name="arrow-forward" size={16} color="#fff" />
                </LinearGradient>
              </Pressable>
            ) : (
              <Pressable key={a.label} onPress={a.onPress} style={S.secondaryBtn} accessibilityRole="button">
                <Text style={[S.secondaryBtnText, { color: colors.foreground }]}>{a.label}</Text>
                <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header:  { paddingHorizontal: 20, paddingBottom: 8, flexDirection: "row", alignItems: "center" },
  backBtn: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },

  iconTile: {
    width: 56, height: 56, borderRadius: 18,
    alignItems: "center", justifyContent: "center", marginBottom: 18,
  },
  title:    { fontSize: 28, fontWeight: "800", color: c.foreground, letterSpacing: -0.6, lineHeight: 35 },
  subtitle: { fontSize: 14.5, fontWeight: "700", marginTop: 6, marginBottom: 22 },

  card: {
    backgroundColor: c.card, borderRadius: 20, padding: 20,
    borderWidth: 1, borderColor: c.border + "50",
    shadowColor: "#000", shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04, shadowRadius: 10, elevation: 2,
  },
  intro: { fontSize: 15.5, lineHeight: 24, color: c.foreground },

  sectionLabel: {
    fontSize: 10, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 1.2, textTransform: "uppercase", marginTop: 26, marginBottom: 10,
  },
  point:     { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  dot:       { width: 6, height: 6, borderRadius: 3, marginTop: 8 },
  pointText: { flex: 1, fontSize: 14.5, lineHeight: 21, color: c.foreground },

  footnote: { fontSize: 13.5, lineHeight: 20, color: c.mutedForeground, marginTop: 20, fontStyle: "italic" },

  primaryBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, paddingVertical: 17, borderRadius: 16,
  },
  primaryBtnText: { fontSize: 15.5, fontWeight: "700", color: "#fff" },

  secondaryBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingVertical: 17, paddingHorizontal: 20, borderRadius: 16,
    backgroundColor: c.card, borderWidth: 1, borderColor: c.border + "50",
  },
  secondaryBtnText: { fontSize: 15, fontWeight: "700" },
});
