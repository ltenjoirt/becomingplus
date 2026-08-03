import React, { useState } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, Modal, TextInput, Animated,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useChallenges, Challenge } from "../context/ChallengesContext";
import { useGoals, Goal, GoalType } from "../context/GoalsContext";
import { useUser } from "../context/UserContext";
import { useStreak } from "../context/StreakContext";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useDevotional, BibleTranslation } from "../context/DevotionalContext";
import { scheduleGoalSpecificReminder } from "../lib/notificationService";
import { sendConnectionPush } from "../lib/pairingService";
import {
  LifeCategory, CATEGORY_ORDER, CREATION_OPTIONS, COMING_SOON_ITEMS, CreationOption, getCategoryColor,
  GROW_ACTIVITY_META,
} from "../lib/growTogetherCategories";
import { isJourneyActivity, findActivePersonalJourney } from "../lib/journeys";
import { GrowTogetherDashboard } from "../components/GrowTogetherDashboard";
import { DateNightQuestSetup, DateNightFrequency, DateNightBudget, DateNightStyle } from "../components/DateNightQuestSetup";
import { DailyDevotionalSetup } from "../components/DailyDevotionalSetup";
import { EveningWalkSetup, WalkFrequency, WalkLength } from "../components/EveningWalkSetup";
import { HomeProjectPlanner } from "../components/HomeProjectPlanner";
import { HomeProjectPlan } from "../lib/claudeService";
import { MarriageJourneySetup } from "../components/MarriageJourneySetup";
import { MarriageTopic, MARRIAGE_TOPICS, MARRIAGE_JOURNEY_TOTAL_DAYS } from "../lib/marriageJourneyService";
import { useGameSessionActions, usePendingGameSessions, GameSession, PlayGameType } from "../context/GameSessionContext";
import { PLAY_GAME_META, PLAY_GAME_ORDER } from "../lib/playTogetherGames";

// Small status badge for a game already in progress somewhere — "Waiting on
// {partner}" (I've finished, they haven't), "Your Turn" (still in progress
// and I'm not done), "Results Ready" (both finished, comparison unlocked).
// Tapping the row always resumes straight into the game via
// play-game-session.tsx — never back into a waiting-room screen.
function pendingBadgeFor(s: GameSession, myCode: string, partnerName: string): { label: string; color: string } | null {
  if (s.status === "ready_to_compare") return { label: "Results Ready", color: "#22C55E" };
  if (s.completedBy.includes(myCode)) return { label: `Waiting on ${partnerName}`, color: "#F59E0B" };
  return { label: "Your Turn", color: "#6366F1" };
}

// Marriage-only real features that don't fit the Challenge/journey system —
// each is its own standalone route, tapped directly from this category screen.
const MARRIAGE_FEATURE_ROWS: { route: string; icon: string; label: string; sub: string }[] = [
  { route: "/deep-conversations",      icon: "chatbubbles-outline",      label: "Conversation Starters",  sub: "Guided prompts for meaningful, face-to-face talks" },
  { route: "/reflection",              icon: "moon-outline",            label: "Reflection",              sub: "A private moment to check in with yourself" },
  { route: "/communication-exercises", icon: "chatbox-ellipses-outline", label: "Communication Exercises", sub: "Short guided exercises to build healthy habits" },
  { route: "/conflict-resolution",     icon: "hand-left-outline",       label: "Conflict Resolution",      sub: "A calm, guided path through disagreements" },
  { route: "/love-languages",          icon: "heart-half-outline",      label: "Love Languages",           sub: "Discover how you each feel loved, and act on it today" },
];

// Journey creation — Step 2 (choose journey), Step 3 (customize, via each
// journey's own bespoke setup component). Full screen throughout; no bottom
// sheet anywhere in this flow. Step 1 (choose category) is Quick Browse /
// the content sections on the Grow Together tab — this page is what a
// category card or "See All" leads to.
//
// This page is dual-purpose: a real option that's NOT yet active opens its
// creation flow; a real option that's already active (as either a
// grow_together Challenge or a legacy GoalsContext Goal) shows an "Active"
// badge and opens its dashboard/detail view instead.

// A few real options predate the Challenge-based system and may still exist
// as a legacy GoalsContext Goal instead of a Challenge — checked as a
// fallback so old data doesn't become invisible under the new taxonomy.
const LEGACY_GOAL_TYPE: Partial<Record<string, GoalType>> = {
  pray: "prayer", datenight: "date-night", walk: "walk",
};

// Recipe Royale's CREATION_OPTIONS id is "cook" but its growActivity is "recipe".
function optionGrowActivityId(opt: CreationOption): string {
  return opt.id === "cook" ? "recipe" : opt.id;
}

type ActiveMatch = { kind: "challenge"; challenge: Challenge } | { kind: "goal"; goal: Goal };

function findActiveFor(opt: CreationOption, activeChallenges: Challenge[], goals: Goal[]): ActiveMatch | null {
  const activityId = optionGrowActivityId(opt);
  const challenge = activeChallenges.find(c => c.mode === "grow_together" && c.growActivity === activityId);
  if (challenge) return { kind: "challenge", challenge };
  const legacyType = LEGACY_GOAL_TYPE[opt.id];
  if (legacyType) {
    const goal = goals.find(g => g.type === legacyType);
    if (goal) return { kind: "goal", goal };
  }
  return null;
}

