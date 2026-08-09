import React, { createContext, useContext, useState, useEffect } from "react";
import {
  collection, query, where, onSnapshot,
  doc, setDoc, updateDoc, deleteDoc, getDoc,
} from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";
import { ActivityType, goalMatchesActivity } from "../lib/activityTracker";

export type GoalType = "standard" | "prayer" | "meditation" | "date-night" | "walk" | "savings";

export const GOAL_GRADIENTS: [string, string][] = [
  ["#6366F1", "#8B5CF6"],
  ["#8B5CF6", "#F4724A"],
  ["#F4724A", "#EC4899"],
  ["#22C55E", "#6366F1"],
];

export type Goal = {
  id:             string;
  type:           GoalType;
  emoji:          string;
  title:          string;
  progress:       number;       // 0-100 (used for standard + computed for others)
  gradientColors: [string, string];
  createdAt:      string;
  // Streak goals (prayer, meditation)
  frequency?:        "daily" | "weekly";
  targetPerWeek?:    number;
  currentStreak?:    number;
  longestStreak?:    number;
  p1LastCompleted?:  string | null;
  p2LastCompleted?:  string | null;
  totalSessions?:    number;
  // Date Night
  dateFrequency?:    "weekly" | "biweekly" | "monthly";
  datesCompleted?:   number;
  dateStreak?:       number;
  lastDateNight?:    string | null;
  nextDateNight?:    string | null;
  // Walk Together
  weeklyWalkTarget?: number;
  p1Walks?:          number;
  p2Walks?:          number;
  walkStreak?:       number;
  totalWalks?:       number;
  weekStart?:        string;
  // Savings
  targetAmount?:     number;
  currentAmount?:    number;
  p1Contribution?:   number;
  p2Contribution?:   number;
  targetDate?:       string | null;
  // Session history & milestones (prayer / meditation)
  recentSessions?:      string[];
  celebratedMilestones?: number[];
  pendingMilestone?:    number;
  // Custom activity tags for auto-tracking (e.g. ["fitness", "faith", "reading"])
  tags?: string[];
  // Devotional-specific
  bibleTranslation?: string;
  readingPlan?:      string;
  // AI-generated plan
  plan?: {
    summary:    string;
    steps:      string[];
    milestones: string[];
  };
  // Reminders
  reminder?: {
    frequency: "daily" | "weekly" | "monthly" | "none";
    hour:      number;
    minute?:   number;
  };
  lastActivityDate?: string;
  // Status
  archived?: boolean;
  paused?:   boolean;
  // Generic due date (standard goals)
  dueDate?:  string | null;
  // Shared goal confirmation (date-night, marriage meeting, etc.)
  pendingConfirmationDate?: string | null;  // YYYY-MM-DD when one partner initiated
  pendingConfirmedBy?: "p1" | "p2" | null; // who initiated
  p1DateConfirmed?: string | null;          // last date p1 confirmed a shared goal
  p2DateConfirmed?: string | null;          // last date p2 confirmed a shared goal
};

type GoalsContextType = {
  goals:              Goal[];
  loading:            boolean;
  mySlot:             "p1" | "p2";   // current user's player slot (deterministic)
  partnerSlot:        "p1" | "p2";   // partner's player slot
  addGoal:            (g: Omit<Goal, "id" | "createdAt">) => string;
  deleteGoal:         (id: string) => void;
  updateProgress:     (id: string, progress: number) => void;
  updateGoalPlan:     (id: string, plan: NonNullable<Goal["plan"]>) => void;
  updateGoalReminder: (id: string, reminder: Goal["reminder"]) => void;
  // Each user can ONLY log their own progress — no player param
  checkIn:            (id: string) => void;
  addContribution:    (id: string, amount: number) => void;
  logWalk:            (id: string) => void;
  // Shared goals require confirmation from BOTH partners
  initiateSharedGoal: (id: string) => void;   // Partner A logs
  confirmSharedGoal:  (id: string) => void;   // Partner B confirms
  declineSharedGoal:  (id: string) => void;   // Partner B says "not yet"
  archiveGoal:   (id: string) => void;
  pauseGoal:     (id: string) => void;
  restartGoal:   (id: string) => void;
  updateGoal:    (id: string, updates: Partial<Goal>) => void;
  trackActivity: (type: ActivityType) => void;
};

const TODAY = () => new Date().toISOString().split("T")[0];

