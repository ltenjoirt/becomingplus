import React, { useMemo } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../../context/ThemeContext";
import { useToday } from "../../context/TodayContext";
import { useStreak } from "../../context/StreakContext";
import { useSpeakLife } from "../../context/SpeakLifeContext";
import { useConnect } from "../../context/ConnectContext";
import { useInspiration } from "../../context/InspirationContext";
import { useSelfChallenge } from "../../context/SelfChallengeContext";

import { NAV_CLEARANCE } from "../../constants/navigation";
import { devNow } from "../../lib/devClock";
import { useLocalDateKey } from "../../lib/dailyCycle";
import { haptic } from "../../lib/haptics";
import { useFoundationScripture } from "../../lib/foundationScripture";
import { formationSummary, type FormationSummary } from "../../lib/todayFlow";
import { faithEnabled } from "../../constants/onboardingContent";
import { useUser } from "../../context/UserContext";
import { getFeaturedInspiration, isSaved } from "../../lib/inspiration";
import { TodaysInspirationCard } from "../../components/TodaysInspirationCard";
import { CarryEntry } from "../../components/CarryEntry";
import { ExpandableCalendar } from "../../components/ExpandableCalendar";
import { isFuture } from "../../lib/calendarGrid";
import { challengeLabel } from "../../lib/selfChallenge";
import {
  useReflectionTimeReached, reflectionCardState, REFLECTION_CARD_COPY,
} from "../../lib/reflectionTime";

