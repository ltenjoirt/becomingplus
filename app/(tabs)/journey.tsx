import React, { useMemo } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../../context/ThemeContext";
import { useUser } from "../../context/UserContext";
import { useJourney } from "../../context/JourneyContext";
import { NAV_CLEARANCE } from "../../constants/navigation";
import {
  BECOMING_AREAS, migrateGrowthAreas, type BecomingAreaId,
} from "../../constants/becomingAreas";
import {
  JOURNEY_HEADER, JOURNEY_SUBHEADER, areasWithContent, modulesForArea,
} from "../../constants/journeyContent";
import { engagementForArea, journeyEngagement } from "../../lib/journey";
import { TOOLKIT_TAGLINE } from "../../constants/datingToolkitContent";

// ─────────────────────────────────────────────────────────────────────────────
// Journey — "what am I learning and becoming?"
//
// The educational backbone, as distinct from Home ("what should I do today?"),
// Grow ("what am I practicing?") and Wisdom ("what wisdom am I carrying?").
//
// ── Two decisions worth knowing ──────────────────────────────────────────────
//
// **The twelve, not the nine.** This tab previously listed the nine `CoreArea`
// values. It now lists the twelve `BecomingArea` values — the user-facing
// vocabulary approved in Phase B1 — and translates the user's stored onboarding
// answers through `migrateGrowthAreas()` on read. Nothing stored is rewritten.
//
// **No invented progress.** An area with no content says so. An area with
// content but nothing done shows its lesson count, not an empty 0% ring. Only
// an area actually begun shows a count of what was completed. There is no
// percentage anywhere on this screen, and nothing here scores the person.
// ─────────────────────────────────────────────────────────────────────────────

export default function JourneyScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useUser();
  const { progress } = useJourney();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const withContent = useMemo(() => new Set(areasWithContent()), []);
  const overall = useMemo(() => journeyEngagement(progress), [progress]);

  // The areas chosen at onboarding come first, so the tab opens on what the
  // user actually said mattered — without hiding anything else.
  const chosen = useMemo(
    () => new Set(migrateGrowthAreas(user?.growthAreas as string[] | undefined)),
    [user?.growthAreas],
  );

  const ordered = useMemo(() => {
    const rank = (id: BecomingAreaId) =>
      (withContent.has(id) ? 0 : 2) + (chosen.has(id) ? 0 : 1);
    return [...BECOMING_AREAS].sort((a, b) => rank(a.id) - rank(b.id));
  }, [chosen, withContent]);

  const firstUnavailable = ordered.find(a => !withContent.has(a.id))?.id;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: insets.top + 18,
          paddingBottom: insets.bottom + NAV_CLEARANCE,
        }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={S.title}>{JOURNEY_HEADER}</Text>
        <Text style={S.sub}>{JOURNEY_SUBHEADER}</Text>

        {/* Real engagement only — three counts, shown once anything exists. */}
        {overall.lessonsCompleted > 0 && (
          <View style={S.statsRow}>
            <Stat n={overall.lessonsCompleted}
              label={overall.lessonsCompleted === 1 ? "Lesson" : "Lessons"} S={S} />
            <Stat n={overall.modulesStarted}
              label={overall.modulesStarted === 1 ? "Module" : "Modules"} S={S} />
            <Stat n={overall.areasExplored}
              label={overall.areasExplored === 1 ? "Area" : "Areas"} S={S} />
          </View>
        )}

        {/* Dating Toolkit — an existing destination, unchanged. */}
        <Pressable
          onPress={() => router.push("/dating-toolkit" as any)}
          style={S.toolkitRow}
          accessibilityRole="button"
          accessibilityLabel="Dating Toolkit"
        >
          <View style={[S.toolkitIcon, { backgroundColor: colors.primary + "16" }]}>
            <Ionicons name="heart-outline" size={19} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={S.toolkitTitle}>Dating Toolkit</Text>
            <Text style={S.toolkitSub} numberOfLines={1}>{TOOLKIT_TAGLINE}</Text>
          </View>
          <Ionicons name="chevron-forward" size={17} color={colors.mutedForeground} />
        </Pressable>

        <Text style={S.sectionLabel}>AREAS</Text>

        {ordered.map(area => {
          const has  = withContent.has(area.id);
          const eng  = has ? engagementForArea(progress, area.id) : null;
          const mods = has ? modulesForArea(area.id) : [];

          return (
            <React.Fragment key={area.id}>
              {area.id === firstUnavailable && (
                <Text style={S.sectionLabel}>BEING WRITTEN</Text>
              )}
              <Pressable
                onPress={() => has && router.push(`/journey-area?areaId=${area.id}` as any)}
                disabled={!has}
                style={[S.card, !has && { opacity: 0.55 }]}
                accessibilityRole="button"
                accessibilityState={{ disabled: !has }}
                accessibilityLabel={`${area.title}. ${area.blurb}`}
              >
                <View style={[S.iconTile, { backgroundColor: area.tint + "18" }]}>
                  <Ionicons name={area.icon as any} size={19} color={area.tint} />
                </View>

                <View style={{ flex: 1 }}>
                  <View style={S.cardTitleRow}>
                    <Text style={S.cardTitle}>{area.title}</Text>
                    {chosen.has(area.id) && (
                      <View style={[S.chosenDot, { backgroundColor: area.tint }]} />
                    )}
                  </View>
                  <Text style={S.cardBlurb} numberOfLines={2}>{area.blurb}</Text>

                  {/* Progress language only where progress is real. */}
                  {has && eng && (
                    <Text style={[S.cardMeta, eng.started && { color: area.tint }]}>
                      {eng.started
                        ? `${eng.lessonsCompleted} of ${eng.totalLessons} lessons complete`
                        : `${mods.length} module${mods.length === 1 ? "" : "s"} · ${eng.totalLessons} lessons`}
                    </Text>
                  )}
                  {!has && <Text style={S.cardMeta}>Content is being written</Text>}
                </View>

                {has && <Ionicons name="chevron-forward" size={17} color={colors.mutedForeground} />}
              </Pressable>
            </React.Fragment>
          );
        })}
      </ScrollView>
    </View>
  );
}

