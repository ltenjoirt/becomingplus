import React, { useMemo, useState } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTheme } from "../context/ThemeContext";
import { THEME_LIST, ThemeColors, ThemeId, themes } from "../constants/Themes";

// ── Realistic home-screen preview ────────────────────────────────────────────
// Mirrors the actual app layout so the user sees exactly what they're selecting.

function PreviewCard({ themeId, dark }: { themeId: ThemeId; dark: boolean }) {
  const t = themes[themeId];
  // Midnight and Obsidian are always-dark regardless of the display-mode toggle
  const isAlwaysDark = themeId === "midnight" || themeId === "obsidian";
  const c: ThemeColors = (dark || isAlwaysDark) ? t.dark : t.light;

  return (
    <View style={{ backgroundColor: c.background }}>
      {/* Status bar */}
      <View style={{ height: 20, backgroundColor: c.background }} />

      {/* Header */}
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 14 }}>
        <View style={{ flex: 1 }}>
          <View style={[pvw.bar, { width: 60, height: 7, backgroundColor: c.mutedForeground + "55", marginBottom: 5 }]} />
          <View style={[pvw.bar, { width: 130, height: 11, backgroundColor: c.foreground + "E0" }]} />
        </View>
        <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.primary + "22", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: c.primary + "30" }}>
          <Ionicons name="heart" size={14} color={c.primary} />
        </View>
      </View>

      {/* Relationship / score card — gradient hero */}
      <View style={{ paddingHorizontal: 14, marginBottom: 10 }}>
        <LinearGradient
          colors={[c.gradient[0] + "28", c.gradient[1] + "18", c.gradient[2] + "10"]}
          style={[pvw.heroCard, {
            backgroundColor: dark ? c.card : c.card,
            borderColor: c.border + (dark ? "60" : "50"),
          }]}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            {/* Score ring */}
            <LinearGradient
              colors={c.gradient}
              style={pvw.scoreRing}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            >
              <View style={{ alignItems: "center" }}>
                <Text style={{ fontSize: 13, fontWeight: "900", color: "#fff", lineHeight: 16 }}>84</Text>
                <Text style={{ fontSize: 5, color: "rgba(255,255,255,0.75)", fontWeight: "700", letterSpacing: 0.3 }}>SCORE</Text>
              </View>
            </LinearGradient>
            <View style={{ flex: 1, gap: 5 }}>
              <View style={[pvw.bar, { width: "88%", height: 9, backgroundColor: c.foreground + "26" }]} />
              <View style={[pvw.bar, { width: "62%", height: 7, backgroundColor: c.mutedForeground + "30" }]} />
              {/* Progress bar — always green */}
              <View style={{ height: 4, backgroundColor: c.surface, borderRadius: 2, marginTop: 2, width: "80%" }}>
                <LinearGradient
                  colors={[c.progress, c.progress + "C0"]}
                  style={{ height: 4, width: "70%", borderRadius: 2 }}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                />
              </View>
            </View>
          </View>
        </LinearGradient>
      </View>

      {/* Quick actions row */}
      <View style={{ flexDirection: "row", paddingHorizontal: 14, gap: 7, marginBottom: 10 }}>
        {[
          { icon: "heart-outline"    as const, color: c.primary   },
          { icon: "calendar-outline" as const, color: c.accent    },
          { icon: "barbell-outline"  as const, color: c.secondary },
          { icon: "restaurant-outline" as const, color: c.purple  },
        ].map(({ icon, color }, i) => (
          <View
            key={i}
            style={[pvw.quickBtn, {
              backgroundColor: dark ? c.surface : c.card,
              borderColor: c.border + (dark ? "80" : "50"),
            }]}
          >
            <View style={{ width: 24, height: 24, borderRadius: 8, backgroundColor: color + "22", alignItems: "center", justifyContent: "center" }}>
              <Ionicons name={icon} size={11} color={color} />
            </View>
            <View style={[pvw.bar, { width: "75%", height: 5, backgroundColor: c.mutedForeground + "25" }]} />
          </View>
        ))}
      </View>

      {/* "Today" section */}
      <View style={{ paddingHorizontal: 14, marginBottom: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
          <View style={[pvw.bar, { width: 44, height: 8, backgroundColor: c.foreground + "22" }]} />
          <View style={[pvw.bar, { width: 30, height: 6, backgroundColor: c.primary + "60" }]} />
        </View>

        {/* Task card */}
        <View style={[pvw.taskCard, {
          backgroundColor: dark ? c.surface : c.card,
          borderColor: c.border + (dark ? "70" : "45"),
        }]}>
          <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: c.primary + "70" }} />
          <View style={{ flex: 1, gap: 4 }}>
            <View style={[pvw.bar, { width: "78%", height: 7, backgroundColor: c.foreground + "24" }]} />
            <View style={[pvw.bar, { width: "48%", height: 5, backgroundColor: c.mutedForeground + "22" }]} />
          </View>
          <View style={{ width: 20, height: 20, borderRadius: 7, backgroundColor: c.primary + "18", alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="chevron-forward" size={9} color={c.primary} />
          </View>
        </View>

        {/* Second task card */}
        <View style={[pvw.taskCard, {
          backgroundColor: dark ? c.surface : c.card,
          borderColor: c.border + (dark ? "70" : "45"),
          marginTop: 6,
          opacity: 0.7,
        }]}>
          <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: c.progress + "90" }} />
          <View style={{ flex: 1, gap: 4 }}>
            <View style={[pvw.bar, { width: "65%", height: 7, backgroundColor: c.foreground + "24" }]} />
            <View style={[pvw.bar, { width: "40%", height: 5, backgroundColor: c.mutedForeground + "22" }]} />
          </View>
        </View>
      </View>

      {/* CTA button */}
      <View style={{ paddingHorizontal: 14, marginBottom: 10 }}>
        <LinearGradient
          colors={c.gradient}
          style={pvw.ctaBtn}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
        >
          <View style={[pvw.bar, { width: 88, height: 7, backgroundColor: "rgba(255,255,255,0.82)" }]} />
        </LinearGradient>
      </View>

      {/* Tab bar */}
      <View style={[pvw.tabBar, {
        backgroundColor: dark ? c.card : c.card,
        borderTopColor: c.border + "60",
      }]}>
        {(["home", "calendar-outline", "people-outline", "barbell-outline", "person-outline"] as const).map((icon, i) => (
          <View key={i} style={{ flex: 1, alignItems: "center", paddingVertical: 7 }}>
            <Ionicons
              name={icon}
              size={16}
              color={i === 0 ? c.primary : c.mutedForeground + "90"}
            />
            {i === 0 && (
              <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: c.primary, marginTop: 2 }} />
            )}
          </View>
        ))}
      </View>
    </View>
  );
}