const GoalsCtx = createContext<GoalsContextType>({
  goals:              [],
  loading:            true,
  mySlot:             "p1",
  partnerSlot:        "p2",
  addGoal:            () => "",
  deleteGoal:         () => {},
  updateProgress:     () => {},
  updateGoalPlan:     () => {},
  updateGoalReminder: () => {},
  checkIn:            () => {},
  addContribution:    () => {},
  logWalk:            () => {},
  initiateSharedGoal: () => {},
  confirmSharedGoal:  () => {},
  declineSharedGoal:  () => {},
  archiveGoal:   () => {},
  pauseGoal:     () => {},
  restartGoal:   () => {},
  updateGoal:    () => {},
  trackActivity: () => {},
});

function getWeekStart(): string {
  const d = new Date();
  const day = d.getDay();
  d.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
  return d.toISOString().split("T")[0];
}

function computeProgress(goal: Goal): number {
  switch (goal.type) {
    case "standard":  return goal.progress;
    case "prayer":
    case "meditation": {
      const target = goal.frequency === "daily" ? 30 : (goal.targetPerWeek ?? 3) * 4;
      return Math.min(Math.round(((goal.totalSessions ?? 0) / target) * 100), 100);
    }
    case "date-night": {
      const map = { weekly: 4, biweekly: 2, monthly: 1 } as Record<string, number>;
      const target = map[goal.dateFrequency ?? "monthly"] ?? 1;
      return Math.min(Math.round(((goal.datesCompleted ?? 0) / (target * 3)) * 100), 100);
    }
    case "walk": {
      const target = (goal.weeklyWalkTarget ?? 5) * 2;
      return Math.min(Math.round((((goal.p1Walks ?? 0) + (goal.p2Walks ?? 0)) / target) * 100), 100);
    }
    case "savings": {
      if (!goal.targetAmount) return 0;
      return Math.min(Math.round(((goal.currentAmount ?? 0) / goal.targetAmount) * 100), 100);
    }
    default: return goal.progress;
  }
}