function Stat({ n, label, S }: { n: number; label: string; S: any }) {
  return (
    <View style={S.stat}>
      <Text style={S.statN}>{n}</Text>
      <Text style={S.statLabel}>{label}</Text>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  title: { fontSize: 32, fontWeight: "800", color: c.foreground, letterSpacing: -0.8 },
  sub:   { fontSize: 15.5, lineHeight: 23, color: c.mutedForeground, marginTop: 10 },

  statsRow: {
    flexDirection: "row", marginTop: 24, paddingVertical: 16,
    borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: c.border,
  },
  stat:      { flex: 1, alignItems: "center" },
  statN:     { fontSize: 22, fontWeight: "800", color: c.foreground },
  statLabel: { fontSize: 11.5, color: c.mutedForeground, marginTop: 3 },

  toolkitRow: {
    flexDirection: "row", alignItems: "center", gap: 12, marginTop: 24,
    backgroundColor: c.card, borderRadius: 16, padding: 15,
    borderWidth: 1, borderColor: c.border + "60",
  },
  toolkitIcon:  { width: 36, height: 36, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  toolkitTitle: { fontSize: 15.5, fontWeight: "700", color: c.foreground },
  toolkitSub:   { fontSize: 13, color: c.mutedForeground, marginTop: 2 },

  sectionLabel: {
    fontSize: 10.5, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 1.3, marginTop: 30, marginBottom: 12,
  },

  card: {
    flexDirection: "row", alignItems: "center", gap: 13,
    backgroundColor: c.card, borderRadius: 16, padding: 15, marginBottom: 10,
    borderWidth: 1, borderColor: c.border + "60",
  },
  iconTile:     { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  cardTitleRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  cardTitle:    { fontSize: 16, fontWeight: "700", color: c.foreground },
  chosenDot:    { width: 5, height: 5, borderRadius: 3 },
  cardBlurb:    { fontSize: 13, lineHeight: 19, color: c.mutedForeground, marginTop: 3 },
  cardMeta:     { fontSize: 12, fontWeight: "600", color: c.mutedForeground, marginTop: 7 },
});
