import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { doc, collection, onSnapshot, setDoc, deleteDoc } from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";
import { useLocalDateKey } from "../lib/dailyCycle";
import { devNow } from "../lib/devClock";
import {
  makeChallenge, withCompleted, withCleared, withResult, dailyState,
  historyByDate, challengeStats,
  type Challenge, type PersonalBest, type DailyChallengeState,
  type ChallengeDay, type ChallengeStats,
} from "../lib/selfChallenge";
import type { ChallengeType } from "../constants/challengeContent";

// ─────────────────────────────────────────────────────────────────────────────
// Challenge Yourself store.
//
//   users/{accountId}/selfChallenges/{id}   one document per challenge
//   users/{accountId}/personalBests/{id}    one document per measured activity
//
// Two collections rather than one because they have different lifetimes: a
// challenge belongs to a day and is finished with it, while a personal best is
// a running record that outlives every day it was set on.
//
// Both are registered in USER_SUBCOLLECTIONS, so account deletion sweeps them.
// Local-first, matching every other Becoming+ store: AsyncStorage hydrates
// instantly, then Firestore takes over.
//
// The `selfChallenges` name is deliberate — `challenges` already belongs to the
// old Us+ couples feature, and sharing it would mix two unrelated things in one
// collection.
// ─────────────────────────────────────────────────────────────────────────────

const CHALLENGE_KEY = "becomingplus_self_challenges_v1";
const BEST_KEY      = "becomingplus_personal_bests_v1";

type Ctx = {
  loading: boolean;
  /** Every challenge ever accepted, in no particular order. */
  challenges: Challenge[];
  personalBests: PersonalBest[];
  /** Today's slice: the active one, and what has already been completed. */
  today: DailyChallengeState;
  history: ChallengeDay[];
  stats: ChallengeStats;

  accept: (input: {
    type: ChallengeType; title: string; description?: string;
    linkedBeing?: string; measurementType?: string;
    previousValue?: number; targetValue?: number;
  }) => Promise<Challenge>;
  complete: (id: string, resultValue?: number) => Promise<void>;
  clearActive: () => Promise<void>;

  /** Record an attempt. Returns the updated record and whether it beat the old one. */
  recordResult: (input: {
    id: string; activity: string; unit: string; value: number;
  }) => Promise<{ best: PersonalBest; isRecord: boolean; previous?: number }>;

  bestFor: (activityId: string) => PersonalBest | null;

  /** Dev only — wipes both collections for this account. */
  resetAll: () => Promise<void>;
};

const EMPTY_STATS: ChallengeStats = {
  completed: 0, personalBests: 0, hardThings: 0, beatYesterday: 0, streak: 0,
};

const SelfChallengeCtx = createContext<Ctx>({
  loading: true, challenges: [], personalBests: [],
  today: { date: "", completedChallenges: [] },
  history: [], stats: EMPTY_STATS,
  accept: async () => { throw new Error("not ready"); },
  complete: async () => {}, clearActive: async () => {},
  recordResult: async () => { throw new Error("not ready"); },
  bestFor: () => null, resetAll: async () => {},
});

