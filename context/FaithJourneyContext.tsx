import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { doc, onSnapshot, setDoc } from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";
import {
  FaithProgress, faithTrackFor, getFaithJourney, emptyFaithProgress,
  withDayCompleted, sharedDaysDone, isFaithJourneyComplete, totalDays,
} from "../lib/faithJourneyService";
import type { FaithJourney } from "../lib/faithJourneyContent";

// ─────────────────────────────────────────────────────────────────────────────
// Faith Journey — shared couple progress, INDEPENDENT of Today's Devotional.
//
// State lives on couples/{coupleId}.faithJourney (mirrors the DatePreferences
// shared-field pattern) and never touches DevotionalContext, so the Grow "Faith
// Journey" and the Home "Today's Devotional" advance completely separately. The
// journey advances a day only when BOTH partners complete it (solo advances on
// its own). Content + all progress math come from the pure faithJourney* libs.
// ─────────────────────────────────────────────────────────────────────────────

type FaithJourneyContextType = {
  progress:  FaithProgress | null;   // null = not started
  journey:   FaithJourney;           // the content for the couple's track
  loading:   boolean;
  isP1:      boolean;
  hasPartner: boolean;
  startFaithJourney:  () => Promise<void>;
  completeCurrentDay: () => Promise<void>;
};

const Ctx = createContext<FaithJourneyContextType>({
  progress: null,
  journey: getFaithJourney("married"),
  loading: false,
  isP1: true,
  hasPartner: false,
  startFaithJourney: async () => {},
  completeCurrentDay: async () => {},
});

export function FaithJourneyProvider({ children }: { children: React.ReactNode }) {
  const { user, partner } = useUser();
  const [progress, setProgress] = useState<FaithProgress | null>(null);
  const [loading, setLoading]   = useState(false);

  const userId    = user?.inviteCode    ?? "";
  const partnerId = partner?.inviteCode ?? "";
  const hasPartner = !!partnerId;
  const sortedCodes = [userId, partnerId].filter(Boolean).sort();
  const coupleId = userId ? (partnerId ? sortedCodes.join("_") : userId) : null;
  // p1 is the partner whose invite code sorts first (stable, device-independent).
  const isP1 = !hasPartner || userId === sortedCodes[0];

  // The couple's track (from relationship status) — used for a not-yet-started
  // journey. Once started, the stored track wins (so it never swaps mid-journey).
  const derivedTrack = faithTrackFor(user?.relationshipType);
  const journey = getFaithJourney(progress?.track ?? derivedTrack);

  useEffect(() => {
    if (!coupleId) { setProgress(null); return; }
    setLoading(true);
    const unsub = onSnapshot(doc(db, "couples", coupleId), snap => {
      const data = snap.data();
      setProgress((data?.faithJourney as FaithProgress) ?? null);
      setLoading(false);
    }, () => setLoading(false));
    return () => unsub();
  }, [coupleId]);

  const write = useCallback(async (next: FaithProgress) => {
    if (!coupleId) return;
    await setDoc(doc(db, "couples", coupleId), { faithJourney: next }, { merge: true }).catch(() => {});
  }, [coupleId]);

  const startFaithJourney = useCallback(async () => {
    if (!coupleId || progress) return;   // don't restart an in-progress journey
    await write(emptyFaithProgress(derivedTrack, new Date().toISOString()));
  }, [coupleId, progress, derivedTrack, write]);

  const completeCurrentDay = useCallback(async () => {
    if (!coupleId) return;
    const cur = progress ?? emptyFaithProgress(derivedTrack, new Date().toISOString());
    const cap = totalDays(journey);
    let next: FaithProgress;
    if (hasPartner) {
      // Advance only my counter; the day becomes "shared done" when both do.
      next = withDayCompleted(cur, isP1, journey);
    } else {
      // Solo: advance the shared day directly.
      const shared = Math.min(sharedDaysDone(cur) + 1, cap);
      next = { ...cur, p1Done: shared, p2Done: shared };
    }
    if (isFaithJourneyComplete(next, journey) && !next.completedAt) {
      next = { ...next, completedAt: new Date().toISOString() };
    }
    await write(next);
  }, [coupleId, progress, derivedTrack, journey, hasPartner, isP1, write]);

  return (
    <Ctx.Provider value={{ progress, journey, loading, isP1, hasPartner, startFaithJourney, completeCurrentDay }}>
      {children}
    </Ctx.Provider>
  );
}

export function useFaithJourney() {
  return useContext(Ctx);
}
