import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { doc, onSnapshot, setDoc } from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";
import {
  FaithProgress, faithTrackFor, getFaithJourney, emptyFaithProgress,
  withDayCompleted, isFaithJourneyComplete,
} from "../lib/faithJourneyService";
import type { FaithJourney } from "../lib/faithJourneyContent";

// ─────────────────────────────────────────────────────────────────────────────
// Faith Journey — the user's own progress, INDEPENDENT of Today's Devotional.
//
// State lives on users/{accountId}.faithJourney and never touches
// DevotionalContext, so the Grow "Faith Journey" and the Home "Today's
// Devotional" advance completely separately. The journey advances the moment
// the user completes a day — nothing waits on anyone else. Content + all
// progress math come from the pure faithJourney* libs.
// ─────────────────────────────────────────────────────────────────────────────

type FaithJourneyContextType = {
  progress:  FaithProgress | null;   // null = not started
  journey:   FaithJourney;           // the content for the user's track
  loading:   boolean;
  startFaithJourney:  () => Promise<void>;
  completeCurrentDay: () => Promise<void>;
};

const Ctx = createContext<FaithJourneyContextType>({
  progress: null,
  journey: getFaithJourney("single"),
  loading: false,
  startFaithJourney: async () => {},
  completeCurrentDay: async () => {},
});

export function FaithJourneyProvider({ children }: { children: React.ReactNode }) {
  const { user } = useUser();
  const [progress, setProgress] = useState<FaithProgress | null>(null);
  const [loading, setLoading]   = useState(false);

  const accountId = user?.accountId ?? null;

  // The user's track (from relationship status) — used for a not-yet-started
  // journey. Once started, the stored track wins (so it never swaps mid-journey).
  const derivedTrack = faithTrackFor(user?.relationshipType);
  const journey = getFaithJourney(progress?.track ?? derivedTrack);

  useEffect(() => {
    if (!accountId) { setProgress(null); return; }
    setLoading(true);
    const unsub = onSnapshot(doc(db, "users", accountId), snap => {
      const data = snap.data();
      setProgress((data?.faithJourney as FaithProgress) ?? null);
      setLoading(false);
    }, () => setLoading(false));
    return () => unsub();
  }, [accountId]);

  const write = useCallback(async (next: FaithProgress) => {
    if (!accountId) return;
    await setDoc(doc(db, "users", accountId), { faithJourney: next }, { merge: true }).catch(() => {});
  }, [accountId]);

  const startFaithJourney = useCallback(async () => {
    if (!accountId || progress) return;   // don't restart an in-progress journey
    await write(emptyFaithProgress(derivedTrack, new Date().toISOString()));
  }, [accountId, progress, derivedTrack, write]);

  const completeCurrentDay = useCallback(async () => {
    if (!accountId) return;
    const cur = progress ?? emptyFaithProgress(derivedTrack, new Date().toISOString());
    let next: FaithProgress = withDayCompleted(cur, journey);
    if (isFaithJourneyComplete(next, journey) && !next.completedAt) {
      next = { ...next, completedAt: new Date().toISOString() };
    }
    await write(next);
  }, [accountId, progress, derivedTrack, journey, write]);

  return (
    <Ctx.Provider value={{ progress, journey, loading, startFaithJourney, completeCurrentDay }}>
      {children}
    </Ctx.Provider>
  );
}

export function useFaithJourney() {
  return useContext(Ctx);
}