export function GoalsProvider({ children }: { children: React.ReactNode }) {
  const { user, partner } = useUser();
  const [goals,   setGoals]   = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);

  const userId    = user?.accountId    ?? "";
  const partnerId = partner?.accountId ?? "";
  const accountId  = userId
    ? partnerId
      ? [userId, partnerId].sort().join("_")
      : userId
    : null;

  // Deterministic player slot: alphabetically first invite code = p1, second = p2.
  // Both devices independently compute the same assignment because sort() is stable.
  const mySlot: "p1" | "p2"      = userId && partnerId
    ? (userId === [userId, partnerId].sort()[0] ? "p1" : "p2")
    : "p1";
  const partnerSlot: "p1" | "p2" = mySlot === "p1" ? "p2" : "p1";

  // ── Push notification to partner for shared goal confirmation ─────────────────
  const sendConfirmationPush = async (goalTitle: string, body: string) => {
    if (!partnerId) return;
    try {
      const snap = await getDoc(doc(db, "users", partnerId));
      const token = snap.data()?.expoPushToken as string | undefined;
      if (!token) return;
      await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: token, title: goalTitle, body, data: { screen: "goals" } }),
      });
    } catch {}
  };

  useEffect(() => {
    if (!accountId) { setGoals([]); setLoading(false); return; }
    setLoading(true);
    const q = query(collection(db, "goals"), where("accountId", "==", accountId));
    const unsub = onSnapshot(
      q,
      snap => {
        const list = snap.docs
          .map(d => ({ id: d.id, ...d.data() } as Goal))
          .filter(g => !g.archived)
          .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
        setGoals(list);
        setLoading(false);
      },
      () => setLoading(false),
    );
    return () => unsub();
  }, [accountId]);

  const addGoal = (g: Omit<Goal, "id" | "createdAt">): string => {
    if (!accountId) return "";
    const id  = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const now = TODAY();
    const payload: Record<string, unknown> = { ...g, createdAt: now, weekStart: getWeekStart(), accountId, lastActivityDate: now };
    // Firestore rejects undefined values — strip them before writing
    for (const key of Object.keys(payload)) {
      if (payload[key] === undefined) delete payload[key];
    }
    setDoc(doc(db, "goals", id), payload).catch(() => {});
    return id;
  };

  const deleteGoal = (id: string) =>
    deleteDoc(doc(db, "goals", id)).catch(() => {});

  const updateProgress = (id: string, progress: number) =>
    updateDoc(doc(db, "goals", id), { progress, lastActivityDate: TODAY() }).catch(() => {});

  const updateGoalPlan = (id: string, plan: NonNullable<Goal["plan"]>) =>
    updateDoc(doc(db, "goals", id), { plan }).catch(() => {});

  const updateGoalReminder = (id: string, reminder: Goal["reminder"]) =>
    updateDoc(doc(db, "goals", id), { reminder: reminder ?? null }).catch(() => {});

  // ── Individual habit check-in (each user logs ONLY their own side) ────────────
  const checkIn = (id: string) => {
    const goal = goals.find(g => g.id === id);
    if (!goal) return;
    const today       = TODAY();
    const myField     = mySlot === "p1" ? "p1LastCompleted" : "p2LastCompleted";
    const otherField  = mySlot === "p1" ? "p2LastCompleted" : "p1LastCompleted";
    if (goal[myField] === today) return;
    const partnerDoneToday = goal[otherField] === today;
    const newSessions = (goal.totalSessions ?? 0) + 1;
    const newStreak   = partnerDoneToday ? (goal.currentStreak ?? 0) + 1 : (goal.currentStreak ?? 0);
    const newLongest  = Math.max(goal.longestStreak ?? 0, newStreak);
    updateDoc(doc(db, "goals", id), {
      [myField]:        today,
      lastActivityDate: today,
      totalSessions:    newSessions,
      currentStreak:    newStreak,
      longestStreak:    newLongest,
      progress:         computeProgress({ ...goal, totalSessions: newSessions }),
    }).catch(() => {});
  };

  // ── Shared goal — requires confirmation from BOTH partners ────────────────────
  const initiateSharedGoal = (id: string) => {
    const goal = goals.find(g => g.id === id);
    if (!goal) return;
    const today = TODAY();
    // Solo users: complete immediately
    if (!partnerId) {
      const newCount = (goal.datesCompleted ?? 0) + 1;
      updateDoc(doc(db, "goals", id), {
        datesCompleted:   newCount,
        lastDateNight:    today,
        lastActivityDate: today,
        dateStreak:       (goal.dateStreak ?? 0) + 1,
        progress:         computeProgress({ ...goal, datesCompleted: newCount }),
      }).catch(() => {});
      return;
    }
    // Paired: mark pending and notify partner
    updateDoc(doc(db, "goals", id), {
      pendingConfirmationDate: today,
      pendingConfirmedBy:      mySlot,
      lastActivityDate:        today,
    }).catch(() => {});
    sendConfirmationPush(
      goal.title,
      `${user?.name ?? "Your partner"} says you completed this together ❤️`,
    );
  };

  const confirmSharedGoal = (id: string) => {
    const goal = goals.find(g => g.id === id);
    if (!goal) return;
    const today = TODAY();
    if (goal.pendingConfirmationDate !== today) return;
    if (goal.pendingConfirmedBy === mySlot) return; // can't confirm own initiation
    const newCount = (goal.datesCompleted ?? 0) + 1;
    updateDoc(doc(db, "goals", id), {
      pendingConfirmationDate: null,
      pendingConfirmedBy:      null,
      p1DateConfirmed:         today,
      p2DateConfirmed:         today,
      datesCompleted:          newCount,
      lastDateNight:           today,
      lastActivityDate:        today,
      dateStreak:              (goal.dateStreak ?? 0) + 1,
      progress:                computeProgress({ ...goal, datesCompleted: newCount }),
    }).catch(() => {});
    // Notify the initiating partner
    sendConfirmationPush(
      goal.title,
      `${user?.name ?? "Your partner"} confirmed — date night complete! ❤️`,
    );
  };

  const declineSharedGoal = (id: string) => {
    updateDoc(doc(db, "goals", id), {
      pendingConfirmationDate: null,
      pendingConfirmedBy:      null,
    }).catch(() => {});
  };

  // ── Savings (each user logs ONLY their own contribution) ──────────────────────
  const addContribution = (id: string, amount: number) => {
    const goal = goals.find(g => g.id === id);
    if (!goal) return;
    const patchField  = mySlot === "p1" ? "p1Contribution" : "p2Contribution";
    const myCurrentContrib   = (goal[patchField]   ?? 0) + amount;
    const otherContrib = mySlot === "p1" ? (goal.p2Contribution ?? 0) : (goal.p1Contribution ?? 0);
    const newCurrent   = myCurrentContrib + otherContrib;
    const newP1 = mySlot === "p1" ? myCurrentContrib : otherContrib;
    const newP2 = mySlot === "p2" ? myCurrentContrib : otherContrib;
    updateDoc(doc(db, "goals", id), {
      [patchField]:     myCurrentContrib,
      currentAmount:    newCurrent,
      lastActivityDate: TODAY(),
      progress:         computeProgress({ ...goal, p1Contribution: newP1, p2Contribution: newP2, currentAmount: newCurrent }),
    }).catch(() => {});
  };

  // ── Walk (each user logs ONLY their own walks) ────────────────────────────────
  const logWalk = (id: string) => {
    const goal = goals.find(g => g.id === id);
    if (!goal) return;
    const currentWeek  = getWeekStart();
    const needsReset   = goal.weekStart !== currentWeek;
    const p1Base       = needsReset ? 0 : (goal.p1Walks ?? 0);
    const p2Base       = needsReset ? 0 : (goal.p2Walks ?? 0);
    const newP1        = mySlot === "p1" ? p1Base + 1 : p1Base;
    const newP2        = mySlot === "p2" ? p2Base + 1 : p2Base;
    const target       = goal.weeklyWalkTarget ?? 5;
    const weekMet      = newP1 >= target && newP2 >= target;
    updateDoc(doc(db, "goals", id), {
      p1Walks:          newP1,
      p2Walks:          newP2,
      weekStart:        currentWeek,
      totalWalks:       (goal.totalWalks ?? 0) + 1,
      walkStreak:       weekMet ? (goal.walkStreak ?? 0) + 1 : (goal.walkStreak ?? 0),
      lastActivityDate: TODAY(),
      progress:         computeProgress({ ...goal, p1Walks: newP1, p2Walks: newP2, weekStart: currentWeek }),
    }).catch(() => {});
  };

  const archiveGoal = (id: string) =>
    updateDoc(doc(db, "goals", id), { archived: true }).catch(() => {});

  const pauseGoal = (id: string) => {
    const goal = goals.find(g => g.id === id);
    if (!goal) return;
    updateDoc(doc(db, "goals", id), { paused: !goal.paused }).catch(() => {});
  };

  // ── Full reset — wipes progress AND history back to a clean slate ────────────
  const restartGoal = (id: string) => {
    const today = TODAY();
    const reset: Record<string, unknown> = {
      progress: 0, paused: false, lastActivityDate: today,
      // Streak (prayer / meditation)
      currentStreak: 0, longestStreak: 0, totalSessions: 0,
      p1LastCompleted: null, p2LastCompleted: null,
      recentSessions: [], celebratedMilestones: [], pendingMilestone: null,
      // Date Night
      datesCompleted: 0, dateStreak: 0, lastDateNight: null, nextDateNight: null,
      pendingConfirmationDate: null, pendingConfirmedBy: null,
      p1DateConfirmed: null, p2DateConfirmed: null,
      // Walk Together
      p1Walks: 0, p2Walks: 0, walkStreak: 0, totalWalks: 0, weekStart: getWeekStart(),
      // Savings
      currentAmount: 0, p1Contribution: 0, p2Contribution: 0,
    };
    updateDoc(doc(db, "goals", id), reset as any).catch(() => {});
  };

  const updateGoal = (id: string, updates: Partial<Goal>) =>
    updateDoc(doc(db, "goals", id), { ...updates, lastActivityDate: TODAY() }).catch(() => {});

  // ── Activity-to-goal auto-tracking ────────────────────────────────────────────
  // Called when an activity is completed (e.g. devotional section, prayer).
  // Scans active goals for matching ones and performs the appropriate check-in.
  // Idempotent: already-completed goals for today are skipped.
  const trackActivity = (activityType: ActivityType) => {
    const today = TODAY();
    for (const goal of goals) {
      if (!goalMatchesActivity(goal, activityType)) continue;

      if (goal.type === "prayer" || goal.type === "meditation") {
        const myField    = mySlot === "p1" ? "p1LastCompleted" : "p2LastCompleted";
        const otherField = mySlot === "p1" ? "p2LastCompleted" : "p1LastCompleted";
        if (goal[myField] === today) continue; // already checked in today
        const partnerDoneToday = goal[otherField] === today;
        const newSessions = (goal.totalSessions ?? 0) + 1;
        const newStreak   = partnerDoneToday ? (goal.currentStreak ?? 0) + 1 : (goal.currentStreak ?? 0);
        const newLongest  = Math.max(goal.longestStreak ?? 0, newStreak);
        updateDoc(doc(db, "goals", goal.id), {
          [myField]:        today,
          lastActivityDate: today,
          totalSessions:    newSessions,
          currentStreak:    newStreak,
          longestStreak:    newLongest,
          progress:         computeProgress({ ...goal, totalSessions: newSessions }),
        }).catch(() => {});
      } else if (goal.type === "walk") {
        logWalk(goal.id);
      }
    }
  };

  return (
    <GoalsCtx.Provider value={{
      goals, loading, mySlot, partnerSlot,
      addGoal, deleteGoal, updateProgress,
      updateGoalPlan, updateGoalReminder,
      checkIn, addContribution, logWalk,
      initiateSharedGoal, confirmSharedGoal, declineSharedGoal,
      archiveGoal, pauseGoal, restartGoal, updateGoal, trackActivity,
    }}>
      {children}
    </GoalsCtx.Provider>
  );
}

export function useGoals() {
  return useContext(GoalsCtx);
}
