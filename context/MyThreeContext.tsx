import React, { createContext, useContext, useCallback, useEffect, useState, useRef } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { doc, collection, onSnapshot, setDoc } from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";
import { useLocalDateKey } from "../lib/dailyCycle";
import {
  dayKey, previousDayKey, type DayPriorities,
} from "../lib/myThree";

// ─────────────────────────────────────────────────────────────────────────────
// My 3 store.
//
// One document per local day at users/{accountId}/dailyPriorities/{YYYY-MM-DD}.
// Keying by date means the daily reset is not an operation at all — a new local
// day simply has no document yet, and yesterday's is left exactly where it is.
// Nothing is ever deleted.
//
// The whole (small) history is kept in memory so a future "August 9 — 3/3" list
// under Me needs no new plumbing. That list is NOT built here.
//
// Local-first: an AsyncStorage copy of today hydrates immediately so the Home
// card never flashes empty, then Firestore takes over. No couple document, no
// partner, no shared or assigned tasks.
// ─────────────────────────────────────────────────────────────────────────────

const LOCAL_KEY = "beforeplus_my_three_v1";

type Ctx = {
  today:      DayPriorities | null;
  yesterday:  DayPriorities | null;
  history:    DayPriorities[];
  loading:    boolean;
  /** Has the intro been seen? Persisted locally — it's a UI nicety, not data. */
  introSeen:  boolean;
  markIntroSeen: () => void;
  saveDay:    (day: DayPriorities) => Promise<void>;
};

const defaultCtx: Ctx = {
  today: null, yesterday: null, history: [], loading: true,
  introSeen: false, markIntroSeen: () => {}, saveDay: async () => {},
};

const MyThreeCtx = createContext<Ctx>(defaultCtx);

const INTRO_KEY = "beforeplus_my_three_intro_v1";

export function MyThreeProvider({ children }: { children: React.ReactNode }) {
  const { accountId } = useUser();
  const dateKey = useLocalDateKey();          // re-renders at local midnight
  const [days, setDays]     = useState<Record<string, DayPriorities>>({});
  const [loading, setLoad]  = useState(true);
  const [introSeen, setIntroSeen] = useState(false);
  const daysRef = useRef(days);
  useEffect(() => { daysRef.current = days; }, [days]);

  useEffect(() => {
    AsyncStorage.getItem(INTRO_KEY).then(v => setIntroSeen(v === "true")).catch(() => {});
    AsyncStorage.getItem(LOCAL_KEY)
      .then(raw => {
        if (!raw) return;
        try {
          const cached = JSON.parse(raw) as Record<string, DayPriorities>;
          setDays(prev => ({ ...cached, ...prev }));   // never clobber live data
        } catch {}
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!accountId) { setLoad(false); return; }
    setLoad(true);
    const unsub = onSnapshot(
      collection(db, "users", accountId, "dailyPriorities"),
      snap => {
        const next: Record<string, DayPriorities> = {};
        snap.docs.forEach(d => { next[d.id] = d.data() as DayPriorities; });
        setDays(next);
        AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(next)).catch(() => {});
        setLoad(false);
      },
      () => setLoad(false),   // offline / permission — keep the local copy
    );
    return () => unsub();
  }, [accountId]);

  const saveDay = useCallback(async (day: DayPriorities) => {
    setDays(prev => {
      const next = { ...prev, [day.date]: day };
      AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
    if (!accountId) return;
    const clean = JSON.parse(JSON.stringify(day));   // Firestore rejects undefined
    await setDoc(doc(db, "users", accountId, "dailyPriorities", day.date), clean, { merge: true })
      .catch(e => { if (__DEV__) console.warn("[My3] write failed (kept locally):", e?.code ?? e); });
  }, [accountId]);

  const markIntroSeen = useCallback(() => {
    setIntroSeen(true);
    AsyncStorage.setItem(INTRO_KEY, "true").catch(() => {});
  }, []);

  const todayKey = dayKey();
  const yKey     = previousDayKey();

  return (
    <MyThreeCtx.Provider value={{
      today:     days[todayKey] ?? null,
      yesterday: days[yKey] ?? null,
      history:   Object.values(days),
      loading, introSeen, markIntroSeen, saveDay,
    }}>
      {children}
    </MyThreeCtx.Provider>
  );
}

export function useMyThree() {
  return useContext(MyThreeCtx);
}
