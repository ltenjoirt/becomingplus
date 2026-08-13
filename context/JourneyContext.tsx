import React, { createContext, useContext, useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { doc, collection, onSnapshot, setDoc } from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";
import { devNow } from "../lib/devClock";
import {
  withLessonSaved, withStatementEdited,
  type JourneyProgress, type LessonProgress, type BecomingStatement,
} from "../lib/journey";
import type { BecomingAreaId } from "../constants/becomingAreas";

// ─────────────────────────────────────────────────────────────────────────────
// Journey progress store.
//
//   users/{accountId}/journeyProgress/{lessonId}   — one document per lesson
//   users/{accountId}/journey/statement           — the Becoming Statement
//
// One document per lesson means a lesson's answers can never overwrite another
// lesson's, and a partial save (reflect now, takeaway later) merges cleanly.
//
// Local-first, matching TodayContext and RecalibrateContext: AsyncStorage
// hydrates immediately so re-opening a lesson shows the user's own words without
// a flash of empty fields, then Firestore takes over. A failed write keeps the
// local copy rather than losing what someone just wrote.
//
// Everything here belongs to the signed-in account alone. There is no partner
// document, no shared answers, and no field naming a second person.
// ─────────────────────────────────────────────────────────────────────────────

const LOCAL_KEY     = "becomingplus_journey_v1";
const LOCAL_STMT_KEY = "becomingplus_becoming_statement_v1";

type SaveEntry = {
  areaId: BecomingAreaId; moduleId: string; lessonId: string;
  completed?: boolean;
  reflectionResponses?: Record<string, string>;
  takeaway?: string;
  application?: string;
};

type Ctx = {
  progress:  JourneyProgress;
  statement: BecomingStatement | null;
  loading:   boolean;
  saveLesson:    (entry: SaveEntry) => Promise<void>;
  saveStatement: (text: string) => Promise<void>;
};

const JourneyCtx = createContext<Ctx>({
  progress: {}, statement: null, loading: true,
  saveLesson: async () => {}, saveStatement: async () => {},
});

export function JourneyProvider({ children }: { children: React.ReactNode }) {
  const { accountId } = useUser();
  const [progress, setProgress]   = useState<JourneyProgress>({});
  const [statement, setStatement] = useState<BecomingStatement | null>(null);
  const [loading, setLoad]        = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(LOCAL_KEY)
      .then(raw => {
        if (!raw) return;
        try {
          const cached = JSON.parse(raw) as JourneyProgress;
          setProgress(prev => ({ ...cached, ...prev }));   // never clobber live data
        } catch {}
      })
      .catch(() => {});
    AsyncStorage.getItem(LOCAL_STMT_KEY)
      .then(raw => { if (raw) try { setStatement(JSON.parse(raw)); } catch {} })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!accountId) { setLoad(false); return; }
    setLoad(true);
    const unsubProgress = onSnapshot(
      collection(db, "users", accountId, "journeyProgress"),
      snap => {
        const next: JourneyProgress = {};
        snap.docs.forEach(d => { next[d.id] = d.data() as LessonProgress; });
        setProgress(next);
        AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(next)).catch(() => {});
        setLoad(false);
      },
      () => setLoad(false),      // offline / permission — keep the local copy
    );
    const unsubStatement = onSnapshot(
      doc(db, "users", accountId, "journey", "statement"),
      snap => {
        const d = snap.exists() ? (snap.data() as BecomingStatement) : null;
        if (d) {
          setStatement(d);
          AsyncStorage.setItem(LOCAL_STMT_KEY, JSON.stringify(d)).catch(() => {});
        }
      },
      () => {},
    );
    return () => { unsubProgress(); unsubStatement(); };
  }, [accountId]);

  const saveLesson = useCallback(async (entry: SaveEntry) => {
    let written: LessonProgress | undefined;
    setProgress(prev => {
      const next = withLessonSaved(prev, entry, devNow());
      written = next[entry.lessonId];
      AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
    if (!accountId || !written) return;
    const clean = JSON.parse(JSON.stringify(written));   // Firestore rejects undefined
    await setDoc(doc(db, "users", accountId, "journeyProgress", entry.lessonId), clean, { merge: true })
      .catch(e => { if (__DEV__) console.warn("[Journey] write failed (kept locally):", e?.code ?? e); });
  }, [accountId]);

  const saveStatement = useCallback(async (text: string) => {
    let written: BecomingStatement | null = null;
    setStatement(prev => {
      written = withStatementEdited(prev, text, devNow());
      AsyncStorage.setItem(LOCAL_STMT_KEY, JSON.stringify(written)).catch(() => {});
      return written;
    });
    if (!accountId || !written) return;
    await setDoc(doc(db, "users", accountId, "journey", "statement"),
      JSON.parse(JSON.stringify(written)), { merge: true })
      .catch(e => { if (__DEV__) console.warn("[Journey] statement write failed (kept locally):", e?.code ?? e); });
  }, [accountId]);

  return (
    <JourneyCtx.Provider value={{ progress, statement, loading, saveLesson, saveStatement }}>
      {children}
    </JourneyCtx.Provider>
  );
}

export function useJourney() {
  return useContext(JourneyCtx);
}
