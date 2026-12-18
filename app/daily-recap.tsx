import React, { useCallback, useMemo, useRef } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet, Share } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ShareCardImage, type ShareCardHandle } from "../components/ShareCardImage";
import { shareCardImage } from "../lib/shareImage";
import { dayCard } from "../lib/shareCard";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useToday } from "../context/TodayContext";
import { useUser } from "../context/UserContext";
import { useInspiration } from "../context/InspirationContext";
import { TodaysInspirationCard } from "../components/TodaysInspirationCard";
import { EveningReflection } from "../components/EveningReflection";
import { withEveningReflection, type EveningAnswers } from "../lib/todayFlow";
import { haptic } from "../lib/haptics";
import { faithEnabled } from "../constants/onboardingContent";
import { longDateLabel } from "../lib/calendarGrid";
import { getHistoricalFeatured, isSaved } from "../lib/inspiration";
import {
  recapSections, reflectionSections, isFormationComplete, hasRecord, buildShareText,
  type RecapSection,
} from "../lib/dayRecap";

// ─────────────────────────────────────────────────────────────────────────────
// A day in the archive.
//
//   ‹        Tuesday, August 11
//
//   ┌─────────────────────────────────┐
//   │ DAILY FOUNDATION          ✓     │
//   │                        COMPLETED│
//   │ RECEIVED                        │
//   │ Proverbs 11:14                  │
//   │                                 │
//   │ TRUTH                           │
//   │ Do the hard thing first.        │
//   │ …                               │
//   └─────────────────────────────────┘
//
//   THAT DAY'S INSPIRATION
//   ┌─────────────────────────────────┐ ← the same two-state card as Today
//
//   YOUR REFLECTION                     ← only when one was written
//
//   [ SHARE MY DAY ]
//
// ── Read-only, structurally ──────────────────────────────────────────────────
//
// This screen reads `days` from TodayContext and never calls `save`. Opening a
// finished day must not be able to alter it, and the way to guarantee that is
// to have no write path in the file at all rather than to be careful.
//
// ── Where the inspiration comes from ─────────────────────────────────────────
//
// `getHistoricalFeatured` recomputes what that date was assigned. Nothing is
// drawn fresh — a day in the archive shows the line it actually carried.
// ─────────────────────────────────────────────────────────────────────────────

export default function DailyRecapScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const { days, save } = useToday();
  const { user } = useUser();
  const { saved, toggleSaved } = useInspiration();

  const { date } = useLocalSearchParams<{ date?: string }>();
  const dateKey = typeof date === "string" ? date : "";

  const record    = useMemo(() => days.find(d => d.date === dateKey) ?? null, [days, dateKey]);
  const sections  = useMemo(() => recapSections(record), [record]);
  const reflection = useMemo(() => reflectionSections(record), [record]);
  const complete  = isFormationComplete(record);
  const recorded  = hasRecord(record);

  // Editing a written reflection, in place. The archive is where someone goes
  // back to a day, so it is where changing an answer belongs — Today has moved
  // on by then. Saving writes to THAT day's record, not to today's.
  const [editing, setEditing] = React.useState(false);
  const onSaveReflection = useCallback((answers: EveningAnswers) => {
    if (!record) return;
    save(withEveningReflection(record, answers, new Date()));
    setEditing(false);
  }, [record, save]);

  const faithOn = faithEnabled(user?.faithPreference);
  const inspiration = useMemo(
    () => (dateKey ? getHistoricalFeatured(faithOn, dateKey) : null),
    [faithOn, dateKey],
  );

  // Shared as the card, not as the words — see lib/shareImage. The rows come
  // from recapSections, which already excludes the reflection answers (see
  // PRIVATE_FIELDS in lib/dayRecap), so the image cannot carry anything the
  // text share would not.
  const dayCardRef = useRef<ShareCardHandle>(null);
  const sharingDay = useRef(false);
  const cardSpec = useMemo(
    () => dayCard(sections.map((s) => ({ label: s.label, value: s.value })), longDateLabel(dateKey)),
    [sections, dateKey],
  );

  const share = useCallback(async () => {
    const message = buildShareText(record, dateKey);
    if (!message || sharingDay.current) return;
    sharingDay.current = true;
    haptic("light");
    try {
      await shareCardImage({
        toPng: async () => (await dayCardRef.current?.toPng()) ?? null,
        spec: cardSpec,
        fallbackText: message,   // only if the image cannot be produced
      });
    } finally {
      sharingDay.current = false;
    }
  }, [record, dateKey, cardSpec]);

  // Editing replaces the screen rather than nesting inside it — the reflection
  // brings its own header and keyboard handling, exactly as it does on Today.
  if (editing && record) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <EveningReflection
          state={record}
          onFinish={onSaveReflection}
          onExit={() => setEditing(false)}
          colors={colors}
          topInset={insets.top}
          bottomInset={insets.bottom}
        />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[S.header, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={() => router.back()} hitSlop={14} style={S.iconBtn}
          accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={S.headerDate} numberOfLines={1}>
          {dateKey ? longDateLabel(dateKey) : ""}
        </Text>
        {/* Balances the back arrow so the date sits truly centred. */}
        <View style={S.iconBtn} />
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 48 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── The day's foundation ──────────────────────────────────────── */}
        <View style={S.card}>
          <View style={S.cardTop}>
            <Text style={S.cardLabel}>DAILY FOUNDATION</Text>
            <View style={S.statusWrap}>
              {complete && (
                <View style={S.check}>
                  <Ionicons name="checkmark" size={13} color={colors.onPrimary} />
                </View>
              )}
              <Text style={[S.status, complete && { color: colors.primaryText }]}>
                {complete ? "COMPLETED" : "NOT COMPLETED"}
              </Text>
            </View>
          </View>

          {recorded ? (
            sections.map(s => <RecapRow key={s.label} section={s} S={S} />)
          ) : (
            <Text style={S.empty}>Nothing was recorded on this day.</Text>
          )}
        </View>

        {/* ── That day's inspiration ────────────────────────────────────── */}
        {inspiration && (
          <>
            <Text style={S.sectionLabel}>THAT DAY'S INSPIRATION</Text>
            <TodaysInspirationCard
              item={inspiration}
              saved={isSaved(saved, inspiration.id)}
              onToggleSave={() => toggleSaved(inspiration)}
              colors={colors}
              style={S.inspCard}
            />
          </>
        )}

        {/* ── Their reflection, only when there is one ──────────────────── */}
        {reflection.length > 0 && (
          <>
            <View style={S.reflectionHeading}>
              <Text style={[S.sectionLabel, { marginTop: 0, paddingHorizontal: 0 }]}>
                YOUR REFLECTION
              </Text>
              <Pressable
                onPress={() => { haptic("light"); setEditing(true); }}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Edit this reflection"
              >
                <Text style={[S.editLink, { color: colors.primaryText }]}>EDIT</Text>
              </Pressable>
            </View>
            <View style={S.card}>
              {reflection.map(s => <RecapRow key={s.label} section={s} S={S} />)}
            </View>
          </>
        )}

        {recorded && (
          <Pressable
            onPress={share}
            style={S.shareBtn}
            accessibilityRole="button"
            accessibilityLabel="Share my day"
            accessibilityHint="Opens the share sheet. Your reflection is not included."
          >
            <Ionicons name="share-outline" size={17} color={colors.foreground} />
            <Text style={S.shareText}>SHARE MY DAY</Text>
          </Pressable>
        )}
      </ScrollView>

      {/* Drawn off-screen purely so Share has something to export. Never
          visible, and never part of the layout above. */}
      <ShareCardImage ref={dayCardRef} spec={cardSpec} />
    </View>
  );
}

