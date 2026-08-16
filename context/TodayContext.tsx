import React, { createContext, useContext, useCallback, useEffect, useState, useRef } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { doc, collection, onSnapshot, setDoc } from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";
import { useLocalDateKey } from "../lib/dailyCycle";
import { devNow } from "../lib/devClock";
import { hydrate, type TodayState } from "../lib/todayFlow";
import { syncWidgetFromDay } from "../lib/widgetBridge";

// ─────────────────────────────────────────────────────────────────────────────
// Today's flow state.
//
// One document per local day at users/{accountId}/todayFlow/{YYYY-MM-DD}, the
// same shape MyThreeContext uses for dailyPriorities. Keying by date means the
// daily reset costs nothing and yesterday is never touched.
//
// Local-first: an AsyncStorage copy hydrates immediately so re-opening the app
// resumes on the right step without a flash of the morning's first screen, then
// Firestore takes over.
//
// `recentActionIds` is kept LOCAL ONLY. It stops the Becoming Action repeating
// too soon, which is a UI nicety rather than user data — losing it on reinstall
// costs the user nothing.
//
// ── The Lock Screen widget ───────────────────────────────────────────────────
//
// This context is the ONLY writer of `todayFlow`, which makes it the only place
// the widget can be kept honest from. Every save pushes a small snapshot (see
// lib/widgetSnapshot) and the local-midnight rollover pushes an empty one, so
// the lock screen can never show yesterday's truth as today's. The push is
// de-duplicated and no-ops entirely on a build with no widget target.
// ─────────────────────────────────────────────────────────────────────────────

const LOCAL_KEY  = "becomingplus_today_v1";
const RECENT_KEY = "becomingplus_today_recent_actions_v1";

type Ctx = {
  today:   TodayState;
  /** Every stored day, for the weekly Growth Wheel. Not used by the daily flow. */
  days:    TodayState[];
  loading: boolean;
  /** The local copy has been read. Network-independent; what startup waits on. */
  localLoaded: boolean;
  /** Action ids given recently, newest first. Local only. */
  recentActionIds: string[];
  /** Persists a day. Resolves false when the remote write failed. */
  save:    (next: TodayState) => Promise<boolean>;
  rememberAction: (id: string) => void;
};

const defaultState: TodayState = { date: "", step: "receive" };

const TodayCtx = createContext<Ctx>({
  today: defaultState, days: [], loading: true, localLoaded: false, recentActionIds: [],
  save: async () => true, rememberAction: () => {},
});

export function TodayProvider({ children }: { children: React.ReactNode }) {
  const { accountId } = useUser();
  const dateKey = useLocalDateKey();            // re-renders at local midnight
  const [days, setDays]   = useState<Record<string, TodayState>>({});
  const [loading, setLoad] = useState(true);
  /**
   * The LOCAL read is done — the AsyncStorage copy has been applied, or there
   * was none.
   *
   * Separate from `loading`, which also waits on the Firestore listener. The
   * launch needs to know whether today has an identity BEFORE it draws the
   * first screen, and a day is stored locally first; waiting on the network for
   * that would let a bad connection hold the app on its splash. So this is the
   * flag startup reads, and `loading` stays what it always was.
   */
  const [localLoaded, setLocalLoaded] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const daysRef = useRef(days);
  useEffect(() => { daysRef.current = days; }, [days]);

  useEffect(() => {
    AsyncStorage.getItem(LOCAL_KEY)
      .then(raw => {
        if (!raw) return;
        try {
          const cached = JSON.parse(raw) as Record<string, TodayState>;
          setDays(prev => ({ ...cached, ...prev }));   // never clobber live data
        } catch {}
      })
      .catch(() => {})
      // Whatever happened — cache hit, empty, or unreadable — the local answer
      // is now the best one available, and startup can act on it.
      .finally(() => setLocalLoaded(true));
    AsyncStorage.getItem(RECENT_KEY)
      .then(raw => { if (raw) try { setRecent(JSON.parse(raw)); } catch {} })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!accountId) { setLoad(false); return; }
    setLoad(true);
    const unsub = onSnapshot(
      collection(db, "users", accountId, "todayFlow"),
      snap => {
        const next: Record<string, TodayState> = {};
        snap.docs.forEach(d => { next[d.id] = d.data() as TodayState; });
        setDays(next);
        AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(next)).catch(() => {});
        setLoad(false);
      },
      () => setLoad(false),        // offline / permission — keep the local copy
    );
    return () => unsub();
  }, [accountId]);

  /**
   * Persist a day.
   *
   * ── Why this REPLACES rather than merges ──────────────────────────────────
   *
   * `next` is always the complete state for that date — this context is the
   * only writer of `todayFlow`. A merging write can therefore only ever do one
   * thing the caller did not ask for: keep a field the caller REMOVED.
   *
   * That is not hypothetical. Clearing a day used to write `{date, step}` and
   * merge, so `truth`, `identity`, `actionId` and `livedAt` survived in
   * Firestore; the snapshot listener then replaced the cleared local state with
   * the still-complete document. The clear appeared to work and silently undid
   * itself a moment later. Removing a field has to mean removing it.
   *
   * Returns whether the REMOTE write landed. Local state and the AsyncStorage
   * mirror are updated either way — offline editing still works — but a caller
   * that needs to report success honestly can tell the difference.
   */
  const save = useCallback(async (next: TodayState): Promise<boolean> => {
    // The widget reflects what is SAVED, never what is merely drawn — so it
    // updates here, alongside the write, for every step of the flow.
    syncWidgetFromDay(next, dateKey);
    setDays(prev => {
      const merged = { ...prev, [next.date]: next };
      AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(merged)).catch(() => {});
      return merged;
    });
    if (!accountId) return true;                      // local-only session
    const clean = JSON.parse(JSON.stringify(next));   // Firestore rejects undefined
    try {
      await setDoc(doc(db, "users", accountId, "todayFlow", next.date), clean);
      return true;
    } catch (e: any) {
      if (__DEV__) console.warn("[Today] write failed (kept locally):", e?.code ?? e);
      return false;
    }
  }, [accountId, dateKey]);

  const rememberAction = useCallback((id: string) => {
    setRecent(prev => {
      const next = [id, ...prev.filter(x => x !== id)].slice(0, 21);
      AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  // Today's record as everything else sees it, after the daily reset and any
  // flow migration. Deriving the widget from THIS rather than from the raw
  // document means a new local day empties the lock screen the moment the app
  // notices the rollover, without a save having to happen first.
  const today = hydrate(days[dateKey], dateKey, devNow());

  useEffect(() => {
    if (loading) return;
    syncWidgetFromDay(today, dateKey);
  }, [dateKey, loading, today.identity, today.truth, today.livedAt]);

  return (
    <TodayCtx.Provider value={{
      today,
      days: Object.values(days),
      loading,
      localLoaded,
      recentActionIds: recent,
      save, rememberAction,
    }}>
      {children}
    </TodayCtx.Provider>
  );
}

export function useToday() {
  return useContext(TodayCtx);
}
