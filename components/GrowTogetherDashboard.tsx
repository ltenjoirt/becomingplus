import React, { useEffect, useMemo, useRef } from "react";
import {
  Animated, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Circle } from "react-native-svg";
import { Challenge, LogEntry, CHALLENGE_CATEGORIES, useChallenges } from "../context/ChallengesContext";
import { FullThemeColors, useTheme } from "../context/ThemeContext";
import { CardScene } from "./CardScene";
import { usePlannedDates, PlannedDate } from "../context/PlannedDatesContext";
import { useDevotional } from "../context/DevotionalContext";
import { useUser } from "../context/UserContext";
import { getWalkPromptForToday } from "../constants/walkConversationPrompts";

// ── Universal Grow Together Dashboard ─────────────────────────────────────────
// This is the ONE screen every Grow Together activity opens into — deliberately
// built with no VS badge, no race track, no "declare winner." Competitive
// Challenges is Me vs You; this is Us vs Our Goal. Built generic-first so each
// activity's bespoke setup flow (coming next) can feed it richer data later —
// the Memories section and milestone copy are already structured to accept
// activity-specific content without another rewrite of this screen.

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const RING_SIZE   = 196;
const RING_STROKE = 14;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const MILESTONES = [25, 50, 75, 100];

// XP shown here mirrors the real "challenge-log" award value (see
// CompanionContext.XP_VALUES) — a readout of XP actually earned, not a
// separately-invented number.
const XP_PER_LOG = 15;

function nextMilestone(pct: number): number {
  return MILESTONES.find(m => m > pct + 0.001) ?? 100;
}

// Consecutive-day streak from log history — the dashboard's real replacement
// for a shared counter with no sense of momentum.
function computeStreak(logs: LogEntry[]): number {
  const dates = Array.from(new Set(logs.map(l => l.date))).sort((a, b) => b.localeCompare(a));
  if (dates.length === 0) return 0;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const todayStr = today.toISOString().split("T")[0];
  const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split("T")[0];
  if (dates[0] !== todayStr && dates[0] !== yesterdayStr) return 0;
  let streak = 1;
  let cursor = new Date(dates[0] + "T00:00:00");
  for (let i = 1; i < dates.length; i++) {
    const prev = new Date(cursor); prev.setDate(prev.getDate() - 1);
    const prevStr = prev.toISOString().split("T")[0];
    if (dates[i] === prevStr) { streak++; cursor = prev; } else break;
  }
  return streak;
}

function daysAgo(dateStr: string): number {
  const d = new Date(dateStr + "T00:00:00");
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return Math.round((today.getTime() - d.getTime()) / 86_400_000);
}

function dayLabel(n: number): string {
  if (n === 0) return "Today";
  if (n === 1) return "Yesterday";
  return `${n} days ago`;
}

type TimelineDay = { label: string; daysAgo: number; count: number };

function buildTimeline(logs: LogEntry[]): TimelineDay[] {
  const byDate: Record<string, number> = {};
  for (const log of logs) byDate[log.date] = (byDate[log.date] ?? 0) + 1;
  return Object.keys(byDate)
    .sort((a, b) => b.localeCompare(a))
    .slice(0, 7)
    .map(dateStr => ({ label: dayLabel(daysAgo(dateStr)), daysAgo: daysAgo(dateStr), count: byDate[dateStr] }));
}

// ── Date Night Quest: bridges the real PlannedDatesContext data into the same
// streak/XP shell every other Grow Together activity uses, instead of a
// separate invented progress model.
const DATE_NIGHT_CADENCE_DAYS: Record<string, number> = { weekly: 7, biweekly: 14, monthly: 30, custom: 14 };

function plannedDateToISO(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toISOString().split("T")[0];
}

function completedDatesToLogs(dates: PlannedDate[]): LogEntry[] {
  return dates.map(d => ({ player: "p1" as const, date: plannedDateToISO(d.dateStr), amount: 1 }));
}