function RecapRow({ section, S }: { section: RecapSection; S: ReturnType<typeof makeStyles> }) {
  return (
    <View style={S.row}>
      {/* A reflection row shows the QUESTION it answered, the way the summary
          screen did on the night it was written. Formation rows have no
          question and keep their eyebrow label. */}
      {section.question
        ? <Text style={S.rowQuestion}>{section.question}</Text>
        : <Text style={S.rowLabel}>{section.label}</Text>}
      <Text style={S.rowValue}>{section.value}</Text>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header: {
    paddingHorizontal: 16, paddingBottom: 6,
    flexDirection: "row", alignItems: "center",
  },
  iconBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerDate: {
    flex: 1, textAlign: "center", fontSize: 17, fontWeight: "800",
    color: c.foreground, letterSpacing: -0.3,
  },

  // Becoming+ card language: large radius, hairline border, card fill.
  card: {
    marginHorizontal: 20, marginTop: 20,
    backgroundColor: c.card, borderRadius: 26,
    borderWidth: 1, borderColor: c.border + "70",
    paddingHorizontal: 22, paddingTop: 20, paddingBottom: 8,
  },
  cardTop: {
    flexDirection: "row", alignItems: "flex-start",
    justifyContent: "space-between", marginBottom: 6,
  },
  cardLabel: { fontSize: 10, fontWeight: "800", color: c.mutedForeground, letterSpacing: 1.3, flex: 1 },

  statusWrap: { alignItems: "flex-end", gap: 7 },
  // Blue, never green — completion is part of the same palette as everything else.
  check: {
    width: 22, height: 22, borderRadius: 11,
    backgroundColor: c.primary, alignItems: "center", justifyContent: "center",
  },
  status: { fontSize: 9, fontWeight: "800", color: c.mutedForeground, letterSpacing: 1.1 },

  // Generous spacing, so each step of the day reads as its own moment.
  row:      { paddingVertical: 16 },
  rowLabel: { fontSize: 9.5, fontWeight: "800", color: c.mutedForeground, letterSpacing: 1.2 },
  rowValue: { fontSize: 16.5, lineHeight: 25, color: c.foreground, marginTop: 8 },

  empty: { fontSize: 14.5, lineHeight: 22, color: c.mutedForeground, paddingVertical: 14 },

  rowQuestion: {
    fontSize: 14, lineHeight: 21, fontWeight: "700", color: c.mutedForeground,
  },

  reflectionHeading: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 20, marginTop: 38, marginBottom: 4,
  },
  editLink: { fontSize: 11, fontWeight: "800", letterSpacing: 1.2 },

  sectionLabel: {
    fontSize: 10, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 1.3, paddingHorizontal: 20, marginTop: 38, marginBottom: 4,
  },
  inspCard: { marginHorizontal: 20, marginTop: 12 },

  shareBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9,
    marginHorizontal: 20, marginTop: 40,
    paddingVertical: 16, borderRadius: 18,
    borderWidth: 1, borderColor: c.border, backgroundColor: c.card,
  },
  shareText: { fontSize: 12.5, fontWeight: "800", color: c.foreground, letterSpacing: 1.1 },
});
