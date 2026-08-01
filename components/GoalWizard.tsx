import React, { useState, useRef, useCallback, useEffect, useMemo } from "react";
import {
  View, Text, Pressable, Modal, ScrollView, TextInput,
  Animated, Dimensions, StyleSheet, KeyboardAvoidingView, Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useGoals, GoalType } from "../context/GoalsContext";
import { useChallenges, ChallengeCategory, RecurringSchedule } from "../context/ChallengesContext";
import { useUser } from "../context/UserContext";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../constants/Themes";
import { requestPermissions, scheduleGoalSpecificReminder } from "../lib/notificationService";
import { REWARD_POOL, CONSEQUENCE_POOL } from "../constants/outcomePool";
import { drawFromBag } from "../lib/outcomeRandomizer";

const W = Dimensions.get("window").width;

// ── Wager Data ────────────────────────────────────────────────────────────────

type WagerOption = {
  id:          string;
  label:       string;
  icon:        keyof typeof Ionicons.glyphMap;
  isCustom?:   boolean;
  description?: string;
};

type PresetPack = {
  id:           string;
  label:        string;
  icon:         keyof typeof Ionicons.glyphMap;
  color:        string;
  rewards:      WagerOption[];
  consequences: WagerOption[];
};

const REWARD_OPTIONS: WagerOption[] = [
  ...REWARD_POOL,
  { id: "r-custom",  label: "Custom",              icon: "pencil-outline", isCustom: true },
];

const CONSEQUENCE_OPTIONS: WagerOption[] = [
  ...CONSEQUENCE_POOL,
  { id: "c-custom",  label: "Custom",               icon: "pencil-outline", isCustom: true },
];

const PRESET_PACKS: PresetPack[] = [
  { id: "coffee",    label: "Coffee Lovers",  icon: "cafe-outline",            color: "#B45309",
    rewards:      [{ id: "p-latte",      label: "Coffee of Your Choice", icon: "cafe-outline"          }],
    consequences: [{ id: "p-buy-coffee", label: "Buy Coffee",          icon: "cafe-outline"            }] },
  { id: "household", label: "Household",     icon: "home-outline",            color: "#06B6D4",
    rewards:      [{ id: "p-chore-pass", label: "One Free Chore Pass", icon: "checkmark-done-outline"  }],
    consequences: [{ id: "p-deep-clean", label: "Deep Clean One Room", icon: "home-outline"            }] },
  { id: "romance",   label: "Romance",       icon: "heart-outline",           color: "#F0427A",
    rewards:      [{ id: "p-massage",    label: "Back Massage",        icon: "hand-left-outline"       }],
    consequences: [{ id: "p-love-note",  label: "Write a Love Note",   icon: "mail-outline"            }] },
  { id: "money",     label: "Treats",        icon: "gift-outline",            color: "#22C55E",
    rewards:      [{ id: "p-treat",      label: "Surprise Gift (Under $25)", icon: "gift-outline"      }],
    consequences: [{ id: "p-date-night", label: "Pay for Date Night",  icon: "card-outline"            }] },
  { id: "funny",     label: "Funny",         icon: "happy-outline",           color: "#EC4899",
    rewards:      [{ id: "p-passenger",  label: "Passenger Princess/King", icon: "car-sport-outline"   }],
    consequences: [{ id: "p-goofy-hat",  label: "Wear the Goofy Hat",  icon: "happy-outline"           }] },
  { id: "faith",     label: "Faith",         icon: "book-outline",            color: "#8B5CF6",
    rewards:      [{ id: "p-devotional", label: "Lead Devotional Tonight", icon: "book-outline"        }],
    consequences: [{ id: "p-pray",       label: "Pray Together Tonight", icon: "book-outline"          }] },
  { id: "games",     label: "Fun & Games",   icon: "game-controller-outline", color: "#F59E0B",
    rewards:      [{ id: "p-game-night", label: "Pick Game Night",     icon: "game-controller-outline" }],
    consequences: [{ id: "p-winner-picks", label: "Winner Picks the Game", icon: "game-controller-outline" }] },
];

const WK = {
  rewardFavs: "usplus_wager_reward_favs",
  consFavs:   "usplus_wager_cons_favs",
  recentRwds: "usplus_wager_recent_rwds",
  recentCons: "usplus_wager_recent_cons",
  customRwds: "usplus_wager_custom_rwds",
  customCons: "usplus_wager_custom_cons",
} as const;

// ── Data ──────────────────────────────────────────────────────────────────────

type ConfigType = "streak" | "devotional" | "date-night" | "walk" | "savings" | "challenge" | "none";

type WizardCategory = {
  id:       string;
  emoji:    string;
  label:    string;
  gradient: [string, string];
};

type WizardTemplate = {
  id:             string;
  categoryId:     string;
  emoji:          string;
  title:          string;
  tagline:        string;
  goalType:       GoalType | "challenge";
  gradient:       [string, string];
  configType:     ConfigType;
  // Educational content shown on recommended setup screen
  why?:           string;
  plan?:          string;
  // Goal-type defaults
  streakFreq?:     "daily" | "weekly";
  streakPerWeek?:  number;
  dateFreq?:       "weekly" | "biweekly" | "monthly";
  walkTarget?:     number;
  savingsTarget?:  number;
  // Challenge defaults
  challengeCategory?:    ChallengeCategory;
  challengeReward?:      string;
  challengeConsequence?: string;
  challengeTotal?:       number;
  challengeRecurring?:   RecurringSchedule;
  coupleOnly?: boolean;
};

const CATEGORIES: WizardCategory[] = [
  { id: "relationship", emoji: "❤️",  label: "Relationship",    gradient: ["#F0427A", "#F4724A"] },
  { id: "fitness",      emoji: "💪",  label: "Fitness",          gradient: ["#6366F1", "#8B5CF6"] },
  { id: "faith",        emoji: "🙏",  label: "Faith",            gradient: ["#8B5CF6", "#7C3AED"] },
  { id: "finances",     emoji: "💰",  label: "Finances",         gradient: ["#F59E0B", "#F97316"] },
  { id: "household",    emoji: "🏠",  label: "Household",        gradient: ["#06B6D4", "#22C55E"] },
  { id: "growth",       emoji: "📚",  label: "Personal Growth",  gradient: ["#6366F1", "#06B6D4"] },
  { id: "challenge",    emoji: "🏆",  label: "Challenge",        gradient: ["#F59E0B", "#EF4444"] },
];