export function SelfChallengeProvider({ children }: { children: React.ReactNode }) {
  const { accountId } = useUser();
  const dateKey = useLocalDateKey();          // re-renders at local midnight

  const [challenges, setChallenges] = useState<Record<string, Challenge>>({});
  const [bests, setBests] = useState<Record<string, PersonalBest>>({});
  const [loading, setLoading] = useState(true);

  const challengeRef = useRef(challenges);
  const bestRef = useRef(bests);
  useEffect(() => { challengeRef.current = challenges; }, [challenges]);
  useEffect(() => { bestRef.current = bests; }, [bests]);

  // ── Local cache first ─────────────────────────────────────────────────────
  useEffect(() => {
    AsyncStorage.getItem(CHALLENGE_KEY)
      .then(raw => { if (raw) try { setChallenges(JSON.parse(raw)); } catch {} })
      .catch(() => {});
    AsyncStorage.getItem(BEST_KEY)
      .then(raw => { if (raw) try { setBests(JSON.parse(raw)); } catch {} })
      .catch(() => {});
  }, []);

  // ── Then the account ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!accountId) { setLoading(false); return; }
    setLoading(true);
    const unsubA = onSnapshot(
      collection(db, "users", accountId, "selfChallenges"),
      snap => {
        const next: Record<string, Challenge> = {};
        snap.docs.forEach(d => { next[d.id] = d.data() as Challenge; });
        setChallenges(next);
        AsyncStorage.setItem(CHALLENGE_KEY, JSON.stringify(next)).catch(() => {});
        setLoading(false);
      },
      () => setLoading(false),          // offline / permission — keep local
    );
    const unsubB = onSnapshot(
      collection(db, "users", accountId, "personalBests"),
      snap => {
        const next: Record<string, PersonalBest> = {};
        snap.docs.forEach(d => { next[d.id] = d.data() as PersonalBest; });
        setBests(next);
        AsyncStorage.setItem(BEST_KEY, JSON.stringify(next)).catch(() => {});
      },
      () => {},
    );
    return () => { unsubA(); unsubB(); };
  }, [accountId]);

  // ── Writers ───────────────────────────────────────────────────────────────
  // Each mirrors locally first so the UI moves immediately, then persists. The
  // documents REPLACE rather than merge, so clearing a field actually clears it.

  const writeChallenge = useCallback(async (c: Challenge) => {
    const next = { ...challengeRef.current, [c.id]: c };
    setChallenges(next);
    AsyncStorage.setItem(CHALLENGE_KEY, JSON.stringify(next)).catch(() => {});
    if (!accountId) return;
    await setDoc(
      doc(db, "users", accountId, "selfChallenges", c.id),
      JSON.parse(JSON.stringify(c)),
    ).catch(e => { if (__DEV__) console.warn("[Challenge] write failed (kept locally):", e?.code ?? e); });
  }, [accountId]);

  const accept = useCallback(async (input: Parameters<Ctx["accept"]>[0]) => {
    const c = makeChallenge({ ...input, date: dateKey, now: devNow() });
    // One active challenge at a time — accepting a new one retires the old.
    const current = Object.values(challengeRef.current)
      .find(x => x.date === dateKey && x.status === "active");
    if (current) await writeChallenge(withCleared(current));
    await writeChallenge(c);
    return c;
  }, [dateKey, writeChallenge]);

  const complete = useCallback(async (id: string, resultValue?: number) => {
    const c = challengeRef.current[id];
    if (!c) return;
    await writeChallenge(withCompleted(c, devNow(), resultValue));
  }, [writeChallenge]);

  const clearActive = useCallback(async () => {
    const current = Object.values(challengeRef.current)
      .find(x => x.date === dateKey && x.status === "active");
    if (current) await writeChallenge(withCleared(current));
  }, [dateKey, writeChallenge]);

  const recordResult = useCallback(async (input: Parameters<Ctx["recordResult"]>[0]) => {
    const existing = bestRef.current[input.id] ?? null;
    const previous = existing?.record;
    const best = withResult(existing, { ...input, date: dateKey, now: devNow() });
    const isRecord = !existing || input.value > (previous ?? -Infinity);

    const next = { ...bestRef.current, [best.id]: best };
    setBests(next);
    AsyncStorage.setItem(BEST_KEY, JSON.stringify(next)).catch(() => {});
    if (accountId) {
      await setDoc(
        doc(db, "users", accountId, "personalBests", best.id),
        JSON.parse(JSON.stringify(best)),
      ).catch(e => { if (__DEV__) console.warn("[Challenge] best write failed:", e?.code ?? e); });
    }
    return { best, isRecord, previous };
  }, [accountId, dateKey]);

  const resetAll = useCallback(async () => {
    setChallenges({}); setBests({});
    AsyncStorage.removeItem(CHALLENGE_KEY).catch(() => {});
    AsyncStorage.removeItem(BEST_KEY).catch(() => {});
    if (!accountId) return;
    for (const id of Object.keys(challengeRef.current)) {
      await deleteDoc(doc(db, "users", accountId, "selfChallenges", id)).catch(() => {});
    }
    for (const id of Object.keys(bestRef.current)) {
      await deleteDoc(doc(db, "users", accountId, "personalBests", id)).catch(() => {});
    }
  }, [accountId]);

  const list = useMemo(() => Object.values(challenges), [challenges]);
  const bestList = useMemo(() => Object.values(bests), [bests]);

  const value = useMemo<Ctx>(() => ({
    loading,
    challenges: list,
    personalBests: bestList,
    today: dailyState(list, dateKey),
    history: historyByDate(list),
    stats: challengeStats(list, bestList, dateKey),
    accept, complete, clearActive, recordResult,
    bestFor: (id: string) => bests[id] ?? null,
    resetAll,
  }), [loading, list, bestList, bests, dateKey, accept, complete, clearActive, recordResult, resetAll]);

  return <SelfChallengeCtx.Provider value={value}>{children}</SelfChallengeCtx.Provider>;
}

export function useSelfChallenge() {
  return useContext(SelfChallengeCtx);
}