export default function GrowTogetherCategoryScreen() {
  const { category, focus, startTopic } = useLocalSearchParams<{ category: string; focus?: string; startTopic?: string }>();
  const cat = (CATEGORY_ORDER.find(c => c.key === category)?.key ?? "Custom") as LifeCategory;
  const meta = CATEGORY_ORDER.find(c => c.key === cat)!;

  const insets  = useSafeAreaInsets();
  const router  = useRouter();
  const { colors } = useTheme();
  const { user, partner, mode } = useUser();
  const { pendingChallenges, activeChallenges, completedChallenges, addChallenge, logGrowTogether, archiveChallenge } = useChallenges();
  const { goals } = useGoals();
  const { recordActivity } = useStreak();
  const { setTranslation: setDevotionalTranslation } = useDevotional();
  const { startSession: startGameSession } = useGameSessionActions();
  const S = makeStyles(colors);

  const isPaired = mode === "paired";
  const myName   = user?.name ?? "You";
  const myCode   = user?.inviteCode ?? "";
  const pendingGames = usePendingGameSessions(myCode);

  const realOptions   = CREATION_OPTIONS.filter(o => o.category === cat);
  const comingSoon    = COMING_SOON_ITEMS.filter(o => o.category === cat);

  // ── Which creation setup is open ──────────────────────────────────────────
  const [activeSetup, setActiveSetup] = useState<string | null>(null);
  const [genericOption, setGenericOption] = useState<Extract<CreationOption, { kind: "generic_gt" }> | null>(null);

  // ── One-active-journey gate ───────────────────────────────────────────────
  // Set when the user starts a new focused journey while another is active.
  // `start` is a thunk so the same gate serves both option-based starts and a
  // specific-topic start deep-linked from the Explore library.
  const [journeyGate, setJourneyGate] = useState<{ current: Challenge; start: () => void } | null>(null);

  // ── Viewing an already-active journey ─────────────────────────────────────
  const [viewChallenge, setViewChallenge] = useState<Challenge | null>(null);
  const [showViewDash, setShowViewDash] = useState(false);
  const [logChallengeId, setLogChallengeId] = useState<string | null>(null);
  const [logAmount, setLogAmount] = useState(1);
  const logChallenge = activeChallenges.find(c => c.id === logChallengeId);

  const handleLogSave = async () => {
    if (!logChallengeId) return;
    await logGrowTogether(logChallengeId, logAmount);
    setLogChallengeId(null);
  };

  // Open an already-active grow_together journey (mirrors the active-branch
  // routing below) — used by "Continue Current Journey" in the one-journey gate.
  const openActiveChallenge = (c: Challenge) => {
    if (c.growActivity === "home") { router.push({ pathname: "/home-project", params: { challengeId: c.id } } as any); return; }
    if (c.growActivity === "gratitude") { router.push({ pathname: "/gratitude-journey", params: { challengeId: c.id } } as any); return; }
    setViewChallenge(c); setShowViewDash(true);
  };

  // The actual "start this journey" tail — opens the option's creation setup.
  // Split out of openOption so the one-journey gate's Replace action can start
  // the new journey directly WITHOUT re-tripping the gate on the (not-yet-synced)
  // just-archived journey.
  const beginOption = (opt: CreationOption) => {
    if (opt.id === "gratitude") {
      (async () => {
        const newId = await startGratitudeJourney();
        if (newId) router.push({ pathname: "/gratitude-journey", params: { challengeId: newId } } as any);
      })();
      return;
    }
    if (opt.kind === "generic_gt") { setGenericOption(opt); setActiveSetup(opt.id); return; }
    setActiveSetup(opt.id);
  };

  const openOption = (opt: CreationOption) => {
    // Family Night is its own dedicated swipe-deck screen, not a
    // Challenge-backed journey — always navigate straight there.
    if (opt.id === "family_night") { router.push("/family-night" as any); return; }
    // Debt Payoff is a standalone tool (its own shared plan doc), not a Challenge.
    if (opt.id === "debt") { router.push("/debt-payoff" as any); return; }
    const active = findActiveFor(opt, activeChallenges, goals);
    if (active?.kind === "challenge" && active.challenge.growActivity === "home") {
      router.push({ pathname: "/home-project", params: { challengeId: active.challenge.id } } as any);
      return;
    }
    if (active?.kind === "challenge" && active.challenge.growActivity === "gratitude") {
      router.push({ pathname: "/gratitude-journey", params: { challengeId: active.challenge.id } } as any);
      return;
    }
    if (active?.kind === "challenge") { setViewChallenge(active.challenge); setShowViewDash(true); return; }
    if (active?.kind === "goal") { router.push(`/goal-details?goalId=${active.goal.id}` as any); return; }

    // One active journey at a time — if this option would START a new focused
    // personal journey and a DIFFERENT one is already active, prompt
    // Continue-vs-Replace instead of silently creating a second journey.
    // Fitness + daily habits (devotional/gratitude/pray) are exempt (see
    // lib/journeys.ts) and always fall through to start immediately.
    startJourney(optionGrowActivityId(opt), () => beginOption(opt));
  };

  // Gate-aware start: if `activity` is a focused personal journey and a
  // DIFFERENT one is already active, prompt Continue-vs-Replace; otherwise run
  // `start` immediately. Shared by option taps and the Explore "Start Journey"
  // deep-link (which starts a specific journey/topic directly).
  const startJourney = (activity: string | undefined, start: () => void) => {
    if (isJourneyActivity(activity)) {
      const current = findActivePersonalJourney(activeChallenges);
      if (current) { setJourneyGate({ current, start }); return; }
    }
    start();
  };
  const closeSetup = () => {
    setActiveSetup(null);
    setGenericOption(null);
    router.back();
  };

  // A content-section card tapped on the main Grow Together tab pushes here
  // with `?focus=<optionId>` so the tap feels closer to one step — auto-open
  // that option's flow (creation or, if already active, its dashboard) once.
  const focusHandledRef = React.useRef(false);
  React.useEffect(() => {
    if (focusHandledRef.current || !focus) return;
    const opt = realOptions.find(o => o.id === focus);
    if (opt) { focusHandledRef.current = true; openOption(opt); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, cat, activeChallenges, goals]);

  // Date Night Quest
  const DATE_NIGHT_CYCLE_TOTAL: Record<DateNightFrequency, number> = { weekly: 12, biweekly: 8, monthly: 6, custom: 8 };
  const startDateNightQuest = async (frequency: DateNightFrequency, budget: DateNightBudget, style: DateNightStyle) => {
    const title = "Date Night Quest";
    const newId = await addChallenge({
      title, category: "Custom", mode: "grow_together", reward: "", consequence: "", revealMode: "mystery",
      total: DATE_NIGHT_CYCLE_TOTAL[frequency], verification: "self_confirmed" as const, dueDate: null,
      growActivity: "datenight" as const, dateNightFrequency: frequency, dateNightBudget: budget, dateNightStyle: style,
    });
    recordActivity();
    if (newId && isPaired && partner?.inviteCode) {
      sendConnectionPush(partner.inviteCode, `❤️ ${myName} started a Date Night Quest!`,
        `Intentional date nights, ${frequency === "weekly" ? "every week" : frequency === "biweekly" ? "every other week" : frequency === "monthly" ? "monthly" : "on your schedule"} — let's do this together 💕`,
        { type: "challenge_invite", challengeId: newId }).catch(() => {});
    }
  };

  // Daily Devotional — schedule/reminder are no longer asked (kept as sensible
  // defaults so the reminder feature still works) so starting a journey is a
  // single tap: pick a translation and go.
  const startDailyDevotional = async (translation: BibleTranslation) => {
    setDevotionalTranslation(translation);
    const title = "Daily Devotional";
    const newId = await addChallenge({
      title, category: "Devotionals", mode: "grow_together", reward: "", consequence: "", revealMode: "mystery",
      total: 30, verification: "self_confirmed" as const, dueDate: null,
      growActivity: "devotional" as const, devotionalTranslation: translation, devotionalSchedule: "flexible",
      devotionalReminderEnabled: true, devotionalReminderHour: 9,
    });
    recordActivity();
    if (newId) {
      scheduleGoalSpecificReminder({ id: newId, type: "devotional", title, emoji: "📖", progress: 0, reminder: { frequency: "daily", hour: 9 } }, myName).catch(() => {});
    }
    if (newId && isPaired && partner?.inviteCode) {
      sendConnectionPush(partner.inviteCode, `📖 ${myName} started a Daily Devotional journey!`,
        `A few minutes together in scripture every day — let's grow together 🙏`,
        { type: "challenge_invite", challengeId: newId }).catch(() => {});
    }
  };

  // Evening Walk (Walking Challenge)
  const startEveningWalk = async (frequency: WalkFrequency, length: WalkLength, conversationPrompts: boolean) => {
    const title = "Walking Challenge";
    const newId = await addChallenge({
      title, category: "Fitness", mode: "grow_together", reward: "", consequence: "", revealMode: "mystery",
      total: 30, verification: "self_confirmed" as const, dueDate: null,
      growActivity: "walk" as const, walkFrequency: frequency, walkLength: length, walkConversationPrompts: conversationPrompts,
    });
    recordActivity();
    if (newId && isPaired && partner?.inviteCode) {
      sendConnectionPush(partner.inviteCode, `🚶 ${myName} started a Walking Challenge!`,
        `${length} min walks together — it's already begun 🚶`,
        { type: "challenge_invite", challengeId: newId }).catch(() => {});
    }
  };

  // Marriage Journey — pick a topic from the library, starts a 7-lesson
  // guided course on that topic (see lib/marriageJourneyService.ts).
  const startMarriageJourney = async (topic: MarriageTopic) => {
    const topicMeta = MARRIAGE_TOPICS.find(t => t.id === topic)!;
    const newId = await addChallenge({
      title: topicMeta.label, category: "Custom", mode: "grow_together", reward: "", consequence: "", revealMode: "mystery",
      total: MARRIAGE_JOURNEY_TOTAL_DAYS, verification: "self_confirmed" as const, dueDate: null,
      growActivity: "book" as const, marriageTopic: topic,
    });
    recordActivity();
    if (newId && isPaired && partner?.inviteCode) {
      sendConnectionPush(partner.inviteCode, `❤️ ${myName} started a Marriage Journey: ${topicMeta.label}!`,
        `Guided lessons on ${topicMeta.label.toLowerCase()} — it's already begun ❤️`,
        { type: "challenge_invite", challengeId: newId }).catch(() => {});
    }
  };

  // Explore library deep-link: "Start Journey" for a specific Marriage topic
  // arrives as ?startTopic=<topic>. Start that exact topic (through the
  // one-active-journey gate), then drop into the Marriage Journey screen —
  // skipping the in-app topic picker since the choice was already made.
  const startTopicHandledRef = React.useRef(false);
  React.useEffect(() => {
    if (startTopicHandledRef.current || !startTopic) return;
    const topic = MARRIAGE_TOPICS.find(t => t.id === startTopic)?.id;
    if (!topic) return;
    startTopicHandledRef.current = true;
    startJourney("book", async () => {
      await startMarriageJourney(topic);
      router.push("/marriage-journey" as any);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startTopic, activeChallenges]);

  // Play Together — instant games (see context/GameSessionContext.tsx). Not
  // a Challenge, and no invitation/waiting room/partner-online requirement
  // anywhere. Tapping a game:
  //  - if there's already a pending session for it (mine to finish, waiting
  //    on my partner, or ready to compare), resumes straight into it — the
  //    live pendingGames list is itself the duplicate-session guard here;
  //  - otherwise, for the 4 answer-comparison games, opens the setup screen
  //    (Answer Separately / Play Together on This Phone);
  //  - Truth or Dare has no structured answers to compare, so it skips
  //    setup and launches directly, same as before.
  const startPlayTogetherGame = async (gameType: PlayGameType) => {
    const meta = PLAY_GAME_META[gameType];
    const pending = pendingGames.find(s => s.gameType === gameType);
    if (pending) {
      router.push({ pathname: "/play-game-session", params: { sessionId: pending.id } } as any);
      return;
    }
    if (!meta.hasComparison) {
      const newId = await startGameSession(gameType, meta.label, "local", []);
      recordActivity();
      if (newId) router.push({ pathname: "/play-game-session", params: { sessionId: newId } } as any);
      return;
    }
    router.push({ pathname: "/play-game-setup", params: { gameType } } as any);
  };

  // Home Project — AI generates the full phased roadmap up front (see
  // HomeProjectPlanner + lib/claudeService.generateHomeProjectPlan); the
  // checklist here is just the flattened, phase-tagged result of that plan.
  const startHomeProject = async (projectName: string, plan: HomeProjectPlan) => {
    const checklist = plan.phases.flatMap((phase, pi) =>
      phase.items.map((label, ii) => ({ id: `ci_${Date.now()}_${pi}_${ii}`, label, done: false, phase: phase.name }))
    );
    const newId = await addChallenge({
      title: projectName, category: "Chores", mode: "grow_together", reward: "", consequence: "", revealMode: "mystery",
      total: Math.max(checklist.length, 1), verification: "self_confirmed" as const, dueDate: null,
      growActivity: "home" as const, checklist,
      estimatedTimeframe: plan.estimatedTimeframe, estimatedBudget: plan.estimatedBudget,
    });
    recordActivity();
    if (newId && isPaired && partner?.inviteCode) {
      sendConnectionPush(partner.inviteCode, `🔨 ${myName} started a Home Project!`,
        `"${projectName}" — ${checklist.length} task${checklist.length !== 1 ? "s" : ""} to tackle together`,
        { type: "challenge_invite", challengeId: newId }).catch(() => {});
    }
    return newId;
  };

  // Gratitude Journey — no setup screen at all: tapping it creates a daily
  // journal immediately with sensible defaults (a reminder at 8pm) and drops
  // the user straight into today's entry. One less decision to make.
  const startGratitudeJourney = async (): Promise<string | null> => {
    const title = "Gratitude Journey";
    const newId = await addChallenge({
      title, category: "Devotionals", mode: "grow_together", reward: "", consequence: "", revealMode: "mystery",
      total: 30, verification: "self_confirmed" as const, dueDate: null,
      growActivity: "gratitude" as const, gratitudeFrequency: "daily",
      gratitudeReminderEnabled: true, gratitudeReminderHour: 20,
    });
    recordActivity();
    if (newId) {
      scheduleGoalSpecificReminder({ id: newId, type: "gratitude", title, emoji: "🌻", progress: 0, reminder: { frequency: "daily", hour: 20 } }, myName).catch(() => {});
    }
    if (newId && isPaired && partner?.inviteCode) {
      sendConnectionPush(partner.inviteCode, `🌻 ${myName} started a Gratitude Journey!`,
        `Share what you're thankful for, every day — it's already begun 🌻`,
        { type: "challenge_invite", challengeId: newId }).catch(() => {});
    }
    return newId;
  };

  // Generic journeys (Family Night / Weekend Adventure / Volunteer Together / Build Your Own Journey)
  const startGenericGrowJourney = async (option: Extract<CreationOption, { kind: "generic_gt" }>, title: string, target: number) => {
    const newId = await addChallenge({
      title, category: "Custom", mode: "grow_together", reward: "", consequence: "", revealMode: "mystery",
      total: target, verification: "self_confirmed" as const, dueDate: null, growActivity: option.id as any,
    });
    recordActivity();
    if (newId && isPaired && partner?.inviteCode) {
      sendConnectionPush(partner.inviteCode, `❤️ ${myName} started "${title}"!`,
        `Let's grow together — it's already begun ❤️`,
        { type: "challenge_invite", challengeId: newId }).catch(() => {});
    }
  };

  const tint = getCategoryColor(cat, colors);

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <View style={[S.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={16} style={S.navBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        <View style={{ alignItems: "center", gap: 8 }}>
          <View style={[S.headerIconTile, { backgroundColor: tint + "18" }]}>
            <Ionicons name={meta.icon as any} size={22} color={tint} />
          </View>
          <Text style={[S.headerTitle, { color: colors.foreground }]}>{cat}</Text>
        </View>
        <View style={S.navBtn} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 8, gap: 12 }} showsVerticalScrollIndicator={false}>
        <Text style={[S.sub, { color: colors.mutedForeground }]}>{meta.description}</Text>

        {realOptions.map(opt => {
          const active = findActiveFor(opt, activeChallenges, goals);
          return (
            <Pressable key={opt.id} onPress={() => openOption(opt)} style={[S.row, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
              <View style={[S.iconTile, { backgroundColor: tint + "16" }]}>
                <Ionicons name={opt.icon as any} size={22} color={tint} />
              </View>
              <Text style={[S.rowLabel, { flex: 1, color: colors.foreground }]}>{opt.label}</Text>
              {active ? (
                <View style={[S.activeBadge, { backgroundColor: "#22C55E18", borderColor: "#22C55E40" }]}>
                  <Ionicons name="checkmark-circle" size={13} color="#22C55E" />
                  <Text style={S.activeBadgeText}>Active</Text>
                </View>
              ) : (
                <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
              )}
            </Pressable>
          );
        })}

        {cat === "Marriage" && MARRIAGE_FEATURE_ROWS.map(feature => (
          <Pressable
            key={feature.route}
            onPress={() => router.push(feature.route as any)}
            style={[S.row, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}
          >
            <View style={[S.iconTile, { backgroundColor: tint + "16" }]}>
              <Ionicons name={feature.icon as any} size={22} color={tint} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[S.rowLabel, { color: colors.foreground }]}>{feature.label}</Text>
              <Text style={{ fontSize: 12, color: colors.mutedForeground, marginTop: 1 }}>{feature.sub}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
          </Pressable>
        ))}

        {cat === "Play Together" && PLAY_GAME_ORDER.map(gameType => {
          const meta = PLAY_GAME_META[gameType];
          const pending = pendingGames.find(s => s.gameType === gameType);
          const badge = pending ? pendingBadgeFor(pending, myCode, partner?.name ?? "your partner") : null;
          return (
            <Pressable
              key={gameType}
              onPress={() => startPlayTogetherGame(gameType)}
              style={[S.row, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}
            >
              <View style={[S.iconTile, { backgroundColor: meta.color + "16" }]}>
                <Ionicons name={meta.icon as any} size={22} color={meta.color} />
              </View>
              <Text style={[S.rowLabel, { flex: 1, color: colors.foreground }]}>{meta.label}</Text>
              {badge ? (
                <View style={[S.activeBadge, { backgroundColor: badge.color + "18", borderColor: badge.color + "40" }]}>
                  <Text style={[S.activeBadgeText, { color: badge.color }]}>{badge.label}</Text>
                </View>
              ) : (
                <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
              )}
            </Pressable>
          );
        })}

        {comingSoon.length > 0 && (
          cat === "Marriage" || cat === "Play Together" ? (
            // Marriage keeps beta focused on one real feature (Marriage
            // Journey); Play Together now has five real games above. Both
            // fold everything else into a single roadmap card instead of a
            // wall of disabled rows, so the screen reads as intentional
            // rather than unfinished.
            <View style={{ marginTop: 12 }}>
              <Text style={[S.sectionLabel, { color: colors.mutedForeground }]}>COMING SOON</Text>
              <View style={[S.row, { flexDirection: "column", alignItems: "stretch", gap: 10, backgroundColor: colors.card, borderColor: colors.border + "30" }]}>
                <Text style={{ fontSize: 13, fontWeight: "600", color: colors.mutedForeground, lineHeight: 18 }}>
                  {cat === "Play Together" ? "More games are on the way." : "More relationship tools are on the way."}
                </Text>
                <View style={{ gap: 6 }}>
                  {comingSoon.map(item => (
                    <Text key={item.label} style={{ fontSize: 13, color: colors.foreground }}>{`•  ${item.label}`}</Text>
                  ))}
                  <Text style={{ fontSize: 13, color: colors.mutedForeground, fontStyle: "italic" }}>•  And more…</Text>
                </View>
              </View>
            </View>
          ) : (
            <>
              <Text style={[S.sectionLabel, { color: colors.mutedForeground, marginTop: 12 }]}>COMING SOON</Text>
              {comingSoon.map(item => (
                <View key={item.label} style={[S.row, { backgroundColor: colors.card, borderColor: colors.border + "30", opacity: 0.55 }]}>
                  <View style={[S.iconTile, { backgroundColor: colors.mutedForeground + "12" }]}>
                    <Ionicons name={item.icon as any} size={22} color={colors.mutedForeground} />
                  </View>
                  <Text style={[S.rowLabel, { flex: 1, color: colors.foreground }]}>{item.label}</Text>
                  <View style={[S.comingSoonPill, { backgroundColor: colors.mutedForeground + "18" }]}>
                    <Text style={[S.comingSoonText, { color: colors.mutedForeground }]}>Coming Soon</Text>
                  </View>
                </View>
              ))}
            </>
          )
        )}

        {cat === "Play Together" && (
          <Pressable onPress={() => router.push("/play-together-history" as any)} style={S.historyLink}>
            <Ionicons name="time-outline" size={15} color={tint} />
            <Text style={[S.historyLinkText, { color: tint }]}>View Past Games</Text>
          </Pressable>
        )}
      </ScrollView>

      {/* ── Step 3: Customize (each journey's own bespoke setup, full screen) ── */}
      <DateNightQuestSetup visible={activeSetup === "datenight"} colors={colors} onClose={closeSetup}
        onComplete={async (frequency, budget, style) => { await startDateNightQuest(frequency, budget, style); }} />
      <DailyDevotionalSetup visible={activeSetup === "devotional"} colors={colors} onClose={closeSetup}
        onComplete={async (translation) => { await startDailyDevotional(translation); }}
        onFinished={() => { closeSetup(); router.push("/devotional" as any); }} />
      <MarriageJourneySetup visible={activeSetup === "book"} colors={colors} onClose={closeSetup}
        onComplete={async (topic) => { await startMarriageJourney(topic); }}
        onFinished={() => { closeSetup(); router.push("/marriage-journey" as any); }} />
      <EveningWalkSetup visible={activeSetup === "walk"} colors={colors} onClose={closeSetup}
        onComplete={async (frequency, length, conversationPrompts) => { await startEveningWalk(frequency, length, conversationPrompts); }} />
      <HomeProjectPlanner visible={activeSetup === "home"} colors={colors} onClose={closeSetup}
        onComplete={async (projectName, plan) => {
          const newId = await startHomeProject(projectName, plan);
          closeSetup();
          if (newId) router.push({ pathname: "/home-project", params: { challengeId: newId } } as any);
        }} />
      <GenericGrowJourneySetup
        visible={!!genericOption && activeSetup === genericOption?.id}
        option={genericOption}
        colors={colors}
        onClose={closeSetup}
        onComplete={async (title, target) => { if (genericOption) await startGenericGrowJourney(genericOption, title, target); }}
      />

      {/* ── Viewing an already-active journey ── */}
      <GrowTogetherDashboard
        visible={showViewDash}
        challenge={viewChallenge}
        colors={colors}
        onClose={() => setShowViewDash(false)}
        onLog={() => {
          setShowViewDash(false);
          if (viewChallenge) { setLogAmount(1); setLogChallengeId(viewChallenge.id); }
        }}
        onMenu={() => setShowViewDash(false)}
      />

      {/* ── One active journey at a time — Continue vs Replace ── */}
      <Modal visible={!!journeyGate} animationType="fade" transparent onRequestClose={() => setJourneyGate(null)}>
        <Pressable style={logStyles.overlay} onPress={() => setJourneyGate(null)}>
          <Pressable style={[gateStyles.card, { backgroundColor: colors.background }]} onPress={e => e.stopPropagation()}>
            <View style={[gateStyles.iconTile, { backgroundColor: colors.primary + "16" }]}>
              <Ionicons name="leaf-outline" size={26} color={colors.primary} />
            </View>
            <Text style={[gateStyles.title, { color: colors.foreground }]}>You already have an active journey</Text>
            <Text style={[gateStyles.body, { color: colors.mutedForeground }]}>
              Us+ keeps you focused on one journey at a time. Finish this one, or replace it to begin the new one.
            </Text>

            {journeyGate && (
              <View style={[gateStyles.currentRow, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
                <View style={[gateStyles.currentIcon, { backgroundColor: colors.primary + "14" }]}>
                  <Ionicons name={(GROW_ACTIVITY_META[journeyGate.current.growActivity ?? "custom_gt"]?.icon ?? "sparkles-outline") as any} size={20} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[gateStyles.currentLabel, { color: colors.mutedForeground }]}>CURRENT JOURNEY</Text>
                  <Text style={[gateStyles.currentTitle, { color: colors.foreground }]} numberOfLines={1}>{journeyGate.current.title}</Text>
                </View>
              </View>
            )}

            <Pressable
              style={{ borderRadius: 16, overflow: "hidden", marginTop: 4 }}
              onPress={() => { const g = journeyGate; setJourneyGate(null); if (g) openActiveChallenge(g.current); }}
            >
              <LinearGradient colors={[colors.primary, colors.purple]} style={gateStyles.primaryBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Text style={gateStyles.primaryBtnText}>Continue Current Journey</Text>
              </LinearGradient>
            </Pressable>

            <Pressable
              style={[gateStyles.secondaryBtn, { borderColor: colors.border + "70" }]}
              onPress={() => {
                const g = journeyGate;
                setJourneyGate(null);
                if (!g) return;
                // Replace = end the current journey (archived, history kept),
                // then start the new one. Intentional: focus over quantity.
                archiveChallenge(g.current.id).catch(() => {});
                g.start();
              }}
            >
              <Text style={[gateStyles.secondaryBtnText, { color: colors.foreground }]}>Replace Journey</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* ── Generic "Log Together" amount entry ── */}
      <Modal visible={!!logChallengeId} animationType="slide" transparent onRequestClose={() => setLogChallengeId(null)}>
        <Pressable style={logStyles.overlay} onPress={() => setLogChallengeId(null)}>
          <Pressable style={[logStyles.sheet, { backgroundColor: colors.background }]} onPress={e => e.stopPropagation()}>
            <View style={[logStyles.handle, { backgroundColor: colors.border + "80" }]} />
            <Text style={[logStyles.title, { color: colors.foreground }]}>Log Progress</Text>
            {logChallenge && <Text style={{ fontSize: 13, color: colors.mutedForeground, textAlign: "center" }}>{logChallenge.title}</Text>}

            <View style={{ flexDirection: "row", gap: 10 }}>
              {[1, 3, 5, 10].map(n => (
                <Pressable
                  key={n}
                  style={[logStyles.optionRow, { flex: 1, justifyContent: "center", backgroundColor: logAmount === n ? colors.primary + "18" : colors.card, borderColor: logAmount === n ? colors.primary : colors.border + "40" }]}
                  onPress={() => setLogAmount(n)}
                >
                  <Text style={{ fontSize: 16, fontWeight: "800", color: logAmount === n ? colors.primary : colors.mutedForeground }}>+{n}</Text>
                </Pressable>
              ))}
            </View>

            <Pressable style={{ borderRadius: 16, overflow: "hidden" }} onPress={handleLogSave}>
              <LinearGradient colors={[colors.primary, colors.purple]} style={logStyles.startBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Text style={logStyles.startBtnText}>Save</Text>
              </LinearGradient>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

// ── Generic Grow Journey setup (Family Night / Weekend Adventure / Marriage
// Book / Volunteer Together / Build Your Own Journey) — full screen, matching
// the step-dot convention the other bespoke setups use. Not a bottom sheet.
function GenericGrowJourneySetup({ visible, option, colors, onClose, onComplete }: {
  visible: boolean;
  option:  Extract<CreationOption, { kind: "generic_gt" }> | null;
  colors:  FullThemeColors;
  onClose: () => void;
  onComplete: (title: string, target: number) => Promise<void> | void;
}) {
  const [step, setStep] = useState<1 | "success">(1);
  const [name, setName]     = useState("");
  const [target, setTarget] = useState<number | null>(null);
  const [starting, setStarting] = useState(false);
  const insets = useSafeAreaInsets();
  const S = makeGenericStyles(colors);

  const successScale = React.useRef(new Animated.Value(0.6)).current;
  React.useEffect(() => {
    if (visible) { setStep(1); setName(""); setTarget(null); setStarting(false); }
  }, [visible, option?.id]);
  React.useEffect(() => {
    if (step === "success") {
      successScale.setValue(0.6);
      Animated.spring(successScale, { toValue: 1, speed: 14, bounciness: 9, useNativeDriver: true }).start();
      const t = setTimeout(onClose, 1600);
      return () => clearTimeout(t);
    }
  }, [step]);

  if (!option) return null;

  const canStart = target !== null && (!option.isCustomName || name.trim().length > 0);

  const handleStart = async () => {
    if (!canStart || starting) return;
    setStarting(true);
    await onComplete(option.isCustomName ? name.trim() : option.label, target!);
    setStep("success");
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <View style={[S.root, { backgroundColor: colors.background, paddingTop: insets.top + 8 }]}>
        {step === 1 && (
          <>
            <View style={S.nav}>
              <Pressable onPress={onClose} hitSlop={16} style={S.navBtn}>
                <Ionicons name="close" size={22} color={colors.foreground} />
              </Pressable>
              <View style={S.navBtn} />
            </View>
            <View style={S.body}>
              <Ionicons name={option.icon as any} size={30} color={colors.primary} style={{ textAlign: "center", alignSelf: "center" }} />
              <Text style={[S.title, { color: colors.foreground, textAlign: "center", marginTop: 8 }]}>{option.label}</Text>

              {option.isCustomName && (
                <TextInput
                  style={[S.input, { backgroundColor: colors.card, borderColor: colors.primary + "60", color: colors.foreground }]}
                  value={name}
                  onChangeText={setName}
                  placeholder="Name your journey…"
                  placeholderTextColor={colors.mutedForeground}
                  autoFocus
                  returnKeyType="done"
                />
              )}

              <Text style={[S.label, { color: colors.mutedForeground }]}>What's the goal?</Text>
              <View style={{ gap: 10 }}>
                {option.presetGoals.map(g => (
                  <Pressable
                    key={g.value}
                    onPress={() => setTarget(g.value)}
                    style={[S.optionRow, { backgroundColor: target === g.value ? colors.primary + "14" : colors.card, borderColor: target === g.value ? colors.primary : colors.border + "40" }]}
                  >
                    <Text style={[S.optionLabel, { flex: 1, color: target === g.value ? colors.primary : colors.foreground }]}>{g.label}</Text>
                    <Ionicons name={target === g.value ? "checkmark-circle" : "chevron-forward"} size={20} color={target === g.value ? colors.primary : colors.mutedForeground} />
                  </Pressable>
                ))}
              </View>

              <Pressable disabled={!canStart || starting} onPress={handleStart} style={{ marginTop: 20, borderRadius: 18, overflow: "hidden", opacity: canStart ? 1 : 0.5 }}>
                <LinearGradient colors={[colors.primary, colors.purple]} style={S.startBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                  <Text style={S.startBtnText}>{starting ? "Starting…" : "Start This Journey"}</Text>
                </LinearGradient>
              </Pressable>
            </View>
          </>
        )}

        {step === "success" && (
          <View style={[S.body, { flex: 1, alignItems: "center", justifyContent: "center", gap: 14 }]}>
            <Animated.View style={{ transform: [{ scale: successScale }] }}>
              <Ionicons name="sparkles" size={48} color={colors.primary} />
            </Animated.View>
            <Text style={[S.title, { color: colors.foreground, textAlign: "center" }]}>Your journey{"\n"}begins now!</Text>
            <Text style={[S.label, { color: colors.mutedForeground, textAlign: "center" }]}>Every step counts, together</Text>
          </View>
        )}
      </View>
    </Modal>
  );
}

// ── One-active-journey gate modal ────────────────────────────────────────────
const gateStyles = StyleSheet.create({
  card:         { width: "100%", maxWidth: 420, alignSelf: "center", marginTop: "auto", marginBottom: "auto", marginHorizontal: 24, borderRadius: 28, padding: 24, gap: 12 },
  iconTile:     { width: 54, height: 54, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  title:        { fontSize: 20, fontWeight: "900", letterSpacing: -0.4, marginTop: 4 },
  body:         { fontSize: 14, lineHeight: 20, fontWeight: "500" },
  currentRow:   { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderRadius: 18, padding: 14, marginTop: 4, marginBottom: 4 },
  currentIcon:  { width: 40, height: 40, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  currentLabel: { fontSize: 10, fontWeight: "800", letterSpacing: 1 },
  currentTitle: { fontSize: 16, fontWeight: "800", marginTop: 2 },
  primaryBtn:     { paddingVertical: 16, alignItems: "center", justifyContent: "center" },
  primaryBtnText: { fontSize: 15, fontWeight: "800", color: "#fff" },
  secondaryBtn:     { paddingVertical: 15, alignItems: "center", justifyContent: "center", borderRadius: 16, borderWidth: 1.5 },
  secondaryBtnText: { fontSize: 15, fontWeight: "800" },
});

// ── Shared styles for the small "Log Together" amount-entry modal ────────────
const logStyles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, gap: 14 },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center" },
  title: { fontSize: 18, fontWeight: "800", textAlign: "center" },
  optionRow: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1.5, borderRadius: 16, padding: 16 },
  startBtn: { paddingVertical: 16, alignItems: "center", justifyContent: "center" },
  startBtnText: { fontSize: 15, fontWeight: "800", color: "#fff" },
});

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 12 },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerIconTile: { width: 44, height: 44, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 13, fontWeight: "800" },
  sub: { fontSize: 14, lineHeight: 20, marginBottom: 8 },
  sectionLabel: { fontSize: 10.5, fontWeight: "800", letterSpacing: 0.8, textTransform: "uppercase" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1.5, borderRadius: 18, padding: 16 },
  iconTile: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  rowLabel: { fontSize: 15.5, fontWeight: "800" },
  comingSoonPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  comingSoonText: { fontSize: 10.5, fontWeight: "800" },
  activeBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, borderWidth: 1 },
  activeBadgeText: { fontSize: 11, fontWeight: "800", color: "#22C55E" },
  historyLink: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 12, marginTop: 4 },
  historyLinkText: { fontSize: 13, fontWeight: "700" },
});

const makeGenericStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 8 },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  body: { paddingHorizontal: 24, paddingTop: 12, gap: 14 },
  title: { fontSize: 22, fontWeight: "800", letterSpacing: -0.4 },
  label: { fontSize: 12.5, fontWeight: "700" },
  input: { borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 15, fontWeight: "600" },
  optionRow: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1.5, borderRadius: 16, padding: 16 },
  optionLabel: { fontSize: 15, fontWeight: "700" },
  startBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: 18 },
  startBtnText: { fontSize: 16, fontWeight: "800", color: "#fff" },
});
