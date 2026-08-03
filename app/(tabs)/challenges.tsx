import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, Modal,
  TextInput, KeyboardAvoidingView, Platform, Alert, Animated, Dimensions,
} from "react-native";

const { width: SW } = Dimensions.get("window");
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { NAV_CLEARANCE } from "../../constants/navigation";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useChallenges, Challenge, ChallengeCategory, TriviaDifficulty } from "../../context/ChallengesContext";
import { useWorkload } from "../../context/WorkloadContext";
import { ChallengeDetailModal } from "../../components/ChallengeDetailModal";
import { OutcomeFlow } from "../../components/OutcomeFlow";
import { ChallengeInvitationModal } from "../../components/ChallengeInvitationModal";
import { ChallengeConfirmationScreen } from "../../components/ChallengeConfirmationScreen";
import { TriviaGameScreen } from "../../components/TriviaGameScreen";
import { pickTriviaQuestions } from "../../constants/triviaQuestions";
import { VerseDuelGameScreen } from "../../components/VerseDuelGameScreen";
import { pickRandomVerse } from "../../constants/verseDuelVerses";
import { ChoreRaceGameScreen } from "../../components/ChoreRaceGameScreen";
import { ChoreRelaySetup } from "../../components/ChoreRelaySetup";
import { FitnessBaselineModal } from "../../components/FitnessBaselineModal";
import { updateUserFitnessBaseline, fetchUserFitnessBaselines } from "../../lib/pairingService";
import { FITNESS_CATEGORIES, FitnessCategoryDef, FitnessChallengeDef } from "../../constants/fitnessBattles";
import { sendConnectionPush } from "../../lib/pairingService";
import { drawFromBag } from "../../lib/outcomeRandomizer";
import { wheelRoleState } from "../../lib/challengeWheel";
import { useUser } from "../../context/UserContext";
import { useTheme, FullThemeColors } from "../../context/ThemeContext";
import { useStreak } from "../../context/StreakContext";
import { ThemeColors } from "../../constants/Themes";
import { CalendarPickerModal, fmtDateShort } from "../../components/CalendarPickerModal";
import Avatar from "../../components/Avatar";

// ── Constants ─────────────────────────────────────────────────────────────────

type IconName = React.ComponentProps<typeof Ionicons>["name"];
type ExperienceSection = "Faith" | "Fitness" | "Home" | "Custom";

// A named sub-battle within a single experience (e.g. Gym Gauntlet's "choose your
// battle" picker). Selecting one produces the effective unit/goals for the wizard.
type ChallengeVariant = {
  id:    string;
  name:  string;
  icon:  IconName;
  unit:  string;
  goals: { label: string; value: number }[];
};

type ChallengeExperience = {
  id:       string;
  icon:     IconName;
  name:     string;
  tagline:  string;
  unit:     string;
  goals:    { label: string; value: number }[];
  category: ChallengeCategory;
  gradient: [string, string];
  isCustom?: boolean;
  // Beta lineup (see redesign spec): only `showInBeta` experiences render in the
  // Compete picker. Others stay in the array — and fully functional if reached by
  // other means — just hidden from selection for the beta launch.
  showInBeta?: boolean;
  featured?:   boolean;
  section?:    ExperienceSection;
  variants?:   ChallengeVariant[];
};

// ── Compete: 1v1 named experiences ───────────────────────────────────────────
const COMPETE_EXPERIENCES: ChallengeExperience[] = [
  {
    id: "gym", icon: "barbell-outline", name: "Fitness", tagline: "Choose your battle — challenges, personal bests, head-to-head & more",
    unit: "workouts", category: "Fitness", gradient: ["#22C55E","#16A34A"],
    showInBeta: true, section: "Fitness",
    // Achievable, realistic presets — not intimidating numbers like 500.
    goals: [{ label: "First to 10", value: 10 }, { label: "First to 20", value: 20 }, { label: "First to 30", value: 30 }],
    variants: [
      {
        id: "gym_pushups", name: "Push-ups", icon: "barbell-outline", unit: "push-ups",
        goals: [{ label: "First to 10", value: 10 }, { label: "First to 20", value: 20 }, { label: "First to 30", value: 30 }],
      },
      {
        id: "gym_squats", name: "Squats", icon: "accessibility-outline", unit: "squats",
        goals: [{ label: "First to 25", value: 25 }, { label: "First to 50", value: 50 }, { label: "First to 75", value: 75 }],
      },
      {
        id: "gym_situps", name: "Sit-ups", icon: "body-outline", unit: "sit-ups",
        goals: [{ label: "First to 10", value: 10 }, { label: "First to 20", value: 20 }, { label: "First to 30", value: 30 }],
      },
      {
        id: "gym_burpees", name: "Burpees", icon: "flame-outline", unit: "burpees",
        goals: [{ label: "First to 10", value: 10 }, { label: "First to 20", value: 20 }, { label: "First to 30", value: 30 }],
      },
      {
        id: "gym_plank", name: "Plank", icon: "time-outline", unit: "seconds",
        goals: [{ label: "30 sec", value: 30 }, { label: "60 sec", value: 60 }, { label: "90 sec", value: 90 }],
      },
      {
        id: "gym_jumpingjacks", name: "Jumping Jacks", icon: "flash-outline", unit: "jumping jacks",
        goals: [{ label: "First to 25", value: 25 }, { label: "First to 50", value: 50 }, { label: "First to 75", value: 75 }],
      },
    ],
  },
  {
    id: "steps", icon: "footsteps-outline", name: "Step Showdown", tagline: "Race to the most steps",
    unit: "steps", category: "Fitness", gradient: ["#06B6D4","#0891B2"],
    showInBeta: true, section: "Fitness",
    // Achievable in a single day's activity — not a multi-day grind to 100k.
    goals: [{ label: "First to 3,000 steps", value: 3000 }, { label: "First to 6,000 steps", value: 6000 }, { label: "First to 10,000 steps", value: 10000 }],
  },
  {
    id: "trivia", icon: "help-circle-outline", name: "Bible Trivia", tagline: "Head-to-head scripture knowledge",
    unit: "correct", category: "Custom", gradient: ["#8B5CF6","#6366F1"],
    showInBeta: true, featured: true, section: "Faith",
    goals: [{ label: "First to 10 correct", value: 10 }, { label: "First to 25 correct", value: 25 }, { label: "First to 50 correct", value: 50 }],
  },
  {
    id: "verse", icon: "book-outline", name: "Verse Duel", tagline: "Memorize scripture together — or race to learn it first",
    unit: "verses", category: "Custom", gradient: ["#A07AFF","#8B5CF6"],
    showInBeta: true, section: "Faith",
    goals: [{ label: "First to 5 verses", value: 5 }, { label: "First to 10 verses", value: 10 }, { label: "First to 20 verses", value: 20 }],
  },
  {
    id: "chores", icon: "home-outline", name: "Chore Blitz", tagline: "Beat the clock by tackling chores together. Work as a team, complete as many as you can before time runs out, and turn housework into a quick win.",
    unit: "tasks", category: "Chores", gradient: ["#F97316","#EF4444"],
    showInBeta: true, featured: true, section: "Home",
    goals: [{ label: "First to 10 tasks", value: 10 }, { label: "First to 25 tasks", value: 25 }, { label: "First to 50 tasks", value: 50 }],
  },
  {
    id: "custom_compete", icon: "sparkles-outline", name: "Custom Duel", tagline: "Your rules, your game",
    unit: "points", category: "Custom", gradient: ["#F0427A","#F97316"], isCustom: true,
    showInBeta: true, section: "Custom",
    goals: [{ label: "First to 10", value: 10 }, { label: "First to 25", value: 25 }, { label: "First to 50", value: 50 }],
  },
  // ── Hidden for beta (kept fully functional, just not shown on the picker) ────
  {
    id: "kitchen", icon: "restaurant-outline", name: "Kitchen Clash", tagline: "Cook the most meals",
    unit: "meals", category: "Fitness", gradient: ["#F59E0B","#F97316"],
    goals: [{ label: "First to 5 meals", value: 5 }, { label: "First to 10 meals", value: 10 }, { label: "First to 20 meals", value: 20 }],
  },
  {
    id: "budget", icon: "wallet-outline", name: "Budget Battle", tagline: "Save the most money",
    unit: "$", category: "Custom", gradient: ["#EAB308","#CA8A04"],
    goals: [{ label: "First to save $50", value: 50 }, { label: "First to save $100", value: 100 }, { label: "First to save $250", value: 250 }],
  },
  {
    id: "reading", icon: "library-outline", name: "Reading Race", tagline: "Finish your book first",
    unit: "pages", category: "Custom", gradient: ["#10B981","#059669"],
    // Realistic short-duel presets — not a whole novel's worth of pages.
    goals: [{ label: "First to 20 pages", value: 20 }, { label: "First to 40 pages", value: 40 }, { label: "First to 75 pages", value: 75 }],
  },
  {
    id: "water", icon: "water-outline", name: "Hydration Challenge", tagline: "Hit your water goal",
    unit: "days", category: "Fitness", gradient: ["#06B6D4","#0284C7"],
    goals: [{ label: "7-day streak", value: 7 }, { label: "14-day streak", value: 14 }, { label: "30-day streak", value: 30 }],
  },
  {
    id: "sleep", icon: "moon-outline", name: "Sleep Challenge", tagline: "Best sleep streak wins",
    unit: "nights", category: "Fitness", gradient: ["#6366F1","#4F46E5"],
    goals: [{ label: "7-night streak", value: 7 }, { label: "14-night streak", value: 14 }, { label: "21-night streak", value: 21 }],
  },
  {
    id: "pushup", icon: "barbell-outline", name: "Push-up Challenge", tagline: "Raw strength battle",
    unit: "push-ups", category: "Fitness", gradient: ["#EF4444","#DC2626"],
    // Merged into Gym Gauntlet's "Push-ups" battle — kept here only so any
    // existing/completed challenges of this type keep resolving correctly.
    goals: [{ label: "First to 100", value: 100 }, { label: "First to 250", value: 250 }, { label: "First to 500", value: 500 }],
  },
];

const WINNER_REWARDS = [
  "🍿 Movie Night Pick",
  "🛏️ Breakfast in Bed",
  "💆 Back Massage",
  "📺 Control the TV Remote Tonight",
  "🎵 DJ for the Next Drive",
  "😴 Sleep In Tomorrow",
  "🍦 Winner Chooses Dessert",
  "🚗 Passenger Princess/King for the Day",
  "🧭 Choose the Next Adventure",
  "🛌 Better Side of the Bed Tonight",
  "☕ Coffee of Your Choice",
  "🧹 One Free Chore Pass",
  "🎮 Extra Hobby Time",
  "🏆 Choose the Next Challenge",
  "✨ Choose Your Reward",
];

const LOSER_CONSEQUENCES = [
  "🍽️ Do All the Dishes Tonight",
  "🍳 Cook Dinner Tonight",
  "🧺 Fold All the Laundry",
  "🧹 Vacuum the House",
  "🚽 Clean the Bathroom",
  "🗑️ Take Out the Trash",
  "🚗 Wash the Car",
  "🛌 Take Over Bedtime Tonight",
  "🥗 Meal Prep Tomorrow",
  "☕ Buy Your Partner Coffee",
  "🍰 Buy Dessert",
  "🍔 Buy Lunch",
  "💳 Pay for Date Night",
  "🎩 Wear the Goofy Hat at Dinner",
  "🥰 Compliment the Winner 10 Times",
  "🏆 Winner Chooses the Consequence",
];

const EDIT_REWARD_OPTIONS = WINNER_REWARDS;
const EDIT_CONSQ_OPTIONS  = LOSER_CONSEQUENCES;

const ASYNC_RECENT_REWARDS  = "usplus_recent_rewards_v1";
const ASYNC_RECENT_CONSQ    = "usplus_recent_consq_v1";
const ASYNC_REVEAL_MODE_KEY = "usplus_challenge_reveal_mode_v1";

// ── Experience picker: card + section header (premium, low-saturation) ─────────

function ExperienceSectionHeader({ label, colors, first }: { label: string; colors: FullThemeColors; first: boolean }) {
  return (
    <Text style={{
      fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1,
      color: colors.mutedForeground, marginTop: first ? 0 : 28, marginBottom: 12,
    }}>
      {label}
    </Text>
  );
}

