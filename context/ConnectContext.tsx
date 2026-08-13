import React, { createContext, useContext, useCallback, useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { doc, onSnapshot, setDoc } from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";
import { devNow } from "../lib/devClock";
import { useLocalDateKey } from "../lib/dailyCycle";
import {
  EMPTY_CONNECT, isCompletedToday, withCompleted,
  type ConnectData,
} from "../lib/connect";
import type { ConnectAction } from "../constants/connectContent";

// ─────────────────────────────────────────────────────────────────────────────
// Connect store.
//
// Lives at users/{accountId}/connect/config — the same single-document,
// user-rooted pattern as Speak Life's speakLife/config, and read the same way.
//
// Local-first: an AsyncStorage copy hydrates immediately so the Home card and
// the screen never flash the wrong completion state, then Firestore takes over.
// A failed write keeps the local copy rather than losing the user's day.
//
// No partner document, no shared state, nothing about the person they connected
// with — Connect stores that the user did it, never who with.
// ─────────────────────────────────────────────────────────────────────────────

const LOCAL_KEY = "becomingplus_connect_v1";

type Ctx = {
  data:           ConnectData;
  loading:        boolean;
  completedToday: boolean;
  complete:       (action: ConnectAction) => Promise<void>;
};

const ConnectCtx = createContext<Ctx>({
  data: EMPTY_CONNECT, loading: true, completedToday: false,
  complete: async () => {},
});

export function ConnectProvider({ children }: { children: React.ReactNode }) {
  const { accountId } = useUser();
  // Re-render at local midnight so `completedToday` rolls over with the day.
  useLocalDateKey();
  const [data, setData]   = useState<ConnectData>(EMPTY_CONNECT);
  const [loading, setLoad] = useState(true);
  const dataRef = useRef<ConnectData>(EMPTY_CONNECT);
  useEffect(() => { dataRef.current = data; }, [data]);

  useEffect(() => {
    AsyncStorage.getItem(LOCAL_KEY)
      .then(raw => { if (raw) try { setData(JSON.parse(raw)); } catch {} })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!accountId) { setLoad(false); return; }
    setLoad(true);
    const unsub = onSnapshot(
      doc(db, "users", accountId, "connect", "config"),
      snap => {
        if (snap.exists()) {
          const next = snap.data() as ConnectData;
          setData(next);
          AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(next)).catch(() => {});
        }
        setLoad(false);
      },
      () => setLoad(false),        // offline / permission — keep the local copy
    );
    return () => unsub();
  }, [accountId]);

  const persist = useCallback(async (next: ConnectData) => {
    setData(next);
    AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(next)).catch(() => {});
    if (!accountId) return;
    const clean = JSON.parse(JSON.stringify(next));   // Firestore rejects undefined
    await setDoc(doc(db, "users", accountId, "connect", "config"), clean, { merge: true })
      .catch(e => { if (__DEV__) console.warn("[Connect] write failed (kept locally):", e?.code ?? e); });
  }, [accountId]);

  // One write: records the action AND stamps today's completion, so the Home
  // card and the screen can never disagree about whether today is done.
  const complete = useCallback(async (action: ConnectAction) => {
    await persist(withCompleted(dataRef.current, action, devNow()));
  }, [persist]);

  return (
    <ConnectCtx.Provider value={{
      data, loading,
      completedToday: isCompletedToday(data, devNow()),
      complete,
    }}>
      {children}
    </ConnectCtx.Provider>
  );
}

export function useConnect() {
  return useContext(ConnectCtx);
}
