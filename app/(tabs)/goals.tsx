import React, { useMemo } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../../context/ThemeContext";
import { useJourney } from "../../context/JourneyContext";
import { useWisdom } from "../../context/WisdomContext";
import { NAV_CLEARANCE } from "../../constants/navigation";
import { haptic } from "../../lib/haptics";
import {
  GROW_CATEGORIES, GROW_SECTIONS, GROW_HEADER, GROW_SUBTITLE,
  type GrowCard, type GrowSection,
} from "../../constants/growLibrary";
import { JOURNEY_MODULES } from "../../constants/journeyContent";
import { inProgressModules, nextLesson, engagementForArea } from "../../lib/journey";

// ─────────────────────────────────────────────────────────────────────────────
// Grow — the browsable growth library.
//
//   Today = do the work.   Grow = explore the work.   Me = manage yourself.
//
// ── This screen renders data, it does not contain content ────────────────────
//
// Every section, card, category and destination lives in
// `constants/growLibrary.ts`. Adding a card, reordering a section or pointing a
// placeholder at a real screen is a data edit — this file does not change.
// `app/grow-section.tsx` reads the same data for "See All" and for category
// filtering, so there is one source of truth rather than three.
//
// ── Nothing here is a new system ─────────────────────────────────────────────
//
// Continue Growing reads JourneyContext. Saved counts read WisdomContext. The
// Growth Wheel entry opens the existing screen. Every non-placeholder card
// points at a route that already worked before this rebuild. No storage, no
// progress tracking and no content was duplicated.
//
// ── Layout ───────────────────────────────────────────────────────────────────
//
// Horizontal rows inside a vertical ScrollView. The axes don't compete: the
// outer view owns vertical gestures, each row owns horizontal, and RN routes by
// dominant axis. Rows use `paddingRight` so the last card can rest short of the
// edge while a partially visible neighbour signals that the row scrolls.
// ─────────────────────────────────────────────────────────────────────────────