const TEMPLATES: WizardTemplate[] = [
  // Relationship
  { id: "date-night",     categoryId: "relationship", emoji: "💑", title: "Date Night",           tagline: "Prioritize quality time together",        goalType: "date-night", gradient: ["#F0427A", "#F4724A"], configType: "date-night", dateFreq: "biweekly",  coupleOnly: true,
    why:  "Regular date nights maintain romance, reduce conflict, and give you both something to look forward to. Research shows couples who date consistently report 3× higher relationship satisfaction.",
    plan: "Schedule it like a meeting — put it on the calendar, take turns planning it, and treat it as non-negotiable. Even a simple walk and coffee counts." },
  { id: "walk-together",  categoryId: "relationship", emoji: "🚶", title: "Walk Together",        tagline: "Build a shared fitness habit",             goalType: "walk",       gradient: ["#22C55E", "#06B6D4"], configType: "walk",      walkTarget: 3,         coupleOnly: true,
    why:  "Walking side-by-side reduces defensiveness and makes deep conversation easier. It's one of the most natural ways to stay connected physically and emotionally.",
    plan: "Start with 2 walks per week. Leave phones at home, pick a route you both enjoy, and build to your target over 2 weeks." },
  { id: "no-phones",      categoryId: "relationship", emoji: "📵", title: "No Phones at Dinner",  tagline: "Reconnect at the dinner table",            goalType: "standard",   gradient: ["#F4724A", "#F0427A"], configType: "none",                                               coupleOnly: true },
  { id: "quality-time",   categoryId: "relationship", emoji: "🫂", title: "Daily Quality Time",   tagline: "15 minutes of intentional connection",     goalType: "standard",   gradient: ["#F0427A", "#8B5CF6"], configType: "none",                                               coupleOnly: true },
  // Fitness
  { id: "workout-3x",     categoryId: "fitness",      emoji: "🏋️", title: "Workout 3×/Week",     tagline: "Build a consistent gym habit",            goalType: "meditation", gradient: ["#6366F1", "#8B5CF6"], configType: "streak",    streakFreq: "weekly", streakPerWeek: 3 },
  { id: "workout-5x",     categoryId: "fitness",      emoji: "💪", title: "Workout 5×/Week",     tagline: "Level up your fitness game",              goalType: "meditation", gradient: ["#8B5CF6", "#6366F1"], configType: "streak",    streakFreq: "weekly", streakPerWeek: 5 },
  { id: "lose-weight",    categoryId: "fitness",      emoji: "⚖️", title: "Lose Weight Together", tagline: "Support each other's health journey",     goalType: "standard",   gradient: ["#6366F1", "#06B6D4"], configType: "none" },
  { id: "no-fast-food",   categoryId: "fitness",      emoji: "🥗", title: "No Fast Food",         tagline: "Choose healthier options every week",     goalType: "challenge",  gradient: ["#22C55E", "#06B6D4"], configType: "challenge", challengeCategory: "Nutrition", challengeReward: "🍽️ Pick a nice restaurant", challengeConsequence: "🫡 Cook every meal for a week", challengeTotal: 14, challengeRecurring: "weekly" },
  // Faith
  { id: "daily-prayer",   categoryId: "faith",        emoji: "🙏", title: "Pray Together",        tagline: "Start every day grounded in faith",       goalType: "prayer",     gradient: ["#8B5CF6", "#7C3AED"], configType: "streak",    streakFreq: "daily",
    why:  "Prayer connects you spiritually and creates a foundation of faith for your relationship. Couples who pray together report deeper trust, less conflict, and stronger emotional bonds.",
    plan: "Choose a consistent time each day, take turns leading, and share one thing you're grateful for after each prayer." },
  { id: "read-scripture", categoryId: "faith",        emoji: "📖", title: "Daily Devotional",     tagline: "Grow closer to God by reading Scripture together every day", goalType: "prayer", gradient: ["#7C3AED", "#6366F1"], configType: "devotional", coupleOnly: true,
    why:  "Consistently reading God's Word as a couple builds a shared spiritual foundation, opens meaningful conversations, and aligns your hearts in faith.",
    plan: "Choose a consistent time, take turns reading aloud, and share one thing God revealed to each of you. Let the Word shape your relationship." },
  { id: "weekly-church",  categoryId: "faith",        emoji: "⛪", title: "Weekly Church",         tagline: "Commit to showing up together",           goalType: "prayer",     gradient: ["#8B5CF6", "#F0427A"], configType: "streak",    streakFreq: "weekly", streakPerWeek: 1 },
  { id: "gratitude",      categoryId: "faith",        emoji: "✨", title: "Gratitude Journal",     tagline: "Write 3 things you're grateful for",     goalType: "prayer",     gradient: ["#F59E0B", "#8B5CF6"], configType: "streak",    streakFreq: "daily" },
  // Finances
  { id: "savings-goal",   categoryId: "finances",     emoji: "💰", title: "Savings Goal",         tagline: "Save together for something meaningful",  goalType: "savings",    gradient: ["#F59E0B", "#F97316"], configType: "savings",   savingsTarget: 1000,
    why:  "Saving toward a shared goal builds trust, requires communication, and gives you a concrete reason to celebrate together when you reach it.",
    plan: "Set an auto-transfer on payday, track progress monthly, and celebrate milestones along the way." },
  { id: "vacation-fund",  categoryId: "finances",     emoji: "✈️", title: "Vacation Fund",        tagline: "Save for your next adventure",            goalType: "savings",    gradient: ["#F59E0B", "#F97316"], configType: "savings",   savingsTarget: 5000 },
  { id: "emergency-fund", categoryId: "finances",     emoji: "🛡️", title: "Emergency Fund",       tagline: "3-6 months of expenses saved",            goalType: "savings",    gradient: ["#22C55E", "#F59E0B"], configType: "savings",   savingsTarget: 10000 },
  { id: "christmas-fund", categoryId: "finances",     emoji: "🎄", title: "Christmas Fund",        tagline: "Give generously this holiday season",     goalType: "savings",    gradient: ["#EF4444", "#F59E0B"], configType: "savings",   savingsTarget: 2000 },
  { id: "new-car",        categoryId: "finances",     emoji: "🚗", title: "New Car Fund",          tagline: "Drive toward your next vehicle",          goalType: "savings",    gradient: ["#06B6D4", "#6366F1"], configType: "savings",   savingsTarget: 15000 },
  // Household
  { id: "laundry",        categoryId: "household",    emoji: "👕", title: "Laundry Rotation",      tagline: "Keep the laundry done and fair",          goalType: "challenge",  gradient: ["#06B6D4", "#22C55E"], configType: "challenge", challengeCategory: "Chores", challengeReward: "🛋️ Relax while they do laundry", challengeConsequence: "🫡 Do laundry for a whole month", challengeTotal: 10 },
  { id: "dishes",         categoryId: "household",    emoji: "🍽️", title: "Dishes Challenge",      tagline: "Who keeps the kitchen clean?",           goalType: "challenge",  gradient: ["#F97316", "#F59E0B"], configType: "challenge", challengeCategory: "Chores", challengeReward: "🍕 Winner picks dinner", challengeConsequence: "😅 Dishes duty for a week", challengeTotal: 14, challengeRecurring: "weekly" },
  { id: "cleaning",       categoryId: "household",    emoji: "🧹", title: "Cleaning Schedule",     tagline: "Keep your space spotless together",       goalType: "standard",   gradient: ["#22C55E", "#06B6D4"], configType: "none" },
  { id: "deep-clean",     categoryId: "household",    emoji: "✨", title: "Monthly Deep Clean",    tagline: "Tackle the big jobs together",            goalType: "standard",   gradient: ["#06B6D4", "#6366F1"], configType: "none" },
  // Personal Growth
  { id: "read-book",      categoryId: "growth",       emoji: "📚", title: "Read 1 Book/Month",     tagline: "Grow your mind, one page at a time",     goalType: "challenge",  gradient: ["#6366F1", "#06B6D4"], configType: "challenge", challengeCategory: "Reading", challengeReward: "📖 Pick the next book", challengeConsequence: "🫡 No shows until you finish", challengeTotal: 1, challengeRecurring: "monthly" },
  { id: "screen-time",    categoryId: "growth",       emoji: "📵", title: "Limit Screen Time",     tagline: "Be more present in your daily life",     goalType: "standard",   gradient: ["#8B5CF6", "#6366F1"], configType: "none" },
  { id: "journal",        categoryId: "growth",       emoji: "📓", title: "Daily Journaling",      tagline: "Reflect and grow every day",             goalType: "prayer",     gradient: ["#F59E0B", "#6366F1"], configType: "streak",    streakFreq: "daily" },
  { id: "learn-skill",    categoryId: "growth",       emoji: "🎯", title: "Learn a New Skill",     tagline: "Challenge yourself to keep growing",     goalType: "standard",   gradient: ["#6366F1", "#8B5CF6"], configType: "none" },
  // Challenge
  { id: "fitness-chall",  categoryId: "challenge",    emoji: "🏋️", title: "Fitness Challenge",    tagline: "Push each other to the limit",           goalType: "challenge",  gradient: ["#6366F1", "#8B5CF6"], configType: "challenge", challengeCategory: "Fitness",     challengeReward: "🏆 Winner picks the next challenge", challengeConsequence: "💦 Loser does winner's chores", challengeTotal: 10 },
  { id: "reading-chall",  categoryId: "challenge",    emoji: "📖", title: "Reading Challenge",     tagline: "See who reads the most",                 goalType: "challenge",  gradient: ["#06B6D4", "#6366F1"], configType: "challenge", challengeCategory: "Reading",     challengeReward: "📚 Pick the next book list", challengeConsequence: "😈 Loser's challenge", challengeTotal: 3, challengeRecurring: "monthly" },
  { id: "nutrition-chall",categoryId: "challenge",    emoji: "🥗", title: "Nutrition Challenge",   tagline: "Eat clean, feel great",                  goalType: "challenge",  gradient: ["#22C55E", "#06B6D4"], configType: "challenge", challengeCategory: "Nutrition",   challengeReward: "🍽️ Fancy dinner out", challengeConsequence: "🧑‍🍳 Cook every meal for a week", challengeTotal: 21 },
  { id: "custom-chall",   categoryId: "challenge",    emoji: "⭐", title: "Custom Challenge",      tagline: "Create your own rules",                  goalType: "challenge",  gradient: ["#F59E0B", "#EF4444"], configType: "challenge", challengeCategory: "Custom",      challengeReward: "🏆 Winner's choice", challengeConsequence: "🫡 Loser's consequence", challengeTotal: 5 },
];

// ── Reminder ───────────────────────────────────────────────────────────────────

type ReminderPeriod = "morning" | "afternoon" | "evening" | "custom";

const REMINDER_PERIODS: {
  id: ReminderPeriod; label: string;
  icon: "sunny-outline" | "partly-sunny-outline" | "moon-outline" | "time-outline";
  defaultHour: number; defaultMinute: number;
  startH: number; endH: number;
}[] = [
  { id: "morning",   label: "Morning",   icon: "sunny-outline",         defaultHour: 8,  defaultMinute: 0, startH: 5,  endH: 12 },
  { id: "afternoon", label: "Afternoon", icon: "partly-sunny-outline",  defaultHour: 13, defaultMinute: 0, startH: 12, endH: 17 },
  { id: "evening",   label: "Evening",   icon: "moon-outline",          defaultHour: 19, defaultMinute: 0, startH: 17, endH: 24 },
  { id: "custom",    label: "Custom",    icon: "time-outline",          defaultHour: 9,  defaultMinute: 0, startH: 0,  endH: 24 },
];

function fmtTime(hour: number, minute: number): string {
  const ampm    = hour < 12 ? "AM" : "PM";
  const h       = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
  const m       = String(minute).padStart(2, "0");
  return `${h}:${m} ${ampm}`;
}

function buildSlots(startH: number, endH: number) {
  const slots: { hour: number; minute: number }[] = [];
  for (let h = startH; h < endH; h++) {
    for (const m of [0, 15, 30, 45]) slots.push({ hour: h, minute: m });
  }
  return slots;
}

// ── Component ─────────────────────────────────────────────────────────────────

