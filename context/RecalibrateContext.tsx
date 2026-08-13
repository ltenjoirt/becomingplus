import React, { createContext, useContext, useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { doc, collection, onSnapshot, setDoc } from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";
import type { Recalibration } from "../lib/recalibration";

// ─────────────────────────────────────────────────────────────────────────────
// Recalibration history.
//
// One document per ISO week at users/{accountId}/recalibrations/{YYYY-Www}.
// Weeks never collide, so saving this week cannot overwrite last week, and the
// whole history is kept in memory ready for the ME view a later phase will add.
//
// Same local-first shape as TodayContext: AsyncStorage hydrates immediately,
// Firestore takes over, and a failed write keeps the local copy rather than
// stranding the user.
// ─────────────────────────────────────────────────────────────────────────────

const LOCAL_KEY = "becomingplus_recalibrations_v1";

type Ctx = {
  history: Recalibration[];
  loading: boolean;
  save: (r: Recalibration) => Promise<void>;
};

const RecalCtx = createContext<Ctx>({ history: [], loading: true, save: async () => {} });

export function RecalibrateProvider({ children }: { children: React.ReactNode }) {
  const { accountId } = useUser();
  const [byWeek, setByWeek] = useState<Record<string, Recalibration>>({});
  const [loading, setLoad]  = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(LOCAL_KEY)
      .then(raw => {
        if (!raw) return;
        try {
          const cached = JSON.parse(raw) as Record<string, Recalibration>;
          setByWeek(prev => ({ ...cached, ...prev }));   // never clobber live data
        } catch {}
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!accountId) { setLoad(false); return; }
    setLoad(true);
    const unsub = onSnapshot(
      collection(db, "users", accountId, "recalibrations"),
      snap => {
        const next: Record<string, Recalibration> = {};
        snap.docs.forEach(d => { next[d.id] = d.data() as Recalibration; });
        setByWeek(next);
        AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(next)).catch(() => {});
        setLoad(false);
      },
      () => setLoad(false),      // offline / permission — keep the local copy
    );
    return () => unsub();
  }, [accountId]);

  const save = useCallback(async (r: Recalibration) => {
    setByWeek(prev => {
      const next = { ...prev, [r.weekKey]: r };
      AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
    if (!accountId) return;
    const clean = JSON.parse(JSON.stringify(r));    // Firestore rejects undefined
    await setDoc(doc(db, "users", accountId, "recalibrations", r.weekKey), clean, { merge: true })
      .catch(e => { if (__DEV__) console.warn("[Recalibrate] write failed (kept locally):", e?.code ?? e); });
  }, [accountId]);

  return (
    <RecalCtx.Provider value={{ history: Object.values(byWeek), loading, save }}>
      {children}
    </RecalCtx.Provider>
  );
}

export function useRecalibrate() {
  return useContext(RecalCtx);
}