// ─────────────────────────────────────────────────────────────────────────────
// Home — one question, answered by one screen: what am I becoming today?
//
//   Today                              ● 4
//   S  M  T  W  T  F  S
//
//   RECEIVE
//   Today's Scripture                      ›
//   Proverbs 10:19
//
//   MORE FOR TODAY
//      Speak Life                          ○
//      Connect                             ○
//
// ── One card, not four ───────────────────────────────────────────────────────
//
// BECOME → RECEIVE → CARRY → LIVE is ONE experience. Showing it as four Home
// rows made it read as four unrelated chores and put the internals of a flow on
// a dashboard. Home now shows a single card standing for the whole thing;
// the steps live entirely inside /today, where the four-dot indicator already
// communicates position.
//
// ── Home owns no state ───────────────────────────────────────────────────────
//
// The card is derived by `formationSummary()` from the SAME `TodayState` the
// flow runs on. Nothing here stores, caches or computes progress of its own.
// Completion is earned: the card only shows the check once scripture, truth,
// identity AND livedAt all exist — viewing RECEIVE completes nothing. Speak
// Life and Connect read their own existing daily stores the same way.
//
// ── What this replaced ───────────────────────────────────────────────────────
//
// The greeting, the rotating headline, the large Today card, the priority-card
// grid, the Your Journey statistics block and the standalone Proverb card are
// gone from this screen. No feature was deleted — every route, store and
// library still exists (see the phase report); Home simply stopped being a
// dashboard. Proverb of the Day now feeds RECEIVE rather than standing alone.
// ─────────────────────────────────────────────────────────────────────────────

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const dateKey = useLocalDateKey();          // re-renders at local midnight
  const now     = devNow();

  const { today } = useToday();
  const { streak } = useStreak();
  const speakLife  = useSpeakLife();
  const connect    = useConnect();
  const { user }   = useUser();
  const inspiration = useInspiration();
  const challenge   = useSelfChallenge();

  // Optional. Deliberately NOT tied to formation completion or the streak —
  // nothing here can make someone feel behind.
  //
  // ONE featured inspiration, the same one all day. The category it comes from
  // rotates day to day; see getFeaturedInspiration.
  const faithOn = faithEnabled(user?.faithPreference);
  const featured = useMemo(
    () => getFeaturedInspiration(faithOn, now),
    [faithOn, dateKey],   // eslint-disable-line react-hooks/exhaustive-deps
  );

  // RECEIVE's preview, for before the flow has been opened today. The SAME hook
  // the flow itself uses, so Home can never advertise a different verse than the
  // one RECEIVE goes on to show. Blank until it resolves — a placeholder verse
  // would be a wrong one.
  const { passage: proverb } = useFoundationScripture();

  // ONE card standing for the whole flow — derived from Today's record.
  const formation = useMemo(
    () => formationSummary(today, proverb?.reference ?? ""),
    [today, proverb?.reference],
  );

  // ── Reflect Tonight ───────────────────────────────────────────────────────
  // Availability is COMPUTED from the clock, so reopening the app hours after
  // the chosen time shows the card immediately — there is no missed event.
  // Foundation completion and Reflection completion are separate facts; a
  // finished Foundation never implies a finished Reflection.
  const timeReached = useReflectionTimeReached(user?.reflectionTime);
  const reflectionCard = reflectionCardState({
    timeReached,
    foundationComplete: formation.status === "complete",
    reflectionComplete: !!today.reflection?.reflectionCompleted,
  });

  // Collapses to a single check once done, rather than staying as a task.
  const doneChallenge = challenge.today.completedChallenges[0] ?? null;
  const todaysChallengeDone = !challenge.today.activeChallenge && !!doneChallenge;

  const open = (path: string) => { haptic("light"); router.push(path as any); };

  /**
   * Tapping a date in the calendar.
   *
   * A day that has happened opens its own recap screen. Today does nothing —
   * the user is already looking at it. A future day has no formation yet, so
   * there is nothing to open and nothing to say.
   */
  const openDay = (key: string) => {
    if (key === dateKey || isFuture(key, dateKey)) return;
    open(`/daily-recap?date=${key}`);
  };

  // The title row. Lives inside the calendar drawer so it stays put while the
  // month opens beneath it — and so a drag can start on it.
  const headerRow = (
    <View style={S.header}>
      <View style={S.headerSide} />
      <Text style={S.headerTitle}>Today</Text>
      <View style={[S.headerSide, { alignItems: "flex-end" }]}>
        {streak.personal > 0 && (
          <View style={S.streakPill} accessibilityLabel={`${streak.personal} day streak`}>
            <Ionicons name="ellipse" size={6} color={colors.primary} />
            <Text style={S.streakText}>{streak.personal}</Text>
          </View>
        )}
      </View>
    </View>
  );

  return (
    <ExpandableCalendar
      selected={dateKey}
      today={dateKey}
      onSelectDate={openDay}
      activeDates={streak.history}
      header={headerRow}
      colors={colors}
      topInset={insets.top}
    >
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + NAV_CLEARANCE }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── The formation flow — one card, four steps behind it ───────── */}
        <View style={S.list}>
          <FormationCard
            summary={formation}
            onPress={() => open("/today")}
            colors={colors}
            S={S}
          />

          {/* ── Carry it with you ──────────────────────────────────────────
              Directly under the card, because it is the same decision: the
              formation is where the identity is chosen, and this is where it
              is carried for the rest of the day. Absent until there is one.

              Not a step and not a chore — no tick, no count. It is here for
              the 4pm moment when the morning has worn off. */}
          <CarryEntry identity={today.identity} style={S.carryEntry} />
        </View>

        {/* ── Reflect Tonight ──────────────────────────────────────────────
            Hidden before the chosen time — the day is not over, and adding an
            unfinished task to it would be the opposite of what this is for.
            Once complete it STAYS for the rest of the day, as evidence the loop
            closed rather than as something still to do. */}
        {reflectionCard !== "hidden" && (
          <View style={S.list}>
            <Pressable
              onPress={() => open(reflectionCard === "complete" ? "/today" : "/today?reflect=1")}
              style={[
                S.reflectRow,
                reflectionCard !== "complete" && { borderColor: colors.primary + "45" },
              ]}
              accessibilityRole="button"
              accessibilityLabel={
                `${REFLECTION_CARD_COPY[reflectionCard].title}. ` +
                `${REFLECTION_CARD_COPY[reflectionCard].subtitle}`
              }
            >
              <Ionicons
                name={reflectionCard === "complete" ? "moon" : "moon-outline"}
                size={19}
                color={reflectionCard === "complete" ? colors.primaryText : colors.mutedForeground}
              />
              <View style={{ flex: 1 }}>
                <Text style={S.reflectTitle}>{REFLECTION_CARD_COPY[reflectionCard].title}</Text>
                <Text style={S.reflectSub}>{REFLECTION_CARD_COPY[reflectionCard].subtitle}</Text>
              </View>
              {reflectionCard === "complete" ? (
                <View style={[S.check, { backgroundColor: colors.primary, borderColor: colors.primary }]}>
                  <Ionicons name="checkmark" size={14} color={colors.onPrimary} />
                </View>
              ) : (
                <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
              )}
            </Pressable>
          </View>
        )}

        {/* ── Supporting actions ─────────────────────────────────────────── */}
        <Text style={S.sectionLabel}>MORE FOR TODAY</Text>

        <SupportRow
          title="Speak Life"
          subtitle="Speak truth over yourself"
          done={speakLife.completedToday}
          onPress={() => open("/speak-life")}
          colors={colors} S={S}
        />
        <SupportRow
          title="Connect"
          subtitle="Pour into someone today"
          done={connect.completedToday}
          onPress={() => open("/connect")}
          colors={colors} S={S}
        />

        {/* ── Today's challenge ───────────────────────────────────────────
            Present ONLY while one is accepted, and gone once it is done — the
            four Challenge Yourself entry points stay on Grow rather than moving
            in here. Nothing about it touches formation or the streak. */}
        {(challenge.today.activeChallenge || todaysChallengeDone) && (
          <>
            <Text style={S.sectionLabel}>TODAY'S CHALLENGE</Text>
            <Pressable
              onPress={() => open("/challenge-yourself")}
              style={S.challengeRow}
              accessibilityRole="button"
              accessibilityLabel={
                challenge.today.activeChallenge
                  ? `Today's challenge. ${challengeLabel(challenge.today.activeChallenge.type)}. ${challenge.today.activeChallenge.title}`
                  : "Today's challenge, complete"
              }
            >
              <View style={{ flex: 1 }}>
                <Text style={S.challengeType}>
                  {challengeLabel((challenge.today.activeChallenge ?? doneChallenge)!.type)}
                </Text>
                {challenge.today.activeChallenge && (
                  <Text style={S.challengeTitle} numberOfLines={2}>
                    {challenge.today.activeChallenge.title}
                  </Text>
                )}
              </View>
              {todaysChallengeDone ? (
                <View style={[S.check, { backgroundColor: colors.primary, borderColor: colors.primary }]}>
                  <Ionicons name="checkmark" size={14} color={colors.onPrimary} />
                </View>
              ) : (
                <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
              )}
            </Pressable>
          </>
        )}

        {/* ── Inspiration ────────────────────────────────────────────────────
            Optional, and last on the page so it never competes with the
            formation card. ONE inspiration a day, so there is nothing to browse
            and no way in — tapping the card turns it over to its question
            rather than leaving the screen. */}
        {featured && (
          <>
            <Text style={S.inspLabel}>INSPIRATION</Text>

            <TodaysInspirationCard
              item={featured}
              saved={isSaved(inspiration.saved, featured.id)}
              onToggleSave={() => inspiration.toggleSaved(featured)}
              colors={colors}
              style={S.inspCard}
            />
          </>
        )}
      
        
      </ScrollView>
    </ExpandableCalendar>
  );
}