type Props = {
  visible:             boolean;
  onClose:             () => void;
  initialCategoryId?:  string;
  initialTemplateId?:  string;
};

export function GoalWizard({ visible, onClose, initialCategoryId, initialTemplateId }: Props) {
  const { addGoal }         = useGoals();
  const { addChallenge }    = useChallenges();
  const { user, mode, coupleId } = useUser();
  const outcomeCoupleId = coupleId ?? user?.inviteCode ?? null;
  const { colors }          = useTheme();
  const S = React.useMemo(() => makeStyles(colors), [colors]);

  const isCouple = mode === "paired";

  const [step,             setStep]             = useState<1 | 2 | 3>(1);
  const [categoryId,       setCategoryId]       = useState<string>("");
  const [template,         setTemplate]         = useState<WizardTemplate | null>(null);
  const [success,          setSuccess]          = useState(false);

  // Step 3 config state
  const [streakFreq,       setStreakFreq]       = useState<"daily" | "weekly">("daily");
  const [streakPerWeek,    setStreakPerWeek]    = useState(3);
  const [dateFreq,         setDateFreq]         = useState<"weekly" | "biweekly" | "monthly">("biweekly");
  const [walkTarget,       setWalkTarget]       = useState(3);
  const [savingsAmount,    setSavingsAmount]    = useState("");
  const [reward,           setReward]           = useState("");
  const [consequence,      setConsequence]      = useState("");
  // Wager picker state
  const [rewardId,         setRewardId]         = useState<string>("");
  const [consequenceId,    setConsequenceId]    = useState<string>("");
  const [rewardFavs,       setRewardFavs]       = useState<string[]>([]);
  const [consFavs,         setConsFavs]         = useState<string[]>([]);
  const [recentRwds,       setRecentRwds]       = useState<string[]>([]);
  const [recentCons,       setRecentCons]       = useState<string[]>([]);
  const [customRwds,       setCustomRwds]       = useState<WagerOption[]>([]);
  const [customCons,       setCustomCons]       = useState<WagerOption[]>([]);
  const [enabledPresets,   setEnabledPresets]   = useState<string[]>([]);
  const [customModal,      setCustomModal]      = useState<"reward" | "consequence" | null>(null);
  const [customName,       setCustomName]       = useState("");
  const [customDesc,       setCustomDesc]       = useState("");
  const [cyclingRwdId,     setCyclingRwdId]     = useState<string | null>(null);
  const [cyclingConsId,    setCyclingConsId]    = useState<string | null>(null);
  const surpriseRef  = useRef<ReturnType<typeof setInterval> | null>(null);
  const wagerLoaded  = useRef(false);
  // Reminder state — null means nothing selected yet (required before creating)
  const [reminderPeriod,   setReminderPeriod]   = useState<ReminderPeriod | null>(null);
  const [reminderHour,     setReminderHour]     = useState(8);
  const [reminderMinute,   setReminderMinute]   = useState(0);
  // Devotional-specific state
  const [devotionalFreq,   setDevotionalFreq]   = useState<"daily" | "weekdays" | "weekly">("daily");
  const [bibleTranslation, setBibleTranslation] = useState("NIV");
  const [readingPlan,      setReadingPlan]      = useState("Verse of the Day");

  // ── Computed wager option lists (favorites sorted first) ─────────────────────
  const allRewardOpts = useMemo(() => {
    const extra = enabledPresets.flatMap(pid => PRESET_PACKS.find(p => p.id === pid)?.rewards ?? []);
    const base  = [...REWARD_OPTIONS.filter(o => !o.isCustom), ...extra, ...customRwds];
    const sorted = [...base.filter(o => rewardFavs.includes(o.id)), ...base.filter(o => !rewardFavs.includes(o.id))];
    return [...sorted, REWARD_OPTIONS.find(o => o.isCustom)!];
  }, [rewardFavs, enabledPresets, customRwds]);

  const allConsOpts = useMemo(() => {
    const extra = enabledPresets.flatMap(pid => PRESET_PACKS.find(p => p.id === pid)?.consequences ?? []);
    const base  = [...CONSEQUENCE_OPTIONS.filter(o => !o.isCustom), ...extra, ...customCons];
    const sorted = [...base.filter(o => consFavs.includes(o.id)), ...base.filter(o => !consFavs.includes(o.id))];
    return [...sorted, CONSEQUENCE_OPTIONS.find(o => o.isCustom)!];
  }, [consFavs, enabledPresets, customCons]);

  // Helper text for the selected option — surfaces the "winner chooses" options'
  // agree-together description right where the couple picks it.
  const selectedRewardDesc = useMemo(() => allRewardOpts.find(o => o.id === rewardId)?.description, [allRewardOpts, rewardId]);
  const selectedConsDesc   = useMemo(() => allConsOpts.find(o => o.id === consequenceId)?.description, [allConsOpts, consequenceId]);

  // ── Wager persistence ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (wagerLoaded.current) return;
    wagerLoaded.current = true;
    AsyncStorage.multiGet(Object.values(WK)).then(pairs => {
      try { if (pairs[0][1]) setRewardFavs(JSON.parse(pairs[0][1]));  } catch {}
      try { if (pairs[1][1]) setConsFavs(JSON.parse(pairs[1][1]));    } catch {}
      try { if (pairs[2][1]) setRecentRwds(JSON.parse(pairs[2][1]));  } catch {}
      try { if (pairs[3][1]) setRecentCons(JSON.parse(pairs[3][1]));  } catch {}
      try { if (pairs[4][1]) setCustomRwds(JSON.parse(pairs[4][1]));  } catch {}
      try { if (pairs[5][1]) setCustomCons(JSON.parse(pairs[5][1]));  } catch {}
    }).catch(() => {});
  }, []);

  useEffect(() => () => { if (surpriseRef.current) clearInterval(surpriseRef.current); }, []);

  const toggleRewardFav = (id: string) => {
    setRewardFavs(prev => {
      const next = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id];
      AsyncStorage.setItem(WK.rewardFavs, JSON.stringify(next)).catch(() => {});
      return next;
    });
  };

  const toggleConsFav = (id: string) => {
    setConsFavs(prev => {
      const next = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id];
      AsyncStorage.setItem(WK.consFavs, JSON.stringify(next)).catch(() => {});
      return next;
    });
  };

  const addToRecent = (type: "reward" | "consequence", id: string) => {
    if (type === "reward") {
      setRecentRwds(prev => {
        const next = [id, ...prev.filter(x => x !== id)].slice(0, 5);
        AsyncStorage.setItem(WK.recentRwds, JSON.stringify(next)).catch(() => {});
        return next;
      });
    } else {
      setRecentCons(prev => {
        const next = [id, ...prev.filter(x => x !== id)].slice(0, 5);
        AsyncStorage.setItem(WK.recentCons, JSON.stringify(next)).catch(() => {});
        return next;
      });
    }
  };

  const clearRecents = (type: "reward" | "consequence") => {
    if (type === "reward") {
      setRecentRwds([]);
      AsyncStorage.removeItem(WK.recentRwds).catch(() => {});
    } else {
      setRecentCons([]);
      AsyncStorage.removeItem(WK.recentCons).catch(() => {});
    }
  };

  const selectReward = (opt: WagerOption) => {
    if (opt.isCustom) { setCustomModal("reward"); return; }
    setRewardId(opt.id);
    setReward(opt.label);
    addToRecent("reward", opt.id);
  };

  const selectConsequence = (opt: WagerOption) => {
    if (opt.isCustom) { setCustomModal("consequence"); return; }
    setConsequenceId(opt.id);
    setConsequence(opt.label);
    addToRecent("consequence", opt.id);
  };

  const saveCustomOption = () => {
    if (!customName.trim()) return;
    const id  = `custom-${Date.now()}`;
    const opt: WagerOption = { id, label: customName.trim(), icon: "pencil-outline", description: customDesc.trim() || undefined };
    if (customModal === "reward") {
      const next = [...customRwds, opt];
      setCustomRwds(next);
      AsyncStorage.setItem(WK.customRwds, JSON.stringify(next)).catch(() => {});
      setRewardId(id); setReward(opt.label);
      addToRecent("reward", id);
    } else {
      const next = [...customCons, opt];
      setCustomCons(next);
      AsyncStorage.setItem(WK.customCons, JSON.stringify(next)).catch(() => {});
      setConsequenceId(id); setConsequence(opt.label);
      addToRecent("consequence", id);
    }
    setCustomModal(null); setCustomName(""); setCustomDesc("");
  };

  // "Surprise Me" draws from the shared shuffle-bag randomizer (lib/
  // outcomeRandomizer.ts) instead of a plain Math.random pick, so the couple
  // never sees the same reward/consequence twice in a row (or within the
  // last 5) — the spin animation is still purely cosmetic and starts only
  // once we already know the real (non-repeating) landing target.
  const runSurpriseReward = async () => {
    if (surpriseRef.current) clearInterval(surpriseRef.current);
    const pickable = allRewardOpts.filter(o => !o.isCustom);
    if (!pickable.length || !outcomeCoupleId) return;
    let target: WagerOption;
    try {
      const drawnId = await drawFromBag(outcomeCoupleId, "goal_reward", REWARD_POOL.map(r => r.id));
      target = pickable.find(o => o.id === drawnId) ?? pickable[Math.floor(Math.random() * pickable.length)];
    } catch {
      target = pickable[Math.floor(Math.random() * pickable.length)];
    }
    let count = 0;
    surpriseRef.current = setInterval(() => {
      setCyclingRwdId(pickable[count % pickable.length].id);
      count++;
      if (count >= 14) {
        clearInterval(surpriseRef.current!);
        surpriseRef.current = null;
        setCyclingRwdId(null);
        setRewardId(target.id); setReward(target.label);
        addToRecent("reward", target.id);
      }
    }, 70);
  };

  const runSurpriseConsequence = async () => {
    if (surpriseRef.current) clearInterval(surpriseRef.current);
    const pickable = allConsOpts.filter(o => !o.isCustom);
    if (!pickable.length || !outcomeCoupleId) return;
    let target: WagerOption;
    try {
      const drawnId = await drawFromBag(outcomeCoupleId, "goal_consequence", CONSEQUENCE_POOL.map(c => c.id));
      target = pickable.find(o => o.id === drawnId) ?? pickable[Math.floor(Math.random() * pickable.length)];
    } catch {
      target = pickable[Math.floor(Math.random() * pickable.length)];
    }
    let count = 0;
    surpriseRef.current = setInterval(() => {
      setCyclingConsId(pickable[count % pickable.length].id);
      count++;
      if (count >= 14) {
        clearInterval(surpriseRef.current!);
        surpriseRef.current = null;
        setCyclingConsId(null);
        setConsequenceId(target.id); setConsequence(target.label);
        addToRecent("consequence", target.id);
      }
    }, 70);
  };

  const togglePreset = (packId: string) => {
    setEnabledPresets(prev => prev.includes(packId) ? prev.filter(x => x !== packId) : [...prev, packId]);
  };

  const applyTemplateDefaults = (t: WizardTemplate) => {
    setStreakFreq(t.streakFreq ?? "daily");
    setStreakPerWeek(t.streakPerWeek ?? 3);
    setDateFreq(t.dateFreq ?? "biweekly");
    setWalkTarget(t.walkTarget ?? 3);
    setSavingsAmount(t.savingsTarget ? String(t.savingsTarget) : "");
    setReward(""); setConsequence("");
    setRewardId(""); setConsequenceId("");
    setReminderPeriod(null);
    setReminderHour(8);
    setReminderMinute(0);
    setDevotionalFreq("daily");
    setBibleTranslation("NIV");
    setReadingPlan("Verse of the Day");
  };

  const selectReminderPeriod = (p: ReminderPeriod) => {
    const meta = REMINDER_PERIODS.find(r => r.id === p)!;
    setReminderPeriod(p);
    if (reminderPeriod !== p) {
      setReminderHour(meta.defaultHour);
      setReminderMinute(meta.defaultMinute);
    }
  };

  // Initialize state when modal opens
  const prevVisibleRef = useRef(false);
  React.useEffect(() => {
    const wasVisible = prevVisibleRef.current;
    prevVisibleRef.current = visible;
    if (visible && !wasVisible) {
      if (initialTemplateId) {
        const t = TEMPLATES.find(tmpl => tmpl.id === initialTemplateId) ?? null;
        if (t) {
          setTemplate(t);
          applyTemplateDefaults(t);
          setCategoryId(t.categoryId);
          setStep(3);
        }
      } else if (initialCategoryId) {
        setCategoryId(initialCategoryId);
        setStep(2);
      } else {
        setStep(1);
        setCategoryId("");
        setTemplate(null);
      }
    }
  }, [visible]);

  // Slide animation
  const slideX = useRef(new Animated.Value(0)).current;

  const navigate = useCallback((nextStep: 1 | 2 | 3, back = false) => {
    const out = back ? W : -W;
    const inn = back ? -W : W;
    Animated.timing(slideX, { toValue: out, duration: 200, useNativeDriver: true }).start(() => {
      setStep(nextStep);
      slideX.setValue(inn);
      Animated.spring(slideX, { toValue: 0, damping: 22, stiffness: 240, useNativeDriver: true }).start();
    });
  }, [slideX]);

  const handleClose = () => {
    setStep(1);
    setCategoryId("");
    setTemplate(null);
    setSuccess(false);
    setSavingsAmount(""); setReward(""); setConsequence("");
    setRewardId(""); setConsequenceId("");
    setEnabledPresets([]);
    setCyclingRwdId(null); setCyclingConsId(null);
    setCustomModal(null); setCustomName(""); setCustomDesc("");
    if (surpriseRef.current) { clearInterval(surpriseRef.current); surpriseRef.current = null; }
    setReminderPeriod(null); setReminderHour(8); setReminderMinute(0);
    setDevotionalFreq("daily"); setBibleTranslation("NIV"); setReadingPlan("Verse of the Day");
    onClose();
  };

  const selectCategory = (cat: WizardCategory) => {
    setCategoryId(cat.id);
    navigate(2);
  };

  const selectTemplate = (t: WizardTemplate) => {
    setTemplate(t);
    applyTemplateDefaults(t);
    // Always go to step 3 so user can configure reminder
    navigate(3);
  };

  const createGoal = async (
    tmpl: WizardTemplate,
    period: ReminderPeriod | null,
    hour: number,
    minute: number,
    overrides: {
      streakFreq?: "daily" | "weekly"; streakPerWeek?: number;
      dateFreq?: "weekly" | "biweekly" | "monthly"; walkTarget?: number;
      savingsAmount?: string; reward?: string; consequence?: string;
      devotionalFreq?: "daily" | "weekdays" | "weekly";
      bibleTranslation?: string; readingPlan?: string;
    },
  ) => {
    const reminderObj = period
      ? { frequency: "daily" as const, hour, minute }
      : undefined;

    let goalId: string | undefined;

    if (tmpl.goalType === "challenge") {
      addChallenge({
        title:        tmpl.title,
        category:     tmpl.challengeCategory ?? "Custom",
        reward:       overrides.reward        ?? tmpl.challengeReward        ?? "🏆 Winner's choice",
        consequence:  overrides.consequence   ?? tmpl.challengeConsequence   ?? "🫡 Loser's consequence",
        total:        tmpl.challengeTotal     ?? 5,
        verification: "self_confirmed",
      }).catch(() => {});
    } else if (tmpl.goalType === "prayer" || tmpl.goalType === "meditation") {
      const isDevotional = tmpl.configType === "devotional";
      let sf: "daily" | "weekly";
      let spw: number | undefined;
      if (isDevotional) {
        const df = overrides.devotionalFreq ?? "daily";
        sf  = df === "weekly" ? "weekly" : "daily";
        spw = df === "weekdays" ? 5 : df === "weekly" ? (overrides.streakPerWeek ?? 1) : undefined;
      } else {
        sf  = overrides.streakFreq    ?? tmpl.streakFreq    ?? "daily";
        spw = overrides.streakPerWeek ?? tmpl.streakPerWeek ?? 3;
      }
      goalId = addGoal({
        type: tmpl.goalType, emoji: tmpl.emoji, title: tmpl.title, progress: 0,
        gradientColors: tmpl.gradient,
        frequency: sf, targetPerWeek: spw,
        currentStreak: 0, longestStreak: 0, totalSessions: 0,
        p1LastCompleted: null, p2LastCompleted: null,
        reminder: reminderObj,
        ...(isDevotional && {
          bibleTranslation: overrides.bibleTranslation ?? "NIV",
          readingPlan:      overrides.readingPlan      ?? "Verse of the Day",
          tags:             ["devotional", "scripture", "faith", "reading"],
        }),
      });
    } else if (tmpl.goalType === "date-night") {
      goalId = addGoal({
        type: "date-night", emoji: tmpl.emoji, title: tmpl.title, progress: 0,
        gradientColors: tmpl.gradient,
        dateFrequency: overrides.dateFreq ?? tmpl.dateFreq ?? "biweekly",
        datesCompleted: 0, dateStreak: 0, lastDateNight: null, nextDateNight: null,
        reminder: reminderObj,
      });
    } else if (tmpl.goalType === "walk") {
      goalId = addGoal({
        type: "walk", emoji: tmpl.emoji, title: tmpl.title, progress: 0,
        gradientColors: tmpl.gradient,
        weeklyWalkTarget: overrides.walkTarget ?? tmpl.walkTarget ?? 3,
        p1Walks: 0, p2Walks: 0, walkStreak: 0, totalWalks: 0,
        reminder: reminderObj,
      });
    } else if (tmpl.goalType === "savings") {
      const amt = (parseFloat(overrides.savingsAmount ?? "") || tmpl.savingsTarget) ?? 1000;
      goalId = addGoal({
        type: "savings", emoji: tmpl.emoji, title: tmpl.title, progress: 0,
        gradientColors: tmpl.gradient,
        targetAmount: amt, currentAmount: 0,
        p1Contribution: 0, p2Contribution: 0, targetDate: null,
        reminder: reminderObj,
      });
    } else {
      goalId = addGoal({
        type: "standard", emoji: tmpl.emoji, title: tmpl.title, progress: 0,
        gradientColors: tmpl.gradient,
        reminder: reminderObj,
      });
    }

    // Schedule local notification if reminder was set
    if (goalId && reminderObj) {
      try {
        const granted = await requestPermissions();
        if (granted) {
          await scheduleGoalSpecificReminder(
            { id: goalId, type: tmpl.goalType, title: tmpl.title, emoji: tmpl.emoji, progress: 0, reminder: reminderObj },
            user?.name ?? "You",
          );
        }
      } catch {}
    }

    // Success flash
    setSuccess(true);
    setTimeout(() => {
      setSuccess(false);
      handleClose();
    }, 900);
  };

  const handleCreate = () => {
    if (!template) return;
    const needsReminder = template.configType !== "challenge";
    if (needsReminder && !reminderPeriod) return;
    createGoal(template, reminderPeriod, reminderHour, reminderMinute, {
      streakFreq, streakPerWeek, dateFreq, walkTarget,
      savingsAmount, reward, consequence,
      devotionalFreq, bibleTranslation, readingPlan,
    });
  };

  const currentCategory = CATEGORIES.find(c => c.id === categoryId);
  const categoryTemplates = TEMPLATES.filter(t =>
    t.categoryId === categoryId && (!t.coupleOnly || isCouple)
  );

  // ── Success screen ──────────────────────────────────────────────────────────
  if (success) {
    return (
      <Modal visible animationType="none" transparent>
        <View style={[S.successOverlay]}>
          <View style={S.successBox}>
            <Text style={S.successIcon}>✅</Text>
            <Text style={S.successTitle}>
              {template?.goalType === "challenge" ? "Challenge Created!" : "Goal Created!"}
            </Text>
            <Text style={S.successSub}>{template?.title}</Text>
          </View>
        </View>
      </Modal>
    );
  }

  // ── Step 1 — Category ───────────────────────────────────────────────────────
  const renderStep1 = () => (
    <View style={S.stepWrap}>
      <Text style={[S.stepTitle, { color: colors.foreground }]}>What do you want to work on?</Text>
      <Text style={[S.stepSub, { color: colors.mutedForeground }]}>Choose a category to get started</Text>
      <View style={S.catGrid}>
        {CATEGORIES.slice(0, 6).map(cat => (
          <Pressable key={cat.id} style={S.catCard} onPress={() => selectCategory(cat)}>
            <LinearGradient colors={cat.gradient} style={S.catGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
              <Text style={S.catEmoji}>{cat.emoji}</Text>
            </LinearGradient>
            <Text style={[S.catLabel, { color: colors.foreground }]}>{cat.label}</Text>
          </Pressable>
        ))}
      </View>
      {/* Challenge as full-width accent card */}
      <Pressable onPress={() => selectCategory(CATEGORIES[6])} style={S.challengeCard}>
        <LinearGradient colors={["#F59E0B", "#EF4444"]} style={S.challengeCardGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <View style={S.challengeCardIcon}>
              <Text style={{ fontSize: 26 }}>🏆</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={S.challengeCardTitle}>Start a Challenge</Text>
              <Text style={S.challengeCardSub}>Compete with your partner and raise the stakes</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.9)" />
          </View>
        </LinearGradient>
      </Pressable>
    </View>
  );

  // ── Step 2 — Templates ──────────────────────────────────────────────────────
  const renderStep2 = () => (
    <View style={S.stepWrap}>
      {currentCategory && (
        <>
          <View style={S.step2Header}>
            <LinearGradient colors={currentCategory.gradient} style={S.step2EmojiCircle} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
              <Text style={{ fontSize: 22 }}>{currentCategory.emoji}</Text>
            </LinearGradient>
            <View style={{ flex: 1 }}>
              <Text style={[S.stepTitle, { color: colors.foreground, marginBottom: 0 }]}>{currentCategory.label}</Text>
              <Text style={[S.stepSub, { color: colors.mutedForeground }]}>Pick a template to start</Text>
            </View>
          </View>
          <View style={S.templateList}>
            {categoryTemplates.map(t => (
              <Pressable key={t.id} style={[S.templateRow, { backgroundColor: colors.card, borderColor: colors.border + "60" }]} onPress={() => selectTemplate(t)}>
                <LinearGradient colors={t.gradient} style={S.templateEmoji} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                  <Text style={{ fontSize: 18 }}>{t.emoji}</Text>
                </LinearGradient>
                <View style={{ flex: 1 }}>
                  <Text style={[S.templateTitle, { color: colors.foreground }]}>{t.title}</Text>
                  <Text style={[S.templateTagline, { color: colors.mutedForeground }]}>{t.tagline}</Text>
                </View>
                <View style={[S.templateBadge, { backgroundColor: t.goalType === "challenge" ? colors.goldTint : colors.primary + "18" }]}>
                  <Text style={[S.templateBadgeText, { color: t.goalType === "challenge" ? colors.gold : colors.primary }]}>
                    {t.goalType === "challenge" ? "Challenge" : t.configType === "none" ? "Quick Add" : "Goal"}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        </>
      )}
    </View>
  );

  // ── Step 3 — Config ─────────────────────────────────────────────────────────
  const renderStep3 = () => {
    if (!template) return null;
    return (
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView contentContainerStyle={S.stepWrap} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {/* Template preview */}
          <View style={[S.templatePreview, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
            <LinearGradient colors={template.gradient} style={S.templatePreviewEmoji} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
              <Text style={{ fontSize: 22 }}>{template.emoji}</Text>
            </LinearGradient>
            <View style={{ flex: 1 }}>
              <Text style={[S.templatePreviewTitle, { color: colors.foreground }]}>{template.title}</Text>
              <Text style={[S.templatePreviewSub, { color: colors.mutedForeground }]}>{template.tagline}</Text>
            </View>
          </View>

          {/* Why This Matters — shown for recommended goals */}
          {!!template.why && (
            <View style={[S.whyBox, { backgroundColor: colors.primary + "0C", borderColor: colors.primary + "25" }]}>
              <Text style={[S.whyTitle, { color: colors.primary }]}>Why This Matters</Text>
              <Text style={[S.whyText, { color: colors.foreground }]}>{template.why}</Text>
            </View>
          )}

          {/* Suggested Game Plan */}
          {!!template.plan && (
            <View style={[S.planBox, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
              <Text style={[S.planTitle, { color: colors.mutedForeground }]}>Suggested Game Plan</Text>
              <Text style={[S.planText, { color: colors.foreground }]}>{template.plan}</Text>
            </View>
          )}

          {/* ── Devotional config ─────────────────────────────────────── */}
          {template.configType === "devotional" && (
            <>
              {/* Frequency */}
              <Text style={[S.fieldLabel, { color: colors.mutedForeground }]}>Frequency</Text>
              <View style={S.chipRow}>
                {([["daily","Daily"],["weekdays","Weekdays"],["weekly","Weekly"]] as const).map(([f, l]) => (
                  <Pressable key={f}
                    style={[S.chip, devotionalFreq === f && { backgroundColor: colors.primary + "18", borderColor: colors.primary }]}
                    onPress={() => setDevotionalFreq(f)}
                  >
                    <Text style={[S.chipText, { color: devotionalFreq === f ? colors.primary : colors.mutedForeground }]}>{l}</Text>
                  </Pressable>
                ))}
              </View>

              {/* Bible Translation */}
              <Text style={[S.fieldLabel, { color: colors.mutedForeground }]}>Bible Translation</Text>
              <View style={S.chipRow}>
                {(["NIV","ESV","NLT","NKJV","KJV","CSB","NASB"] as const).map(t => (
                  <Pressable key={t}
                    style={[S.chip, S.chipSm, bibleTranslation === t && { backgroundColor: colors.primary + "18", borderColor: colors.primary }]}
                    onPress={() => setBibleTranslation(t)}
                  >
                    <Text style={[S.chipText, { color: bibleTranslation === t ? colors.primary : colors.mutedForeground }]}>{t}</Text>
                  </Pressable>
                ))}
              </View>

              {/* Reading Plan */}
              <Text style={[S.fieldLabel, { color: colors.mutedForeground }]}>Reading Plan</Text>
              <View style={S.chipRow}>
                {["Verse of the Day","New Testament in a Year","Bible in a Year","Marriage Devotional","Psalms","Proverbs","Custom Plan"].map(plan => (
                  <Pressable key={plan}
                    style={[S.chip, readingPlan === plan && { backgroundColor: colors.primary + "18", borderColor: colors.primary }]}
                    onPress={() => setReadingPlan(plan)}
                  >
                    <Text style={[S.chipText, { fontSize: 13, color: readingPlan === plan ? colors.primary : colors.mutedForeground }]}>{plan}</Text>
                  </Pressable>
                ))}
              </View>

              {/* Auto Tracking info box */}
              <View style={[S.autoTrackBox, { backgroundColor: colors.purpleTint, borderColor: colors.purpleBorder }]}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}>
                  <Text style={{ fontSize: 16 }}>📖</Text>
                  <Text style={[S.fieldLabel, { color: colors.purple }]}>Auto Tracking</Text>
                </View>
                <Text style={{ fontSize: 13, color: colors.foreground, lineHeight: 20 }}>
                  Reading today's devotional inside Us+ will automatically update this goal.{"\n"}No manual check-off required.
                </Text>
              </View>
            </>
          )}

          {/* Streak frequency */}
          {template.configType === "streak" && (
            <>
              <Text style={[S.fieldLabel, { color: colors.mutedForeground }]}>How often?</Text>
              <View style={S.chipRow}>
                {(["daily", "weekly"] as const).map(f => (
                  <Pressable key={f} style={[S.chip, streakFreq === f && { backgroundColor: colors.primary + "18", borderColor: colors.primary }]} onPress={() => setStreakFreq(f)}>
                    <Text style={[S.chipText, { color: streakFreq === f ? colors.primary : colors.mutedForeground }]}>
                      {f === "daily" ? "Every Day" : "Weekly"}
                    </Text>
                  </Pressable>
                ))}
              </View>
              {streakFreq === "weekly" && (
                <>
                  <Text style={[S.fieldLabel, { color: colors.mutedForeground }]}>Times per week</Text>
                  <View style={S.chipRow}>
                    {[2, 3, 4, 5, 6, 7].map(n => (
                      <Pressable key={n} style={[S.chip, S.chipSm, streakPerWeek === n && { backgroundColor: colors.primary + "18", borderColor: colors.primary }]} onPress={() => setStreakPerWeek(n)}>
                        <Text style={[S.chipText, { color: streakPerWeek === n ? colors.primary : colors.mutedForeground }]}>{n}×</Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              )}
            </>
          )}

          {/* Date night frequency */}
          {template.configType === "date-night" && (
            <>
              <Text style={[S.fieldLabel, { color: colors.mutedForeground }]}>How often?</Text>
              {([["weekly","Every Week"],["biweekly","Every 2 Weeks"],["monthly","Once a Month"]] as const).map(([f, l]) => (
                <Pressable key={f} style={[S.optionRow, { backgroundColor: colors.card, borderColor: dateFreq === f ? colors.primary : colors.border + "60" }, dateFreq === f && { backgroundColor: colors.primary + "10" }]} onPress={() => setDateFreq(f)}>
                  <View style={[S.optionRadio, { borderColor: dateFreq === f ? colors.primary : colors.border }]}>
                    {dateFreq === f && <View style={[S.optionRadioDot, { backgroundColor: colors.primary }]} />}
                  </View>
                  <Text style={[S.optionLabel, { color: dateFreq === f ? colors.primary : colors.foreground }]}>{l}</Text>
                </Pressable>
              ))}
            </>
          )}

          {/* Walk target */}
          {template.configType === "walk" && (
            <>
              <Text style={[S.fieldLabel, { color: colors.mutedForeground }]}>Walks per week (each)</Text>
              <View style={S.chipRow}>
                {[2, 3, 4, 5, 7].map(n => (
                  <Pressable key={n} style={[S.chip, S.chipSm, walkTarget === n && { backgroundColor: "#22C55E18", borderColor: "#22C55E" }]} onPress={() => setWalkTarget(n)}>
                    <Text style={[S.chipText, { color: walkTarget === n ? "#22C55E" : colors.mutedForeground }]}>{n}×</Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}

          {/* Savings target */}
          {template.configType === "savings" && (
            <>
              <Text style={[S.fieldLabel, { color: colors.mutedForeground }]}>Target Amount</Text>
              <View style={[S.amountRow, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}>
                <Text style={[S.amountDollar, { color: colors.mutedForeground }]}>$</Text>
                <TextInput
                  style={[S.amountInput, { color: colors.foreground }]}
                  value={savingsAmount}
                  onChangeText={setSavingsAmount}
                  placeholder={String(template.savingsTarget ?? 5000)}
                  placeholderTextColor={colors.mutedForeground}
                  keyboardType="decimal-pad"
                />
              </View>
              {/* Quick presets */}
              <View style={S.chipRow}>
                {["1000","2500","5000","10000"].map(v => (
                  <Pressable key={v} style={[S.chip, S.chipSm, savingsAmount === v && { backgroundColor: "#F59E0B18", borderColor: "#F59E0B" }]} onPress={() => setSavingsAmount(v)}>
                    <Text style={[S.chipText, { color: savingsAmount === v ? "#F59E0B" : colors.mutedForeground }]}>${parseInt(v).toLocaleString()}</Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}

          {/* ── Challenge: Winner Gets + Loser Must picker ──────────────── */}
          {template.configType === "challenge" && (
            <>
              {/* WINNER GETS */}
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Text style={[S.wagerSectionLabel, { color: colors.foreground }]}>{"🏆 Winner's Prize"}</Text>
                {recentRwds.length > 0 && (
                  <Pressable onPress={() => clearRecents("reward")} hitSlop={8}>
                    <Text style={{ fontSize: 11, color: colors.mutedForeground, fontWeight: "600" }}>Clear Recent</Text>
                  </Pressable>
                )}
              </View>

              {/* Recent rewards */}
              {recentRwds.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: -6 }}>
                  <View style={{ flexDirection: "row", gap: 8, paddingVertical: 4 }}>
                    {recentRwds.map(id => {
                      const opt = allRewardOpts.find(o => o.id === id);
                      if (!opt) return null;
                      const active = rewardId === id;
                      return (
                        <Pressable key={id} onPress={() => selectReward(opt)}
                          style={[S.recentChip, { backgroundColor: active ? colors.primary + "18" : colors.card, borderColor: active ? colors.primary : colors.border + "50" }]}>
                          <Ionicons name={opt.icon} size={11} color={active ? colors.primary : colors.mutedForeground} />
                          <Text style={{ fontSize: 11, fontWeight: "600", color: active ? colors.primary : colors.mutedForeground }}>{opt.label}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </ScrollView>
              )}

              {/* Reward grid */}
              <View style={S.wagerGrid}>
                {allRewardOpts.map(opt => {
                  const isSelected = rewardId === opt.id;
                  const isCycling  = cyclingRwdId === opt.id;
                  const active     = isSelected || isCycling;
                  const isFav      = rewardFavs.includes(opt.id);
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => selectReward(opt)}
                      style={[S.wagerCard,
                        { backgroundColor: active ? colors.primary + "12" : colors.card },
                        active
                          ? { borderColor: colors.primary, borderWidth: 2, shadowColor: colors.primary, shadowOpacity: 0.22, shadowRadius: 8, elevation: 4 }
                          : { borderColor: colors.border + "50", borderWidth: 1 },
                      ]}
                    >
                      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                        <Ionicons name={opt.icon} size={21} color={active ? colors.primary : opt.isCustom ? colors.mutedForeground : colors.foreground} />
                        {opt.isCustom ? (
                          <Ionicons name="chevron-forward" size={13} color={colors.mutedForeground} />
                        ) : (
                          <Pressable onPress={() => toggleRewardFav(opt.id)} hitSlop={10}>
                            <Ionicons name={isFav ? "star" : "star-outline"} size={13} color={isFav ? "#F59E0B" : colors.border + "80"} />
                          </Pressable>
                        )}
                      </View>
                      <Text style={[S.wagerCardLabel, { color: active ? colors.primary : opt.isCustom ? colors.mutedForeground : colors.foreground }]} numberOfLines={2}>
                        {opt.label}
                      </Text>
                      {active && !opt.isCustom && (
                        <Ionicons name="checkmark-circle" size={13} color={colors.primary} style={{ alignSelf: "flex-end", marginTop: 4 }} />
                      )}
                    </Pressable>
                  );
                })}
              </View>

              {/* Surprise Me — Reward */}
              <Pressable
                style={[S.surpriseBtn, { backgroundColor: colors.card, borderColor: colors.primary + "50" }]}
                onPress={runSurpriseReward}
                disabled={!!(cyclingRwdId || cyclingConsId)}
              >
                <Ionicons name="shuffle-outline" size={17} color={colors.primary} />
                <Text style={[S.surpriseBtnText, { color: colors.primary }]}>Surprise Me</Text>
                {reward ? (
                  <View style={[S.surprisePill, { backgroundColor: colors.primary + "18" }]}>
                    <Text style={{ fontSize: 10, fontWeight: "700", color: colors.primary }} numberOfLines={1}>{reward}</Text>
                  </View>
                ) : null}
              </Pressable>

              {selectedRewardDesc ? (
                <View style={S.wagerHintRow}>
                  <Ionicons name="information-circle-outline" size={13} color={colors.mutedForeground} />
                  <Text style={[S.wagerHint, { color: colors.mutedForeground }]}>{selectedRewardDesc}</Text>
                </View>
              ) : null}

              {/* LOSER MUST */}
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4 }}>
                <Text style={[S.wagerSectionLabel, { color: colors.foreground }]}>{"😈 Loser's Challenge"}</Text>
                {recentCons.length > 0 && (
                  <Pressable onPress={() => clearRecents("consequence")} hitSlop={8}>
                    <Text style={{ fontSize: 11, color: colors.mutedForeground, fontWeight: "600" }}>Clear Recent</Text>
                  </Pressable>
                )}
              </View>

              {/* Recent consequences */}
              {recentCons.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: -6 }}>
                  <View style={{ flexDirection: "row", gap: 8, paddingVertical: 4 }}>
                    {recentCons.map(id => {
                      const opt = allConsOpts.find(o => o.id === id);
                      if (!opt) return null;
                      const active = consequenceId === id;
                      return (
                        <Pressable key={id} onPress={() => selectConsequence(opt)}
                          style={[S.recentChip, { backgroundColor: active ? colors.primary + "18" : colors.card, borderColor: active ? colors.primary : colors.border + "50" }]}>
                          <Ionicons name={opt.icon} size={11} color={active ? colors.primary : colors.mutedForeground} />
                          <Text style={{ fontSize: 11, fontWeight: "600", color: active ? colors.primary : colors.mutedForeground }}>{opt.label}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </ScrollView>
              )}

              {/* Consequence grid */}
              <View style={S.wagerGrid}>
                {allConsOpts.map(opt => {
                  const isSelected = consequenceId === opt.id;
                  const isCycling  = cyclingConsId === opt.id;
                  const active     = isSelected || isCycling;
                  const isFav      = consFavs.includes(opt.id);
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => selectConsequence(opt)}
                      style={[S.wagerCard,
                        { backgroundColor: active ? colors.primary + "12" : colors.card },
                        active
                          ? { borderColor: colors.primary, borderWidth: 2, shadowColor: colors.primary, shadowOpacity: 0.22, shadowRadius: 8, elevation: 4 }
                          : { borderColor: colors.border + "50", borderWidth: 1 },
                      ]}
                    >
                      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                        <Ionicons name={opt.icon} size={21} color={active ? colors.primary : opt.isCustom ? colors.mutedForeground : colors.foreground} />
                        {opt.isCustom ? (
                          <Ionicons name="chevron-forward" size={13} color={colors.mutedForeground} />
                        ) : (
                          <Pressable onPress={() => toggleConsFav(opt.id)} hitSlop={10}>
                            <Ionicons name={isFav ? "star" : "star-outline"} size={13} color={isFav ? "#F59E0B" : colors.border + "80"} />
                          </Pressable>
                        )}
                      </View>
                      <Text style={[S.wagerCardLabel, { color: active ? colors.primary : opt.isCustom ? colors.mutedForeground : colors.foreground }]} numberOfLines={2}>
                        {opt.label}
                      </Text>
                      {active && !opt.isCustom && (
                        <Ionicons name="checkmark-circle" size={13} color={colors.primary} style={{ alignSelf: "flex-end", marginTop: 4 }} />
                      )}
                    </Pressable>
                  );
                })}
              </View>

              {/* Surprise Me — Consequence */}
              <Pressable
                style={[S.surpriseBtn, { backgroundColor: colors.card, borderColor: colors.primary + "50" }]}
                onPress={runSurpriseConsequence}
                disabled={!!(cyclingRwdId || cyclingConsId)}
              >
                <Ionicons name="shuffle-outline" size={17} color={colors.primary} />
                <Text style={[S.surpriseBtnText, { color: colors.primary }]}>Surprise Me</Text>
                {consequence ? (
                  <View style={[S.surprisePill, { backgroundColor: colors.primary + "18" }]}>
                    <Text style={{ fontSize: 10, fontWeight: "700", color: colors.primary }} numberOfLines={1}>{consequence}</Text>
                  </View>
                ) : null}
              </Pressable>

              {selectedConsDesc ? (
                <View style={S.wagerHintRow}>
                  <Ionicons name="information-circle-outline" size={13} color={colors.mutedForeground} />
                  <Text style={[S.wagerHint, { color: colors.mutedForeground }]}>{selectedConsDesc}</Text>
                </View>
              ) : null}

              {/* Both partners should agree on any open-ended / custom stakes */}
              <View style={S.wagerHintRow}>
                <Ionicons name="people-outline" size={13} color={colors.mutedForeground} />
                <Text style={[S.wagerHint, { color: colors.mutedForeground }]}>
                  Winner's-choice and custom rewards or consequences should be agreed on by both partners — keep them lighthearted and respectful.
                </Text>
              </View>

              {/* COUPLE PRESETS */}
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4 }}>
                <Text style={[S.wagerSectionLabel, { color: colors.foreground }]}>Couple Presets</Text>
              </View>
              <Text style={{ fontSize: 12, color: colors.mutedForeground, marginTop: -10, lineHeight: 18 }}>
                Enable packs to add more options
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={{ flexDirection: "row", gap: 8, paddingVertical: 4 }}>
                  {PRESET_PACKS.map(pack => {
                    const on = enabledPresets.includes(pack.id);
                    return (
                      <Pressable key={pack.id} onPress={() => togglePreset(pack.id)}
                        style={[S.presetChip, { backgroundColor: on ? pack.color + "20" : colors.card, borderColor: on ? pack.color : colors.border + "50" }]}>
                        <Ionicons name={pack.icon} size={13} color={on ? pack.color : colors.mutedForeground} />
                        <Text style={{ fontSize: 12, fontWeight: "700", color: on ? pack.color : colors.mutedForeground }}>{pack.label}</Text>
                        {on && <Ionicons name="checkmark-circle" size={12} color={pack.color} />}
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>
            </>
          )}

          {/* Reminder — required for all non-challenge goals */}
          {template.configType !== "challenge" && (
            <>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Text style={[S.fieldLabel, { color: colors.mutedForeground }]}>Reminder</Text>
                <Text style={{ fontSize: 11, fontWeight: "700", color: colors.primary }}>REQUIRED</Text>
              </View>
              <Text style={{ fontSize: 12, color: colors.mutedForeground, marginTop: -10 }}>
                When should we remind you? (required before creating)
              </Text>

              {/* 2×2 period grid */}
              <View style={S.reminderGrid}>
                {REMINDER_PERIODS.map(p => {
                  const isActive = reminderPeriod === p.id;
                  return (
                    <Pressable
                      key={p.id}
                      style={[S.reminderPeriodBtn, {
                        backgroundColor: isActive ? colors.primary + "16" : colors.card,
                        borderColor: isActive ? colors.primary : colors.border + "60",
                      }]}
                      onPress={() => selectReminderPeriod(p.id)}
                    >
                      <Ionicons name={p.icon} size={22} color={isActive ? colors.primary : colors.mutedForeground} />
                      <Text style={[S.reminderPeriodLabel, { color: isActive ? colors.primary : colors.mutedForeground }]}>
                        {p.label}
                      </Text>
                      {isActive && (
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                          <Text style={[S.reminderTimeText, { color: colors.primary }]}>
                            {fmtTime(reminderHour, reminderMinute)}
                          </Text>
                          <Ionicons name="checkmark-circle" size={12} color={colors.primary} />
                        </View>
                      )}
                    </Pressable>
                  );
                })}
              </View>

              {/* Time slot scroll list (shown after period is selected) */}
              {reminderPeriod && (
                <View style={[S.timeSlotBox, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
                  <Text style={[S.fieldLabel, { color: colors.mutedForeground, marginBottom: 8 }]}>
                    {REMINDER_PERIODS.find(p => p.id === reminderPeriod)?.label} Time
                  </Text>
                  <ScrollView style={{ maxHeight: 220 }} showsVerticalScrollIndicator={false}>
                    {buildSlots(
                      REMINDER_PERIODS.find(p => p.id === reminderPeriod)!.startH,
                      REMINDER_PERIODS.find(p => p.id === reminderPeriod)!.endH,
                    ).map(({ hour, minute }) => {
                      const isSel = reminderHour === hour && reminderMinute === minute;
                      return (
                        <Pressable
                          key={`${hour}:${minute}`}
                          style={[S.timeSlotRow, {
                            backgroundColor: isSel ? colors.primary + "14" : "transparent",
                            borderRadius: 10, marginHorizontal: 2, marginVertical: 1,
                          }]}
                          onPress={() => { setReminderHour(hour); setReminderMinute(minute); }}
                        >
                          <Text style={[S.timeSlotText, { color: isSel ? colors.primary : colors.foreground, fontWeight: isSel ? "800" : "500" }]}>
                            {fmtTime(hour, minute)}
                          </Text>
                          {isSel && <Ionicons name="checkmark-circle" size={18} color={colors.primary} />}
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              )}
            </>
          )}

          {/* Create button — disabled until reminder is set for non-challenges */}
          {(() => {
            const needsReminder = template.configType !== "challenge";
            const canCreate = !needsReminder || reminderPeriod !== null;
            return (
              <Pressable style={[S.createBtn, { opacity: canCreate ? 1 : 0.42 }]} onPress={canCreate ? handleCreate : undefined}>
                <LinearGradient colors={template.gradient} style={S.createBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                  <Text style={S.createBtnText}>
                    {template.goalType === "challenge"
                      ? "Start Challenge 🏆"
                      : canCreate
                      ? "Create Goal ✓"
                      : "Select a Reminder to Continue"}
                  </Text>
                </LinearGradient>
              </Pressable>
            );
          })()}
        </ScrollView>
      </KeyboardAvoidingView>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={handleClose}>
      <View style={[S.container, { backgroundColor: colors.background }]}>
        {/* Header */}
        <View style={[S.header, { borderBottomColor: colors.border + "40" }]}>
          {step === 1 || (step === 3 && !!initialTemplateId) ? (
            <Pressable onPress={handleClose} style={S.headerBtn}>
              <Ionicons name="close" size={22} color={colors.foreground} />
            </Pressable>
          ) : (
            <Pressable onPress={() => navigate(step === 3 ? 2 : 1, true)} style={S.headerBtn}>
              <Ionicons name="arrow-back" size={22} color={colors.foreground} />
            </Pressable>
          )}
          <View style={S.progressBar}>
            {[1, 2, 3].map(s => (
              <View
                key={s}
                style={[S.progressDot, {
                  backgroundColor: s <= step ? colors.primary : colors.border + "60",
                  width: s === step ? 24 : 8,
                }]}
              />
            ))}
          </View>
          <View style={S.headerBtn} />
        </View>

        {/* Animated step content */}
        <Animated.View style={[S.content, { transform: [{ translateX: slideX }] }]}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
            {step === 1 && renderStep1()}
            {step === 2 && renderStep2()}
            {step === 3 && renderStep3()}
          </ScrollView>
        </Animated.View>

        {/* Custom option bottom sheet overlay */}
        {customModal && (
          <Pressable style={S.customOverlay} onPress={() => { setCustomModal(null); setCustomName(""); setCustomDesc(""); }}>
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ width: "100%" }}>
              <Pressable onPress={() => {}} style={[S.customSheet, { backgroundColor: colors.card }]}>
                <View style={S.customSheetHandle} />
                <Text style={[S.customSheetTitle, { color: colors.foreground }]}>
                  {customModal === "reward" ? "Custom Reward" : "Custom Consequence"}
                </Text>
                <Text style={{ fontSize: 13, color: colors.mutedForeground, lineHeight: 19 }}>
                  {customModal === "reward"
                    ? "e.g. \"Winner picks the next vacation destination\""
                    : "e.g. \"Loser gives a 30-minute massage\""}
                </Text>
                <TextInput
                  style={[S.customInput, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border + "60" }]}
                  value={customName}
                  onChangeText={setCustomName}
                  placeholder={customModal === "reward" ? "Reward name" : "Consequence name"}
                  placeholderTextColor={colors.mutedForeground}
                  autoFocus
                  returnKeyType="next"
                />
                <TextInput
                  style={[S.customInput, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border + "60", minHeight: 70, textAlignVertical: "top" }]}
                  value={customDesc}
                  onChangeText={setCustomDesc}
                  placeholder="Description (optional)"
                  placeholderTextColor={colors.mutedForeground}
                  multiline
                />
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <Pressable
                    onPress={() => { setCustomModal(null); setCustomName(""); setCustomDesc(""); }}
                    style={[{ flex: 1, borderRadius: 14, borderWidth: 1, borderColor: colors.border + "60", paddingVertical: 15, alignItems: "center" }]}
                  >
                    <Text style={{ fontSize: 15, fontWeight: "700", color: colors.mutedForeground }}>Cancel</Text>
                  </Pressable>
                  <Pressable onPress={saveCustomOption} style={[S.customSaveBtn, { flex: 2, opacity: customName.trim() ? 1 : 0.4 }]} disabled={!customName.trim()}>
                    <LinearGradient colors={template?.gradient ?? ["#F0427A", "#8B5CF6"]} style={S.customSaveBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                      <Text style={S.customSaveBtnText}>Save & Select</Text>
                    </LinearGradient>
                  </Pressable>
                </View>
              </Pressable>
            </KeyboardAvoidingView>
          </Pressable>
        )}
      </View>
    </Modal>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  container:    { flex: 1 },
  header:       { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 56, paddingBottom: 12, borderBottomWidth: 1 },
  headerBtn:    { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  progressBar:  { flexDirection: "row", alignItems: "center", gap: 6 },
  progressDot:  { height: 8, borderRadius: 4 },
  content:      { flex: 1 },
  stepWrap:     { padding: 24, gap: 16, paddingBottom: 40 },
  stepTitle:    { fontSize: 22, fontWeight: "800", letterSpacing: -0.5, marginBottom: 2 },
  stepSub:      { fontSize: 14 },
  // Category grid
  catGrid:      { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  catCard:      { width: "47%", alignItems: "center", gap: 10, backgroundColor: c.card, borderRadius: 20, padding: 20, borderWidth: 1, borderColor: c.border + "50", shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 8, elevation: 2 },
  catGrad:      { width: 56, height: 56, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  catEmoji:     { fontSize: 26 },
  catLabel:     { fontSize: 13, fontWeight: "700", textAlign: "center" },
  // Challenge card
  challengeCard:      { borderRadius: 20, overflow: "hidden", shadowColor: "#F59E0B", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 12, elevation: 4 },
  challengeCardGrad:  { padding: 18 },
  challengeCardIcon:  { width: 52, height: 52, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" },
  challengeCardTitle: { fontSize: 17, fontWeight: "800", color: "#fff" },
  challengeCardSub:   { fontSize: 12, color: "rgba(255,255,255,0.85)", marginTop: 2 },
  // Step 2
  step2Header:        { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 4 },
  step2EmojiCircle:   { width: 48, height: 48, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  templateList:       { gap: 10 },
  templateRow:        { flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 16, padding: 14, borderWidth: 1, shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.03, shadowRadius: 4, elevation: 1 },
  templateEmoji:      { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  templateTitle:      { fontSize: 15, fontWeight: "700" },
  templateTagline:    { fontSize: 12, marginTop: 1, lineHeight: 16 },
  templateBadge:      { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  templateBadgeText:  { fontSize: 10, fontWeight: "700" },
  // Step 3
  templatePreview:    { flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 16, padding: 14, borderWidth: 1 },
  templatePreviewEmoji:  { width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  templatePreviewTitle:  { fontSize: 16, fontWeight: "800" },
  templatePreviewSub:    { fontSize: 12, marginTop: 2 },
  fieldLabel:   { fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5 },
  chipRow:      { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip:         { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, borderWidth: 1.5, borderColor: c.border + "60", backgroundColor: c.card },
  chipSm:       { paddingHorizontal: 12, paddingVertical: 8 },
  chipText:     { fontSize: 14, fontWeight: "600" },
  optionRow:    { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 14, padding: 14, borderWidth: 1.5 },
  optionRadio:  { width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  optionRadioDot: { width: 9, height: 9, borderRadius: 5 },
  optionLabel:  { fontSize: 15, fontWeight: "600" },
  amountRow:    { flexDirection: "row", alignItems: "center", borderRadius: 14, padding: 14, borderWidth: 1 },
  amountDollar: { fontSize: 20, fontWeight: "700", marginRight: 6 },
  amountInput:  { flex: 1, fontSize: 20, fontWeight: "700" },
  textField:    { borderRadius: 14, padding: 14, fontSize: 15, borderWidth: 1 },
  createBtn:    { borderRadius: 16, overflow: "hidden", marginTop: 8 },
  createBtnGrad: { paddingVertical: 18, alignItems: "center", paddingHorizontal: 16 },
  createBtnText: { fontSize: 16, fontWeight: "800", color: "#fff", letterSpacing: 0.2, textAlign: "center" },
  // Reminder UI
  reminderGrid:       { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  reminderPeriodBtn:  { width: "47%", alignItems: "center", gap: 6, borderRadius: 16, padding: 14, borderWidth: 1.5 },
  reminderPeriodLabel:{ fontSize: 13, fontWeight: "700" },
  reminderTimeText:   { fontSize: 11, fontWeight: "700" },
  timeSlotBox:        { borderRadius: 16, borderWidth: 1, padding: 14 },
  timeSlotRow:        { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 11, paddingHorizontal: 12 },
  timeSlotText:       { fontSize: 15 },
  autoTrackBox: { borderRadius: 16, borderWidth: 1, padding: 16 },
  whyBox:       { borderRadius: 16, borderWidth: 1, padding: 16, gap: 6 },
  whyTitle:     { fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.5 },
  whyText:      { fontSize: 14, lineHeight: 21 },
  planBox:      { borderRadius: 16, borderWidth: 1, padding: 16, gap: 6 },
  planTitle:    { fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5 },
  planText:     { fontSize: 14, lineHeight: 21 },
  // Wager picker
  wagerSectionLabel: { fontSize: 14, fontWeight: "800", letterSpacing: 0.1 },
  wagerGrid:    { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  wagerCard:    { width: "47%", borderRadius: 16, padding: 13, minHeight: 82, shadowOffset: { width: 0, height: 3 }, shadowRadius: 8 },
  wagerCardLabel: { fontSize: 12, fontWeight: "700", lineHeight: 16 },
  wagerHintRow: { flexDirection: "row", alignItems: "flex-start", gap: 6, marginTop: -2 },
  wagerHint:    { flex: 1, fontSize: 12, fontWeight: "600", lineHeight: 17 },
  surpriseBtn:  { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 14, paddingVertical: 13, borderWidth: 1.5 },
  surpriseBtnText: { fontSize: 14, fontWeight: "700" },
  surprisePill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, maxWidth: 110 },
  recentChip:   { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, borderWidth: 1 },
  presetChip:   { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5 },
  // Custom option overlay
  customOverlay:    { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end", zIndex: 100 },
  customSheet:      { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 22, paddingBottom: 36, gap: 13 },
  customSheetHandle:{ width: 36, height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.2)", alignSelf: "center", marginBottom: 4 },
  customSheetTitle: { fontSize: 18, fontWeight: "800" },
  customInput:      { borderRadius: 14, padding: 14, fontSize: 15, borderWidth: 1 },
  customSaveBtn:    { borderRadius: 14, overflow: "hidden" },
  customSaveBtnGrad:{ paddingVertical: 16, alignItems: "center" },
  customSaveBtnText:{ fontSize: 15, fontWeight: "800", color: "#fff" },
  // Success
  successOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center" },
  successBox:     { backgroundColor: "#fff", borderRadius: 24, padding: 36, alignItems: "center", gap: 10, minWidth: 240 },
  successIcon:    { fontSize: 48 },
  successTitle:   { fontSize: 20, fontWeight: "800", color: "#111", textAlign: "center" },
  successSub:     { fontSize: 14, color: "#666", textAlign: "center" },
});
