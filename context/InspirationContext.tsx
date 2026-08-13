import React, { createContext, useContext, useCallback, useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { doc, collection, onSnapshot, setDoc, deleteDoc } from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";
import { devNow } from "../lib/devClock";
import { makeSaved, type SavedInspiration } from "../lib/inspiration";
import type { Inspiration } from "../constants/inspiration";

// ─────────────────────────────────────────────────────────────────────────────
// Inspiration bookmarks.
//
// Lives at users/{accountId}/savedInspirations/{itemId} — the SAME collection
// the Us+ implementation used, deliberately. It is already registered in
// USER_SUBCOLLECTIONS, so anything a user bookmarked before the rebuild is
// still theirs and is still swept on account deletion. Adding a second
// bookmark store would have orphaned that data for no benefit.
//
// This is a much smaller store than the one it replaces: the old context also
// carried per-item favourites, a daily rotation shared between partners, and a
// refresh counter. Rotation is now pure (lib/dailyInspiration) and pairing is
// gone — so this holds bookmarks and nothing else.
//
// Both bookmark controls (the daily card and the detail screen) read and write
// THIS state, which is why toggling in one place is immediately reflected in
// the other. Neither screen keeps a local copy.
//
// Local-first, matching every other Becoming+ store.
// ─────────────────────────────────────────────────────────────────────────────

const LOCAL_KEY = "becomingplus_saved_inspiration_v1";

type Ctx = {
  saved:   Record<string, SavedInspiration>;
  loading: boolean;
  /** Save if unsaved, remove if saved. Returns the resulting state. */
  toggleSaved: (item: Inspiration) => Promise<boolean>;
};

const InspirationCtx = createContext<Ctx>({
  saved: {}, loading: true, toggleSaved: async () => false,
});

export function InspirationProvider({ children }: { children: React.ReactNode }) {
  const { accountId } = useUser();
  const [saved, setSaved]  = useState<Record<string, SavedInspiration>>({});
  const [loading, setLoad] = useState(true);
  const savedRef = useRef(saved);
  useEffect(() => { savedRef.current = saved; }, [saved]);

  useEffect(() => {
    AsyncStorage.getItem(LOCAL_KEY)
      .then(raw => { if (raw) try { setSaved(JSON.parse(raw)); } catch {} })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!accountId) { setLoad(false); return; }
    setLoad(true);
    const unsub = onSnapshot(
      collection(db, "users", accountId, "savedInspirations"),
      snap => {
        const next: Record<string, SavedInspiration> = {};
        snap.docs.forEach(d => { next[d.id] = d.data() as SavedInspiration; });
        setSaved(next);
        AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(next)).catch(() => {});
        setLoad(false);
      },
      () => setLoad(false),      // offline / permission — keep the local copy
    );
    return () => unsub();
  }, [accountId]);

  const toggleSaved = useCallback(async (item: Inspiration) => {
    const already = !!savedRef.current[item.id];
    const next = { ...savedRef.current };
    if (already) delete next[item.id];
    else next[item.id] = makeSaved(item, devNow());

    setSaved(next);
    AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(next)).catch(() => {});

    if (accountId) {
      const ref = doc(db, "users", accountId, "savedInspirations", item.id);
      const write = already
        ? deleteDoc(ref)
        : setDoc(ref, JSON.parse(JSON.stringify(next[item.id])), { merge: true });
      await write.catch((e: any) => {
        if (__DEV__) console.warn("[Inspiration] write failed (kept locally):", e?.code ?? e);
      });
    }
    return !already;
  }, [accountId]);

  return (
    <InspirationCtx.Provider value={{ saved, loading, toggleSaved }}>
      {children}
    </InspirationCtx.Provider>
  );
}

export function useInspiration() {
  return useContext(InspirationCtx);
}