/**
 * The single formation card.
 *
 * Three states, one card: not started shows today's reference and a forward
 * chevron; in progress shows CONTINUE with "n of 4"; complete shows the blue
 * check. Tapping always opens /today, which resumes at the stored step — the
 * flow itself owns where the user is, this card only reports it.
 */
function FormationCard({ summary, onPress, colors, S }: {
  summary: FormationSummary; onPress: () => void;
  colors: FullThemeColors; S: ReturnType<typeof makeStyles>;
}) {
  const done       = summary.status === "complete";
  const inProgress = summary.status === "in_progress";

  return (
    <Pressable
      onPress={onPress}
      style={[S.formationCard, inProgress && { borderColor: colors.primary + "45" }]}
      accessibilityRole="button"
      accessibilityLabel={
        `${summary.label}. ${summary.title}. ${summary.detail}` +
        (inProgress ? ` ${summary.doneCount} of ${summary.total} steps done.` : "") +
        (done ? " Complete." : "")
      }
    >
      <View style={{ flex: 1 }}>
        <Text style={[S.formationLabel, inProgress && { color: colors.primaryText }]}>
          {summary.label}
        </Text>
        <Text style={S.formationTitle}>{summary.title}</Text>
        <Text style={S.formationDetail} numberOfLines={2}>{summary.detail}</Text>

        {/* Progress is shown only while there is progress to report. */}
        {inProgress && (
          <View style={S.formationProgress}>
            {Array.from({ length: summary.total }, (_, i) => (
              <View
                key={i}
                style={[S.formationTick,
                        i < summary.doneCount && { backgroundColor: colors.primary }]}
              />
            ))}
            <Text style={S.formationCount}>
              {summary.doneCount} of {summary.total}
            </Text>
          </View>
        )}
      </View>

      {done ? (
        <View style={[S.check, { backgroundColor: colors.primary, borderColor: colors.primary }]}>
          <Ionicons name="checkmark" size={14} color={colors.onPrimary} />
        </View>
      ) : (
        <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
      )}
    </Pressable>
  );
}

