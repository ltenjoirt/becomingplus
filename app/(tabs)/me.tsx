import React, { useMemo } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../../context/ThemeContext";
import { useUser, userDisplayName } from "../../context/UserContext";
import { useWisdom } from "../../context/WisdomContext";
import { useSingleSeason } from "../../context/SingleSeasonContext";
import { NAV_CLEARANCE } from "../../constants/navigation";
import { becomingArea, migrateGrowthAreas } from "../../constants/becomingAreas";
import { RELATIONSHIP_STAGES } from "../../constants/onboardingContent";
import { summaryLine } from "../../lib/singleSeason";

// ─────────────────────────────────────────────────────────────────────────────
// Me — the user's own surface.
//
// Phase 4E gives the tab a destination; it does not redesign Profile (there
// wasn't one — the Us+ "Us" tab was a couple dashboard, deleted in Phase 2).
//
// Everything shown is real, and every row leads somewhere that already works.
// Settings keeps all account controls (sign out, delete account, notifications,
// appearance, support); this screen doesn't duplicate them.
// ─────────────────────────────────────────────────────────────────────────────

export default function MeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useUser();
  const { saved, notes } = useWisdom();
  const { memories } = useSingleSeason();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const name  = userDisplayName(user);
  const stage = RELATIONSHIP_STAGES.find(s => s.id === user?.relationshipStage);
  // Through migrateGrowthAreas, so BOTH the legacy Us+ ids and the Becoming+
  // ids the current onboarding writes resolve to a real area. Reading the raw
  // list against the old Us+ lookup silently returned nothing for the new ones.
  const areas = migrateGrowthAreas(user?.growthAreas).map(becomingArea).filter(Boolean);

  const rows = [
    { icon: "images-outline",              label: "My Single Season",
      sub: summaryLine(memories),           route: "/single-season" },
    { icon: "chatbubble-ellipses-outline", label: "Speak Life",
      sub: "Affirmations you're carrying with you",
      // Straight to what they have saved. The daily line is reached from the
      // practice itself; this row is the library.
      route: "/speak-life?view=saved" },
    { icon: "bookmark-outline",            label: "Saved Wisdom",
      sub: `${Object.keys(saved).length} saved · ${new Set(Object.values(notes).map(n => n.chapter)).size} chapters noted`,
      route: "/(tabs)/wisdom" },
    // TEMPORARY DOORWAY. Journey left the tab bar when navigation dropped to
    // three tabs, and nothing else linked to it — without this row the whole
    // Journey area (and the Dating Toolkit behind it) would have become
    // unreachable. Delete this once the Grow rebuild rehomes that content.
    { icon: "map-outline",                 label: "Journey",
      sub: "Lessons and the Dating Toolkit", route: "/(tabs)/journey" },
    { icon: "settings-outline",            label: "Settings",
      sub: "Account, notifications, appearance", route: "/settings" },
  ] as const;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + NAV_CLEARANCE,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Identity ── */}
        <View style={S.identity}>
          <View style={[S.avatar, { backgroundColor: colors.primary + "1A" }]}>
            <Text style={[S.avatarLetter, { color: colors.primary }]}>
              {name.charAt(0).toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={S.name}>{name}</Text>
            {!!stage && <Text style={S.stage}>{stage.label}</Text>}
          </View>
        </View>

        {/* ── What they said they're working on ── */}
        {areas.length > 0 && (
          <>
            <Text style={S.sectionLabel}>PREPARING IN</Text>
            <View style={S.chipWrap}>
              {areas.map(a => (
                <View key={a!.id} style={[S.chip, { backgroundColor: a!.tint + "16", borderColor: a!.tint + "40" }]}>
                  <Text style={[S.chipText, { color: a!.tint }]}>{a!.title}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        <Text style={S.sectionLabel}>YOURS</Text>
        <View style={{ gap: 12 }}>
          {rows.map(r => (
            <Pressable
              key={r.label}
              onPress={() => router.push(r.route as any)}
              style={S.row}
              accessibilityRole="button"
              accessibilityLabel={`${r.label}. ${r.sub}`}
            >
              <View style={[S.iconTile, { backgroundColor: colors.mutedForeground + "14" }]}>
                <Ionicons name={r.icon as any} size={18} color={colors.foreground} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={S.rowTitle}>{r.label}</Text>
                <Text style={S.rowSub}>{r.sub}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  identity: { flexDirection: "row", alignItems: "center", gap: 16 },
  avatar: {
    width: 64, height: 64, borderRadius: 32,
    alignItems: "center", justifyContent: "center",
  },
  avatarLetter: { fontSize: 26, fontWeight: "800" },
  name:  { fontSize: 26, fontWeight: "800", color: c.foreground, letterSpacing: -0.6 },
  stage: { fontSize: 14, color: c.mutedForeground, marginTop: 3 },

  sectionLabel: {
    fontSize: 10, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 1.2, textTransform: "uppercase", marginTop: 30, marginBottom: 12,
  },

  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip:     { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1 },
  chipText: { fontSize: 13, fontWeight: "700" },

  row: {
    flexDirection: "row", alignItems: "center", gap: 14,
    backgroundColor: c.card, borderRadius: 20,
    paddingVertical: 16, paddingHorizontal: 18,
    borderWidth: 1, borderColor: c.border + "50",
    shadowColor: "#000", shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04, shadowRadius: 10, elevation: 2,
  },
  iconTile: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  rowTitle: { fontSize: 15.5, fontWeight: "700", color: c.foreground },
  rowSub:   { fontSize: 12.5, color: c.mutedForeground, marginTop: 2 },
});
