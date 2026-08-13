import React, { useMemo } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useDatingToolkit } from "../context/DatingToolkitContext";
import {
  TOOLKIT_TITLE, TOOLKIT_TAGLINE, TOOLKIT_PHILOSOPHY, TOOLKIT_PACE_NOTE,
  TOOLKIT_SECTIONS, GROWTH_NUDGE_HEADLINE, GROWTH_NUDGE_SUB,
} from "../constants/datingToolkitContent";
import {
  growthNudgesFor, checklistProgress, purityProgress, sortStandards,
} from "../lib/datingToolkit";

// ─────────────────────────────────────────────────────────────────────────────
// Dating Toolkit — home.
//
// Seven doors and a stated pace. The pace note is not decoration: without it a
// question library reads as a script to run at someone, which is the opposite
// of what this is for.
//
// The growth nudge at the bottom is §17 — the toolkit turning back toward the
// user. It's driven by keyword matching against standards the user actually
// wrote. No AI, no recommendations.
// ─────────────────────────────────────────────────────────────────────────────

export default function DatingToolkitScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const { savedIds, nonNegotiables, standards, boundaries, reflections, purityPlan, checklist } = useDatingToolkit();

  const nudges = useMemo(() => growthNudgesFor(standards), [standards]);
  const checkProgress = checklistProgress(checklist!);
  const purity = purityProgress(purityPlan!);

  // Real counts only — a section says nothing rather than inventing progress.
  const subFor = (id: string): string | null => {
    switch (id) {
      case "questions":  return savedIds.length ? `${savedIds.length} saved` : null;
      case "nonNegotiables": return nonNegotiables.length ? `${nonNegotiables.length} defined` : null;
      case "standards":  return standards.length ? `${standards.length} written` : null;
      case "boundaries": return boundaries.length ? `${boundaries.length} set` : null;
      case "purity":     return purity.done ? `${purity.done}/${purity.total} written` : null;
      case "reflection": return reflections.length ? `${reflections.length} saved` : null;
      case "serious":    return checkProgress.done ? `${checkProgress.done}/${checkProgress.total} discussed` : null;
      default:           return null;
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
      >
        <View style={[S.header, { paddingTop: insets.top + 8 }]}>
          <Pressable onPress={() => router.back()} hitSlop={12} style={{ padding: 6 }}>
            <Ionicons name="chevron-back" size={26} color={colors.foreground} />
          </Pressable>
        </View>

        <View style={S.titleBlock}>
          <Text style={S.title}>{TOOLKIT_TITLE}</Text>
          <Text style={S.tagline}>{TOOLKIT_TAGLINE}</Text>
        </View>

        {/* KNOW YOURSELF → KNOW YOUR STANDARDS → ASK → LISTEN → OBSERVE → REFLECT */}
        <View style={S.philosophy}>
          {TOOLKIT_PHILOSOPHY.map((step, i) => (
            <React.Fragment key={step}>
              {i > 0 && <Ionicons name="chevron-forward" size={10} color={colors.mutedForeground} />}
              <Text style={S.philosophyStep}>{step}</Text>
            </React.Fragment>
          ))}
        </View>

        <View style={S.paceNote}>
          <Ionicons name="information-circle-outline" size={16} color={colors.mutedForeground} />
          <Text style={S.paceText}>{TOOLKIT_PACE_NOTE}</Text>
        </View>

        <View style={{ paddingHorizontal: 20, gap: 12, marginTop: 24 }}>
          {TOOLKIT_SECTIONS.map(section => {
            const sub = subFor(section.id);
            return (
              <Pressable
                key={section.id}
                onPress={() => router.push(section.route as any)}
                accessibilityRole="button"
                accessibilityLabel={`${section.label}. ${section.blurb}`}
                style={({ pressed }) => [S.card, { opacity: pressed ? 0.9 : 1, borderColor: section.color + "33" }]}
              >
                <View style={[S.iconTile, { backgroundColor: section.color + "16" }]}>
                  <Ionicons name={section.icon as any} size={20} color={section.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={S.cardTitle}>{section.label}</Text>
                  <Text style={S.cardBlurb}>{section.blurb}</Text>
                  {!!sub && <Text style={[S.cardCount, { color: section.color }]}>{sub}</Text>}
                </View>
                <Ionicons name="chevron-forward" size={17} color={colors.mutedForeground} />
              </Pressable>
            );
          })}
        </View>

        {/* §17 — becoming, not just choosing */}
        <View style={S.growthBlock}>
          <Text style={S.growthHead}>{GROWTH_NUDGE_HEADLINE}</Text>
          <Text style={S.growthSub}>{GROWTH_NUDGE_SUB}</Text>
          {nudges.length > 0 && (
            <View style={{ marginTop: 14, gap: 10 }}>
              {nudges.slice(0, 3).map(n => (
                <View key={n} style={S.nudgeRow}>
                  <Ionicons name="arrow-forward" size={14} color={colors.primary} style={{ marginTop: 3 }} />
                  <Text style={S.nudgeText}>{n}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header:     { flexDirection: "row", alignItems: "center", paddingHorizontal: 14 },
  titleBlock: { paddingHorizontal: 20, paddingTop: 4 },
  title:      { fontSize: 29, fontWeight: "800", color: c.foreground, letterSpacing: -0.7 },
  tagline:    { fontSize: 15.5, color: c.mutedForeground, marginTop: 7, lineHeight: 22 },

  philosophy: {
    flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6,
    paddingHorizontal: 20, marginTop: 18,
  },
  philosophyStep: {
    fontSize: 10.5, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 0.6, textTransform: "uppercase",
  },

  paceNote: {
    flexDirection: "row", gap: 9, marginHorizontal: 20, marginTop: 18,
    padding: 14, borderRadius: 16, backgroundColor: c.surface,
  },
  paceText: { flex: 1, fontSize: 13, color: c.mutedForeground, lineHeight: 19 },

  card: {
    flexDirection: "row", alignItems: "center", gap: 14,
    backgroundColor: c.card, borderRadius: 20, padding: 16, borderWidth: 1,
    shadowColor: "#000", shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05, shadowRadius: 10, elevation: 2,
  },
  iconTile:  { width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  cardTitle: { fontSize: 16, fontWeight: "800", color: c.foreground },
  cardBlurb: { fontSize: 13, color: c.mutedForeground, marginTop: 3, lineHeight: 18 },
  cardCount: { fontSize: 12, fontWeight: "800", marginTop: 5 },

  growthBlock: { marginHorizontal: 20, marginTop: 32, padding: 18, borderRadius: 20, backgroundColor: c.brandTint },
  growthHead:  { fontSize: 15.5, fontWeight: "800", color: c.foreground, lineHeight: 21 },
  growthSub:   { fontSize: 15.5, color: c.mutedForeground, marginTop: 3, lineHeight: 21 },
  nudgeRow:    { flexDirection: "row", gap: 9 },
  nudgeText:   { flex: 1, fontSize: 13.5, color: c.foreground, lineHeight: 19 },
});
