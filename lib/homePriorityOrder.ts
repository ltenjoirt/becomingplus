import { useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { doc, onSnapshot, runTransaction } from "./trackedListeners";
import { db } from "./firebase";
import { getAppNow, devTodayStr } from "./devClock";

// ── Home "Today's Priorities" completion-order log ────────────────────────────
// Only the ORDERING of already-completed cards in the back tier needs storing
// (completion STATE itself is derived from each feature's own shared data). For a
// paired couple this lives in couple-shared Firestore so BOTH partners see the
// identical back-tier order, live, with no manual refresh; solo users fall back
// to local storage. The carousel order is still derived from state — this is only
// the per-day "who finished first" tiebreak, keyed by the app-clock date so it
// resets itself each new day.
// ──────────────────────────────────────────────────────────────────────────────

export type PriorityOrder = { date: string; stamps: Record<string, string> };

const LOCAL_KEY = "usplus_home_daily_completion_v1";

// Pure reconcile: reset on a new day; add a stamp for each newly-completed card
// WITHOUT overwriting an existing one (first completion wins, so both partners
// converge); drop stamps for cards no longer completed. Returns the next order,
// or null when nothing changed.
export function reconcileOrder(current: PriorityOrder, completedIds: string[], today: string, nowIso: string): PriorityOrder | null {
  const sameDate = current.date === today;
  const stamps: Record<string, string> = sameDate ? { ...current.stamps } : {};
  let changed = !sameDate;
  const done = new Set(completedIds);
  for (const id of completedIds) if (!stamps[id]) { stamps[id] = nowIso; changed = true; }
  for (const id of Object.keys(stamps)) if (!done.has(id)) { delete stamps[id]; changed = true; }
  return changed ? { date: today, stamps } : null;
}

// Ignore a stored doc from a previous day (self-heals on the next completion).
function normalize(raw: any, today: string): PriorityOrder {
  return raw && raw.date === today ? { date: today, stamps: raw.stamps ?? {} } : { date: today, stamps: {} };
}

function orderRef(accountId: string) {
  return doc(db, "users", accountId, "home", "priorityOrder");
}

// Couple-shared (paired) completion-order log with a local fallback (solo).
export function useSharedPriorityOrder(accountId: string | null, completedIds: string[]): PriorityOrder {
  const [order, setOrder] = useState<PriorityOrder>(() => ({ date: devTodayStr(), stamps: {} }));
  const [loaded, setLoaded] = useState(false);
  const orderRefLocal = useRef(order);
  orderRefLocal.current = order;

  // Subscribe (paired) / load once (solo).
  useEffect(() => {
    let cancelled = false;
    if (accountId) {
      const unsub = onSnapshot(
        orderRef(accountId),
        snap => { if (!cancelled) { setOrder(normalize(snap.exists() ? snap.data() : null, devTodayStr())); setLoaded(true); } },
        () => { if (!cancelled) setLoaded(true); },
      );
      return () => { cancelled = true; unsub(); };
    }
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(LOCAL_KEY);
        if (!cancelled && raw) setOrder(normalize(JSON.parse(raw), devTodayStr()));
      } catch {}
      if (!cancelled) setLoaded(true);
    })();
    return () => { cancelled = true; };
  }, [accountId]);

  const completedKey = completedIds.slice().sort().join("|");

  // Reconcile + persist whenever the completed set (or the day) changes.
  useEffect(() => {
    if (!loaded) return;
    const today = devTodayStr();
    const nowIso = getAppNow().toISOString();
    if (accountId) {
      // Transaction reconciles against the SERVER doc so two partners writing at
      // once never clobber each other; the listener then syncs `order` on both.
      runTransaction(db, async tx => {
        const ref = orderRef(accountId);
        const snap = await tx.get(ref);
        const cur = normalize(snap.exists() ? snap.data() : null, today);
        const next = reconcileOrder(cur, completedIds, today, nowIso);
        if (next) tx.set(ref, next);
      }).catch(() => {});
    } else {
      const next = reconcileOrder(orderRefLocal.current, completedIds, today, nowIso);
      if (next) { setOrder(next); AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(next)).catch(() => {}); }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId, completedKey, loaded]);

  return order;
}