function ExperienceCard({ exp, width, colors, S, onPress }: {
  exp: ChallengeExperience; width: number; colors: FullThemeColors;
  S: ReturnType<typeof makeStyles>; onPress: () => void;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const accent = exp.gradient[0];

  const pressIn  = () => Animated.spring(scale, { toValue: 0.96, useNativeDriver: true, speed: 50, bounciness: 4 }).start();
  const pressOut = () => Animated.spring(scale, { toValue: 1,    useNativeDriver: true, speed: 30, bounciness: 6 }).start();

  const handlePress = () => {
    try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); } catch {}
    onPress();
  };

  return (
    <Animated.View style={{ width, transform: [{ scale }] }}>
      <Pressable
        onPressIn={pressIn}
        onPressOut={pressOut}
        onPress={handlePress}
        style={[S.expCard, { backgroundColor: colors.card, borderColor: colors.border + "45" }]}
      >
        {exp.featured && (
          <View style={[S.featuredPill, { backgroundColor: accent + "18", borderColor: accent + "35" }]}>
            <Ionicons name="star" size={9} color={accent} />
            <Text style={[S.featuredPillTxt, { color: accent }]}>Featured</Text>
          </View>
        )}
        <View style={[S.expIconTile, { backgroundColor: accent + "16" }]}>
          <Ionicons name={exp.icon} size={22} color={accent} />
        </View>
        <Text style={[S.expName, { color: colors.foreground }]} numberOfLines={1}>{exp.name}</Text>
        <Text style={[S.expTagline, { color: colors.mutedForeground }]} numberOfLines={2}>{exp.tagline}</Text>
      </Pressable>
    </Animated.View>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function daysRemaining(dueDate: string | null): number | null {
  if (!dueDate) return null;
  return Math.ceil((new Date(dueDate).getTime() - Date.now()) / 86_400_000);
}

function timeLabel(dueDate: string | null): string | null {
  const d = daysRemaining(dueDate);
  if (d === null) return null;
  if (d < 0)      return "Overdue";
  if (d === 0)    return "🏁 Final Day";
  if (d === 1)    return "⏰ Ends Tomorrow";
  return `${d} days left`;
}

// ── Arena Card ────────────────────────────────────────────────────────────────
// Replaces the old MatchupCard with a game-inspired live-match layout.

// ── Compete Arena Card ─────────────────────────────────────────────────────────
function ArenaCard({ c, myName, partnerName, myPhoto, partnerPhoto, isP1, myCode, colors, S, onLog, onMenu, onDeclareWinner, onPress }: {
  c: Challenge; myName: string; partnerName: string;
  myPhoto?: string | null; partnerPhoto?: string | null;
  isP1: boolean; myCode?: string;
  colors: FullThemeColors; S: ReturnType<typeof makeStyles>;
  onLog: () => void; onMenu: () => void; onDeclareWinner: () => void; onPress: () => void;
}) {
  // Swap scores based on which player the current user is
  const myScore      = isP1 ? c.p1Progress : c.p2Progress;
  const partnerScore = isP1 ? c.p2Progress : c.p1Progress;
  // Adaptive ability balancing (Gym Gauntlet): each bar fills toward ITS OWN
  // target when p1Target/p2Target are set, instead of both racing the same total.
  const myTarget      = (isP1 ? c.p1Target : c.p2Target) ?? c.total;
  const partnerTarget = (isP1 ? c.p2Target : c.p1Target) ?? c.total;
  const isAdaptiveTargets = !!(c.p1Target || c.p2Target);
  const myPct      = myTarget      > 0 ? Math.min((myScore      / myTarget)      * 100, 100) : 0;
  const partnerPct = partnerTarget > 0 ? Math.min((partnerScore / partnerTarget) * 100, 100) : 0;
  const tl      = timeLabel(c.dueDate ?? null);
  // Adaptive targets mean raw score difference is meaningless (different
  // targets aren't comparable) — lead is based on % progress toward each
  // person's own target instead, same as the progress bars themselves.
  const diff     = isAdaptiveTargets ? Math.round(myPct - partnerPct) : myScore - partnerScore;
  const isTied   = diff === 0;
  const myLead   = diff > 0;
  const statusText  = isTied  ? "⚔️ Tied — anyone can win!"
                    : myLead  ? (isAdaptiveTargets ? `⚡ You're leading by ${Math.abs(diff)}%` : `⚡ You're leading by ${Math.abs(diff)}`)
                    :           (isAdaptiveTargets ? `🔥 ${partnerName} leads by ${Math.abs(diff)}%` : `🔥 ${partnerName} leads by ${Math.abs(diff)}`);
  const statusColor = isTied  ? colors.mutedForeground
                    : myLead  ? "#22C55E"
                    :           colors.primary;

  const myAnim      = useRef(new Animated.Value(0)).current;
  const partnerAnim = useRef(new Animated.Value(0)).current;
  const crownPulse  = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(myAnim,      { toValue: myPct,      duration: 900, useNativeDriver: false }),
      Animated.timing(partnerAnim, { toValue: partnerPct, duration: 900, useNativeDriver: false }),
    ]).start();
  }, [myPct, partnerPct]);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(crownPulse, { toValue: 1.22, duration: 650, useNativeDriver: true }),
        Animated.timing(crownPulse, { toValue: 1,    duration: 650, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);

  const myWidth      = myAnim.interpolate({ inputRange: [0, 100], outputRange: ["0%", "100%"] });
  const partnerWidth = partnerAnim.interpolate({ inputRange: [0, 100], outputRange: ["0%", "100%"] });

  // Trivia-specific summary (uses only data already on the challenge doc — no
  // live per-question sync exists, so this reflects session state, not progress).
  const mySession = myCode ? c.triviaSessions?.[myCode] : undefined;
  const triviaQuestionCount   = c.triviaQuestionIds?.length || c.total;
  const triviaDifficultyLabel = (c.triviaDifficulty ?? "easy").charAt(0).toUpperCase() + (c.triviaDifficulty ?? "easy").slice(1);
  const myVerseSession = myCode ? c.verseSessions?.[myCode] : undefined;
  // Chore progress. New assigned-chore challenges derive each partner's share
  // from p1/p2 targets (mirrored from the Shared Workload task records); legacy
  // relays still read choreRelayItems/choreRelayDone.
  const choreIsAssigned = c.gameType === "chore" && !!c.choreAssigned;
  const choreMyIsP1     = myCode === c.createdBy;
  const choreRelayTotal = choreIsAssigned
    ? (choreMyIsP1 ? (c.p1Target ?? 0) : (c.p2Target ?? 0))
    : (c.choreRelayItems?.length ?? 0);
  const myChoreRelayDone = choreIsAssigned
    ? (choreMyIsP1 ? c.p1Progress : c.p2Progress)
    : (myCode ? c.choreRelayDone?.[myCode]?.length ?? 0 : 0);
  const isGameChallenge = c.gameType === "trivia" || c.gameType === "verse" || c.gameType === "chore";

  return (
    <Pressable
      style={[S.arenaCard, { backgroundColor: colors.card, borderColor: colors.border + "45" }]}
      onPress={onPress}
    >
      {/* ── Header row ──────────────────────────────────────────────────── */}
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[S.cardTitle, { color: colors.foreground }]} numberOfLines={1}>{c.title}</Text>
          {tl && (
            <Text style={[{ fontSize: 11, color: colors.mutedForeground }]}>{tl}</Text>
          )}
        </View>
        <Pressable onPress={e => { e.stopPropagation?.(); onMenu(); }} hitSlop={12} style={S.moreBtn}>
          <Ionicons name="ellipsis-horizontal" size={18} color={colors.mutedForeground} />
        </Pressable>
      </View>

      {/* ── Players & Score ─────────────────────────────────────────────── */}
      <View style={S.arenaPlayersRow}>
        {/* Me — left */}
        <View style={S.arenaPlayer}>
          {!isTied && myLead && (
            <Animated.Text style={[S.crown, { transform: [{ scale: crownPulse }] }]}>👑</Animated.Text>
          )}
          <View style={[
            S.arenaAvatar,
            { borderColor: colors.primary + "50", backgroundColor: colors.primary + "12" },
            !isTied && myLead && S.arenaAvatarLeading,
          ]}>
            <Avatar uri={myPhoto} name={myName} textSize={31} textColor={colors.primary} />
          </View>
          <Text style={[S.arenaScore, { color: colors.primary }]}>
            {myScore}{isAdaptiveTargets ? <Text style={{ fontWeight: "400", color: colors.mutedForeground }}>/{myTarget}</Text> : null}
          </Text>
          <Text style={[S.arenaName, { color: colors.foreground }]} numberOfLines={1}>{myName}</Text>
        </View>

        {/* VS center */}
        <View style={S.arenaVsCol}>
          <View style={[S.arenaVsBadge, { borderColor: colors.border + "60", backgroundColor: colors.background }]}>
            <Text style={[S.arenaVsText, { color: colors.mutedForeground }]}>VS</Text>
          </View>
          {isAdaptiveTargets ? (
            <Text style={[S.arenaTotal, { color: colors.mutedForeground, fontSize: 9 }]}>⚖️ balanced</Text>
          ) : (
            <Text style={[S.arenaTotal, { color: colors.mutedForeground }]}>/{c.total}</Text>
          )}
        </View>

        {/* Partner — right */}
        <View style={S.arenaPlayer}>
          {!isTied && !myLead && (
            <Animated.Text style={[S.crown, { transform: [{ scale: crownPulse }] }]}>👑</Animated.Text>
          )}
          <View style={[
            S.arenaAvatar,
            { borderColor: colors.brandBorder, backgroundColor: colors.brandTint },
            !isTied && !myLead && S.arenaAvatarLeading,
          ]}>
            <Avatar uri={partnerPhoto} name={partnerName} textSize={31} textColor={colors.primary} />
          </View>
          <Text style={[S.arenaScore, { color: colors.primary }]}>
            {partnerScore}{isAdaptiveTargets ? <Text style={{ fontWeight: "400", color: colors.mutedForeground }}>/{partnerTarget}</Text> : null}
          </Text>
          <Text style={[S.arenaName, { color: colors.foreground }]} numberOfLines={1}>{partnerName}</Text>
        </View>
      </View>

      {/* ── Progress Bars ───────────────────────────────────────────────── */}
      <View style={S.arenaBarsWrap}>
        {/* Me bar */}
        <View style={{ flex: 1, gap: 2 }}>
          <View style={[S.barBg, { backgroundColor: colors.border + "35" }]}>
            <Animated.View style={[S.barFill, { width: myWidth as any }]}>
              <LinearGradient colors={[colors.primary, colors.accent]} style={{ flex: 1 }} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} />
            </Animated.View>
          </View>
        </View>
        {/* Partner bar */}
        <View style={{ flex: 1, gap: 2 }}>
          <View style={[S.barBg, { backgroundColor: colors.border + "35" }]}>
            <Animated.View style={[S.barFill, { width: partnerWidth as any, backgroundColor: colors.primary }]} />
          </View>
        </View>
      </View>

      {/* ── Status ──────────────────────────────────────────────────────── */}
      <Text style={[S.statusLine, { color: statusColor, fontSize: 12 }]}>{statusText}</Text>

      {/* ── Trivia/Verse Duel status — uses the space freed by removing the stakes cards ── */}
      {c.gameType === "trivia" && (
        mySession ? (
          <View style={[S.triviaStatusRow, { backgroundColor: colors.primary + "0A", borderColor: colors.primary + "25" }]}>
            <Ionicons name="checkmark-circle" size={13} color={colors.primary} />
            <Text style={[S.triviaStatusText, { color: colors.primary }]}>
              {`You scored ${mySession.correctCount}/${triviaQuestionCount} · Waiting for ${partnerName}`}
            </Text>
          </View>
        ) : (
          <View style={[S.triviaStatusRow, { backgroundColor: colors.purple + "0A", borderColor: colors.purple + "25" }]}>
            <Ionicons name="help-circle-outline" size={13} color={colors.purple} />
            <Text style={[S.triviaStatusText, { color: colors.purple }]}>
              {`${triviaQuestionCount} questions · ${triviaDifficultyLabel} difficulty`}
            </Text>
          </View>
        )
      )}
      {c.gameType === "verse" && (
        myVerseSession ? (
          <View style={[S.triviaStatusRow, { backgroundColor: colors.primary + "0A", borderColor: colors.primary + "25" }]}>
            <Ionicons name="checkmark-circle" size={13} color={colors.primary} />
            <Text style={[S.triviaStatusText, { color: colors.primary }]}>
              {`You memorized it · Waiting for ${partnerName}`}
            </Text>
          </View>
        ) : (
          <View style={[S.triviaStatusRow, { backgroundColor: colors.purple + "0A", borderColor: colors.purple + "25" }]}>
            <Ionicons name="book-outline" size={13} color={colors.purple} />
            <Text style={[S.triviaStatusText, { color: colors.purple }]}>
              {`${(c.verseDifficulty ?? "easy").charAt(0).toUpperCase()}${(c.verseDifficulty ?? "easy").slice(1)} difficulty · first to memorize wins`}
            </Text>
          </View>
        )
      )}
      {c.gameType === "chore" && (
        <View style={[S.triviaStatusRow, { backgroundColor: colors.purple + "0A", borderColor: colors.purple + "25" }]}>
          <Ionicons name="checkbox-outline" size={13} color={colors.purple} />
          <Text style={[S.triviaStatusText, { color: colors.purple }]}>
            {`${myChoreRelayDone} of ${choreRelayTotal} chores complete`}
          </Text>
        </View>
      )}

      {/* ── Actions ─────────────────────────────────────────────────────── */}
      <View style={S.cardActions}>
        <Pressable style={S.logBtn} onPress={e => { e.stopPropagation?.(); onLog(); }}>
          <LinearGradient
            colors={[colors.primary, colors.accent]}
            style={[S.logBtnGrad, isGameChallenge && S.logBtnGradLarge]}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          >
            <Ionicons
              name={c.gameType === "trivia" ? "play-circle" : c.gameType === "verse" ? "book" : c.gameType === "chore" ? "home" : "add-circle"}
              size={isGameChallenge ? 20 : 16} color="#fff"
            />
            <Text style={[S.logBtnText, isGameChallenge && S.logBtnTextLarge]}>
              {c.gameType === "trivia"
                ? (mySession ? "View Score" : "Play Trivia")
                : c.gameType === "verse"
                ? (myVerseSession ? "View Progress" : "Memorize Verse")
                : c.gameType === "chore"
                ? (choreIsAssigned
                    ? (myChoreRelayDone > 0 ? "Continue Chores" : "Start Chores")
                    : (myChoreRelayDone > 0 ? "Continue Relay" : "Start Relay"))
                : "Log Progress"}
            </Text>
          </LinearGradient>
        </Pressable>
        <Pressable style={[S.declareBtn, { borderColor: colors.border + "60", backgroundColor: colors.background }]} onPress={e => { e.stopPropagation?.(); onDeclareWinner(); }}>
          <Ionicons name="flag-outline" size={15} color={colors.mutedForeground} />
        </Pressable>
        <View style={[S.detailHint, { borderColor: colors.border + "50", backgroundColor: colors.background }]}>
          <Ionicons name="chevron-forward" size={13} color={colors.mutedForeground} />
        </View>
      </View>
    </Pressable>
  );
}

// ── Challenge Start Animation ─────────────────────────────────────────────────

function ChallengeStartAnimation({ visible, myName, partnerName, myPhoto, partnerPhoto, onDone, colors }: {
  visible: boolean; myName: string; partnerName: string;
  myPhoto?: string | null; partnerPhoto?: string | null;
  onDone: () => void; colors: ThemeColors;
}) {
  const leftX   = useRef(new Animated.Value(-SW)).current;
  const rightX  = useRef(new Animated.Value(SW)).current;
  const vsScale = useRef(new Animated.Value(0)).current;
  const [count, setCount] = useState<3 | 2 | 1 | null>(3);
  const [done, setDone]   = useState(false);

  useEffect(() => {
    if (!visible) {
      leftX.setValue(-SW); rightX.setValue(SW); vsScale.setValue(0);
      setCount(3); setDone(false);
      return;
    }
    Animated.parallel([
      Animated.spring(leftX,  { toValue: 0, useNativeDriver: true, tension: 50, friction: 8 }),
      Animated.spring(rightX, { toValue: 0, useNativeDriver: true, tension: 50, friction: 8 }),
    ]).start(() => {
      Animated.spring(vsScale, { toValue: 1, useNativeDriver: true, tension: 80, friction: 6 }).start();
      let n = 3 as 3 | 2 | 1;
      const tick = setInterval(() => {
        setCount(n);
        n = (n - 1) as 3 | 2 | 1;
        if (n < 1) {
          clearInterval(tick);
          setTimeout(() => { setCount(null); setDone(true); setTimeout(onDone, 1400); }, 700);
        }
      }, 700);
    });
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.93)", alignItems: "center", justifyContent: "center", gap: 32 }}>
        <LinearGradient
          colors={[colors.primary + "1E", colors.purple + "1E"]}
          style={{ ...StyleSheet.absoluteFillObject }}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        />
        <View style={{ flexDirection: "row", alignItems: "center", width: "100%", paddingHorizontal: 20 }}>
          <Animated.View style={{ flex: 1, alignItems: "center", transform: [{ translateX: leftX }] }}>
            <View style={{ width: 90, height: 90, borderRadius: 45, borderWidth: 3, borderColor: colors.purple, overflow: "hidden", backgroundColor: colors.purple + "20" }}>
              <Avatar uri={myPhoto} name={myName} textSize={32} textColor={colors.purple} />
            </View>
            <Text style={{ color: "#fff", fontWeight: "800", fontSize: 15, marginTop: 10, textAlign: "center" }}>{myName}</Text>
          </Animated.View>

          <Animated.View style={{ alignItems: "center", paddingHorizontal: 8, transform: [{ scale: vsScale }] }}>
            <Text style={{ fontSize: 36, fontWeight: "900", color: colors.primary, letterSpacing: -1 }}>VS</Text>
          </Animated.View>

          <Animated.View style={{ flex: 1, alignItems: "center", transform: [{ translateX: rightX }] }}>
            <View style={{ width: 90, height: 90, borderRadius: 45, borderWidth: 3, borderColor: colors.primary, overflow: "hidden", backgroundColor: colors.primary + "20" }}>
              <Avatar uri={partnerPhoto} name={partnerName} textSize={32} textColor={colors.primary} />
            </View>
            <Text style={{ color: "#fff", fontWeight: "800", fontSize: 15, marginTop: 10, textAlign: "center" }}>{partnerName}</Text>
          </Animated.View>
        </View>

        {count !== null && !done && (
          <Text style={{ fontSize: 88, fontWeight: "900", color: "#fff", textShadowColor: colors.primary, textShadowRadius: 30 }}>
            {String(count)}
          </Text>
        )}
        {done && (
          <View style={{ alignItems: "center", gap: 8 }}>
            <Text style={{ fontSize: 28, fontWeight: "900", color: colors.primary, textAlign: "center" }}>
              {"Challenge Started!"}
            </Text>
            <Text style={{ fontSize: 36 }}>{"🔥"}</Text>
          </View>
        )}
      </View>
    </Modal>
  );
}

// ── History card components ───────────────────────────────────────────────────

function CompetitionHistoryCard({
  c, myName, partnerName, userId, colors, onRematch,
}: {
  c: Challenge; myName: string; partnerName: string; userId: string;
  colors: ThemeColors; onRematch: () => void;
}) {
  const iAmCreator   = c.createdBy === userId;
  const myScore      = iAmCreator ? c.p1Progress : c.p2Progress;
  const partnerScore = iAmCreator ? c.p2Progress : c.p1Progress;
  const isWinner = c.winnerId === userId;
  const isTie    = c.winner === "tie";
  const winnerName = !c.winner ? null
    : isTie ? null
    : c.winnerId ? (c.winnerId === userId ? myName : partnerName)
    : c.winner === "p1" ? (iAmCreator ? myName : partnerName)
    : (iAmCreator ? partnerName : myName);
  const completedDate = c.completedAt
    ? new Date(c.completedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    : c.createdAt;
  const maxScore   = Math.max(myScore, partnerScore, c.total / 4, 1);

  return (
    <View style={{
      borderRadius: 18, padding: 16, gap: 12,
      backgroundColor: colors.card,
      borderWidth: 1.5,
      borderColor: isWinner ? "#F59E0B30" : isTie ? colors.border + "50" : colors.border + "40",
      shadowColor: isWinner ? "#F59E0B" : "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isWinner ? 0.12 : 0.05,
      shadowRadius: 8, elevation: 3,
    }}>
      {/* ── Header row ── */}
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontSize: 16, fontWeight: "800", color: colors.foreground, letterSpacing: -0.3 }} numberOfLines={2}>
            {c.title}
          </Text>
          <Text style={{ fontSize: 11, color: colors.mutedForeground }}>Completed {completedDate}</Text>
        </View>
        {isTie ? (
          <View style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, backgroundColor: "#6366F118", borderWidth: 1, borderColor: "#6366F140" }}>
            <Text style={{ fontSize: 11, fontWeight: "800", color: "#6366F1" }}>🤝 Tie</Text>
          </View>
        ) : winnerName ? (
          <View style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, backgroundColor: "#F59E0B18", borderWidth: 1, borderColor: "#F59E0B40" }}>
            <Text style={{ fontSize: 11, fontWeight: "800", color: "#F59E0B" }}>🏆 {winnerName}</Text>
          </View>
        ) : null}
      </View>

      {/* ── Score bars ── */}
      <View style={{ gap: 7 }}>
        <Text style={{ fontSize: 10, fontWeight: "800", color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 0.5 }}>
          Final Score
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={{ fontSize: 11, fontWeight: "700", color: colors.foreground, width: 60 }} numberOfLines={1}>{myName}</Text>
          <View style={{ flex: 1, height: 7, backgroundColor: colors.border + "40", borderRadius: 4, overflow: "hidden" }}>
            <LinearGradient
              colors={[colors.primary, colors.primary + "CC"]}
              style={{ width: `${Math.max(8, (myScore / maxScore) * 100)}%`, height: "100%", borderRadius: 4 }}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            />
          </View>
          <Text style={{ fontSize: 12, fontWeight: "800", color: colors.primary, minWidth: 22, textAlign: "right" }}>{myScore}</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={{ fontSize: 11, fontWeight: "700", color: colors.foreground, width: 60 }} numberOfLines={1}>{partnerName}</Text>
          <View style={{ flex: 1, height: 7, backgroundColor: colors.border + "40", borderRadius: 4, overflow: "hidden" }}>
            <LinearGradient
              colors={["#F0427A", "#F0427ACC"]}
              style={{ width: `${Math.max(8, (partnerScore / maxScore) * 100)}%`, height: "100%", borderRadius: 4 }}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            />
          </View>
          <Text style={{ fontSize: 12, fontWeight: "800", color: "#F0427A", minWidth: 22, textAlign: "right" }}>{partnerScore}</Text>
        </View>
      </View>

      {/* ── Stakes ── */}
      {(c.reward || c.consequence) && (
        <View style={{ gap: 5 }}>
          {c.reward ? (
            <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
              <View style={{ backgroundColor: "#22C55E18", borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }}>
                <Text style={{ fontSize: 9, fontWeight: "800", color: "#22C55E", textTransform: "uppercase", letterSpacing: 0.4 }}>{"🏆 Prize"}</Text>
              </View>
              <Text style={{ fontSize: 12, color: colors.foreground, flex: 1 }} numberOfLines={1}>{c.reward}</Text>
            </View>
          ) : null}
          {c.consequence ? (
            <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
              <View style={{ backgroundColor: "#EF444418", borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }}>
                <Text style={{ fontSize: 9, fontWeight: "800", color: "#EF4444", textTransform: "uppercase", letterSpacing: 0.4 }}>{"😈 Challenge"}</Text>
              </View>
              <Text style={{ fontSize: 12, color: colors.foreground, flex: 1 }} numberOfLines={1}>{c.consequence}</Text>
            </View>
          ) : null}
          {c.winnersChoice ? (
            <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
              <View style={{ backgroundColor: "#8B5CF618", borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }}>
                <Text style={{ fontSize: 9, fontWeight: "800", color: "#8B5CF6", textTransform: "uppercase", letterSpacing: 0.4 }}>Choice</Text>
              </View>
              <Text style={{ fontSize: 12, color: colors.foreground, flex: 1 }} numberOfLines={1}>{c.winnersChoice}</Text>
            </View>
          ) : null}
        </View>
      )}

      {/* ── Rematch ── */}
      <Pressable
        onPress={onRematch}
        style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: colors.primary + "50", backgroundColor: colors.primary + "10" }}
      >
        <Ionicons name="refresh" size={13} color={colors.primary} />
        <Text style={{ fontSize: 13, fontWeight: "700", color: colors.primary }}>Rematch</Text>
      </Pressable>
    </View>
  );
}