export default function GrowScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const { progress } = useJourney();
  const { saved, notes } = useWisdom();

  const open = (path: string) => { haptic("light"); router.push(path as any); };

  // ── Continue Growing — real Journey progress, or a recommendation ─────────
  const inProgress = useMemo(() => inProgressModules(progress), [progress]);
  const activeModule = inProgress[0] ?? null;
  const upNext = activeModule ? nextLesson(progress, activeModule) : null;
  const doneInModule = activeModule
    ? activeModule.lessons.filter(l => progress[l.id]?.completed).length
    : 0;
  // Nothing started yet → recommend the one module that actually has content.
  const recommended = JOURNEY_MODULES[0] ?? null;

  const savedCount = Object.keys(saved).length + Object.keys(notes).length;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + NAV_CLEARANCE }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Header ─────────────────────────────────────────────────────── */}
        <View style={S.header}>
          <View style={{ flex: 1 }}>
            <Text style={S.title}>{GROW_HEADER}</Text>
            <Text style={S.subtitle}>{GROW_SUBTITLE}</Text>
          </View>
          <Pressable
            onPress={() => open("/grow-section?search=1")}
            hitSlop={12} style={S.searchBtn}
            accessibilityRole="button" accessibilityLabel="Search Grow"
          >
            <Ionicons name="search" size={19} color={colors.foreground} />
          </Pressable>
        </View>

        {/* ── Growth Wheel — compact, not a promotional banner ────────────── */}
        <Pressable
          onPress={() => open("/growth-wheel")}
          style={S.wheelRow}
          accessibilityRole="button"
          accessibilityLabel="Growth Wheel. See where you're growing and where you need attention."
        >
          <View style={[S.wheelIcon, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name="disc-outline" size={20} color={colors.primaryText} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={S.wheelTitle}>Growth Wheel</Text>
            <Text style={S.wheelSub}>See where you're growing — and where you need attention.</Text>
          </View>
          <Ionicons name="chevron-forward" size={17} color={colors.mutedForeground} />
        </Pressable>

        {/* ── Continue Growing / Recommended ─────────────────────────────── */}
        {activeModule && upNext ? (
          <>
            <SectionHeader title="Continue Growing" S={S} />
            <Pressable
              onPress={() => open(`/journey-lesson?lessonId=${upNext.id}`)}
              style={S.continueCard}
              accessibilityRole="button"
              accessibilityLabel={`Continue ${activeModule.title}. ${upNext.title}. ${doneInModule} of ${activeModule.lessons.length} lessons complete.`}
            >
              <Text style={S.continueName}>{activeModule.title}</Text>
              <Text style={S.continueLesson}>{upNext.title}</Text>
              <View style={S.progressTrack}>
                <View style={[S.progressFill, {
                  backgroundColor: colors.primary,
                  width: `${Math.round((doneInModule / activeModule.lessons.length) * 100)}%`,
                }]} />
              </View>
              <View style={S.continueFooter}>
                <Text style={S.continueMeta}>
                  Lesson {doneInModule + 1} of {activeModule.lessons.length}
                </Text>
                <View style={[S.continueCta, { backgroundColor: colors.primarySoft }]}>
                  <Text style={[S.continueCtaText, { color: colors.primaryText }]}>Continue</Text>
                </View>
              </View>
            </Pressable>
          </>
        ) : recommended ? (
          <>
            <SectionHeader title="Recommended for You" S={S} />
            <Pressable
              onPress={() => open(`/journey-area?areaId=${recommended.areaId}`)}
              style={S.continueCard}
              accessibilityRole="button"
              accessibilityLabel={`Recommended: ${recommended.title}`}
            >
              <Text style={S.continueName}>{recommended.title}</Text>
              <Text style={S.continueLesson} numberOfLines={2}>{recommended.intro}</Text>
              <View style={S.continueFooter}>
                <Text style={S.continueMeta}>{recommended.lessons.length} lessons</Text>
                <View style={[S.continueCta, { backgroundColor: colors.primarySoft }]}>
                  <Text style={[S.continueCtaText, { color: colors.primaryText }]}>Start</Text>
                </View>
              </View>
            </Pressable>
          </>
        ) : null}

        {/* ── Explore ────────────────────────────────────────────────────── */}
        <SectionHeader title="Explore" S={S} />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={S.rowPad}
        >
          {GROW_CATEGORIES.map(cat => (
            <Pressable
              key={cat.id}
              onPress={() => open(`/grow-section?category=${cat.id}`)}
              style={S.category}
              accessibilityRole="button"
              accessibilityLabel={cat.label}
            >
              <View style={[S.categoryCircle, { borderColor: colors.border }]}>
                <Ionicons name={cat.icon as any} size={21} color={colors.primaryText} />
              </View>
              <Text style={S.categoryLabel} numberOfLines={1}>{cat.label}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {/* ── Every library section, rendered from data ──────────────────── */}
        {GROW_SECTIONS.map(section => (
          <SectionRow
            key={section.id}
            section={section}
            savedCount={section.id === "saved" ? savedCount : undefined}
            onSeeAll={() => open(`/grow-section?id=${section.id}`)}
            onOpen={(card) => card.route ? open(card.route) : undefined}
            colors={colors} S={S}
          />
        ))}
      </ScrollView>
    </View>
  );
}

function SectionHeader({ title, onSeeAll, S }: {
  title: string; onSeeAll?: () => void; S: ReturnType<typeof makeStyles>;
}) {
  return (
    <View style={S.sectionHeader}>
      <Text style={S.sectionTitle}>{title}</Text>
      {!!onSeeAll && (
        <Pressable onPress={onSeeAll} hitSlop={10} accessibilityRole="button"
          accessibilityLabel={`See all ${title}`}>
          <Text style={S.seeAll}>See All ›</Text>
        </Pressable>
      )}
    </View>
  );
}

/** One library section. The card shape comes from the section's own `layout`. */
function SectionRow({ section, savedCount, onSeeAll, onOpen, colors, S }: {
  section: GrowSection; savedCount?: number;
  onSeeAll: () => void; onOpen: (c: GrowCard) => void;
  colors: FullThemeColors; S: ReturnType<typeof makeStyles>;
}) {
  const listLayout = section.layout === "list";

  return (
    <>
      <SectionHeader title={section.title} onSeeAll={onSeeAll} S={S} />

      {listLayout ? (
        <View style={S.listWrap}>
          {section.cards.map(card => (
            <Pressable
              key={card.id}
              onPress={() => onOpen(card)}
              disabled={!card.route}
              style={[S.listRow, !card.route && S.dim]}
              accessibilityRole="button"
              accessibilityLabel={`${card.title}. ${card.blurb}`}
            >
              <Ionicons name={(card.icon as any) ?? "ellipse-outline"} size={18} color={colors.primaryText} />
              <View style={{ flex: 1 }}>
                <Text style={S.listTitle}>{card.title}</Text>
                <Text style={S.listBlurb} numberOfLines={1}>
                  {savedCount !== undefined && card.id === "sv_wisdom" && savedCount > 0
                    ? `${savedCount} saved`
                    : card.blurb}
                </Text>
              </View>
              {card.placeholder
                ? <Text style={S.soon}>Soon</Text>
                : <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />}
            </Pressable>
          ))}
        </View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={S.rowPad}>
          {section.cards.map(card => (
            <Pressable
              key={card.id}
              onPress={() => onOpen(card)}
              disabled={!card.route}
              style={[
                section.layout === "landscape" ? S.landscapeCard : S.portraitCard,
                !card.route && S.dim,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`${card.title}. ${card.blurb}`}
            >
              <View style={[S.cardIcon, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name={(card.icon as any) ?? "ellipse-outline"} size={18} color={colors.primaryText} />
              </View>
              <Text style={S.cardTitle} numberOfLines={2}>{card.title}</Text>
              <Text style={S.cardBlurb} numberOfLines={section.layout === "landscape" ? 2 : 3}>
                {card.blurb}
              </Text>
              {card.placeholder && <Text style={S.soon}>Soon</Text>}
            </Pressable>
          ))}
        </ScrollView>
      )}
    </>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  // ── Header ────────────────────────────────────────────────────────────────
  header: { flexDirection: "row", alignItems: "flex-start", paddingHorizontal: 20, marginBottom: 22 },
  title:    { fontSize: 30, fontWeight: "800", color: c.foreground, letterSpacing: -0.7 },
  subtitle: { fontSize: 14.5, lineHeight: 21, color: c.mutedForeground, marginTop: 6, paddingRight: 12 },
  searchBtn: {
    width: 38, height: 38, borderRadius: 19, marginTop: 2,
    alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: c.border, backgroundColor: c.card,
  },

  // ── Growth Wheel ──────────────────────────────────────────────────────────
  wheelRow: {
    flexDirection: "row", alignItems: "center", gap: 13,
    marginHorizontal: 20, padding: 15, borderRadius: 18,
    backgroundColor: c.card, borderWidth: 1, borderColor: c.border,
  },
  wheelIcon:  { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  wheelTitle: { fontSize: 15.5, fontWeight: "700", color: c.foreground },
  wheelSub:   { fontSize: 12.5, lineHeight: 18, color: c.mutedForeground, marginTop: 2 },

  // ── Section heading ───────────────────────────────────────────────────────
  sectionHeader: {
    flexDirection: "row", alignItems: "baseline", justifyContent: "space-between",
    paddingHorizontal: 20, marginTop: 34, marginBottom: 14,
  },
  sectionTitle: { fontSize: 19, fontWeight: "800", color: c.foreground, letterSpacing: -0.4 },
  seeAll:       { fontSize: 13.5, fontWeight: "700", color: c.mutedForeground },

  // ── Continue Growing ──────────────────────────────────────────────────────
  continueCard: {
    marginHorizontal: 20, padding: 18, borderRadius: 20,
    backgroundColor: c.card, borderWidth: 1, borderColor: c.border,
  },
  continueName:   { fontSize: 18, fontWeight: "800", color: c.foreground, letterSpacing: -0.3 },
  continueLesson: { fontSize: 14, lineHeight: 20, color: c.mutedForeground, marginTop: 5 },
  progressTrack:  { height: 5, borderRadius: 3, backgroundColor: c.border, marginTop: 16, overflow: "hidden" },
  progressFill:   { height: 5, borderRadius: 3 },
  continueFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 14 },
  continueMeta:   { fontSize: 12.5, fontWeight: "600", color: c.mutedForeground },
  continueCta:    { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 99 },
  continueCtaText:{ fontSize: 13.5, fontWeight: "800" },

  // ── Explore ───────────────────────────────────────────────────────────────
  rowPad:   { paddingHorizontal: 20, paddingRight: 34, gap: 12 },
  category: { alignItems: "center", width: 72, gap: 8 },
  categoryCircle: {
    width: 58, height: 58, borderRadius: 29, borderWidth: 1,
    alignItems: "center", justifyContent: "center", backgroundColor: c.card,
  },
  categoryLabel: { fontSize: 12, fontWeight: "600", color: c.foreground },

  // ── Cards ─────────────────────────────────────────────────────────────────
  portraitCard: {
    width: 152, minHeight: 172, padding: 15, borderRadius: 18,
    backgroundColor: c.card, borderWidth: 1, borderColor: c.border,
  },
  landscapeCard: {
    width: 250, padding: 17, borderRadius: 18,
    backgroundColor: c.card, borderWidth: 1, borderColor: c.border,
  },
  cardIcon:  { width: 34, height: 34, borderRadius: 11, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  cardTitle: { fontSize: 15, fontWeight: "700", color: c.foreground, letterSpacing: -0.2, lineHeight: 20 },
  cardBlurb: { fontSize: 12.5, lineHeight: 18, color: c.mutedForeground, marginTop: 6 },

  // ── List sections ─────────────────────────────────────────────────────────
  listWrap: { paddingHorizontal: 20, gap: 9 },
  listRow: {
    flexDirection: "row", alignItems: "center", gap: 13,
    padding: 15, borderRadius: 16,
    backgroundColor: c.card, borderWidth: 1, borderColor: c.border,
  },
  listTitle: { fontSize: 15, fontWeight: "700", color: c.foreground },
  listBlurb: { fontSize: 12.5, color: c.mutedForeground, marginTop: 2 },

  // Placeholders are visibly quieter and say so, rather than looking live.
  dim:  { opacity: 0.55 },
  soon: { fontSize: 10.5, fontWeight: "800", color: c.mutedForeground, letterSpacing: 0.8, marginTop: 10 },
});