// ── Display mode options ──────────────────────────────────────────────────────

const DISPLAY_MODES = [
  { id: "light",  label: "Light",  icon: "sunny-outline"         as const },
  { id: "dark",   label: "Dark",   icon: "moon-outline"          as const },
  { id: "system", label: "System", icon: "phone-portrait-outline" as const, soon: true },
] as const;

// ── Home layout options (coming soon) ─────────────────────────────────────────

const HOME_LAYOUTS = [
  {
    id: "relationship",
    icon: "heart-outline" as const,
    label: "Relationship Focus",
    desc: "Prioritizes reflections, communication, devotionals, and date nights.",
  },
  {
    id: "productivity",
    icon: "barbell-outline" as const,
    label: "Productivity Focus",
    desc: "Prioritizes goals, challenges, fitness, meals, and tasks.",
  },
  {
    id: "balanced",
    icon: "grid-outline" as const,
    label: "Balanced",
    desc: "A mix of relationship and productivity features.",
    default: true,
  },
] as const;

// ── Main screen ───────────────────────────────────────────────────────────────

export default function AppearanceScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { themeId, setThemeId, colors, darkMode, setDarkMode } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const [previewTheme,     setPreviewTheme]     = useState<ThemeId>(themeId);
  const [previewDark,      setPreviewDark]      = useState(darkMode);
  const [savedIndicator,   setSavedIndicator]   = useState(false);

  const handleSelectTheme = (id: ThemeId) => {
    setPreviewTheme(id);
    setThemeId(id);
    showSaved();
  };

  const handleSelectMode = (id: string) => {
    if (id === "system") return; // coming soon
    const isDark = id === "dark";
    setPreviewDark(isDark);
    setDarkMode(isDark);
    showSaved();
  };

  const showSaved = () => {
    setSavedIndicator(true);
    setTimeout(() => setSavedIndicator(false), 2000);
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
        {/* ── Live Preview ── */}
        <View style={S.section}>
          <Text style={S.sectionLabel}>PREVIEW</Text>
          <View style={S.previewWrapper}>
            <PreviewCard themeId={previewTheme} dark={previewDark} />
          </View>
          <Text style={[S.previewHint, { color: colors.mutedForeground }]}>
            This is exactly what your app will look like.
          </Text>
        </View>

        {/* ── Theme ── */}
        <View style={S.section}>
          <Text style={S.sectionLabel}>COLOR THEME</Text>
          <View style={S.themeGrid}>
            {THEME_LIST.map(theme => {
              const isActive = themeId === theme.id;
              const tc = theme.light;
              return (
                <Pressable
                  key={theme.id}
                  onPress={() => handleSelectTheme(theme.id)}
                  style={({ pressed }) => [
                    S.themeCard,
                    {
                      backgroundColor: colors.card,
                      borderColor: isActive ? colors.primary : colors.border + "50",
                      borderWidth: isActive ? 2 : 1,
                    },
                    pressed && { opacity: 0.75 },
                  ]}
                >
                  <LinearGradient
                    colors={[tc.gradient[0] + "18", "transparent"]}
                    style={StyleSheet.absoluteFill}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                  />

                  {/* Gradient swatch bar */}
                  <LinearGradient
                    colors={tc.gradient}
                    style={S.swatchBar}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                  />

                  <View style={[S.themeIconCircle, { backgroundColor: tc.primary + "1E" }]}>
                    <Ionicons
                      name={theme.icon as any}
                      size={16}
                      color={tc.primary}
                    />
                  </View>

                  <Text style={[S.themeName, { color: colors.foreground }]}>{theme.name}</Text>
                  <Text style={[S.themeTagline, { color: colors.mutedForeground }]}>{theme.tagline}</Text>

                  {isActive && (
                    <View style={[S.activeCheck, { backgroundColor: colors.primary }]}>
                      <Ionicons name="checkmark" size={10} color="#fff" />
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* ── Display Mode ── */}
        <View style={S.section}>
          <Text style={S.sectionLabel}>DISPLAY MODE</Text>
          <View style={[S.modeRow, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
            {DISPLAY_MODES.map((mode, index) => {
              const isActive = (previewDark ? "dark" : "light") === mode.id;
              const isLast   = index === DISPLAY_MODES.length - 1;
              return (
                <React.Fragment key={mode.id}>
                  <Pressable
                    onPress={() => handleSelectMode(mode.id)}
                    disabled={"soon" in mode && mode.soon}
                    style={[
                      S.modeBtn,
                      isActive && { backgroundColor: colors.primary + "18" },
                      ("soon" in mode && mode.soon) && { opacity: 0.45 },
                    ]}
                  >
                    <Ionicons
                      name={mode.icon}
                      size={20}
                      color={isActive ? colors.primary : colors.mutedForeground}
                    />
                    <Text style={[S.modeBtnLabel, { color: isActive ? colors.primary : colors.foreground }]}>
                      {mode.label}
                    </Text>
                    {"soon" in mode && mode.soon && (
                      <View style={[S.modeSoonBadge, { backgroundColor: colors.primary + "18", borderColor: colors.primary + "30" }]}>
                        <Text style={[S.modeSoonText, { color: colors.primary }]}>Soon</Text>
                      </View>
                    )}
                  </Pressable>
                  {!isLast && (
                    <View style={[S.modeDivider, { backgroundColor: colors.border + "60" }]} />
                  )}
                </React.Fragment>
              );
            })}
          </View>
        </View>

        {/* ── Home Layout (Coming Soon) ── */}
        <View style={S.section}>
          <View style={S.sectionHeaderRow}>
            <Text style={S.sectionLabel}>HOME LAYOUT</Text>
            <View style={[S.sectionSoonBadge, { backgroundColor: colors.primary + "18", borderColor: colors.primary + "30" }]}>
              <Text style={[S.sectionSoonText, { color: colors.primary }]}>Coming Soon</Text>
            </View>
          </View>
          <View style={{ gap: 10 }}>
            {HOME_LAYOUTS.map(layout => (
              <View
                key={layout.id}
                style={[S.layoutCard, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}
              >
                <View style={[S.layoutIconCircle, { backgroundColor: colors.surface }]}>
                  <Ionicons name={layout.icon} size={20} color={colors.mutedForeground + "80"} />
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Text style={[S.layoutLabel, { color: colors.foreground + "70" }]}>{layout.label}</Text>
                    {"default" in layout && layout.default && (
                      <View style={[S.layoutDefaultBadge, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <Text style={[S.layoutDefaultText, { color: colors.mutedForeground }]}>Default</Text>
                      </View>
                    )}
                  </View>
                  <Text style={[S.layoutDesc, { color: colors.mutedForeground + "80" }]}>{layout.desc}</Text>
                </View>
              </View>
            ))}
          </View>
          <Text style={[S.layoutFootnote, { color: colors.mutedForeground + "70" }]}>
            Home layout customization will be available in a future update.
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
    marginBottom: 32,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.2,
    color: c.mutedForeground,
    marginBottom: 12,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
  },
  sectionSoonBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
    borderWidth: 1,
  },
  sectionSoonText: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  previewWrapper: {
    borderRadius: 20,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: c.border + "60",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 6,
  },
  previewHint: {
    fontSize: 11,
    textAlign: "center",
    marginTop: 10,
    fontStyle: "italic",
  },
  // Theme grid
  themeGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  themeCard: {
    width: "47%",
    borderRadius: 18,
    padding: 14,
    gap: 8,
    position: "relative",
    overflow: "hidden",
  },
  swatchBar: {
    height: 5,
    borderRadius: 3,
    marginBottom: 2,
  },
  themeIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  themeName: {
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  themeTagline: {
    fontSize: 11,
    fontWeight: "500",
  },
  activeCheck: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  // Display Mode
  modeRow: {
    flexDirection: "row",
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
  },
  modeBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 6,
    gap: 6,
  },
  modeBtnLabel: {
    fontSize: 12,
    fontWeight: "700",
  },
  modeSoonBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1,
  },
  modeSoonText: {
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  modeDivider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: "stretch",
  },
  // Home Layout
  layoutCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    opacity: 0.6,
  },
  layoutIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  layoutLabel: {
    fontSize: 14,
    fontWeight: "700",
  },
  layoutDesc: {
    fontSize: 12,
    lineHeight: 16,
  },
  layoutDefaultBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
  },
  layoutDefaultText: {
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  layoutFootnote: {
    fontSize: 11,
    textAlign: "center",
    marginTop: 12,
    lineHeight: 16,
  },
});

// ── Static preview styles ─────────────────────────────────────────────────────

const pvw = StyleSheet.create({
  bar:      { height: 8, borderRadius: 4 },
  heroCard: {
    borderRadius: 20, padding: 16,
    borderWidth: 1,
    shadowColor: "#000", shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07, shadowRadius: 8, elevation: 3,
  },
  scoreRing: {
    width: 54, height: 54, borderRadius: 27,
    alignItems: "center", justifyContent: "center",
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25, shadowRadius: 6, elevation: 4,
  },
  quickBtn: {
    flex: 1, height: 56, borderRadius: 14,
    borderWidth: 1,
    alignItems: "center", justifyContent: "center", gap: 5,
  },
  taskCard: {
    borderRadius: 14, padding: 10,
    flexDirection: "row", alignItems: "center", gap: 10,
    borderWidth: 1,
  },
  ctaBtn: {
    borderRadius: 14, padding: 12,
    alignItems: "center",
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2, shadowRadius: 8,
  },
  tabBar: {
    flexDirection: "row",
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingBottom: 6,
  },
});