// ── Main Screen ───────────────────────────────────────────────────────────────

export default function ChallengesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, darkMode } = useTheme();
  const { user, partner, mode, coupleId, updateUser } = useUser();
  const outcomeCoupleId = coupleId ?? user?.inviteCode ?? null;
  const {
    pendingChallenges: allPendingChallenges, confirmingChallenges, activeChallenges: allActiveChallenges,
    completedChallenges: allCompletedChallenges, addChallenge, addProgress, completeChallenge, updateChallenge,
    deleteChallenge, acceptChallenge, markReady, declineChallenge, cancelChallenge, recordWinnersChoice, updateCelebrationPhase,
  } = useChallenges();
  // Chore Challenge is now backed by the shared Household Chore Library + the
  // Shared Workload task records (single source of truth) — starting one is an
  // atomic batched write owned by WorkloadContext.
  const { choreTemplates, startChoreChallenge } = useWorkload();
  // Challenges is compete-only now — Grow Together journeys (including any
  // still lingering from before the split) surface only in the Grow
  // Together tab, never here.
  const pendingChallenges   = allPendingChallenges.filter(c => c.mode !== "grow_together");
  const activeChallenges    = allActiveChallenges.filter(c => c.mode !== "grow_together");
  const completedChallenges = allCompletedChallenges.filter(c => c.mode !== "grow_together");
  const { recordActivity, streak } = useStreak();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const myName      = user?.name    ?? "You";
  const partnerName = partner?.name ?? "Partner";
  const isPaired    = mode === "paired";

  const [tab, setTab] = useState<"pending" | "active" | "history">("active");

  // ── Wizard state ─────────────────────────────────────────────────────────────
  const [showWizard,        setShowWizard]        = useState(false);
  const [wizMode,           setWizMode]           = useState<"compete" | null>(null);
  const [wizStep,           setWizStep]           = useState(1);
  const [wizName,           setWizName]           = useState("");
  const [wizExperience,     setWizExperience]     = useState<ChallengeExperience | null>(null);
  const [wizGoalIndex,      setWizGoalIndex]      = useState<number>(-1);
  const [wizCustomTarget,   setWizCustomTarget]   = useState("");
  const [wizTarget,         setWizTarget]         = useState<number | null>(null);
  // Drill-down sub-picker for experiences with `variants` (e.g. Gym Gauntlet's battles)
  const [battlePickerExp, setBattlePickerExp] = useState<ChallengeExperience | null>(null);
  // Fitness is category-first: pick a category (Choose Your Battle) → then a
  // challenge within it (Choose Your Challenge). battlePickerCat holds the chosen
  // category while battlePickerExp is the Fitness experience.
  const [battlePickerCat, setBattlePickerCat] = useState<FitnessCategoryDef | null>(null);
  // Gym Gauntlet adaptive ability balancing — staged targets (skips the
  // generic goal-quantity step) + the one-time baseline capture prompt.
  const [wizAdaptiveTargets, setWizAdaptiveTargets] = useState<{ p1: number; p2: number } | null>(null);
  const [showBaselineModal, setShowBaselineModal] = useState(false);
  const [pendingVariant, setPendingVariant] = useState<{ parentExp: ChallengeExperience; variant: ChallengeVariant } | null>(null);
  // Verse Duel's only pre-launch question — difficulty picks which verse both partners get
  const [showVerseDifficulty, setShowVerseDifficulty] = useState(false);
  // Bible Trivia's only pre-launch question — difficulty picks the question pool
  const [showTriviaDifficulty, setShowTriviaDifficulty] = useState(false);
  // Chore Relay's bespoke setup flow — pick chore count, then build the shared checklist
  const [showChoreRelaySetup, setShowChoreRelaySetup] = useState(false);
  // Date Night Quest's bespoke setup flow (frequency → budget → style)
  const [showDateNightSetup, setShowDateNightSetup] = useState(false);
  // Daily Devotional's bespoke setup flow (translation → schedule → reminder)
  const [showDevotionalSetup, setShowDevotionalSetup] = useState(false);
  // Pray Together's bespoke setup flow (frequency → focus → reminder)
  const [showPraySetup, setShowPraySetup] = useState(false);
  // Evening Walk's bespoke setup flow (frequency → length → conversation prompts)
  const [showWalkSetup, setShowWalkSetup] = useState(false);
  // Gratitude Journey's bespoke setup flow (frequency → entry style → reminder)
  const [showGratitudeSetup, setShowGratitudeSetup] = useState(false);
  const [wizDuration,       setWizDuration]       = useState<number | null>(30);
  const [wizReward,         setWizReward]         = useState("");
  const [wizRewardInput,    setWizRewardInput]    = useState("");
  const [wizRewardCustom,   setWizRewardCustom]   = useState(false);
  const [wizConsq,          setWizConsq]          = useState("");
  const [wizConsqInput,     setWizConsqInput]     = useState("");
  const [wizConsqCustom,    setWizConsqCustom]    = useState(false);
  // ── Start animation state ─────────────────────────────────────────────────────
  const [showStartAnimation,    setShowStartAnimation]    = useState(false);
  // ── Celebration state ────────────────────────────────────────────────────────
  const [celebrationChallengeId, setCelebrationChallengeId] = useState<string | null>(null);
  const [showCelebration,        setShowCelebration]        = useState(false);
  // Per-session navigation guard: challenge ids whose wheel has already been
  // auto-opened (or manually opened, or dismissed) this session, so the shared-
  // state auto-open effect never re-pushes the same wheel on every Firestore
  // snapshot. Local-only; it never replaces the shared celebrationPhase.
  const wheelHandledRef   = useRef<Set<string>>(new Set());
  const prevActiveIdsRef  = useRef<Set<string> | null>(null);
  const prevPendingIdsRef = useRef<Set<string> | null>(null);
  const myCode = user?.inviteCode ?? "";

  // ── Invitation state (receiving a challenge) ─────────────────────────────────
  const [invitationChallengeId, setInvitationChallengeId] = useState<string | null>(null);
  const [showInvitation,        setShowInvitation]        = useState(false);

  // ── Challenge confirmation state (both accepted, waiting for both to tap Start) ─
  const [confirmChallengeId, setConfirmChallengeId] = useState<string | null>(null);
  const [showConfirmation,   setShowConfirmation]   = useState(false);

  // ── (Library removed — experiences browsed directly in wizard) ──────────────
  // Derived from live challenges list so Firestore updates (celebrationPhase) propagate automatically
  const celebrationChallenge = celebrationChallengeId
    ? [...activeChallenges, ...completedChallenges].find(c => c.id === celebrationChallengeId) ?? null
    : null;

  const invitationChallenge = invitationChallengeId
    ? [...pendingChallenges, ...activeChallenges].find(c => c.id === invitationChallengeId) ?? null
    : null;
  // Look in both confirming and active so the component continues to receive
  // live data even after the challenge transitions from accepted_confirmation → active.
  const confirmChallenge = confirmChallengeId
    ? [...confirmingChallenges, ...activeChallenges].find(c => c.id === confirmChallengeId) ?? null
    : null;

  // Challenger's name for the invitation screen — the person who sent the challenge
  const invitationChallenger = invitationChallenge?.createdBy === user?.inviteCode ? null : partner;
  // ── Detail modal state ────────────────────────────────────────────────────────
  const [detailChallenge, setDetailChallenge] = useState<Challenge | null>(null);
  const [showDetail,      setShowDetail]      = useState(false);

  // ── Trivia mini-game state ────────────────────────────────────────────────────
  const [triviaChallengeId, setTriviaChallengeId] = useState<string | null>(null);
  const [showTriviaGame,    setShowTriviaGame]    = useState(false);
  // True only when launched straight off "Begin Challenge" — skips Trivia's
  // intro screen so there is never a second confirmation. Replaying/resuming
  // from the card or detail screen keeps the normal intro.
  const [triviaAutoStart,   setTriviaAutoStart]   = useState(false);
  // Search pending too — a freshly-created compete-mode challenge sits at
  // status "pending" until the partner accepts, so a paired creator's
  // just-launched game would otherwise resolve to null here and render a
  // blank Modal (challenge=null short-circuits the game screen's own render).
  const triviaChallenge = triviaChallengeId
    ? [...pendingChallenges, ...activeChallenges, ...completedChallenges].find(c => c.id === triviaChallengeId) ?? null
    : null;

  // ── Verse Duel mini-game state ─────────────────────────────────────────────────
  const [verseChallengeId, setVerseChallengeId] = useState<string | null>(null);
  const [showVerseGame,    setShowVerseGame]    = useState(false);
  const [verseAutoStart,   setVerseAutoStart]   = useState(false);
  const verseChallenge = verseChallengeId
    ? [...pendingChallenges, ...activeChallenges, ...completedChallenges].find(c => c.id === verseChallengeId) ?? null
    : null;
  // Tracks a self-initiated cancel so the "vanished from all lists" effect below
  // can tell a silent cancel apart from a partner decline.
  const iCancelledVerseRef = useRef(false);
  const prevVerseChallengeRef = useRef<Challenge | null>(null);

  // The verse screen renders from live shared state; a declined/cancelled/deleted
  // challenge drops out of every list, so close the screen and — if the creator
  // was waiting and the partner declined — tell them.
  useEffect(() => {
    if (!showVerseGame || !verseChallengeId) return;
    if (verseChallenge) { prevVerseChallengeRef.current = verseChallenge; return; }
    // Null while we've never yet seen this challenge = it's still loading in from
    // Firestore, not gone — wait, don't tear the screen down.
    const prev = prevVerseChallengeRef.current;
    if (!prev || prev.id !== verseChallengeId) return;
    // Previously-seen challenge dropped out of every list → declined/cancelled.
    prevVerseChallengeRef.current = null;
    setShowVerseGame(false);
    setVerseChallengeId(null);
    setVerseAutoStart(false);
    if (iCancelledVerseRef.current) {
      iCancelledVerseRef.current = false;      // I cancelled — close silently
    } else if (prev.status === "pending" && prev.createdBy === myCode) {
      Alert.alert("Challenge Declined", `${partnerName} declined the Verse Duel.`);
    }
  }, [verseChallenge, showVerseGame, verseChallengeId, myCode, partnerName]);

  // ── Chore Race mini-game state ─────────────────────────────────────────────────
  const [choreChallengeId, setChoreChallengeId] = useState<string | null>(null);
  const [showChoreGame,    setShowChoreGame]    = useState(false);
  const [choreAutoStart,   setChoreAutoStart]   = useState(false);
  const choreChallenge = choreChallengeId
    ? [...pendingChallenges, ...activeChallenges, ...completedChallenges].find(c => c.id === choreChallengeId) ?? null
    : null;

  // ── History state ──────────────────────────────────────────────────────────
  const [historySort,     setHistorySort]     = useState<"newest" | "oldest" | "type">("newest");
  const [competeFilter,   setCompeteFilter]   = useState<string | null>(null);

  // ── Recent custom entries ─────────────────────────────────────────────────────
  const [recentRewards, setRecentRewards] = useState<string[]>([]);
  const [recentConsqs,  setRecentConsqs]  = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const rr  = await AsyncStorage.getItem(ASYNC_RECENT_REWARDS);
        const rc  = await AsyncStorage.getItem(ASYNC_RECENT_CONSQ);
        if (rr) setRecentRewards(JSON.parse(rr));
        if (rc) setRecentConsqs(JSON.parse(rc));
      } catch {}
    })();
  }, []);

  const saveRecentReward = async (value: string) => {
    const updated = [value, ...recentRewards.filter(r => r !== value)].slice(0, 5);
    setRecentRewards(updated);
    await AsyncStorage.setItem(ASYNC_RECENT_REWARDS, JSON.stringify(updated)).catch(() => {});
  };

  const saveRecentConsq = async (value: string) => {
    const updated = [value, ...recentConsqs.filter(r => r !== value)].slice(0, 5);
    setRecentConsqs(updated);
    await AsyncStorage.setItem(ASYNC_RECENT_CONSQ, JSON.stringify(updated)).catch(() => {});
  };

  // ── Edit state ────────────────────────────────────────────────────────────────
  const [showEditModal,      setShowEditModal]      = useState(false);
  const [editingChallenge,   setEditingChallenge]   = useState<Challenge | null>(null);
  const [formTitle,          setFormTitle]          = useState("");
  const [formReward,         setFormReward]         = useState("");
  const [formConsequence,    setFormConsequence]    = useState("");
  const [formDueDate,        setFormDueDate]        = useState<string | null>(null);
  const [formScheduledDates, setFormScheduledDates] = useState<string[]>([]);
  const [formTotal,          setFormTotal]          = useState("10");
  const [customReward,       setCustomReward]       = useState(false);
  const [customConsequence,  setCustomConsequence]  = useState(false);
  const [showEditSchedule,   setShowEditSchedule]   = useState(false);

  // ── Log / menu / delete state ─────────────────────────────────────────────────
  const [logChallengeId,    setLogChallengeId]    = useState<string | null>(null);
  const [menuChallengeId,   setMenuChallengeId]   = useState<string | null>(null);
  const [deleteChallengeId, setDeleteChallengeId] = useState<string | null>(null);
  const [logPlayer,         setLogPlayer]         = useState<"p1" | "p2">("p1");
  const [logAmount,         setLogAmount]         = useState(1);

  // ── Post-accept UX state ──────────────────────────────────────────────────────
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [toastVisible,  setToastVisible]  = useState(false);
  const [toastMsg,      setToastMsg]      = useState("");
  const [toastIsGT,     setToastIsGT]     = useState(false);
  const toastAnim    = useRef(new Animated.Value(0)).current;
  const highlightAnim = useRef(new Animated.Value(0)).current;
  const activeScrollRef = useRef<ScrollView>(null);

  const showAcceptToast = (msg: string, isGT: boolean) => {
    setToastMsg(msg);
    setToastIsGT(isGT);
    setToastVisible(true);
    toastAnim.setValue(0);
    Animated.sequence([
      Animated.spring(toastAnim, { toValue: 1, useNativeDriver: true, damping: 14, stiffness: 180 }),
      Animated.delay(2400),
      Animated.timing(toastAnim, { toValue: 0, duration: 320, useNativeDriver: true }),
    ]).start(() => setToastVisible(false));
  };

  const glowChallenge = (id: string) => {
    setHighlightedId(id);
    highlightAnim.setValue(1);
    Animated.timing(highlightAnim, { toValue: 0, duration: 1800, useNativeDriver: false }).start(
      () => setHighlightedId(null),
    );
  };

  // ── Wizard helpers ────────────────────────────────────────────────────────────

  // Shared shuffle-bag draws for every auto-assigned reward/consequence in
  // this screen (the generic wizard's fallback, and every mini-game's default
  // stakes) — one bag per kind, scoped to this couple, so "Bragging Rights +
  // Relationship XP" etc. can't repeat back-to-back or within the last 5
  // challenges. Falls back to a plain random pick only if Firestore is
  // unreachable, so challenge creation never gets blocked by it.
  const drawChallengeReward = async (): Promise<string> => {
    if (!outcomeCoupleId) return WINNER_REWARDS[Math.floor(Math.random() * WINNER_REWARDS.length)];
    try {
      return await drawFromBag(outcomeCoupleId, "challenge_reward", WINNER_REWARDS);
    } catch {
      return WINNER_REWARDS[Math.floor(Math.random() * WINNER_REWARDS.length)];
    }
  };

  const drawChallengeConsequence = async (): Promise<string> => {
    if (!outcomeCoupleId) return LOSER_CONSEQUENCES[Math.floor(Math.random() * LOSER_CONSEQUENCES.length)];
    try {
      return await drawFromBag(outcomeCoupleId, "challenge_consequence", LOSER_CONSEQUENCES);
    } catch {
      return LOSER_CONSEQUENCES[Math.floor(Math.random() * LOSER_CONSEQUENCES.length)];
    }
  };

  const openWizard = () => {
    // Challenges is compete-only now — no mode picker, straight to the
    // experience picker (Grow Together journeys live in the Grow Together tab).
    setWizMode("compete");
    setWizStep(1); setWizName(""); setWizExperience(null);
    setWizGoalIndex(-1); setWizCustomTarget(""); setWizTarget(null);
    setBattlePickerExp(null);
    setBattlePickerCat(null);
    setWizAdaptiveTargets(null);
    setShowVerseDifficulty(false);
    setShowTriviaDifficulty(false);
    setWizDuration(30);
    setWizReward(""); setWizRewardInput(""); setWizRewardCustom(false);
    setWizConsq(""); setWizConsqInput(""); setWizConsqCustom(false);
    setShowWizard(true);
  };

  const wizActualReward = wizRewardCustom ? wizRewardInput.trim() : wizReward;
  const wizActualConsq  = wizConsqCustom  ? wizConsqInput.trim()  : wizConsq;

  const wizCanContinue = (() => {
    switch (wizStep) {
      case 1: return wizExperience !== null;
      case 2: return wizGoalIndex >= 0 || parseInt(wizCustomTarget) > 0;
      case 3: return true;
      case 4: return true;
      default: return false;
    }
  })();

  // Gym Gauntlet adaptive ability balancing — tapping a variant asks for a
  // one-time fitness baseline (if not already known) instead of the generic
  // goal-quantity page, then scales each partner's OWN target from their own
  // baseline so the duel is fair rather than identical. Falls back to the
  // classic shared-target picker whenever adaptive data isn't available yet
  // (solo mode, or partner hasn't set a baseline for this exercise).
  const GYM_STRETCH = 1.5;
  const scaleFitnessTarget = (baseline: number) => Math.max(Math.round(baseline * GYM_STRETCH), baseline + 3);

  const proceedWithBaseline = async (parentExp: ChallengeExperience, variant: ChallengeVariant, myBaseline: number) => {
    setWizExperience({ ...parentExp, unit: variant.unit, goals: variant.goals });
    setWizName(`${parentExp.name}: ${variant.name}`);
    const theirBaselines = partner?.inviteCode ? await fetchUserFitnessBaselines(partner.inviteCode).catch(() => null) : null;
    const theirBaseline = theirBaselines?.[variant.id];
    if (theirBaseline) {
      const p1Target = scaleFitnessTarget(myBaseline);
      const p2Target = scaleFitnessTarget(theirBaseline);
      setWizAdaptiveTargets({ p1: p1Target, p2: p2Target });
      setWizTarget(Math.max(p1Target, p2Target));
      setTimeout(() => setWizStep(3), 100);
    } else {
      // Partner hasn't set a baseline for this exercise yet — classic picker.
      setWizAdaptiveTargets(null);
      setTimeout(() => setWizStep(2), 100);
    }
  };

  const handleVariantSelect = async (parentExp: ChallengeExperience, variant: ChallengeVariant) => {
    try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); } catch {}
    setBattlePickerExp(null);
    setBattlePickerCat(null);

    if (!isPaired || !partner?.inviteCode || !user?.inviteCode) {
      setWizExperience({ ...parentExp, unit: variant.unit, goals: variant.goals });
      setWizName(`${parentExp.name}: ${variant.name}`);
      setTimeout(() => setWizStep(2), 100);
      return;
    }

    const myBaseline = user.fitnessBaselines?.[variant.id];
    if (!myBaseline) {
      setPendingVariant({ parentExp, variant });
      setShowBaselineModal(true);
      return;
    }
    await proceedWithBaseline(parentExp, variant, myBaseline);
  };

  const handleBaselineSubmit = async (value: number) => {
    if (!pendingVariant || !user?.inviteCode) return;
    const { parentExp, variant } = pendingVariant;
    updateUser({ fitnessBaselines: { ...(user.fitnessBaselines ?? {}), [variant.id]: value } });
    updateUserFitnessBaseline(user.inviteCode, variant.id, value).catch(() => {});
    setShowBaselineModal(false);
    setPendingVariant(null);
    await proceedWithBaseline(parentExp, variant, value);
  };

  const startChallenge = async () => {
    if (!wizName.trim() || !wizExperience || !wizTarget) return;
    const reward     = wizActualReward || await drawChallengeReward();
    const consequence = wizActualConsq  || await drawChallengeConsequence();
    const dueDate = wizDuration
      ? new Date(Date.now() + wizDuration * 86400000).toISOString().split("T")[0]
      : null;
    const challengeTitle = wizName.trim();
    const newId = await addChallenge({
      title:        challengeTitle,
      category:     wizExperience.category,
      mode:         "compete",
      reward,
      consequence,
      revealMode:   "mystery",
      total:        wizTarget,
      verification: "self_confirmed" as const,
      dueDate,
      ...(wizAdaptiveTargets ? { p1Target: wizAdaptiveTargets.p1, p2Target: wizAdaptiveTargets.p2 } : {}),
    });
    recordActivity();
    setShowWizard(false);
    // Solo: challenge goes active immediately, show start animation.
    // Paired: challenge is pending — switch to Pending tab so they can see it was sent.
    if (newId && !isPaired) {
      setTimeout(() => setShowStartAnimation(true), 300);
    }
    if (newId && isPaired) {
      setTimeout(() => setTab("pending"), 200);
    }
    if (newId && isPaired && partner?.inviteCode) {
      const msgs = [`Think you can beat them? 💪`, `Do you accept the challenge? ⚔️`, `The gauntlet has been thrown! 🔥`];
      sendConnectionPush(
        partner.inviteCode,
        `⚔️ ${myName} challenged you!`,
        `"${challengeTitle}" — ${msgs[Math.floor(Math.random() * msgs.length)]}`,
        { type: "challenge_invite", challengeId: newId },
      ).catch(() => {});
    }
  };

  // Verse Duel bypasses the entire generic wizard (goal/duration/reward steps) —
  // selecting it immediately creates the challenge with a fixed verse and drops
  // straight into "Today's Verse". Reward/consequence still get sensible
  // defaults so the rest of the app (mystery banner, detail screen) stays
  // consistent, but the devotional/XP payoff — not those — is the real reward.
  const startVerseDuel = async (difficulty: TriviaDifficulty) => {
    const verse = pickRandomVerse(difficulty);
    const title = "Verse Duel";
    const [reward, consequence] = await Promise.all([drawChallengeReward(), drawChallengeConsequence()]);
    const newId = await addChallenge({
      title,
      category:        "Custom",
      mode:            "compete",
      reward,
      consequence,
      revealMode:      "mystery",
      total:           1,
      verification:    "self_confirmed" as const,
      dueDate:         null,
      gameType:        "verse" as const,
      verseId:         verse.id,
      verseDifficulty: difficulty,
    });
    recordActivity();
    setShowWizard(false);
    if (newId && isPaired) {
      setTimeout(() => setTab("pending"), 200);
      if (partner?.inviteCode) {
        sendConnectionPush(
          partner.inviteCode,
          `📖 ${myName} started a Verse Duel!`,
          `Memorize ${verse.reference} together — accept to begin`,
          { type: "challenge_invite", challengeId: newId },
        ).catch(() => {});
      }
    }
    // Open the Verse Duel screen for the creator. When paired it opens on the
    // "Challenge Sent" waiting phase (verse hidden, no memorize button) until the
    // partner accepts; solo play has no acceptance gate, so it's active at once.
    if (newId) {
      setVerseChallengeId(newId);
      setVerseAutoStart(false);
      setTimeout(() => setShowVerseGame(true), 350);
    }
  };

  // Bible Trivia bypasses the entire generic wizard too — always exactly 10
  // questions, 1 point each, highest score wins. Difficulty is the only choice.
  const startTrivia = async (difficulty: TriviaDifficulty) => {
    const title = "Bible Trivia";
    const [reward, consequence] = await Promise.all([drawChallengeReward(), drawChallengeConsequence()]);
    const newId = await addChallenge({
      title,
      category:          "Custom",
      mode:              "compete",
      reward,
      consequence,
      revealMode:        "mystery",
      total:             10,
      verification:      "self_confirmed" as const,
      dueDate:           null,
      gameType:          "trivia" as const,
      triviaDifficulty:  difficulty,
      triviaQuestionIds: pickTriviaQuestions(difficulty, 10).map(q => q.id),
    });
    recordActivity();
    setShowWizard(false);
    if (newId && isPaired) {
      setTimeout(() => setTab("pending"), 200);
      if (partner?.inviteCode) {
        sendConnectionPush(
          partner.inviteCode,
          `🧠 ${myName} started a Bible Trivia duel!`,
          `10 questions, ${difficulty} difficulty — accept to begin`,
          { type: "challenge_invite", challengeId: newId },
        ).catch(() => {});
      }
    }
    // Immediately launch the game for the creator — no waiting on the list.
    if (newId) {
      setTriviaChallengeId(newId);
      setTriviaAutoStart(true);
      setTimeout(() => setShowTriviaGame(true), 350);
    }
  };

  // Chore Challenge: the couple picks chores from the shared Household Chore
  // Library in ChoreRelaySetup; here we draw the wager, then hand off to
  // WorkloadContext.startChoreChallenge, which atomically creates the challenge
  // AND one active Shared Workload task per assigned chore (split/balanced by
  // time). It goes active immediately — no accept gate — so the assigned tasks
  // appear on both partners' devices right away.
  const startChoreRace = async (templateIds: string[]) => {
    const templates = templateIds
      .map(id => choreTemplates.find(t => t.id === id))
      .filter((t): t is NonNullable<typeof t> => !!t);
    if (templates.length === 0) return;
    const title = "Chore Blitz";
    const [reward, consequence] = await Promise.all([drawChallengeReward(), drawChallengeConsequence()]);
    const newId = await startChoreChallenge({ templates, title, reward, consequence });
    recordActivity();
    setShowChoreRelaySetup(false);
    setShowWizard(false);
    if (newId && isPaired) {
      // Active immediately (not pending) — surface it in the active list.
      setTimeout(() => setTab("active"), 200);
      if (partner?.inviteCode) {
        sendConnectionPush(
          partner.inviteCode,
          `🧹 ${myName} started a Chore Blitz!`,
          `Your chores are assigned — beat the clock together!`,
          { type: "challenge_invite", challengeId: newId },
        ).catch(() => {});
      }
    }
    // Immediately launch the game for the creator — no waiting on the list.
    if (newId) {
      setChoreChallengeId(newId);
      setChoreAutoStart(true);
      setTimeout(() => setShowChoreGame(true), 350);
    }
  };

  const handleWizContinue = () => {
    switch (wizStep) {
      case 1: if (wizExperience) setWizStep(2); break;
      case 2: {
        const target = wizGoalIndex >= 0 && wizExperience
          ? wizExperience.goals[wizGoalIndex]?.value
          : parseInt(wizCustomTarget);
        if (target && target > 0) {
          setWizTarget(target);
          if (!wizName.trim() && !wizExperience?.isCustom) setWizName(wizExperience?.name ?? "");
          setWizStep(3);
        }
        break;
      }
      case 3:
        setWizStep(4);
        break;
      case 4:
        startChallenge();
        break;
    }
  };

  const wizContinueLabel = wizStep === 4
    ? (isPaired ? "⚔️  Send Challenge!" : "🏆  Start Challenge!")
    : "Continue  →";

  // ── Edit helpers ──────────────────────────────────────────────────────────────

  const openEdit = (c: Challenge) => {
    setMenuChallengeId(null);
    setFormTitle(c.title); setFormReward(c.reward); setFormConsequence(c.consequence);
    setFormDueDate(c.dueDate ?? null); setFormScheduledDates(c.dueDate ? [c.dueDate] : []);
    setFormTotal(String(c.total));
    setCustomReward(!EDIT_REWARD_OPTIONS.includes(c.reward));
    setCustomConsequence(!EDIT_CONSQ_OPTIONS.includes(c.consequence));
    setEditingChallenge(c); setShowEditModal(true);
  };

  const saveEdit = async () => {
    if (!editingChallenge || !formTitle.trim()) return;
    await updateChallenge(editingChallenge.id, {
      title:        formTitle.trim(),
      category:     editingChallenge.category,
      reward:       formReward.trim()      || "🏆 Winner's choice",
      consequence:  formConsequence.trim() || "🫡 Loser's consequence",
      dueDate:      formDueDate,
      recurring:    "none",
      total:        Math.max(1, parseInt(formTotal) || 10),
      verification: "self_confirmed" as const,
    });
    setShowEditModal(false); setEditingChallenge(null);
  };

  const handleLogSave = async () => {
    if (!logChallengeId) return;
    await addProgress(logChallengeId, logPlayer, logAmount);
    recordActivity();
    setLogChallengeId(null);
  };

  const handleDeclareWinner = (c: Challenge) => {
    // p1 = challenge creator, p2 = the joiner. Map display names to correct roles.
    const iAmP1 = c.createdBy === user?.inviteCode;
    Alert.alert("Declare Winner", "Who won this challenge?", [
      { text: myName,        onPress: () => { completeChallenge(c.id, iAmP1 ? "p1" : "p2"); recordActivity(); } },
      { text: partnerName,   onPress: () => { completeChallenge(c.id, iAmP1 ? "p2" : "p1"); recordActivity(); } },
      { text: "It's a Tie!", onPress: () => { completeChallenge(c.id, "tie"); recordActivity(); } },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  // ── Compete celebration detection (local transition — the instant path) ────────
  // Opens the wheel on the device that WATCHED a challenge move active→completed.
  // Fast/immediate, but device-local — the shared-state effect below is what
  // makes the loser reliable when this transition is missed.
  useEffect(() => {
    const currentIds = new Set(activeChallenges.map(c => c.id));
    if (prevActiveIdsRef.current !== null) {
      for (const completed of completedChallenges) {
        if (prevActiveIdsRef.current.has(completed.id) && completed.mode !== "grow_together") {
          wheelHandledRef.current.add(completed.id); // claim synchronously so the shared-state effect doesn't double-open
          // Close any open modals so their native layers don't block the celebration overlay
          setShowDetail(false);
          setLogChallengeId(null);
          setCelebrationChallengeId(completed.id);
          // Small delay lets any dismissing modal native layers clear before we push a new one
          setTimeout(() => setShowCelebration(true), 350);
          break;
        }
      }
    }
    prevActiveIdsRef.current = currentIds;
  }, [activeChallenges, completedChallenges]);

  // ── Shared-state wheel auto-open (ROOT-CAUSE FIX for the loser) ─────────────────
  // Reacts to the SHARED Firestore state, not a local transition: any completed
  // competitive challenge with a real winner whose wheel isn't finalized yet
  // (wheelPending) opens the wheel — for winner AND loser — even on a fresh
  // launch, after backgrounding, or when the challenge completed on another tab
  // (e.g. a Chore Challenge finished on the Workload tab). This is what the loser
  // was missing. Idempotent: guarded by showCelebration, skips wheels already
  // handled this session (wheelHandledRef), and never fires once the wheel is
  // complete — so it can't loop on snapshot refreshes or reopen a finished wheel.
  useEffect(() => {
    if (showCelebration) return;
    // Pick the MOST-RECENTLY-completed pending wheel not yet handled this session,
    // so a freshly finished challenge wins over any older unresolved backlog.
    let target: Challenge | null = null;
    for (const c of completedChallenges) {
      if (wheelHandledRef.current.has(c.id)) continue;
      if (!wheelRoleState(c, myCode).wheelPending) continue;
      if (!target || (c.completedAt ?? "") > (target.completedAt ?? "")) target = c;
    }
    if (!target) return;
    wheelHandledRef.current.add(target.id);
    setShowDetail(false);
    setLogChallengeId(null);
    setCelebrationChallengeId(target.id);
    setShowCelebration(true);
  }, [completedChallenges, showCelebration, myCode]);

  // Delay unmounting CelebrationFlow until the native Modal slide-out animation
  // has fully completed. Clearing celebrationChallengeId synchronously after
  // setShowCelebration(false) unmounts the component before the native layer
  // dismisses, leaving an invisible touch-blocking overlay.
  useEffect(() => {
    if (!showCelebration && celebrationChallengeId !== null) {
      const t = setTimeout(() => setCelebrationChallengeId(null), 600);
      return () => clearTimeout(t);
    }
  }, [showCelebration]);

  // Detect when a pending challenge becomes active (partner accepted).
  // Fires on both devices simultaneously via Firestore real-time sync —
  // both partners see the "Challenge Accepted!" animation automatically.
  useEffect(() => {
    const currentPendingIds = new Set(pendingChallenges.map(c => c.id));
    if (prevPendingIdsRef.current !== null) {
      for (const active of activeChallenges) {
        // Verse Duel handles its own waiting + countdown inside its own screen,
        // so it must NOT also trigger the shared confirmation-countdown modal
        // (that would stack a second countdown over the Verse Duel screen).
        if (active.gameType === "verse") continue;
        if (prevPendingIdsRef.current.has(active.id)) {
          setConfirmChallengeId(active.id);
          setShowConfirmation(true);
          break;
        }
      }
    }
    prevPendingIdsRef.current = currentPendingIds;
  }, [pendingChallenges, activeChallenges]);

  // Backward compat: challenges that are still in "accepted_confirmation" from
  // before the flow change still need the confirmation screen on app recovery.
  useEffect(() => {
    if (confirmingChallenges.length > 0 && !showConfirmation && confirmChallengeId === null) {
      setConfirmChallengeId(confirmingChallenges[0].id);
      setShowConfirmation(true);
    }
  }, [confirmingChallenges]);

  // Safe unmount for invitation modal — same pattern as celebration flow
  useEffect(() => {
    if (!showInvitation && invitationChallengeId !== null) {
      setInvitationChallengeId(null);
    }
  }, [showInvitation]);

  // Safe unmount for confirmation screen
  useEffect(() => {
    if (!showConfirmation && confirmChallengeId !== null) {
      setConfirmChallengeId(null);
    }
  }, [showConfirmation]);



  // ── Debug: log all overlay states whenever any of them change ────────────────
  useEffect(() => {
    console.log("[Challenges] overlay state:", {
      showCelebration,
      celebrationChallengeId,
      showConfirmation,
      confirmChallengeId,
      showInvitation,
      invitationChallengeId,
      tab,
    });
  }, [showCelebration, celebrationChallengeId,
      showConfirmation, confirmChallengeId, showInvitation, invitationChallengeId, tab]);

  const handleRematch = async (c: Challenge) => {
    await addChallenge({
      title:        c.title,
      category:     c.category,
      reward:       c.reward,
      consequence:  c.consequence,
      revealMode:   c.revealMode ?? "mystery",
      total:        c.total,
      verification: "self_confirmed",
    });
    recordActivity();
    // When paired, rematch goes pending (needs partner acceptance again)
    setTab(isPaired ? "pending" : "active");
  };

  // ── Centralized modal cleanup ─────────────────────────────────────────────────
  // Call this to guarantee every overlay/modal state is cleared and the user
  // lands on a working Active tab. Use whenever closing any challenge modal.
  const closeChallengeModal = () => {
    setShowCelebration(false);
    setCelebrationChallengeId(null);
    setShowConfirmation(false);
    setConfirmChallengeId(null);
    setShowInvitation(false);
    setInvitationChallengeId(null);
    setShowDetail(false);
    setLogChallengeId(null);
    setMenuChallengeId(null);
    setTab("active");
    console.log("[Challenges] closeChallengeModal — all overlay state cleared, tab → active");
  };

  const closeCelebrationFlow = (winnersChoice?: string) => {
    if (winnersChoice && celebrationChallenge) {
      recordWinnersChoice(celebrationChallenge.id, winnersChoice).catch(() => {});
    }
    setShowCelebration(false);
    // celebrationChallengeId is cleared by the useEffect above after Modal dismisses
  };

  // Failsafe: the loser's "View Wheel" button. Always opens the SHARED wheel for
  // this challenge (bypasses the auto-open session guard, but marks the id handled
  // so auto-open doesn't also fire). OutcomeFlow then resumes from the shared
  // celebrationPhase — the waiting screen if the winner hasn't spun, or the stored
  // result immediately if it's already finished. Never creates a new wheel session.
  const openWheelManually = (id: string) => {
    const exists = [...activeChallenges, ...completedChallenges].some(c => c.id === id);
    if (!exists) {
      Alert.alert("Couldn't open the wheel", "We couldn't open the wheel. Please try again.");
      return;
    }
    wheelHandledRef.current.add(id);
    setShowDetail(false);
    setLogChallengeId(null);
    setCelebrationChallengeId(id);
    setShowCelebration(true);
  };

  const handleAcceptInvitation = async (challengeId: string) => {
    const c = pendingChallenges.find(x => x.id === challengeId);
    await acceptChallenge(challengeId);
    setShowInvitation(false);

    // Verse Duel runs its own synchronized countdown INSIDE its screen (not the
    // shared confirmation modal), so drop the acceptor straight into it — the
    // shared challengeStartsAt keeps their countdown in lockstep with the creator.
    if (c?.gameType === "verse") {
      setVerseAutoStart(false);
      setVerseChallengeId(challengeId);
      setTimeout(() => setShowVerseGame(true), 300);
    }

    // Always switch to Active immediately — never leave user on an empty Pending screen
    setTab("active");
    const isGT = c?.mode === "grow_together";
    showAcceptToast(
      isGT
        ? "Journey accepted. Let's grow together. ❤️"
        : "Challenge accepted. Let the competition begin. ⚔️",
      isGT,
    );
    // Highlight the card after a short delay so the tab switch and render complete
    setTimeout(() => glowChallenge(challengeId), 350);

    if (c && c.createdBy !== user?.inviteCode) {
      sendConnectionPush(
        c.createdBy,
        `✅ ${myName} accepted your challenge!`,
        `"${c.title}" is officially on! 🔥`,
        { type: "challenge_accepted", challengeId },
      ).catch(() => {});
    }
  };

  const handleDeclineInvitation = async (challengeId: string) => {
    await declineChallenge(challengeId);
    setShowInvitation(false);
    // Stay on Pending only if another challenge is still waiting
    const remaining = pendingChallenges.filter(c => c.id !== challengeId);
    if (remaining.length === 0) {
      setTab(activeChallenges.length > 0 ? "active" : "history");
    }
  };

  const logChallenge = activeChallenges.find(c => c.id === logChallengeId);

  // ── Wizard computed values ────────────────────────────────────────────────────
  const totalWizSteps = 4;
  const progressPct   = Math.round((wizStep / totalWizSteps) * 100);
  const activeExperiences = COMPETE_EXPERIENCES.filter(e => e.showInBeta);
  const SECTION_ORDER: ExperienceSection[] = ["Faith", "Fitness", "Home", "Custom"];
  const experienceSections = SECTION_ORDER
    .map(section => ({ section, items: activeExperiences.filter(e => e.section === section) }))
    .filter(g => g.items.length > 0);
  const wizGradient: [string, string] = wizExperience?.gradient ?? [colors.primary, colors.accent];

  const handleWizBack = () => {
    if (wizStep === 1) {
      if (battlePickerCat) { setBattlePickerCat(null); }        // challenge list → category list
      else if (battlePickerExp) { setBattlePickerExp(null); }   // category list → experience picker
      else if (showVerseDifficulty) { setShowVerseDifficulty(false); }
      else if (showTriviaDifficulty) { setShowTriviaDifficulty(false); }
      else { setShowWizard(false); }
    }
    else { setWizStep(s => Math.max(1, s - 1)); }
  };

  return (
    <>
      {/* ── Main List ── */}
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + NAV_CLEARANCE }}
      >
        <View style={[S.header, { paddingTop: insets.top + 16 }]}>
          <View style={{ flex: 1 }}>
            <Text style={[S.title, { color: colors.foreground }]}>Challenges</Text>
            <Text style={[S.subtitle, { color: colors.mutedForeground }]}>
              {activeChallenges.length > 0
                ? `${activeChallenges.length} active${pendingChallenges.length > 0 ? ` · ${pendingChallenges.length} pending` : ""}`
                : isPaired ? "Challenge your partner!" : "Set a goal and crush it"}
            </Text>
          </View>
          <Pressable style={[S.addBtn, { backgroundColor: colors.primary + "18", borderColor: colors.primary + "40" }]} onPress={openWizard}>
            <Ionicons name="add" size={22} color={colors.primary} />
          </Pressable>
        </View>

        <View style={[S.tabRow, { borderBottomColor: colors.border + "50" }]}>
          {([
            { key: "pending", label: "Pending", count: isPaired ? pendingChallenges.length : 0 },
            { key: "active",  label: "Active",  count: activeChallenges.length },
            { key: "history", label: "History", count: 0 },
          ] as { key: "pending" | "active" | "history"; label: string; count: number }[]).map(t => (
            <Pressable key={t.key} onPress={() => setTab(t.key)} style={S.tabBtn}>
              <Text style={[S.tabBtnText, { color: tab === t.key ? colors.primary : colors.mutedForeground }]}>
                {t.label}{t.count > 0 ? ` (${t.count})` : ""}
              </Text>
              {tab === t.key && <View style={[S.tabIndicator, { backgroundColor: colors.primary }]} />}
            </Pressable>
          ))}
        </View>

        <View style={S.content}>

          {/* ── Pending Tab ──────────────────────────────────────────────────── */}
          {tab === "pending" && (
            <View style={{ gap: 14 }}>
              {!isPaired ? (
                <View style={{ alignItems: "center", paddingVertical: 48, gap: 10 }}>
                  <Text style={{ fontSize: 44 }}>⚔️</Text>
                  <Text style={{ fontSize: 16, fontWeight: "700", color: colors.mutedForeground, textAlign: "center" }}>
                    Pair with a partner to send challenges
                  </Text>
                </View>
              ) : pendingChallenges.length === 0 ? (
                <View style={{ alignItems: "center", paddingVertical: 48, gap: 10 }}>
                  <Text style={{ fontSize: 44 }}>✅</Text>
                  <Text style={{ fontSize: 16, fontWeight: "700", color: colors.mutedForeground, textAlign: "center" }}>
                    No pending challenges
                  </Text>
                  <Text style={{ fontSize: 13, color: colors.mutedForeground, textAlign: "center", lineHeight: 19 }}>
                    When you or {partnerName} sends a challenge,{"\n"}it will appear here waiting for acceptance.
                  </Text>
                </View>
              ) : (
                pendingChallenges.map(c => {
                  const iSent     = c.createdBy === user?.inviteCode;
                  const isGTCard  = c.mode === "grow_together";
                  // Show expiration as 7 days from creation
                  const expiresMs = new Date(c.createdAt).getTime() + 7 * 86400000;
                  const expiresIn = Math.max(0, Math.ceil((expiresMs - Date.now()) / 86400000));
                  const expiryText = expiresIn === 0 ? "Expires today" : `Expires in ${expiresIn} day${expiresIn !== 1 ? "s" : ""}`;

                  if (iSent) {
                    // ── Sent: waiting for partner ──────────────────────────────
                    return (
                      <View key={c.id} style={[S.pendingCard, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
                        <LinearGradient colors={colors.cardGradient} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                          <Text style={{ fontSize: 13 }}>⏳</Text>
                          <Text style={{ fontSize: 12, fontWeight: "800", color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 0.6 }}>
                            Waiting for {partnerName}
                          </Text>
                        </View>
                        <Text style={{ fontSize: 18, fontWeight: "800", color: colors.foreground, letterSpacing: -0.3 }} numberOfLines={2}>
                          {c.title}
                        </Text>
                        <Text style={{ fontSize: 12, color: colors.mutedForeground }}>
                          {isGTCard ? "Journey invitation sent" : `First to ${c.total} wins · ${expiryText}`}
                        </Text>
                        <Pressable
                          style={{ alignSelf: "flex-start", paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12, borderWidth: 1, borderColor: "#EF444430", backgroundColor: "#EF44440A" }}
                          onPress={() => cancelChallenge(c.id)}
                        >
                          <Text style={{ fontSize: 13, fontWeight: "700", color: "#EF4444" }}>Cancel Challenge</Text>
                        </Pressable>
                      </View>
                    );
                  }

                  // ── Received: accept or decline ────────────────────────────
                  const fromName = isGTCard
                    ? `${partnerName} invited you on a journey!`
                    : `🔥 ${partnerName} challenged you!`;
                  return (
                    <View key={c.id} style={[S.pendingCard, { backgroundColor: colors.card, borderColor: "#F0427A40" }]}>
                      <LinearGradient colors={colors.cardGradient} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
                      <Text style={{ fontSize: 13, fontWeight: "800", color: colors.primary }}>{fromName}</Text>
                      <Text style={{ fontSize: 20, fontWeight: "900", color: colors.foreground, letterSpacing: -0.4 }} numberOfLines={2}>
                        {c.title}
                      </Text>
                      <Text style={{ fontSize: 12, color: colors.mutedForeground }}>
                        {isGTCard ? `Goal: ${c.total} together` : `Goal: first to ${c.total} wins`}
                      </Text>
                      <Text style={{ fontSize: 11, color: colors.mutedForeground }}>{expiryText}</Text>
                      <View style={{ flexDirection: "row", gap: 10 }}>
                        <Pressable
                          style={{ flex: 1, borderRadius: 14, overflow: "hidden" }}
                          onPress={() => { setInvitationChallengeId(c.id); setShowInvitation(true); }}
                        >
                          <LinearGradient colors={["#F0427A", "#8B5CF6"]} style={{ paddingVertical: 14, alignItems: "center" }} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                            <Text style={{ fontSize: 15, fontWeight: "800", color: "#fff" }}>{isGTCard ? "❤️  Accept" : "⚔️  Accept Challenge"}</Text>
                          </LinearGradient>
                        </Pressable>
                        <Pressable
                          style={{ paddingHorizontal: 18, paddingVertical: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.border + "60", backgroundColor: colors.background, alignItems: "center", justifyContent: "center" }}
                          onPress={() => handleDeclineInvitation(c.id)}
                        >
                          <Text style={{ fontSize: 14, fontWeight: "700", color: colors.mutedForeground }}>Decline</Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          )}

          {tab === "active" && (
            <View style={{ gap: 14 }}>
              {/* ── Hero: no active challenges ────────────────────────────────── */}
              {activeChallenges.length === 0 && (
                <View style={[S.heroCard, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
                  <Ionicons name="flag-outline" size={44} color={colors.mutedForeground} />
                  <View style={{ gap: 6, alignItems: "center" }}>
                    <Text style={[S.heroTitle, { color: colors.foreground }]}>
                      Ready for your next{"\n"}challenge?
                    </Text>
                    <Text style={[S.heroSub, { color: colors.mutedForeground }]}>
                      Friendly competition, real rewards.
                    </Text>
                  </View>
                  <Pressable style={{ width: "100%", borderRadius: 16, overflow: "hidden" }} onPress={openWizard}>
                    <LinearGradient
                      colors={isPaired ? ["#F0427A", "#8B5CF6"] : [colors.primary, colors.accent]}
                      style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 17 }}
                      start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                    >
                      <Text style={{ fontSize: 16, fontWeight: "800", color: "#fff" }}>
                        {isPaired ? "Challenge Your Partner" : "Challenge Yourself"}
                      </Text>
                    </LinearGradient>
                  </Pressable>
                </View>
              )}

              {/* ── Active challenges ─────────────────────────────────────────── */}
              {activeChallenges.length > 0 && (
                <View style={{ gap: 12 }}>
                  {activeChallenges.map(c => {
                    const iAmP1    = c.createdBy === user?.inviteCode;
                    const isNew    = c.id === highlightedId;
                    const glowColor = colors.primary;
                    const cardContent = (
                      <ArenaCard c={c} myName={myName} partnerName={partnerName}
                        myPhoto={user?.profilePicture} partnerPhoto={partner?.profilePicture}
                        isP1={iAmP1} myCode={myCode} colors={colors} S={S}
                        onLog={() => {
                          if (c.gameType === "trivia") { setTriviaAutoStart(false); setTriviaChallengeId(c.id); setShowTriviaGame(true); }
                          else if (c.gameType === "verse") { setVerseAutoStart(false); setVerseChallengeId(c.id); setShowVerseGame(true); }
                          else if (c.gameType === "chore") { setChoreAutoStart(false); setChoreChallengeId(c.id); setShowChoreGame(true); }
                          else { setLogPlayer(iAmP1 ? "p1" : "p2"); setLogAmount(1); setLogChallengeId(c.id); }
                        }}
                        onMenu={() => setMenuChallengeId(c.id)}
                        onDeclareWinner={() => handleDeclareWinner(c)}
                        onPress={() => { setDetailChallenge(c); setShowDetail(true); }}
                      />
                    );
                    return isNew ? (
                      <Animated.View key={c.id} style={{
                        borderRadius: 20,
                        shadowColor: glowColor,
                        shadowOpacity: highlightAnim as any,
                        shadowRadius: highlightAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 24] }) as any,
                        shadowOffset: { width: 0, height: 0 },
                        elevation: 10,
                      }}>
                        {cardContent}
                      </Animated.View>
                    ) : (
                      <View key={c.id}>{cardContent}</View>
                    );
                  })}
                  <Pressable style={[S.newChallengeRow, { backgroundColor: colors.card, borderColor: colors.border + "50" }]} onPress={openWizard}>
                    <Text style={{ fontSize: 16 }}>{isPaired ? "⚔️" : "🎯"}</Text>
                    <Text style={[S.newChallengeText, { color: colors.primary }]}>{isPaired ? `Challenge ${partnerName} Again` : "New Challenge"}</Text>
                  </Pressable>
                </View>
              )}


              {/* ── Recent Results ───────────────────────────────────────────── */}
              {completedChallenges.length > 0 && (
                <View style={{ gap: 10 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 2 }}>
                    <Text style={{ fontSize: 11, fontWeight: "800", color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 0.8 }}>
                      Recent Results
                    </Text>
                    <Pressable onPress={() => setTab("history")} hitSlop={10}>
                      <Text style={{ fontSize: 13, fontWeight: "700", color: colors.primary }}>View History →</Text>
                    </Pressable>
                  </View>
                  {completedChallenges.slice(0, 3).map(c => {
                    const iAmCreatorRC = c.createdBy === user?.inviteCode;
                    const rcWinner = !c.winner ? null
                      : c.winner === "tie" ? "Both"
                      : c.winnerId ? (c.winnerId === user?.inviteCode ? myName : partnerName)
                      : c.winner === "p1" ? (iAmCreatorRC ? myName : partnerName)
                      :                     (iAmCreatorRC ? partnerName : myName);
                    const rcTie = c.winner === "tie";
                    // Failsafe: while the shared wheel for this challenge hasn't been
                    // finalized, offer a reliable manual way into it (primarily for the
                    // loser, if their auto-open was missed; also lets the winner reopen).
                    const wheel = wheelRoleState(c, myCode);
                    return (
                      <View key={c.id} style={{ gap: 8 }}>
                        <View style={[S.recentResultRow, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
                          <Text style={{ fontSize: 24, minWidth: 34, textAlign: "center" }}>{rcTie ? "❤️" : "🥇"}</Text>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 14, fontWeight: "700", color: colors.foreground }} numberOfLines={1}>{c.title}</Text>
                            <Text style={{ fontSize: 12, color: colors.mutedForeground }}>
                              {rcWinner ? `${rcWinner} ${rcTie ? "tied" : "won"}` : "Completed"}
                            </Text>
                          </View>
                          {!rcTie && rcWinner && (
                            <View style={[S.recentWinnerBadge, { backgroundColor: "#F59E0B14", borderColor: "#F59E0B30" }]}>
                              <Text style={{ fontSize: 11, fontWeight: "800", color: "#F59E0B" }}>{rcWinner}</Text>
                            </View>
                          )}
                        </View>
                        {wheel.wheelPending && (wheel.isLoser || wheel.isWinner) && (
                          <Pressable
                            onPress={() => openWheelManually(c.id)}
                            style={({ pressed }) => [S.viewWheelBtn, { borderColor: colors.primary, opacity: pressed ? 0.7 : 1 }]}
                            accessibilityRole="button"
                            accessibilityLabel={`View Wheel for ${c.title}`}
                          >
                            <Ionicons name="disc-outline" size={15} color={colors.primary} />
                            <Text style={{ fontSize: 13, fontWeight: "800", color: colors.primary }}>View Wheel</Text>
                          </Pressable>
                        )}
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          )}

          {tab === "history" && (() => {
            // Challenges is compete-only now — Grow Together history lives in
            // the Grow Together tab instead.
            const sortFn = (a: Challenge, b: Challenge) => {
              if (historySort === "oldest") return new Date(a.completedAt ?? a.createdAt).getTime() - new Date(b.completedAt ?? b.createdAt).getTime();
              if (historySort === "type")   return a.category.localeCompare(b.category);
              return new Date(b.completedAt ?? b.createdAt).getTime() - new Date(a.completedAt ?? a.createdAt).getTime(); // newest
            };

            const filterCat = (cat: string | null, challengeCategory: string) => {
              if (!cat || cat === "All") return true;
              if (cat === "Bible") return challengeCategory === "Devotionals";
              return challengeCategory === cat;
            };

            const COMPETE_FILTERS = ["All", "Fitness", "Bible", "Custom", "Chores"];
            const filteredCompete = completedChallenges.filter(c => filterCat(competeFilter, c.category)).sort(sortFn);

            return (
              <View style={{ gap: 0 }}>
                {/* ── Sort + Filter row ─────────────────────────────────────── */}
                {completedChallenges.length > 1 && (
                  <View style={{ gap: 8, marginBottom: 14 }}>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingRight: 4 }}>
                      {(["newest", "oldest", "type"] as const).map(s => (
                        <Pressable
                          key={s}
                          onPress={() => setHistorySort(s)}
                          style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, borderWidth: 1,
                            borderColor: historySort === s ? colors.primary + "60" : colors.border + "50",
                            backgroundColor: historySort === s ? colors.primary + "12" : colors.background,
                          }}
                        >
                          <Text style={{ fontSize: 12, fontWeight: "700", color: historySort === s ? colors.primary : colors.mutedForeground }}>
                            {s === "newest" ? "Newest" : s === "oldest" ? "Oldest" : "By Type"}
                          </Text>
                        </Pressable>
                      ))}
                    </ScrollView>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingRight: 4 }}>
                      {COMPETE_FILTERS.map(f => {
                        const active = competeFilter === (f === "All" ? null : f);
                        return (
                          <Pressable
                            key={f}
                            onPress={() => setCompeteFilter(f === "All" ? null : f)}
                            style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, borderWidth: 1,
                              borderColor: active ? colors.primary + "60" : colors.border + "40",
                              backgroundColor: active ? colors.primary + "12" : colors.background,
                            }}
                          >
                            <Text style={{ fontSize: 12, fontWeight: "700",
                              color: active ? colors.primary : colors.mutedForeground }}>
                              {f}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  </View>
                )}

                {/* ── Competition list ──────────────────────────────────────── */}
                <View style={{ gap: 12 }}>
                  {filteredCompete.length === 0 ? (
                    <View style={{ alignItems: "center", paddingVertical: 56, gap: 12 }}>
                      <Text style={{ fontSize: 48 }}>🏆</Text>
                      <Text style={{ fontSize: 17, fontWeight: "800", color: colors.foreground, textAlign: "center" }}>
                        {completedChallenges.length === 0 ? "No competitions yet." : "No matches for this filter."}
                      </Text>
                      <Text style={{ fontSize: 13, color: colors.mutedForeground, textAlign: "center", lineHeight: 19 }}>
                        {completedChallenges.length === 0
                          ? `Challenge ${isPaired ? partnerName : "yourself"} and start your rivalry.`
                          : "Try a different filter."}
                      </Text>
                      {completedChallenges.length === 0 && (
                        <Pressable style={{ borderRadius: 14, overflow: "hidden", marginTop: 4 }} onPress={openWizard}>
                          <LinearGradient colors={[colors.primary, colors.accent]} style={{ paddingHorizontal: 24, paddingVertical: 13 }} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                            <Text style={{ fontSize: 14, fontWeight: "800", color: "#fff" }}>Tap to Create</Text>
                          </LinearGradient>
                        </Pressable>
                      )}
                    </View>
                  ) : filteredCompete.map(c => (
                    <CompetitionHistoryCard
                      key={c.id}
                      c={c}
                      myName={myName}
                      partnerName={partnerName}
                      userId={user?.inviteCode ?? ""}
                      colors={colors}
                      onRematch={() => handleRematch(c)}
                    />
                  ))}
                </View>
              </View>
            );
          })()}
        </View>
      </ScrollView>

      {/* ── New Challenge Wizard (Full Screen) ── */}
      <Modal visible={showWizard} animationType="slide" onRequestClose={() => setShowWizard(false)}>
        <View style={[{ flex: 1 }, { backgroundColor: colors.background }]}>

          {/* Header */}
          <View style={[S.wizHeader, { paddingTop: insets.top + 10 }]}>
            <Pressable hitSlop={16} onPress={handleWizBack} style={S.wizHeaderBtn}>
              <Ionicons name="chevron-back" size={24} color={colors.foreground} />
            </Pressable>

            <View style={S.wizProgressWrap}>
              <View style={[S.wizProgressTrack, { backgroundColor: colors.border + "35" }]}>
                <View style={[S.wizProgressFill, {
                  backgroundColor: colors.primary,
                  width: `${progressPct}%` as any,
                }]} />
              </View>
            </View>

            <Text style={[S.wizStepNum, { color: colors.mutedForeground }]}>{wizStep} / {totalWizSteps}</Text>
          </View>

          {/* ── Step content ── */}
          {wizMode !== null && (
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={S.wizScrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* ── Step 1: Experience Picker ── */}
            {wizStep === 1 && (
              <View style={{ marginTop: 8 }}>
                {battlePickerExp ? (
                  battlePickerCat ? (
                    // ── Phase 2: choose a challenge within the selected category ──
                    <View>
                      <Pressable
                        onPress={() => setBattlePickerCat(null)}
                        hitSlop={10}
                        style={{ flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 18 }}
                      >
                        <Ionicons name="chevron-back" size={16} color={colors.mutedForeground} />
                        <Text style={{ fontSize: 13, fontWeight: "700", color: colors.mutedForeground }}>Back</Text>
                      </Pressable>
                      <Text style={[S.wizStepTitle, { color: colors.foreground }]}>{battlePickerCat.detailTitle}</Text>
                      <Text style={[S.wizStepSub, { color: colors.mutedForeground }]}>{battlePickerCat.title}</Text>
                      <View style={{ gap: 10 }}>
                        {battlePickerCat.challenges.map(ch => (
                          <Pressable
                            key={ch.id}
                            onPress={() => handleVariantSelect(battlePickerExp, ch as ChallengeVariant)}
                            style={[S.variantRow, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}
                          >
                            <View style={[S.variantIconTile, { backgroundColor: battlePickerExp.gradient[0] + "16" }]}>
                              <Ionicons name={ch.icon} size={18} color={battlePickerExp.gradient[0]} />
                            </View>
                            <Text style={[S.variantName, { color: colors.foreground }]}>{ch.name}</Text>
                            <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
                          </Pressable>
                        ))}
                      </View>
                      {!!battlePickerCat.footnote && (
                        <Text style={[S.battleFootnote, { color: colors.mutedForeground }]}>{battlePickerCat.footnote}</Text>
                      )}
                    </View>
                  ) : (
                    // ── Phase 1: choose the TYPE of fitness battle (category cards) ──
                    <View>
                      <Pressable
                        onPress={() => setBattlePickerExp(null)}
                        hitSlop={10}
                        style={{ flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 18 }}
                      >
                        <Ionicons name="chevron-back" size={16} color={colors.mutedForeground} />
                        <Text style={{ fontSize: 13, fontWeight: "700", color: colors.mutedForeground }}>Back</Text>
                      </Pressable>
                      <Text style={[S.wizStepTitle, { color: colors.foreground }]}>Choose Your Battle</Text>
                      <Text style={[S.wizStepSub, { color: colors.mutedForeground }]}>{battlePickerExp.name}</Text>
                      <View style={{ gap: 10 }}>
                        {FITNESS_CATEGORIES.map(cat => (
                          <Pressable
                            key={cat.id}
                            onPress={() => setBattlePickerCat(cat)}
                            style={[S.variantRow, { backgroundColor: colors.card, borderColor: colors.border + "40", alignItems: "flex-start" }]}
                          >
                            <View style={[S.variantIconTile, { backgroundColor: battlePickerExp.gradient[0] + "16" }]}>
                              <Ionicons name={cat.icon} size={18} color={battlePickerExp.gradient[0]} />
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text style={[S.battleCatTitle, { color: colors.foreground }]}>{cat.title}</Text>
                              <Text style={[S.battleCatDesc, { color: colors.mutedForeground }]}>{cat.description}</Text>
                            </View>
                            <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} style={{ marginTop: 2 }} />
                          </Pressable>
                        ))}
                      </View>
                    </View>
                  )
                ) : showVerseDifficulty ? (
                  // ── Verse Duel's only question: difficulty picks which verse both partners get ──
                  <View>
                    <Pressable
                      onPress={() => setShowVerseDifficulty(false)}
                      hitSlop={10}
                      style={{ flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 18 }}
                    >
                      <Ionicons name="chevron-back" size={16} color={colors.mutedForeground} />
                      <Text style={{ fontSize: 13, fontWeight: "700", color: colors.mutedForeground }}>Back</Text>
                    </Pressable>
                    <Text style={[S.wizStepTitle, { color: colors.foreground }]}>Choose Difficulty</Text>
                    <Text style={[S.wizStepSub, { color: colors.mutedForeground }]}>Both of you get the exact same verse</Text>
                    <View style={{ gap: 10 }}>
                      {(["easy", "medium", "hard"] as TriviaDifficulty[]).map(d => (
                        <Pressable
                          key={d}
                          onPress={() => { setShowVerseDifficulty(false); startVerseDuel(d); }}
                          style={[S.variantRow, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}
                        >
                          <View style={[S.variantIconTile, { backgroundColor: colors.primary + "16" }]}>
                            <Ionicons name="book-outline" size={18} color={colors.primary} />
                          </View>
                          <Text style={[S.variantName, { color: colors.foreground, textTransform: "capitalize" }]}>{d}</Text>
                          <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ) : showTriviaDifficulty ? (
                  // ── Bible Trivia's only question: difficulty picks the question pool ──
                  <View>
                    <Pressable
                      onPress={() => setShowTriviaDifficulty(false)}
                      hitSlop={10}
                      style={{ flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 18 }}
                    >
                      <Ionicons name="chevron-back" size={16} color={colors.mutedForeground} />
                      <Text style={{ fontSize: 13, fontWeight: "700", color: colors.mutedForeground }}>Back</Text>
                    </Pressable>
                    <Text style={[S.wizStepTitle, { color: colors.foreground }]}>Choose Difficulty</Text>
                    <Text style={[S.wizStepSub, { color: colors.mutedForeground }]}>10 questions · 1 point each · highest score wins</Text>
                    <View style={{ gap: 10 }}>
                      {(["easy", "medium", "hard"] as TriviaDifficulty[]).map(d => (
                        <Pressable
                          key={d}
                          onPress={() => { setShowTriviaDifficulty(false); startTrivia(d); }}
                          style={[S.variantRow, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}
                        >
                          <View style={[S.variantIconTile, { backgroundColor: colors.primary + "16" }]}>
                            <Ionicons name="help-circle-outline" size={18} color={colors.primary} />
                          </View>
                          <Text style={[S.variantName, { color: colors.foreground, textTransform: "capitalize" }]}>{d}</Text>
                          <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ) : (
                  <View>
                    <Text style={[S.wizStepTitle, { color: colors.foreground }]}>Pick Your Battle</Text>
                    <Text style={[S.wizStepSub, { color: colors.mutedForeground, marginBottom: 4 }]}>Six experiences. Every one worth playing.</Text>

                    {experienceSections.map((group, i) => (
                      <View key={group.section}>
                        <ExperienceSectionHeader label={group.section.toUpperCase()} colors={colors} first={i === 0} />
                        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                          {group.items.map(exp => (
                            <ExperienceCard
                              key={exp.id}
                              exp={exp}
                              width={(SW - 32 - 10) / 2 - 16}
                              colors={colors}
                              S={S}
                              onPress={() => {
                                if (exp.id === "verse") {
                                  setShowVerseDifficulty(true);
                                  return;
                                }
                                if (exp.id === "trivia") {
                                  setShowTriviaDifficulty(true);
                                  return;
                                }
                                if (exp.id === "steps") {
                                  // Step Showdown has its own setup + acceptance
                                  // flow (Health-connected). Close the wizard,
                                  // then open the dedicated route.
                                  setShowWizard(false);
                                  setTimeout(() => router.push("/step-showdown" as any), 350);
                                  return;
                                }
                                if (exp.id === "chores") {
                                  // Record the selection like every other battle, then close
                                  // the wizard BEFORE opening ChoreRelaySetup — two <Modal>s
                                  // open at once (this wizard + the setup sheet) is what made
                                  // the card feel dead: React Native can't reliably layer
                                  // nested Modals, so the setup sheet was opening invisibly
                                  // behind the still-open wizard. Trivia/Verse never hit this
                                  // because their next step renders inline inside this same
                                  // modal instead of as a second one.
                                  setWizExperience(exp);
                                  setWizName(exp.name);
                                  setShowWizard(false);
                                  setTimeout(() => setShowChoreRelaySetup(true), 350);
                                  return;
                                }
                                if (exp.variants?.length) {
                                  setBattlePickerCat(null);   // always start at the category picker
                                  setBattlePickerExp(exp);
                                  return;
                                }
                                setWizExperience(exp);
                                setWizName(exp.isCustom ? "" : exp.name);
                                setTimeout(() => setWizStep(2), 100);
                              }}
                            />
                          ))}
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}

            {/* ── Step 2: Goal Selection ── */}
            {wizStep === 2 && wizExperience && (
              <View style={{ gap: 12, marginTop: 8 }}>
                <Text style={[S.wizStepTitle, { color: colors.foreground }]}>{"What's the goal?"}</Text>

                {wizExperience.isCustom && (
                  <TextInput
                    style={[S.wizNameInput, { backgroundColor: colors.card, borderColor: colors.primary + "60", color: colors.foreground }]}
                    value={wizName}
                    onChangeText={setWizName}
                    placeholder="Name your challenge…"
                    placeholderTextColor={colors.mutedForeground}
                    autoFocus
                    returnKeyType="done"
                  />
                )}

                {wizExperience.goals.map((goal, i) => (
                  <Pressable
                    key={i}
                    onPress={() => {
                      setWizGoalIndex(i);
                      setWizTarget(goal.value);
                      if (!wizExperience.isCustom) {
                        setTimeout(() => setWizStep(3), 100);
                      }
                    }}
                    style={{
                      borderRadius: 16, padding: 18, borderWidth: 2,
                      borderColor: wizGoalIndex === i ? colors.primary : colors.border + "50",
                      backgroundColor: wizGoalIndex === i ? colors.primary + "10" : colors.card,
                    }}
                  >
                    <Text style={{ fontSize: 16, fontWeight: "700", color: wizGoalIndex === i ? colors.primary : colors.foreground }}>{goal.label}</Text>
                  </Pressable>
                ))}

                <Pressable
                  onPress={() => setWizGoalIndex(-1)}
                  style={{
                    borderRadius: 16, padding: 16, borderWidth: 2,
                    borderColor: wizGoalIndex === -1 ? colors.primary : colors.border + "40",
                    backgroundColor: wizGoalIndex === -1 ? colors.primary + "10" : colors.card,
                  }}
                >
                  <Text style={{ fontSize: 15, fontWeight: "700", color: wizGoalIndex === -1 ? colors.primary : colors.mutedForeground }}>{"✏️ Custom"}</Text>
                </Pressable>

                {wizGoalIndex === -1 && (
                  <TextInput
                    style={[S.wizInput, { backgroundColor: colors.card, borderColor: colors.primary + "60", color: colors.foreground }]}
                    value={wizCustomTarget}
                    onChangeText={setWizCustomTarget}
                    placeholder={`Enter a number (${wizExperience.unit})`}
                    placeholderTextColor={colors.mutedForeground}
                    keyboardType="number-pad"
                    autoFocus
                  />
                )}
              </View>
            )}

            {/* ── Step 3: Duration ── */}
            {wizStep === 3 && (
              <View style={{ gap: 12, marginTop: 8 }}>
                <Text style={[S.wizStepTitle, { color: colors.foreground }]}>{"How long?"}</Text>
                {([
                  { label: "This week",   days: 7    },
                  { label: "Two weeks",   days: 14   },
                  { label: "30 days",     days: 30   },
                  { label: "No end date", days: null },
                ] as { label: string; days: number | null }[]).map(({ label, days }) => (
                  <Pressable
                    key={label}
                    onPress={() => {
                      setWizDuration(days);
                      setTimeout(() => setWizStep(4), 100);
                    }}
                    style={{
                      borderRadius: 16, padding: 18, borderWidth: 2,
                      borderColor: wizDuration === days ? colors.primary : colors.border + "50",
                      backgroundColor: wizDuration === days ? colors.primary + "10" : colors.card,
                    }}
                  >
                    <Text style={{ fontSize: 16, fontWeight: "700", color: wizDuration === days ? colors.primary : colors.foreground }}>{label}</Text>
                  </Pressable>
                ))}
              </View>
            )}

            {/* ── Step 4: Review (Compete only) ── */}
            {wizStep === 4 && wizExperience && (
              <View style={{ gap: 16, marginTop: 8 }}>
                <Text style={[S.wizStepTitle, { color: colors.foreground }]}>{"Review Challenge"}</Text>
                <Text style={[S.wizStepSub, { color: colors.mutedForeground }]}>{"Ready to go? Here's what you set up."}</Text>

                {/* Challenge card preview */}
                <View style={{ borderRadius: 20, overflow: "hidden" }}>
                  <LinearGradient colors={wizGradient} style={{ padding: 24, gap: 8 }} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                    <Ionicons name={wizExperience.icon} size={32} color="#fff" />
                    <Text style={{ fontSize: 22, fontWeight: "900", color: "#fff", letterSpacing: -0.4 }}>{wizName}</Text>
                    <Text style={{ fontSize: 14, color: "rgba(255,255,255,0.8)" }}>{wizExperience.tagline}</Text>
                  </LinearGradient>
                </View>

                {/* Details rows */}
                <View style={{ borderRadius: 16, backgroundColor: colors.card, overflow: "hidden" }}>
                  <View style={{ flexDirection: "row", alignItems: "center", padding: 16, gap: 12, borderBottomWidth: 1, borderBottomColor: colors.border + "30" }}>
                    <Text style={{ fontSize: 20 }}>{wizAdaptiveTargets ? "⚖️" : "🎯"}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 11, fontWeight: "700", color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 0.5 }}>
                        {wizAdaptiveTargets ? "Goal — Ability-Balanced" : "Goal"}
                      </Text>
                      {wizAdaptiveTargets ? (
                        <Text style={{ fontSize: 15, fontWeight: "700", color: colors.foreground, marginTop: 2 }}>
                          You: {wizAdaptiveTargets.p1} {wizExperience.unit} · {partnerName}: {wizAdaptiveTargets.p2} {wizExperience.unit}
                        </Text>
                      ) : (
                        <Text style={{ fontSize: 15, fontWeight: "700", color: colors.foreground, marginTop: 2 }}>
                          {wizTarget} {wizExperience.unit}
                        </Text>
                      )}
                    </View>
                  </View>
                  <View style={{ flexDirection: "row", alignItems: "center", padding: 16, gap: 12 }}>
                    <Text style={{ fontSize: 20 }}>{"⏱️"}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 11, fontWeight: "700", color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 0.5 }}>{"Duration"}</Text>
                      <Text style={{ fontSize: 15, fontWeight: "700", color: colors.foreground, marginTop: 2 }}>
                        {wizDuration === 7 ? "This week (7 days)" : wizDuration === 14 ? "Two weeks" : wizDuration === 30 ? "30 days" : "No end date"}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            )}
          </ScrollView>
          )}{/* end wizMode !== null */}

          {/* Footer — only shown when a mode is selected */}
          {wizMode !== null && (
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"}>
            <View style={[S.wizFooter, { paddingBottom: insets.bottom + 16 }]}>
              <Pressable
                style={[S.wizContinueBtn, !wizCanContinue && { opacity: 0.38 }]}
                disabled={!wizCanContinue}
                onPress={handleWizContinue}
              >
                <LinearGradient colors={wizGradient} style={S.wizContinueBtnGrad}>
                  <Text style={S.wizContinueBtnText}>{wizContinueLabel}</Text>
                </LinearGradient>
              </Pressable>
            </View>
          </KeyboardAvoidingView>
          )}
        </View>
      </Modal>

      {/* ── Edit Modal ── */}
      <Modal visible={showEditModal} animationType="slide" transparent onRequestClose={() => setShowEditModal(false)}>
        <KeyboardAvoidingView style={S.sheetOverlay} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <Pressable style={{ flex: 1 }} onPress={() => setShowEditModal(false)} />
          <View style={[S.sheet, S.sheetTall, { backgroundColor: colors.background }]}>
            <View style={[S.sheetHandle, { backgroundColor: colors.border }]} />
            <Text style={[S.sheetTitle, { color: colors.foreground }]}>Edit Challenge</Text>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 16, paddingBottom: 32 }}>
              <TextInput
                style={[S.editInput, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border + "60" }]}
                value={formTitle} onChangeText={setFormTitle}
                placeholder="Challenge name…" placeholderTextColor={colors.mutedForeground}
              />
              <View>
                <Text style={[S.fieldLabel, { color: colors.mutedForeground }]}>Target</Text>
                <TextInput style={[S.editInput, S.editInputSm, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border + "60" }]} value={formTotal} onChangeText={setFormTotal} keyboardType="number-pad" placeholder="10" placeholderTextColor={colors.mutedForeground} />
              </View>
              <View>
                <Text style={[S.fieldLabel, { color: colors.mutedForeground }]}>{"🏆 Winner's Prize"}</Text>
                <View style={{ gap: 8 }}>
                  {EDIT_REWARD_OPTIONS.map(r => (
                    <Pressable key={r} style={[S.editOptionCard, { borderColor: formReward === r && !customReward ? colors.primary : colors.border + "50", backgroundColor: formReward === r && !customReward ? colors.primary + "10" : colors.card }]} onPress={() => { setFormReward(r); setCustomReward(false); }}>
                      <Text style={[S.editOptionText, { color: formReward === r && !customReward ? colors.primary : colors.foreground }]}>{r}</Text>
                      {formReward === r && !customReward && <Ionicons name="checkmark-circle" size={20} color={colors.primary} />}
                    </Pressable>
                  ))}
                  <Pressable style={[S.editOptionCard, { borderColor: customReward ? colors.primary : colors.border + "50", backgroundColor: customReward ? colors.primary + "10" : colors.card }]} onPress={() => setCustomReward(true)}>
                    <Text style={[S.editOptionText, { color: customReward ? colors.primary : colors.mutedForeground }]}>➕ Custom</Text>
                    {customReward && <Ionicons name="checkmark-circle" size={20} color={colors.primary} />}
                  </Pressable>
                  {customReward && (
                    <TextInput style={[S.editInput, S.editInputSm, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.primary + "60" }]} value={formReward} onChangeText={setFormReward} placeholder="Describe the reward…" placeholderTextColor={colors.mutedForeground} />
                  )}
                </View>
              </View>
              <View>
                <Text style={[S.fieldLabel, { color: colors.mutedForeground }]}>{"😈 Loser's Challenge"}</Text>
                <View style={{ gap: 8 }}>
                  {EDIT_CONSQ_OPTIONS.map(c => (
                    <Pressable key={c} style={[S.editOptionCard, { borderColor: formConsequence === c && !customConsequence ? "#EF4444" : colors.border + "50", backgroundColor: formConsequence === c && !customConsequence ? "#EF444412" : colors.card }]} onPress={() => { setFormConsequence(c); setCustomConsequence(false); }}>
                      <Text style={[S.editOptionText, { color: formConsequence === c && !customConsequence ? "#EF4444" : colors.foreground }]}>{c}</Text>
                      {formConsequence === c && !customConsequence && <Ionicons name="checkmark-circle" size={20} color="#EF4444" />}
                    </Pressable>
                  ))}
                  <Pressable style={[S.editOptionCard, { borderColor: customConsequence ? "#EF4444" : colors.border + "50", backgroundColor: customConsequence ? "#EF444412" : colors.card }]} onPress={() => setCustomConsequence(true)}>
                    <Text style={[S.editOptionText, { color: customConsequence ? "#EF4444" : colors.mutedForeground }]}>➕ Custom</Text>
                    {customConsequence && <Ionicons name="checkmark-circle" size={20} color="#EF4444" />}
                  </Pressable>
                  {customConsequence && (
                    <TextInput style={[S.editInput, S.editInputSm, { color: colors.foreground, backgroundColor: colors.card, borderColor: "#EF444460" }]} value={formConsequence} onChangeText={setFormConsequence} placeholder="Describe the consequence…" placeholderTextColor={colors.mutedForeground} />
                  )}
                </View>
              </View>

              <View>
                <Text style={[S.fieldLabel, { color: colors.mutedForeground }]}>Schedule</Text>
                <Pressable
                  style={[S.scheduleCard, { backgroundColor: colors.card, borderColor: formDueDate ? colors.primary + "50" : colors.border + "50" }]}
                  onPress={() => setShowEditSchedule(true)}
                >
                  <View style={[S.scheduleIconWrap, { backgroundColor: (formDueDate ? colors.primary : colors.mutedForeground) + "18" }]}>
                    <Ionicons name={formDueDate ? "calendar" : "calendar-outline"} size={22} color={formDueDate ? colors.primary : colors.mutedForeground} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[S.scheduleCardTitle, { color: formDueDate ? colors.foreground : colors.mutedForeground }]}>
                      {formDueDate ? `Ends ${fmtDateShort(formDueDate)}` : "Set end date"}
                    </Text>
                  </View>
                  {formDueDate
                    ? <Pressable onPress={() => { setFormDueDate(null); setFormScheduledDates([]); }} hitSlop={8}><Ionicons name="close-circle" size={18} color={colors.mutedForeground} /></Pressable>
                    : <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
                  }
                </Pressable>
              </View>

              <Pressable style={[S.fullBtn, !formTitle.trim() && { opacity: 0.4 }]} onPress={saveEdit} disabled={!formTitle.trim()}>
                <LinearGradient colors={[colors.primary, colors.accent]} style={S.fullBtnGrad}>
                  <Text style={S.fullBtnText}>Save Changes</Text>
                </LinearGradient>
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Schedule picker for edit */}
      <CalendarPickerModal
        visible={showEditSchedule}
        onClose={() => setShowEditSchedule(false)}
        onSave={({ dates, endDate }) => { setFormDueDate(endDate); setFormScheduledDates(dates); }}
        initialDates={formScheduledDates}
        title="End Date"
        colors={colors}
      />

      {/* ── Log Progress ── */}
      <Modal visible={!!logChallengeId} animationType="slide" transparent onRequestClose={() => setLogChallengeId(null)}>
        <Pressable style={S.sheetOverlay} onPress={() => setLogChallengeId(null)}>
          <Pressable style={[S.sheet, { backgroundColor: colors.background }]} onPress={e => e.stopPropagation()}>
            <View style={[S.sheetHandle, { backgroundColor: colors.border }]} />
            <Text style={[S.sheetTitle, { color: colors.foreground }]}>Log Progress</Text>
            {logChallenge && <Text style={[S.logChalTitle, { color: colors.mutedForeground }]}>{logChallenge.title}</Text>}
            <Text style={[S.fieldLabel, { color: colors.mutedForeground, marginTop: 8 }]}>Who completed progress?</Text>
            <View style={S.logWhoRow}>
              {((): [typeof logPlayer, string][] => {
                // p1 = challenge creator. Map display name to the correct Firestore key.
                const iAmP1 = logChallenge?.createdBy === user?.inviteCode;
                return iAmP1
                  ? [["p1", myName], ["p2", partnerName]]
                  : [["p2", myName], ["p1", partnerName]];
              })().map(([p, name]) => (
                <Pressable key={p} style={[S.logWhoBtn, logPlayer === p ? { backgroundColor: colors.primary + "18", borderColor: colors.primary } : { backgroundColor: colors.card, borderColor: colors.border + "60" }]} onPress={() => setLogPlayer(p)}>
                  <View style={[S.logWhoRadio, { borderColor: logPlayer === p ? colors.primary : colors.border }]}>
                    {logPlayer === p && <View style={[S.logWhoRadioDot, { backgroundColor: colors.primary }]} />}
                  </View>
                  <Text style={[S.logWhoName, { color: logPlayer === p ? colors.primary : colors.foreground }]}>{name}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={[S.fieldLabel, { color: colors.mutedForeground, marginTop: 4 }]}>Amount</Text>
            <View style={S.logAmountRow}>
              {[1, 3, 5, 10].map(n => (
                <Pressable key={n} style={[S.logAmountBtn, logAmount === n ? { backgroundColor: colors.primary + "18", borderColor: colors.primary } : { backgroundColor: colors.card, borderColor: colors.border + "60" }]} onPress={() => setLogAmount(n)}>
                  <Text style={[S.logAmountText, { color: logAmount === n ? colors.primary : colors.mutedForeground }]}>+{n}</Text>
                </Pressable>
              ))}
            </View>
            <Pressable style={[S.fullBtn, { marginTop: 8 }]} onPress={handleLogSave}>
              <LinearGradient colors={[colors.primary, colors.accent]} style={S.fullBtnGrad}>
                <Text style={S.fullBtnText}>Save</Text>
              </LinearGradient>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* ── Context Menu ── */}
      <Modal visible={!!menuChallengeId} animationType="fade" transparent onRequestClose={() => setMenuChallengeId(null)}>
        <Pressable style={[S.sheetOverlay, { justifyContent: "flex-end" }]} onPress={() => setMenuChallengeId(null)}>
          <View style={[S.menuSheet, { backgroundColor: colors.card }]}>
            <Pressable style={S.menuBtn} onPress={() => { const c = activeChallenges.find(x => x.id === menuChallengeId); if (c) openEdit(c); }}>
              <Ionicons name="pencil-outline" size={18} color={colors.foreground} />
              <Text style={[S.menuBtnText, { color: colors.foreground }]}>Edit Challenge</Text>
            </Pressable>
            <View style={{ height: 1, backgroundColor: colors.border + "50" }} />
            <Pressable style={S.menuBtn} onPress={() => { setDeleteChallengeId(menuChallengeId); setMenuChallengeId(null); }}>
              <Ionicons name="trash-outline" size={18} color="#EF4444" />
              <Text style={[S.menuBtnText, { color: "#EF4444" }]}>Delete Challenge</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      {/* ── Delete Confirm ── */}
      <Modal visible={!!deleteChallengeId} animationType="fade" transparent onRequestClose={() => setDeleteChallengeId(null)}>
        <View style={[S.sheetOverlay, { justifyContent: "center", paddingHorizontal: 28 }]}>
          <View style={[S.deleteCard, { backgroundColor: colors.card }]}>
            <Text style={[S.deleteTitle, { color: colors.foreground }]}>Delete challenge?</Text>
            <Text style={[S.deleteBody, { color: colors.mutedForeground }]}>This will permanently remove the challenge for both partners.</Text>
            <View style={S.deleteBtns}>
              <Pressable style={[S.cancelBtn, { backgroundColor: colors.background, borderColor: colors.border + "60" }]} onPress={() => setDeleteChallengeId(null)}>
                <Text style={[S.cancelBtnText, { color: colors.foreground }]}>Cancel</Text>
              </Pressable>
              <Pressable style={S.deleteConfirmBtn} onPress={() => { if (deleteChallengeId) deleteChallenge(deleteChallengeId); setDeleteChallengeId(null); }}>
                <Text style={S.deleteConfirmBtnText}>Delete</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Challenge Detail Modal ── */}
      <ChallengeDetailModal
        visible={showDetail}
        challenge={detailChallenge}
        myName={myName}
        partnerName={partnerName}
        colors={colors}
        onClose={() => setShowDetail(false)}
        onLog={() => {
          setShowDetail(false);
          if (detailChallenge) {
            if (detailChallenge.gameType === "trivia") {
              setTriviaAutoStart(false);
              setTriviaChallengeId(detailChallenge.id);
              setShowTriviaGame(true);
            } else if (detailChallenge.gameType === "verse") {
              setVerseAutoStart(false);
              setVerseChallengeId(detailChallenge.id);
              setShowVerseGame(true);
            } else if (detailChallenge.gameType === "chore") {
              setChoreAutoStart(false);
              setChoreChallengeId(detailChallenge.id);
              setShowChoreGame(true);
            } else {
              setLogPlayer(detailChallenge.createdBy === user?.inviteCode ? "p1" : "p2");
              setLogAmount(1);
              setLogChallengeId(detailChallenge.id);
            }
          }
        }}
        onDeclareWinner={() => {
          setShowDetail(false);
          if (detailChallenge) handleDeclareWinner(detailChallenge);
        }}
        onMenu={() => {
          setShowDetail(false);
          if (detailChallenge) setMenuChallengeId(detailChallenge.id);
        }}
      />

      {/* ── Gym Gauntlet adaptive ability balancing — one-time baseline capture ── */}
      <FitnessBaselineModal
        visible={showBaselineModal}
        colors={colors}
        exerciseName={pendingVariant?.variant.name ?? ""}
        unit={pendingVariant?.variant.unit ?? ""}
        onClose={() => { setShowBaselineModal(false); setPendingVariant(null); }}
        onSubmit={handleBaselineSubmit}
      />

      {/* ── Challenge Start Animation ── */}
      <ChallengeStartAnimation
        visible={showStartAnimation}
        myName={myName}
        partnerName={partnerName}
        myPhoto={user?.profilePicture}
        partnerPhoto={partner?.profilePicture}
        onDone={() => setShowStartAnimation(false)}
        colors={colors}
      />

      {/* ── Celebrate (Compete) Flow ── */}
      {celebrationChallenge && (
        <OutcomeFlow
          visible={showCelebration}
          challenge={celebrationChallenge}
          myName={myName}
          myPhoto={user?.profilePicture}
          partnerName={partnerName}
          partnerPhoto={partner?.profilePicture}
          currentUserId={user?.inviteCode ?? ""}
          colors={colors}
          coupleStreak={streak.couple}
          onUpdatePhase={async (phase, reward, consequence, extras) => {
            await updateCelebrationPhase(celebrationChallenge.id, phase, reward, consequence, extras);
          }}
          onReSpinReward={async () => {
            // Same shuffle-bag odds as the first draw; retry a few times so the
            // free re-spin never immediately lands on the exact same reward.
            const current = celebrationChallenge.celebrationReward ?? celebrationChallenge.reward;
            let next = await drawChallengeReward();
            for (let i = 0; i < 4 && next === current; i++) next = await drawChallengeReward();
            return next;
          }}
          onReSpinConsequence={async () => {
            const current = celebrationChallenge.celebrationConsequence ?? celebrationChallenge.consequence;
            let next = await drawChallengeConsequence();
            for (let i = 0; i < 4 && next === current; i++) next = await drawChallengeConsequence();
            return next;
          }}
          onClose={closeCelebrationFlow}
        />
      )}

      {/* ── Challenge Invitation Modal ── */}
      {invitationChallenge && (
        <ChallengeInvitationModal
          visible={showInvitation}
          challenge={invitationChallenge}
          myName={myName}
          myPhoto={user?.profilePicture}
          challengerName={invitationChallenger?.name ?? partnerName}
          challengerPhoto={invitationChallenger?.profilePicture ?? partner?.profilePicture}
          colors={colors}
          onAccept={() => handleAcceptInvitation(invitationChallenge.id)}
          onDecline={() => handleDeclineInvitation(invitationChallenge.id)}
          onClose={() => setShowInvitation(false)}
        />
      )}

      {/* ── Challenge Accepted Confirmation ── */}
      {confirmChallenge && (
        <ChallengeConfirmationScreen
          visible={showConfirmation}
          challenge={confirmChallenge}
          myName={myName}
          myPhoto={user?.profilePicture}
          partnerName={partnerName}
          partnerPhoto={partner?.profilePicture}
          currentUserId={user?.inviteCode ?? ""}
          startAnimationAt={confirmChallenge?.startAnimationAt ?? null}
          onDismiss={() => {
            const justConfirmed  = confirmChallenge;
            const justConfirmedId = confirmChallengeId;
            setShowConfirmation(false);
            setConfirmChallengeId(null);
            const newTab = activeChallenges.length > 0 ? "active"
              : pendingChallenges.length > 0 ? "pending"
              : "history";
            setTab(newTab);

            // "Begin Challenge" should never lead to another confirmation screen —
            // launch straight into the challenge instead of dropping back to the list.
            // Small delay lets the confirmation modal's native layer clear before the
            // next one mounts (same pattern used for the celebration overlay above).
            if (justConfirmed && justConfirmed.mode !== "grow_together") {
              if (justConfirmed.gameType === "trivia") {
                setTriviaAutoStart(true);
                setTriviaChallengeId(justConfirmed.id);
                setTimeout(() => setShowTriviaGame(true), 350);
              } else if (justConfirmed.gameType === "verse") {
                setVerseAutoStart(true);
                setVerseChallengeId(justConfirmed.id);
                setTimeout(() => setShowVerseGame(true), 350);
              } else if (justConfirmed.gameType === "chore") {
                setChoreAutoStart(true);
                setChoreChallengeId(justConfirmed.id);
                setTimeout(() => setShowChoreGame(true), 350);
              } else {
                setDetailChallenge(justConfirmed);
                setTimeout(() => setShowDetail(true), 350);
              }
            } else if (justConfirmedId && activeChallenges.length > 0) {
              setTimeout(() => glowChallenge(justConfirmedId), 250);
            }
            console.log("[Challenges] confirmation dismissed — tab:", newTab);
          }}
        />
      )}

      {/* ── Bible Trivia mini-game ── */}
      <TriviaGameScreen
        visible={showTriviaGame}
        challenge={triviaChallenge}
        myCode={myCode}
        myName={myName}
        partnerName={partnerName}
        autoStart={triviaAutoStart}
        onClose={() => { setShowTriviaGame(false); setTriviaAutoStart(false); }}
        onSessionSubmitted={() => { recordActivity(); }}
      />

      {/* ── Verse Duel mini-game ── */}
      <VerseDuelGameScreen
        visible={showVerseGame}
        challenge={verseChallenge}
        myCode={myCode}
        myName={myName}
        partnerName={partnerName}
        autoStart={verseAutoStart}
        onClose={() => { setShowVerseGame(false); setVerseAutoStart(false); }}
        onCancel={() => {
          const id = verseChallenge?.id ?? verseChallengeId;
          if (id) { iCancelledVerseRef.current = true; cancelChallenge(id); }
          setShowVerseGame(false);
          setVerseChallengeId(null);
          setVerseAutoStart(false);
        }}
        onSessionSubmitted={() => { recordActivity(); }}
      />

      {/* ── Chore Relay mini-game ── */}
      <ChoreRaceGameScreen
        visible={showChoreGame}
        challenge={choreChallenge}
        myCode={myCode}
        myName={myName}
        partnerName={partnerName}
        isP1={choreChallenge?.createdBy === myCode}
        autoStart={choreAutoStart}
        onClose={() => { setShowChoreGame(false); setChoreAutoStart(false); }}
        onSessionSubmitted={() => { recordActivity(); }}
      />

      {/* ── Chore Relay setup (count → checklist) ── */}
      <ChoreRelaySetup
        visible={showChoreRelaySetup}
        colors={colors}
        onClose={() => setShowChoreRelaySetup(false)}
        onComplete={(templateIds: string[]) => startChoreRace(templateIds)}
      />

      {/* ── Accept Toast ── */}
      {toastVisible && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            bottom: insets.bottom + 116,
            left: 20, right: 20,
            opacity: toastAnim,
            transform: [{ translateY: toastAnim.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
            zIndex: 999,
          }}
        >
          <View style={{
            backgroundColor: colors.surface,
            borderRadius: 18,
            paddingVertical: 14,
            paddingHorizontal: 18,
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            shadowColor: toastIsGT ? colors.primary : colors.purple,
            shadowOpacity: darkMode ? 0.0 : 0.35,
            shadowRadius: 20,
            shadowOffset: { width: 0, height: 4 },
            borderWidth: 1,
            borderColor: toastIsGT ? colors.primary + "40" : colors.purple + "40",
          }}>
            <Text style={{ fontSize: 20 }}>{toastIsGT ? "❤️" : "⚔️"}</Text>
            <Text style={{ flex: 1, color: "#fff", fontSize: 14, fontWeight: "700", lineHeight: 20 }}>
              {toastMsg}
            </Text>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: toastIsGT ? colors.primary : "#22C55E" }} />
          </View>
        </Animated.View>
      )}
    </>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  // Header
  header:   { flexDirection: "row", alignItems: "center", paddingHorizontal: 24, paddingBottom: 12, gap: 12 },
  title:    { fontSize: 24, fontWeight: "800", letterSpacing: -0.5 },
  subtitle: { fontSize: 12, marginTop: 2 },
  addBtn:   { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", borderWidth: 1 },

  // Tabs
  tabRow:      { flexDirection: "row", paddingHorizontal: 24, borderBottomWidth: 1, marginBottom: 4 },
  tabBtn:      { flex: 1, alignItems: "center", paddingVertical: 12, position: "relative" },
  tabBtnText:  { fontSize: 14, fontWeight: "700" },
  tabIndicator:{ position: "absolute", bottom: 0, left: "15%", right: "15%", height: 2.5, borderRadius: 2 },

  content: { paddingHorizontal: 16, paddingTop: 12, gap: 12 },

  // Arena card (active challenge)
  // Tightened from 12 — the competitors should read immediately below the
  // title, and the progress bars should sit close under them, not floating
  // in their own whitespace.
  arenaCard:       { borderRadius: 20, padding: 16, gap: 8, borderWidth: 1, overflow: "hidden", shadowColor: "#000", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.06, shadowRadius: 12, elevation: 4 },
  cardTitleRow:    { flexDirection: "row", alignItems: "flex-start" },
  cardTitle:       { fontSize: 16, fontWeight: "800", letterSpacing: -0.3 },
  moreBtn:         { width: 32, height: 32, alignItems: "center", justifyContent: "center", marginLeft: 4 },

  arenaPlayersRow: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" },
  arenaPlayer:     { alignItems: "center", gap: 3, flex: 1, position: "relative", minHeight: 148 },
  crown:           { fontSize: 18, position: "absolute", top: 0, alignSelf: "center", zIndex: 2 },
  arenaAvatar:     { width: 90, height: 90, borderRadius: 45, borderWidth: 3, alignItems: "center", justifyContent: "center", overflow: "hidden", marginTop: 22 },
  // Current leader — subtle teal glow layered over the normal border; trailing
  // player and ties keep the plain per-person tinted border untouched.
  arenaAvatarLeading: {
    borderColor: c.primary, shadowColor: c.primary,
    shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.55, shadowRadius: 10, elevation: 8,
  },
  arenaScore:      { fontSize: 36, fontWeight: "900", letterSpacing: -1 },
  arenaName:       { fontSize: 12, fontWeight: "700", maxWidth: SW * 0.3, textAlign: "center" },
  arenaVsCol:      { alignItems: "center", justifyContent: "flex-end", gap: 4, paddingBottom: 4 },
  arenaVsBadge:    { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  arenaVsText:     { fontSize: 12, fontWeight: "900", letterSpacing: 1 },
  arenaTotal:      { fontSize: 10, fontWeight: "700" },

  arenaBarsWrap:   { flexDirection: "row", gap: 6 },

  barBg:         { height: 8, borderRadius: 5, overflow: "hidden" },
  barFill:       { height: "100%", borderRadius: 5, minWidth: 4 },

  // Pending card
  pendingCard:   { borderRadius: 18, padding: 16, borderWidth: 1.5, overflow: "hidden", shadowColor: c.primary, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 3 },
  pendingBadge:  { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, borderWidth: 1 },
  statusLine:    { fontSize: 13, fontWeight: "700", textAlign: "center" },

  // Trivia status line (freed up by removing the win/lose stakes cards)
  triviaStatusRow:  { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 10, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 7 },
  triviaStatusText: { flex: 1, fontSize: 11, fontWeight: "600" },

  cardActions:   { flexDirection: "row", gap: 8, alignItems: "center" },
  logBtn:        { flex: 1, borderRadius: 12, overflow: "hidden" },
  logBtnGrad:    { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 11 },
  logBtnGradLarge:{ paddingVertical: 16 },
  logBtnText:    { fontSize: 14, fontWeight: "800", color: "#fff" },
  logBtnTextLarge:{ fontSize: 16 },
  declareBtn:    { width: 42, height: 42, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  detailHint:    { width: 42, height: 42, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },

  // Hero card (empty state)
  heroCard:  { borderRadius: 24, padding: 32, alignItems: "center", gap: 14, borderWidth: 1 },
  heroTitle: { fontSize: 26, fontWeight: "900", textAlign: "center", letterSpacing: -0.5, lineHeight: 32 },
  heroSub:   { fontSize: 14, textAlign: "center", lineHeight: 21 },

  // Library
  libraryRow:  { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 16, borderWidth: 1 },
  libraryIcon: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },

  // Recent results
  recentResultRow:   { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 14, borderWidth: 1 },
  recentWinnerBadge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 9, borderWidth: 1 },
  viewWheelBtn:      { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 12, borderRadius: 12, borderWidth: 1.5, minHeight: 44 },

  // New challenge row
  newChallengeRow:  { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 14, padding: 14, borderWidth: 1 },
  newChallengeText: { fontSize: 14, fontWeight: "700" },

  // History
  historyCard:        { borderRadius: 14, padding: 14, borderWidth: 1, gap: 8 },
  historyTop:         { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  historyTitle:       { fontSize: 15, fontWeight: "700" },
  historyDate:        { fontSize: 11, marginTop: 2 },
  winnerBadge:        { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, borderWidth: 1 },
  winnerBadgeText:    { fontSize: 11, fontWeight: "700" },
  historyStakes:      { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  historyReward:      { fontSize: 12 },
  historyConsequence: { fontSize: 12 },
  rematchBtn:         { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 10, borderWidth: 1, paddingVertical: 8, paddingHorizontal: 14, alignSelf: "flex-start" },
  rematchBtnText:     { fontSize: 13, fontWeight: "700" },

  // Winner's Choice sheet
  wcSheet:     { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 8, maxHeight: "82%" },
  wcCard:      { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 18, borderWidth: 1 },
  wcCardIcon:  { width: 50, height: 50, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  wcCardTitle: { fontSize: 15, fontWeight: "800", marginBottom: 3 },
  wcCardDesc:  { fontSize: 12, lineHeight: 17 },

  // ── Wizard (full-screen) ──────────────────────────────────────────────────

  wizHeader:       { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingBottom: 12, gap: 12 },
  wizHeaderBtn:    { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  wizProgressWrap: { flex: 1 },
  wizProgressTrack:{ height: 4, borderRadius: 2, overflow: "hidden" },
  wizProgressFill: { height: "100%", borderRadius: 2 },
  wizStepNum:      { fontSize: 12, fontWeight: "700", minWidth: 32, textAlign: "right" },

  wizScrollContent: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 32 },
  wizStepTitle:     { fontSize: 26, fontWeight: "800", letterSpacing: -0.5, marginBottom: 6 },
  wizStepSub:       { fontSize: 15, marginBottom: 20 },
  wizSectionLabel:  { fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.6 },

  wizNameInput: { borderRadius: 16, padding: 18, fontSize: 17, borderWidth: 1.5, fontWeight: "600" },
  wizInput:     { borderRadius: 14, padding: 15, fontSize: 15, borderWidth: 1.5 },

  // Step 1 — Experience picker cards (premium: flat card + icon tile, no gradient fill)
  expCard: {
    borderRadius: 20, borderWidth: 1, padding: 16, minHeight: 138,
    justifyContent: "flex-end", gap: 6,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 10, elevation: 2,
  },
  expIconTile: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  expName:     { fontSize: 15, fontWeight: "800", letterSpacing: -0.2 },
  expTagline:  { fontSize: 12, lineHeight: 16 },

  featuredPill: {
    position: "absolute", top: 12, right: 12,
    flexDirection: "row", alignItems: "center", gap: 3,
    borderRadius: 8, borderWidth: 1, paddingHorizontal: 7, paddingVertical: 3,
  },
  featuredPillTxt: { fontSize: 9, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.4 },

  // Step 1 — Battle variant drill-down (e.g. Gym Gauntlet)
  variantRow: {
    flexDirection: "row", alignItems: "center", gap: 12,
    borderRadius: 16, borderWidth: 1, padding: 14,
  },
  variantIconTile: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  variantName:     { flex: 1, fontSize: 15, fontWeight: "700" },
  battleCatTitle:  { fontSize: 15, fontWeight: "700" },
  battleCatDesc:   { fontSize: 12.5, fontWeight: "500", marginTop: 3, lineHeight: 17 },
  battleFootnote:  { fontSize: 12.5, fontWeight: "500", textAlign: "center", marginTop: 16, fontStyle: "italic" },

  // Step 2 — Suggestion cards
  suggCard:     { flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderRadius: 16, borderWidth: 1.5 },
  suggName:     { fontSize: 16, fontWeight: "700" },
  suggDesc:     { fontSize: 12, lineHeight: 17 },

  // Step 3 — Why card
  whyCard:      { borderRadius: 16, padding: 16, borderWidth: 1 },

  // Step 4 — Rules
  ruleRow:      { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 14, borderWidth: 1.5 },
  ruleCheck:    { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  ruleText:     { fontSize: 14, fontWeight: "600", flex: 1 },
  ruleAddBtn:   { borderRadius: 12, paddingVertical: 12, paddingHorizontal: 20, alignItems: "center" },

  // Step 5 — Target
  targetPromptBox:  { borderRadius: 16, padding: 18, borderWidth: 1, alignItems: "center" },
  targetPromptText: { fontSize: 22, fontWeight: "800", textAlign: "center", letterSpacing: -0.5, marginTop: 2 },
  targetNumberInput:{ borderRadius: 16, padding: 18, fontSize: 36, fontWeight: "800", borderWidth: 2, textAlign: "center", letterSpacing: 4 },
  targetWarning:    { borderRadius: 12, padding: 14, borderWidth: 1 },

  // Step 6 — Reward chips
  rewardGrid:     { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  rewardChip:     { width: "30%", borderRadius: 14, borderWidth: 1.5, padding: 12, alignItems: "center", gap: 5, position: "relative" },
  rewardChipLabel:{ fontSize: 11, fontWeight: "700", textAlign: "center" },
  rewardChipDot:  { position: "absolute", top: 8, right: 8, width: 7, height: 7, borderRadius: 4 },

  recentRow:      { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  recentChip:     { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, borderWidth: 1 },
  recentChipText: { fontSize: 13, fontWeight: "600" },

  scheduleCard:     { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 16, borderWidth: 1.5 },
  scheduleIconWrap: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  scheduleCardTitle:{ fontSize: 15, fontWeight: "700" },
  scheduleCardSub:  { fontSize: 12, marginTop: 2 },

  chipRow:      { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  dateChip:     { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, borderWidth: 1 },
  dateChipText: { fontSize: 12, fontWeight: "600" },
  clearText:    { fontSize: 13, fontWeight: "600", textDecorationLine: "underline" },

  reviewCard:    { borderRadius: 18, padding: 20, borderWidth: 1, overflow: "hidden" },
  reviewRow:     { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14 },
  reviewLabel:   { fontSize: 13, fontWeight: "600", width: 100 },
  reviewValue:   { fontSize: 15, fontWeight: "700", flex: 1, textAlign: "right" },
  reviewDivider: { height: 1 },
  reviewBanner:  { padding: 14, alignItems: "center" },
  reviewBannerText: { fontSize: 14, fontWeight: "700", color: "#fff" },

  wizFooter:       { paddingHorizontal: 24, paddingTop: 12, borderTopWidth: 1, borderTopColor: "rgba(0,0,0,0.06)" },
  wizContinueBtn:  { borderRadius: 16, overflow: "hidden" },
  wizContinueBtnGrad:{ padding: 18, alignItems: "center" },
  wizContinueBtnText:{ fontSize: 17, fontWeight: "800", color: "#fff" },

  // ── Edit Modal ───────────────────────────────────────────────────────────

  editInput:    { borderRadius: 13, padding: 14, fontSize: 15, borderWidth: 1 },
  editInputSm:  { padding: 12, fontSize: 14 },
  editOptionCard:{ flexDirection: "row", alignItems: "center", padding: 14, borderRadius: 12, borderWidth: 1.5 },
  editOptionText:{ fontSize: 14, fontWeight: "600", flex: 1 },

  // Shared
  sheetOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  sheet:        { borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 24, paddingBottom: 48, maxHeight: "85%" },
  sheetTall:    { maxHeight: "92%" },
  sheetHandle:  { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 12 },
  sheetTitle:   { fontSize: 20, fontWeight: "800", marginBottom: 16 },

  fieldLabel: { fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 },
  fullBtn:    { borderRadius: 15, overflow: "hidden" },
  fullBtnGrad:{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16 },
  fullBtnText:{ fontSize: 16, fontWeight: "800", color: "#fff" },

  // Log
  logChalTitle: { fontSize: 13, marginBottom: 8 },
  logWhoRow:    { gap: 10, marginBottom: 4 },
  logWhoBtn:    { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 13, borderWidth: 1.5 },
  logWhoRadio:  { width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  logWhoRadioDot:{ width: 9, height: 9, borderRadius: 5 },
  logWhoName:   { fontSize: 15, fontWeight: "700" },
  logAmountRow: { flexDirection: "row", gap: 10 },
  logAmountBtn: { flex: 1, paddingVertical: 14, borderRadius: 13, borderWidth: 1.5, alignItems: "center" },
  logAmountText:{ fontSize: 18, fontWeight: "800" },

  cancelBtn:     { flex: 1, padding: 15, borderRadius: 14, alignItems: "center", borderWidth: 1 },
  cancelBtnText: { fontSize: 15, fontWeight: "700" },

  menuSheet:   { borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingVertical: 8, paddingBottom: 32 },
  menuBtn:     { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 16, paddingHorizontal: 24 },
  menuBtnText: { fontSize: 16, fontWeight: "600" },

  deleteCard:           { borderRadius: 22, padding: 24, gap: 12, shadowColor: "#000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.18, shadowRadius: 24, elevation: 12 },
  deleteTitle:          { fontSize: 18, fontWeight: "800" },
  deleteBody:           { fontSize: 14, lineHeight: 20 },
  deleteBtns:           { flexDirection: "row", gap: 12, marginTop: 4 },
  deleteConfirmBtn:     { flex: 1, padding: 14, borderRadius: 12, backgroundColor: "#EF4444", alignItems: "center" },
  deleteConfirmBtnText: { fontSize: 15, fontWeight: "700", color: "#fff" },
});