// ── Save Together: currency formatting for the otherwise-generic ring/timeline ──
function fmtMoney(n: number): string {
  return `$${Math.round(n).toLocaleString()}`;
}

function daysUntil(dateStr: string): number {
  const d = new Date(dateStr + "T00:00:00");
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return Math.ceil((d.getTime() - today.getTime()) / 86_400_000);
}

interface Props {
  visible:     boolean;
  challenge:   Challenge | null;
  colors:      FullThemeColors;
  onClose:     () => void;
  onLog:       () => void;
  onMenu:      () => void;
}

export function GrowTogetherDashboard(props: Props) {
  return (
    <Modal visible={props.visible} animationType="slide" onRequestClose={props.onClose} presentationStyle="pageSheet">
      {props.challenge && (
        <DashboardContent
          challenge={props.challenge}
          colors={props.colors}
          onClose={props.onClose}
          onLog={props.onLog}
          onMenu={props.onMenu}
        />
      )}
    </Modal>
  );
}

interface ContentProps {
  challenge: Challenge;
  colors:    FullThemeColors;
  onClose:   () => void;
  onLog:     () => void;
  onMenu:    () => void;
}

function DashboardContent({ challenge: c, colors, onClose, onLog, onMenu }: ContentProps) {
  const insets = useSafeAreaInsets();
  const { darkMode } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();
  const isDateNight  = c.growActivity === "datenight";
  const isDevotional = c.growActivity === "devotional";
  const isSave       = c.growActivity === "save";
  const isWalk       = c.growActivity === "walk";
  const walkPrompt   = useMemo(() => (isWalk && c.walkConversationPrompts ? getWalkPromptForToday() : null), [isWalk, c.walkConversationPrompts]);
  const { nextDate, completedDates } = usePlannedDates();
  const { devotional, myProgress, bothComplete: devBothComplete } = useDevotional();
  const { logGrowTogether } = useChallenges();
  const { partner } = useUser();
  const isPairedDevotional = !!partner;
  const isHome = c.growActivity === "home";
  const isGratitude = c.growActivity === "gratitude";
  const isMarriageJourney = c.growActivity === "book";

  const shared = c.sharedProgress ?? 0;
  const pct    = c.total > 0 ? Math.min((shared / c.total) * 100, 100) : 0;
  const logs   = isDateNight ? completedDatesToLogs(completedDates) : (c.recentLogs ?? []);

  // Bridge: once both partners finish today's devotional, log it into this
  // challenge's own history so the universal streak/XP/timeline machinery
  // (built for every other Grow Together activity) just works here too.
  useEffect(() => {
    if (!isDevotional || !devBothComplete) return;
    const today = new Date().toISOString().split("T")[0];
    const alreadyLogged = (c.recentLogs ?? []).some(l => l.date === today);
    if (alreadyLogged) return;
    logGrowTogether(c.id, 1).catch(() => {});
  }, [isDevotional, devBothComplete, c.id, c.recentLogs, logGrowTogether]);

  const devSectionsDone  = Object.values(myProgress).filter(Boolean).length;
  const devSectionsTotal = Object.values(myProgress).length;

  const streak    = useMemo(() => computeStreak(logs), [logs]);
  const xpEarned  = logs.length * XP_PER_LOG;
  const milestone = nextMilestone(pct);
  const remaining = Math.max(0, Math.ceil((milestone / 100) * c.total) - shared);
  const timeline  = useMemo(() => buildTimeline(logs), [logs]);
  const photos    = useMemo(() => logs.filter((l): l is LogEntry & { photoUrl: string } => !!(l as any).photoUrl), [logs]);

  const dateMemories = useMemo(() => completedDates.filter(d => !!d.memory).slice(0, 5), [completedDates]);

  const daysSinceLastDate = completedDates.length > 0 ? daysAgo(plannedDateToISO(completedDates[0].dateStr)) : null;
  const cadenceDays = DATE_NIGHT_CADENCE_DAYS[c.dateNightFrequency ?? "custom"];
  const dueForRecommendation = !nextDate && (daysSinceLastDate === null || daysSinceLastDate >= cadenceDays);

  const dayNumber = Math.max(1, Math.ceil((Date.now() - new Date(c.createdAt + "T00:00:00").getTime()) / 86_400_000));
  const catMeta = CHALLENGE_CATEGORIES.find(x => x.key === c.category);

  const ringAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    ringAnim.setValue(0);
    Animated.timing(ringAnim, { toValue: pct, duration: 1100, useNativeDriver: false }).start();
  }, [pct]);
  const strokeDashoffset = ringAnim.interpolate({
    inputRange: [0, 100],
    outputRange: [CIRCUMFERENCE, 0],
  });

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      {/* ── Nav ── */}
      <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={onClose} hitSlop={16} style={S.navBtn}>
          <Ionicons name="chevron-down" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[S.navTitle, { color: colors.foreground }]} numberOfLines={1}>{c.title}</Text>
        <Pressable onPress={onMenu} hitSlop={16} style={S.navBtn}>
          <Ionicons name="ellipsis-horizontal" size={20} color={colors.mutedForeground} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={S.scroll}>

        {/* ── Hero ── */}
        <View style={[S.heroCard, { overflow: "hidden", paddingBottom: 72 }]}>
          <LinearGradient colors={[colors.primary + "22", colors.purple + "12", "transparent"]} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
          {/* Premium edge-to-edge scene fading into the card (per Grow Together journey) */}
          <CardScene darkMode={darkMode} surface={colors.background} seed={c.id} height={96} />
          <View style={[S.heroIconTile, { backgroundColor: colors.primary + "18" }]}>
            <Ionicons name={(catMeta?.icon as any) ?? "heart-outline"} size={30} color={colors.primary} />
          </View>
          <Text style={[S.heroTitle, { color: colors.foreground }]}>{c.title}</Text>
          <Text style={[S.heroSub, { color: colors.mutedForeground }]}>Day {dayNumber} of your journey together</Text>
        </View>

        {/* ── Progress ring (generic activities only) ── */}
        {!isDateNight && !isDevotional && (
          <View style={{ alignItems: "center", paddingVertical: 12 }}>
            <View style={{ width: RING_SIZE, height: RING_SIZE }}>
              <Svg width={RING_SIZE} height={RING_SIZE}>
                <Circle cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={RING_RADIUS} stroke={colors.border + "35"} strokeWidth={RING_STROKE} fill="none" />
                <AnimatedCircle
                  cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={RING_RADIUS}
                  stroke={colors.primary} strokeWidth={RING_STROKE} fill="none"
                  strokeDasharray={CIRCUMFERENCE} strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round" rotation="-90" origin={`${RING_SIZE / 2}, ${RING_SIZE / 2}`}
                />
              </Svg>
              <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}>
                <Text style={[S.ringPct, { color: colors.foreground }]}>{Math.round(pct)}%</Text>
                <Text style={[S.ringCount, { color: colors.mutedForeground }]}>
                  {isSave ? `${fmtMoney(shared)} / ${fmtMoney(c.total)}` : `${shared} / ${c.total}`}
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* ── Save Together: target date ── */}
        {isSave && c.dueDate && pct < 100 && (
          <View style={[S.card, { gap: 4, paddingVertical: 14 }]}>
            <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>TARGET DATE</Text>
            <Text style={[S.nextDateTitle, { color: colors.foreground }]}>
              {(() => { const d = daysUntil(c.dueDate!); return d > 0 ? `${d} day${d === 1 ? "" : "s"} left` : d === 0 ? "Today's the day!" : `${Math.abs(d)} day${Math.abs(d) === 1 ? "" : "s"} past target`; })()}
            </Text>
          </View>
        )}

        {/* ── Evening Walk: tonight's conversation starter ── */}
        {isWalk && walkPrompt && (
          <View style={[S.card, { gap: 8 }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Ionicons name="chatbubble-ellipses" size={15} color={colors.primary} />
              <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>TONIGHT'S CONVERSATION</Text>
            </View>
            <Text style={[S.nextDateTitle, { color: colors.foreground, fontSize: 15, lineHeight: 21 }]}>{walkPrompt}</Text>
          </View>
        )}

        {/* ── Gratitude Journey: journal lives on its own dedicated screen ── */}
        {isGratitude && (
          <Pressable style={[S.card, { gap: 10 }]} onPress={() => { onClose(); router.push({ pathname: "/gratitude-journey", params: { challengeId: c.id } } as any); }}>
            <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>TODAY'S GRATITUDE</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View style={[S.heroIconTile, { width: 46, height: 46, borderRadius: 14, backgroundColor: colors.primary + "18" }]}>
                <Ionicons name="sunny" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[S.nextDateTitle, { color: colors.foreground }]} numberOfLines={1}>{c.title}</Text>
                <Text style={[S.nextDateSub, { color: colors.mutedForeground }]}>Day {c.sharedProgress ?? 0} of {c.total}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
            </View>
          </Pressable>
        )}

        {/* ── Home Project: AI roadmap lives on its own dedicated screen ── */}
        {isHome && (
          <Pressable style={[S.card, { gap: 10 }]} onPress={() => { onClose(); router.push({ pathname: "/home-project", params: { challengeId: c.id } } as any); }}>
            <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>PROJECT PLAN</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View style={[S.heroIconTile, { width: 46, height: 46, borderRadius: 14, backgroundColor: colors.primary + "18" }]}>
                <Ionicons name="construct" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[S.nextDateTitle, { color: colors.foreground }]} numberOfLines={1}>{c.title}</Text>
                <Text style={[S.nextDateSub, { color: colors.mutedForeground }]}>
                  {(c.checklist ?? []).filter(i => i.done).length}/{(c.checklist ?? []).length} tasks done
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
            </View>
          </Pressable>
        )}

        {/* ── Date Night: Next planned date ── */}
        {isDateNight && (
          nextDate ? (
            <Pressable style={[S.card, { gap: 10 }]} onPress={() => { onClose(); router.push("/date-history" as any); }}>
              <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>NEXT PLANNED DATE</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <View style={[S.heroIconTile, { width: 46, height: 46, borderRadius: 14, backgroundColor: colors.primary + "18" }]}>
                  <Text style={{ fontSize: 20 }}>{nextDate.emoji}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[S.nextDateTitle, { color: colors.foreground }]} numberOfLines={1}>{nextDate.locationName ?? nextDate.title}</Text>
                  <Text style={[S.nextDateSub, { color: colors.mutedForeground }]}>{nextDate.dateDisplay} · {nextDate.time}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
              </View>
            </Pressable>
          ) : (
            <View style={[S.card, { gap: 10, alignItems: "center" }]}>
              <Ionicons name="calendar-outline" size={22} color={colors.mutedForeground} />
              <Text style={[S.emptyText, { color: colors.mutedForeground }]}>No date night on the calendar yet</Text>
              <Pressable style={[S.miniBtn, { backgroundColor: colors.primary + "18" }]} onPress={() => { onClose(); router.push("/date-wheel" as any); }}>
                <Text style={[S.miniBtnText, { color: colors.primary }]}>Plan a Date Night</Text>
              </Pressable>
            </View>
          )
        )}

        {/* ── Daily Devotional: today's reading ── */}
        {isDevotional && (
          <Pressable style={[S.card, { gap: 10 }]} onPress={() => { onClose(); router.push("/devotional" as any); }}>
            <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>TODAY'S DEVOTIONAL</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View style={[S.heroIconTile, { width: 46, height: 46, borderRadius: 14, backgroundColor: colors.primary + "18" }]}>
                <Ionicons name="book" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[S.nextDateTitle, { color: colors.foreground }]} numberOfLines={1}>
                  {devotional?.content.reference ?? "Today's reading"}
                </Text>
                <Text style={[S.nextDateSub, { color: colors.mutedForeground }]}>
                  {devBothComplete ? "Completed together ✓" : `${devSectionsDone}/${devSectionsTotal} sections done`}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
            </View>
          </Pressable>
        )}

        {/* ── Stat chips ── */}
        <View style={S.statRow}>
          <View style={[S.statChip, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
            <Text style={{ fontSize: 18 }}>🔥</Text>
            <Text style={[S.statValue, { color: colors.foreground }]}>{streak}</Text>
            <Text style={[S.statLabel, { color: colors.mutedForeground }]}>Day Streak</Text>
          </View>
          <View style={[S.statChip, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
            <Text style={{ fontSize: 18 }}>⚡</Text>
            <Text style={[S.statValue, { color: colors.foreground }]}>{xpEarned}</Text>
            <Text style={[S.statLabel, { color: colors.mutedForeground }]}>XP Together</Text>
          </View>
          <View style={[S.statChip, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
            <Text style={{ fontSize: 18 }}>{isDateNight ? "💕" : isDevotional ? "📖" : "📅"}</Text>
            <Text style={[S.statValue, { color: colors.foreground }]}>
              {isDateNight ? completedDates.length : isDevotional ? logs.length : dayNumber}
            </Text>
            <Text style={[S.statLabel, { color: colors.mutedForeground }]}>
              {isDateNight ? "Dates Together" : isDevotional ? "Devotions" : "Days In"}
            </Text>
          </View>
        </View>

        {/* ── Upcoming milestone (generic) / recommendation nudge (Date Night, Devotional) ── */}
        {!isDateNight && !isDevotional && pct < 100 && (
          <View style={[S.milestoneBanner, { backgroundColor: colors.primary + "0F", borderColor: colors.primary + "30" }]}>
            <Ionicons name="flag-outline" size={16} color={colors.primary} />
            <Text style={[S.milestoneText, { color: colors.foreground }]}>
              <Text style={{ fontWeight: "800", color: colors.primary }}>{isSave ? fmtMoney(remaining) : remaining} more</Text> to reach {milestone}%
            </Text>
          </View>
        )}
        {!isDateNight && !isDevotional && pct >= 100 && (
          <View style={[S.milestoneBanner, { backgroundColor: "#22C55E14", borderColor: "#22C55E35" }]}>
            <Ionicons name="trophy-outline" size={16} color="#22C55E" />
            <Text style={[S.milestoneText, { color: "#22C55E", fontWeight: "800" }]}>Journey complete — well done, team!</Text>
          </View>
        )}
        {isDevotional && devBothComplete && (
          <View style={[S.milestoneBanner, { backgroundColor: "#22C55E14", borderColor: "#22C55E35" }]}>
            <Ionicons name="checkmark-circle-outline" size={16} color="#22C55E" />
            <Text style={[S.milestoneText, { color: "#22C55E", fontWeight: "800" }]}>You both finished today's devotional!</Text>
          </View>
        )}
        {isDevotional && !devBothComplete && devSectionsDone === devSectionsTotal && isPairedDevotional && (
          <View style={[S.milestoneBanner, { backgroundColor: colors.primary + "0F", borderColor: colors.primary + "30" }]}>
            <Ionicons name="hourglass-outline" size={16} color={colors.primary} />
            <Text style={[S.milestoneText, { color: colors.foreground }]}>Waiting on your partner to finish today's devotional</Text>
          </View>
        )}
        {isDevotional && !devBothComplete && devSectionsDone > 0 && devSectionsDone < devSectionsTotal && (
          <View style={[S.milestoneBanner, { backgroundColor: colors.primary + "0F", borderColor: colors.primary + "30" }]}>
            <Ionicons name="book-outline" size={16} color={colors.primary} />
            <Text style={[S.milestoneText, { color: colors.foreground }]}>Pick up where you left off in today's devotional</Text>
          </View>
        )}
        {isDateNight && dueForRecommendation && (
          <View style={[S.milestoneBanner, { backgroundColor: colors.primary + "0F", borderColor: colors.primary + "30" }]}>
            <Ionicons name="sparkles-outline" size={16} color={colors.primary} />
            <Text style={[S.milestoneText, { color: colors.foreground }]}>
              {daysSinceLastDate === null
                ? "It's time to plan your first date night!"
                : <>It's been <Text style={{ fontWeight: "800", color: colors.primary }}>{daysSinceLastDate} days</Text> — time to plan the next one</>}
            </Text>
          </View>
        )}

        {/* ── Timeline ── */}
        {timeline.length > 0 ? (
          <View style={[S.card, { gap: 12 }]}>
            <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>TIMELINE</Text>
            {timeline.map((day, i) => (
              <View key={day.label + i}>
                {i > 0 && <View style={[S.timelineDivider, { backgroundColor: colors.border + "30" }]} />}
                <View style={S.timelineRow}>
                  <Text style={[S.timelineDay, { color: day.daysAgo === 0 ? colors.primary : colors.mutedForeground }]}>{day.label}</Text>
                  <Text style={[S.timelineCount, { color: colors.foreground }]}>
                    {isSave
                      ? `${day.count} ${day.count === 1 ? "contribution" : "contributions"}`
                      : `${day.count} ${day.count === 1 ? "check-in" : "check-ins"}`}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        ) : (
          <View style={[S.card, { alignItems: "center", gap: 8 }]}>
            <Text style={{ fontSize: 26 }}>🌱</Text>
            <Text style={[S.emptyText, { color: colors.mutedForeground }]}>Your timeline fills in as you check in together</Text>
          </View>
        )}

        {/* ── Memories ── */}
        <View style={[S.card, { gap: 12 }]}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>{isDateNight ? "SAVED MEMORIES" : "MEMORIES"}</Text>
            {isDateNight && dateMemories.length > 0 && (
              <Pressable onPress={() => { onClose(); router.push("/date-history" as any); }}>
                <Text style={[S.viewAllText, { color: colors.primary }]}>View All</Text>
              </Pressable>
            )}
          </View>

          {isDateNight ? (
            dateMemories.length > 0 ? (
              <View style={{ gap: 10 }}>
                {dateMemories.map(d => (
                  <View key={d.id} style={[S.memoryRow, { borderColor: colors.border + "30" }]}>
                    <Text style={{ fontSize: 16 }}>{d.emoji}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={[S.memoryTitle, { color: colors.foreground }]} numberOfLines={1}>{d.locationName ?? d.title}</Text>
                      <Text style={[S.memoryText, { color: colors.mutedForeground }]} numberOfLines={2}>{d.memory}</Text>
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <View style={{ alignItems: "center", gap: 6, paddingVertical: 8 }}>
                <Ionicons name="heart-outline" size={22} color={colors.mutedForeground} />
                <Text style={[S.emptyText, { color: colors.mutedForeground }]}>
                  Memories from your date nights will collect here
                </Text>
              </View>
            )
          ) : (
            photos.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                {photos.map((p, i) => (
                  <View key={i} style={[S.photoThumb, { backgroundColor: colors.surface }]} />
                ))}
              </ScrollView>
            ) : (
              <View style={{ alignItems: "center", gap: 6, paddingVertical: 8 }}>
                <Ionicons name="images-outline" size={22} color={colors.mutedForeground} />
                <Text style={[S.emptyText, { color: colors.mutedForeground }]}>
                  Photos and memories from this journey will collect here
                </Text>
              </View>
            )
          )}
        </View>

        {/* ── CTA (Home Project & Gratitude Journey have no CTA — the interaction above IS the action) ── */}
        {!isHome && !isGratitude && (
          <Pressable
            style={S.logBtnWrap}
            onPress={
              isDateNight       ? () => { onClose(); router.push("/date-wheel" as any); } :
              isDevotional      ? () => { onClose(); router.push("/devotional" as any); } :
              isMarriageJourney ? () => { onClose(); router.push("/marriage-journey" as any); } :
              onLog
            }
          >
            <LinearGradient colors={[colors.primary, colors.purple]} style={S.logBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Ionicons name={isDateNight ? "heart" : (isDevotional || isMarriageJourney) ? "book" : isSave ? "wallet" : "add-circle"} size={20} color="#fff" />
              <Text style={S.logBtnText}>
                {isDateNight ? "Plan a Date Night" : isDevotional ? "Open Today's Devotional" : isMarriageJourney ? "Open Today's Lesson" : isSave ? "Add Contribution" : "Log Together"}
              </Text>
            </LinearGradient>
          </Pressable>
        )}

        <Text style={[S.footerQuote, { color: colors.mutedForeground }]}>"Not me. Not you. Us."</Text>
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },

  nav: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 20, paddingBottom: 12,
    borderBottomWidth: 1, borderBottomColor: c.border + "30",
  },
  navBtn:   { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navTitle: { flex: 1, fontSize: 16, fontWeight: "700", textAlign: "center", paddingHorizontal: 8 },

  scroll: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 48, gap: 14 },

  heroCard: {
    borderRadius: 24, padding: 26, alignItems: "center", gap: 6,
    borderWidth: 1, borderColor: c.border + "30",
  },
  heroIconTile: { width: 60, height: 60, borderRadius: 20, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  heroTitle: { fontSize: 19, fontWeight: "800", letterSpacing: -0.3, textAlign: "center" },
  heroSub:   { fontSize: 13, fontWeight: "500" },

  ringPct:   { fontSize: 34, fontWeight: "900", letterSpacing: -1 },
  ringCount: { fontSize: 13, fontWeight: "600", marginTop: 2 },

  statRow: { flexDirection: "row", gap: 10 },
  statChip: { flex: 1, borderRadius: 16, borderWidth: 1, alignItems: "center", paddingVertical: 14, gap: 3 },
  statValue: { fontSize: 18, fontWeight: "900" },
  statLabel: { fontSize: 10, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.4 },

  milestoneBanner: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 14, borderWidth: 1, padding: 14 },
  milestoneText: { flex: 1, fontSize: 14, fontWeight: "600" },

  card: {
    backgroundColor: c.card, borderRadius: 20, padding: 20, borderWidth: 1, borderColor: c.border + "40",
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 2,
  },
  sectionLabel: { fontSize: 10, fontWeight: "800", letterSpacing: 0.8, textTransform: "uppercase" },

  timelineDivider: { height: 1, marginVertical: 10 },
  timelineRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  timelineDay: { fontSize: 13, fontWeight: "700" },
  timelineCount: { fontSize: 13, fontWeight: "600" },

  emptyText: { fontSize: 13, textAlign: "center", lineHeight: 19 },

  photoThumb: { width: 84, height: 84, borderRadius: 14 },

  nextDateTitle: { fontSize: 15, fontWeight: "800" },
  nextDateSub:   { fontSize: 12.5, fontWeight: "500", marginTop: 2 },

  miniBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, marginTop: 4 },
  miniBtnText: { fontSize: 13, fontWeight: "800" },

  viewAllText: { fontSize: 12.5, fontWeight: "700" },

  memoryRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6, borderTopWidth: StyleSheet.hairlineWidth },
  memoryTitle: { fontSize: 13.5, fontWeight: "700" },
  memoryText:  { fontSize: 12, fontWeight: "500", marginTop: 1 },

  logBtnWrap: { borderRadius: 18, overflow: "hidden", marginTop: 4 },
  logBtnGrad: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 18 },
  logBtnText: { fontSize: 16, fontWeight: "800", color: "#fff" },

  footerQuote: { fontSize: 12, fontStyle: "italic", textAlign: "center", marginTop: 4 },
});
