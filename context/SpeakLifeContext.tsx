import React, { createContext, useContext, useCallback, useEffect, useState, useRef } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { doc, onSnapshot, setDoc } from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";
import { devNow } from "../lib/devClock";
import { useLocalDateKey } from "../lib/dailyCycle";
import {
  EMPTY_SPEAK_LIFE, isCompletedToday, withCompletedToday, rehydrate, withSpoken,
  withSavedAffirmation, withoutSavedAffirmation,
  type SpeakLifeData, type SpeakLifeStatement,
} from "../lib/speakLife";

// ─────────────────────────────────────────────────────────────────────────────
// Speak Life store.
//
// Lives at users/{accountId}/speakLife/config — the same user-rooted pattern
// every other Before+ feature uses. No couple document, no partner or couple
// identifier anywhere.
//
// Local-first: an AsyncStorage copy hydrates immediately so the Home card and
// the screen never flash empty on a cold start, then the Firestore listener
// takes over as the source of truth. Writes go to both.
//
// Nothing here touches the microphone. The daily run stores only WHICH day was
// completed and, optionally, a short line the user typed — never audio.
// ─────────────────────────────────────────────────────────────────────────────

const LOCAL_KEY = "beforeplus_speak_life_v1";

type Ctx = {
  data:            SpeakLifeData;
  loading:         boolean;
  completedToday:  boolean;
  setStatements:   (s: SpeakLifeStatement[]) => Promise<void>;
  markCompleted:   (reflection?: { statementId: string; text: string }) => Promise<void>;
  /** Record today's spoken affirmation and complete the day, in one write. */
  speak:           (text: string, source: "library" | "own") => Promise<void>;
  /** Bookmark an affirmation to keep speaking. Idempotent. */
  saveAffirmation:   (text: string, isCustom?: boolean) => Promise<void>;
  /** Remove one from the saved list, by id. */
  unsaveAffirmation: (id: string) => Promise<void>;
};

const defaultCtx: Ctx = {
  data: EMPTY_SPEAK_LIFE, loading: true, completedToday: false,
  setStatements: async () => {}, markCompleted: async () => {}, speak: async () => {},
  saveAffirmation: async () => {}, unsaveAffirmation: async () => {},
};

const SpeakLifeCtx = createContext<Ctx>(defaultCtx);

export function SpeakLifeProvider({ children }: { children: React.ReactNode }) {
  const { accountId } = useUser();
  // Re-render at local midnight so `completedToday` rolls over with the day
  // rather than staying true until something else happens to re-render.
  useLocalDateKey();
  const [data, setData]       = useState<SpeakLifeData>(EMPTY_SPEAK_LIFE);
  const [loading, setLoading] = useState(true);
  const dataRef = useRef<SpeakLifeData>(EMPTY_SPEAK_LIFE);
  useEffect(() => { dataRef.current = data; }, [data]);

  // Suggested statements are stored by id + a snapshot of their text; rehydrate
  // on read so a wording fix in the library reaches existing users. Custom
  // statements are the user's own words and are never touched.
  const normalize = (d: SpeakLifeData): SpeakLifeData => ({
    ...d,
    statements: (d.statements ?? []).map(rehydrate),
  });

  // ── Local cache first ─────────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(LOCAL_KEY)
      .then(raw => {
        if (cancelled || !raw) return;
        try { setData(normalize(JSON.parse(raw) as SpeakLifeData)); } catch {}
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  // ── Firestore is the source of truth ──────────────────────────────────────
  useEffect(() => {
    if (!accountId) { setLoading(false); return; }
    setLoading(true);
    const ref = doc(db, "users", accountId, "speakLife", "config");
    const unsub = onSnapshot(
      ref,
      snap => {
        if (snap.exists()) {
          const next = normalize(snap.data() as SpeakLifeData);
          setData(next);
          AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(next)).catch(() => {});
        }
        setLoading(false);
      },
      () => setLoading(false),   // offline / permission — keep the local copy
    );
    return () => unsub();
  }, [accountId]);

  const persist = useCallback(async (next: SpeakLifeData) => {
    setData(next);
    AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(next)).catch(() => {});
    if (!accountId) return;
    // JSON round-trip strips undefined, which Firestore rejects.
    const clean = JSON.parse(JSON.stringify(next));
    await setDoc(doc(db, "users", accountId, "speakLife", "config"), clean, { merge: true })
      .catch(e => { if (__DEV__) console.warn("[SpeakLife] write failed (kept locally):", e?.code ?? e); });
  }, [accountId]);

  const setStatements = useCallback(async (statements: SpeakLifeStatement[]) => {
    await persist({ ...dataRef.current, statements });
  }, [persist]);

  const markCompleted = useCallback(async (reflection?: { statementId: string; text: string }) => {
    const now  = devNow();
    let next   = withCompletedToday(dataRef.current, now);
    if (reflection?.text.trim()) {
      next = {
        ...next,
        lastReflection: {
          date: next.completedDate!,
          statementId: reflection.statementId,
          text: reflection.text.trim(),
        },
      };
    }
    await persist(next);
  }, [persist]);

  // One write: stores what was spoken AND stamps today's completion, so the
  // Home card and the screen can never disagree about whether today is done.
  //
  // A line the user WROTE is also kept in their library, in the same write.
  // Saying it out loud is the same commitment the bookmark makes, and asking
  // them to bookmark it afterwards would lose most of them. Composing both
  // transforms before one `persist` matters: `dataRef` only catches up on the
  // next render, so two sequential writes here would clobber each other.
  const speak = useCallback(async (text: string, source: "library" | "own") => {
    let next = withSpoken(dataRef.current, text, source, devNow());
    if (source === "own") next = withSavedAffirmation(next, text, { isCustom: true });
    await persist(next);
  }, [persist]);

  // Saved affirmations are `statements` — the store this feature already has.
  const saveAffirmation = useCallback(async (text: string, isCustom = false) => {
    const next = withSavedAffirmation(dataRef.current, text, { isCustom });
    if (next === dataRef.current) return;      // already saved; nothing to write
    await persist(next);
  }, [persist]);

  const unsaveAffirmation = useCallback(async (id: string) => {
    const next = withoutSavedAffirmation(dataRef.current, id);
    if (next === dataRef.current) return;
    await persist(next);
  }, [persist]);

  return (
    <SpeakLifeCtx.Provider value={{
      data, loading,
      completedToday: isCompletedToday(data, devNow()),
      setStatements, markCompleted, speak,
      saveAffirmation, unsaveAffirmation,
    }}>
      {children}
    </SpeakLifeCtx.Provider>
  );
}

export function useSpeakLife() {
  return useContext(SpeakLifeCtx);
}
