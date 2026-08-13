import React, { createContext, useContext, useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { doc, collection, onSnapshot, setDoc, deleteDoc } from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";
import { localDateKey } from "../lib/dailyCycle";
import {
  makeEntry, withCompleted, entryId, recentIdsFrom, pushRecent,
  savedEntries, completedEntries, countByCategory,
  type WheelEntry, type WheelActivity, type WheelCategoryId,
} from "../lib/growthWheel";

// ─────────────────────────────────────────────────────────────────────────────
// Growth Wheel store.
//
// One document per entry at users/{accountId}/growthWheel/{activityId__day}.
// Keying by activity AND local day means saving then completing the same thing
// today updates one document, while doing it again months later becomes its own
// entry — which is what a Memories timeline will want to read: a list of
// distinct occasions, each carrying its own snapshot of what the activity said
// at the time.
//
// Nothing is deleted except an explicit un-save of something not yet done.
//
// The "don't repeat yourself" memory is LOCAL only: which activities came up
// recently is a UI nicety, not user data, so it lives in AsyncStorage and is
// never written to Firestore.
// ─────────────────────────────────────────────────────────────────────────────

const LOCAL_KEY  = "beforeplus_growth_wheel_v1";
const RECENT_KEY = "beforeplus_growth_wheel_recent_v1";

type Ctx = {
  entries:      WheelEntry[];
  saved:        WheelEntry[];
  completed:    WheelEntry[];
  countByCategory: Record<string, number>;
  loading:      boolean;
  /** Activity ids surfaced recently — fed back into the next spin. */
  recentIds:    string[];
  lastCategory: WheelCategoryId | null;
  noteSpun:     (activity: WheelActivity) => void;
  saveForLater: (activity: WheelActivity) => Promise<void>;
  unsave:       (activity: WheelActivity) => Promise<void>;
  /** Returns the stored entry so the caller can offer to turn it into a memory. */
  markCompleted: (activity: WheelActivity, reflection?: string) => Promise<WheelEntry>;
};

const defaultCtx: Ctx = {
  entries: [], saved: [], completed: [], countByCategory: {}, loading: true,
  recentIds: [], lastCategory: null,
  noteSpun: () => {},
  saveForLater: async () => {}, unsave: async () => {},
  markCompleted: async () => ({} as WheelEntry),
};

const GrowthWheelCtx = createContext<Ctx>(defaultCtx);

export function GrowthWheelProvider({ children }: { children: React.ReactNode }) {
  const { accountId } = useUser();
  const [entries, setEntries] = useState<WheelEntry[]>([]);
  const [loading, setLoad]    = useState(true);
  const [recentIds, setRecent] = useState<string[]>([]);
  const [lastCategory, setLastCategory] = useState<WheelCategoryId | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(LOCAL_KEY)
      .then(raw => { if (raw) setEntries(prev => (prev.length ? prev : JSON.parse(raw))); })
      .catch(() => {});
    AsyncStorage.getItem(RECENT_KEY)
      .then(raw => { if (raw) setRecent(JSON.parse(raw)); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!accountId) { setLoad(false); return; }
    setLoad(true);
    const unsub = onSnapshot(
      collection(db, "users", accountId, "growthWheel"),
      snap => {
        const next = snap.docs.map(d => d.data() as WheelEntry);
        setEntries(next);
        AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(next)).catch(() => {});
        setLoad(false);
        // Seed the no-repeat memory from real history on a fresh install, so a
        // reinstall doesn't immediately serve up the last thing they did.
        setRecent(prev => (prev.length ? prev : recentIdsFrom(next)));
      },
      () => setLoad(false),   // offline / permission — keep the local copy
    );
    return () => unsub();
  }, [accountId]);

  const write = useCallback(async (entry: WheelEntry) => {
    setEntries(prev => {
      const next = [...prev.filter(e => e.id !== entry.id), entry];
      AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
    if (!accountId) return;
    const clean = JSON.parse(JSON.stringify(entry));   // Firestore rejects undefined
    await setDoc(doc(db, "users", accountId, "growthWheel", entry.id), clean, { merge: true })
      .catch(e => { if (__DEV__) console.warn("[GrowthWheel] write failed (kept locally):", e?.code ?? e); });
  }, [accountId]);

  const noteSpun = useCallback((activity: WheelActivity) => {
    setLastCategory(activity.category);
    setRecent(prev => {
      const next = pushRecent(prev, activity.id);
      AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const saveForLater = useCallback(async (activity: WheelActivity) => {
    await write(makeEntry(activity, "saved"));
  }, [write]);

  const unsave = useCallback(async (activity: WheelActivity) => {
    const id = entryId(activity.id, localDateKey());
    setEntries(prev => {
      const next = prev.filter(e => e.id !== id);
      AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
    if (!accountId) return;
    await deleteDoc(doc(db, "users", accountId, "growthWheel", id))
      .catch(e => { if (__DEV__) console.warn("[GrowthWheel] unsave failed:", e?.code ?? e); });
  }, [accountId]);

  const markCompleted = useCallback(async (activity: WheelActivity, reflection?: string) => {
    // Completing something that was saved earlier today updates that same
    // entry, preserving when they first decided to do it.
    const id    = entryId(activity.id, localDateKey());
    const base  = entries.find(e => e.id === id) ?? makeEntry(activity, "completed");
    const done  = withCompleted(base, reflection);
    await write(done);
    return done;
  }, [entries, write]);

  return (
    <GrowthWheelCtx.Provider value={{
      entries,
      saved:     savedEntries(entries),
      completed: completedEntries(entries),
      countByCategory: countByCategory(entries),
      loading, recentIds, lastCategory,
      noteSpun, saveForLater, unsave, markCompleted,
    }}>
      {children}
    </GrowthWheelCtx.Provider>
  );
}

export function useGrowthWheel() {
  return useContext(GrowthWheelCtx);
}
