import React, { createContext, useContext, useState, useEffect } from "react";
import {
  collection, query, where, onSnapshot,
  doc, setDoc, updateDoc,
} from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";

export type Nudge = {
  id:          string;
  goalId:      string;
  goalTitle:   string;
  goalEmoji:   string;
  fromUserId:  string;
  fromName:    string;
  toUserId:    string;
  accountId:    string;
  message:     string;
  sentAt:      string;
  read:        boolean;
};

type NudgesContextType = {
  unreadNudges:             Nudge[];
  sendNudge:                (goalId: string, goalTitle: string, goalEmoji: string, message: string) => Promise<void>;
  markRead:                 (nudgeId: string) => void;
  hasSentNudgeTodayForGoal: (goalId: string) => boolean;
};

const NudgesCtx = createContext<NudgesContextType>({
  unreadNudges: [],
  sendNudge: async () => {},
  markRead: () => {},
  hasSentNudgeTodayForGoal: () => false,
});

const TODAY = () => new Date().toISOString().split("T")[0];

export function NudgesProvider({ children }: { children: React.ReactNode }) {
  const { user, partner } = useUser();
  const [unreadNudges, setUnreadNudges] = useState<Nudge[]>([]);
  const [sentTodayGoals, setSentTodayGoals] = useState<Set<string>>(new Set());

  const userId    = user?.accountId    ?? "";
  const partnerId = partner?.accountId ?? "";
  const accountId  = userId
    ? partnerId
      ? [userId, partnerId].sort().join("_")
      : userId
    : null;

  // One subscription covers both sent and received — no compound index needed
  useEffect(() => {
    if (!accountId || !userId) return;
    const q = query(collection(db, "nudges"), where("accountId", "==", accountId));
    const unsub = onSnapshot(q, snap => {
      const today = TODAY();
      const allNudges = snap.docs.map(d => ({ id: d.id, ...d.data() } as Nudge));

      // Unread nudges sent TO this user
      const unread = allNudges
        .filter(n => n.toUserId === userId && !n.read)
        .sort((a, b) => b.sentAt.localeCompare(a.sentAt));
      setUnreadNudges(unread);

      // Goals this user has already nudged today
      const sentGoalIds = new Set(
        allNudges
          .filter(n => n.fromUserId === userId && n.sentAt.startsWith(today))
          .map(n => n.goalId),
      );
      setSentTodayGoals(sentGoalIds);
    }, () => {});
    return () => unsub();
  }, [accountId, userId]);

  const sendNudge = async (
    goalId: string,
    goalTitle: string,
    goalEmoji: string,
    message: string,
  ): Promise<void> => {
    if (!userId || !partnerId || !accountId) return;
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    await setDoc(doc(db, "nudges", id), {
      goalId, goalTitle, goalEmoji,
      fromUserId: userId,
      fromName:   user?.name ?? "Your partner",
      toUserId:   partnerId,
      accountId,
      message,
      sentAt: new Date().toISOString(),
      read:   false,
    });
  };

  const markRead = (nudgeId: string) => {
    updateDoc(doc(db, "nudges", nudgeId), { read: true }).catch(() => {});
    setUnreadNudges(prev => prev.filter(n => n.id !== nudgeId));
  };

  const hasSentNudgeTodayForGoal = (goalId: string) => sentTodayGoals.has(goalId);

  return (
    <NudgesCtx.Provider value={{ unreadNudges, sendNudge, markRead, hasSentNudgeTodayForGoal }}>
      {children}
    </NudgesCtx.Provider>
  );
}

export function useNudges() {
  return useContext(NudgesCtx);
}