/** Speak Life / Connect — same row shape, quieter, and no rail. */
function SupportRow({ title, subtitle, done, onPress, colors, S }: {
  title: string; subtitle: string; done: boolean; onPress: () => void;
  colors: FullThemeColors; S: ReturnType<typeof makeStyles>;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={S.supportRow}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}. ${done ? "Done" : "Not done"}`}
    >
      <View style={{ flex: 1 }}>
        <Text style={S.supportTitle}>{title}</Text>
        <Text style={S.supportSub}>{subtitle}</Text>
      </View>
      <View style={[S.check, done && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
        {done && <Ionicons name="checkmark" size={14} color={colors.onPrimary} />}
      </View>
    </Pressable>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  // ── Header ────────────────────────────────────────────────────────────────
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, marginBottom: 22 },
  headerSide:  { width: 76, justifyContent: "center" },
  headerTitle: {
    flex: 1, fontSize: 20, fontWeight: "800", color: c.foreground,
    textAlign: "center", letterSpacing: -0.3,
  },
  streakPill: {
    flexDirection: "row", alignItems: "center", gap: 5,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99,
    backgroundColor: c.card, borderWidth: 1, borderColor: c.border,
  },
  streakText: { fontSize: 13, fontWeight: "800", color: c.foreground },


  // ── Formation sequence ────────────────────────────────────────────────────
  list: { paddingHorizontal: 20 },
  formationCard: {
    flexDirection: "row", alignItems: "center", gap: 14,
    backgroundColor: c.card, borderRadius: 22,
    borderWidth: 1, borderColor: c.border + "70",
    paddingVertical: 24, paddingHorizontal: 20,
  },
  formationLabel:  { fontSize: 10, fontWeight: "800", color: c.mutedForeground, letterSpacing: 1.3 },
  formationTitle:  { fontSize: 21, fontWeight: "800", color: c.foreground, marginTop: 7, letterSpacing: -0.4 },
  formationDetail: { fontSize: 14.5, lineHeight: 21, color: c.mutedForeground, marginTop: 7 },
  formationProgress: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 16 },
  formationTick: { width: 22, height: 3, borderRadius: 2, backgroundColor: c.border },
  formationCount: { fontSize: 11.5, fontWeight: "700", color: c.mutedForeground, marginLeft: 6 },

  check: {
    width: 26, height: 26, borderRadius: 13, marginTop: 2,
    borderWidth: 1.5, borderColor: c.border,
    alignItems: "center", justifyContent: "center",
  },

  // Sits under the formation card, in the same column.
  carryEntry: { marginTop: 12 },

  // ── Supporting actions ────────────────────────────────────────────────────
  sectionLabel: {
    fontSize: 10, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 1.3, marginTop: 34, marginBottom: 12, paddingHorizontal: 20,
  },
  supportRow: {
    flexDirection: "row", alignItems: "center",
    marginHorizontal: 20, marginBottom: 9,
    paddingVertical: 16, paddingHorizontal: 18,
    borderRadius: 18, borderWidth: 1, borderColor: c.border + "70",
  },
  supportTitle: { fontSize: 15.5, fontWeight: "700", color: c.foreground },
  supportSub:   { fontSize: 13, color: c.mutedForeground, marginTop: 2 },

  // ── Reflect Tonight ───────────────────────────────────────────────────────
  reflectRow: {
    flexDirection: "row", alignItems: "center", gap: 14,
    marginTop: 12, paddingVertical: 18, paddingHorizontal: 18,
    borderRadius: 18, borderWidth: 1, borderColor: c.border + "70",
    backgroundColor: c.card,
  },
  reflectTitle: { fontSize: 16, fontWeight: "800", color: c.foreground, letterSpacing: -0.2 },
  reflectSub:   { fontSize: 13.5, color: c.mutedForeground, marginTop: 3 },

  // ── Today's challenge ─────────────────────────────────────────────────────
  challengeRow: {
    flexDirection: "row", alignItems: "center", gap: 14,
    marginHorizontal: 20, paddingVertical: 16, paddingHorizontal: 18,
    borderRadius: 18, borderWidth: 1, borderColor: c.border + "70",
  },
  challengeType:  { fontSize: 10, fontWeight: "800", color: c.mutedForeground, letterSpacing: 1.2 },
  challengeTitle: { fontSize: 15.5, lineHeight: 23, fontWeight: "700", color: c.foreground, marginTop: 5 },

  // ── Inspiration ───────────────────────────────────────────────────────────
  // Carries the spacing the old header row used to own, so the label sits
  // exactly where it did and nothing wraps it.
  inspLabel: {
    fontSize: 10, fontWeight: "800", color: c.mutedForeground, letterSpacing: 1.3,
    paddingHorizontal: 20, marginTop: 38, marginBottom: 12,
  },

  // The card owns its own surface; Home only places it.
  inspCard: { marginHorizontal: 20 },
});
