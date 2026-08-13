import React, { createContext, useContext, useCallback, useEffect, useState, useRef } from "react";
import { doc, collection, onSnapshot, setDoc, deleteDoc } from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";
import { noteId, noteDateKey } from "../lib/wisdomKeys";

// ─────────────────────────────────────────────────────────────────────────────
// 31 Days of Wisdom — notes and saved passages.
//
// Both live under the authenticated user and nowhere else:
//   users/{accountId}/wisdomNotes/{chapter}_{YYYY-MM-DD}
//   users/{accountId}/savedProverbs/{passageId}
//
// Notes are keyed by CHAPTER AND DATE, so a note written on Proverbs 9 in
// August is still there next August and doesn't collide with one written this
// September. Saved passages are keyed by passage id, which makes saving
// idempotent and un-saving trivial.
//
// No partner, no couple document, no shared anything. This is the foundation
// the personal Wisdom Library will later be built on — that library is NOT
// built here.
// ─────────────────────────────────────────────────────────────────────────────

export type WisdomNote = {
  chapter:   number;
  /** Local date the note was written, YYYY-MM-DD. */
  date:      string;
  text:      string;
  updatedAt: string;
};

export type SavedProverb = {
  passageId: string;
  reference: string;
  chapter:   number;
  savedAt:   string;
};

export { noteId, noteDateKey };

type Ctx = {
  notes:        Record<string, WisdomNote>;   // keyed by noteId
  saved:        Record<string, SavedProverb>; // keyed by passageId
  loading:      boolean;
  noteFor:      (chapter: number, date?: string) => WisdomNote | undefined;
  saveNote:     (chapter: number, text: string, date?: string) => Promise<void>;
  isSaved:      (passageId: string) => boolean;
  toggleSaved:  (p: { passageId: string; reference: string; chapter: number }) => Promise<void>;
};

const defaultCtx: Ctx = {
  notes: {}, saved: {}, loading: true,
  noteFor: () => undefined,
  saveNote: async () => {},
  isSaved: () => false,
  toggleSaved: async () => {},
};

const WisdomCtx = createContext<Ctx>(defaultCtx);

export function WisdomProvider({ children }: { children: React.ReactNode }) {
  const { accountId } = useUser();
  const [notes, setNotes]   = useState<Record<string, WisdomNote>>({});
  const [saved, setSaved]   = useState<Record<string, SavedProverb>>({});
  const [loading, setLoad]  = useState(true);
  const savedRef = useRef(saved);
  useEffect(() => { savedRef.current = saved; }, [saved]);

  useEffect(() => {
    if (!accountId) { setLoad(false); return; }
    setLoad(true);

    const unsubNotes = onSnapshot(
      collection(db, "users", accountId, "wisdomNotes"),
      snap => {
        const next: Record<string, WisdomNote> = {};
        snap.docs.forEach(d => { next[d.id] = d.data() as WisdomNote; });
        setNotes(next);
        setLoad(false);
      },
      () => setLoad(false),
    );

    const unsubSaved = onSnapshot(
      collection(db, "users", accountId, "savedProverbs"),
      snap => {
        const next: Record<string, SavedProverb> = {};
        snap.docs.forEach(d => { next[d.id] = d.data() as SavedProverb; });
        setSaved(next);
      },
      () => {},
    );

    return () => { unsubNotes(); unsubSaved(); };
  }, [accountId]);

  const noteFor = useCallback(
    (chapter: number, date: string = noteDateKey()) => notes[noteId(chapter, date)],
    [notes],
  );

  const saveNote = useCallback(async (chapter: number, text: string, date: string = noteDateKey()) => {
    if (!accountId) return;
    const id = noteId(chapter, date);
    const clean = text.trim();

    // An emptied note is deleted rather than stored blank, so the Wisdom Library
    // never fills with empty entries.
    if (!clean) {
      setNotes(prev => { const n = { ...prev }; delete n[id]; return n; });
      await deleteDoc(doc(db, "users", accountId, "wisdomNotes", id)).catch(() => {});
      return;
    }

    const note: WisdomNote = { chapter, date, text: clean, updatedAt: new Date().toISOString() };
    setNotes(prev => ({ ...prev, [id]: note }));   // optimistic
    await setDoc(doc(db, "users", accountId, "wisdomNotes", id), note, { merge: true })
      .catch(e => { if (__DEV__) console.warn("[Wisdom] note write failed:", e?.code ?? e); });
  }, [accountId]);

  const isSaved = useCallback((passageId: string) => !!savedRef.current[passageId], []);

  const toggleSaved = useCallback(async (p: { passageId: string; reference: string; chapter: number }) => {
    if (!accountId) return;
    const already = !!savedRef.current[p.passageId];

    if (already) {
      setSaved(prev => { const n = { ...prev }; delete n[p.passageId]; return n; });
      await deleteDoc(doc(db, "users", accountId, "savedProverbs", p.passageId)).catch(() => {});
      return;
    }

    const rec: SavedProverb = { ...p, savedAt: new Date().toISOString() };
    setSaved(prev => ({ ...prev, [p.passageId]: rec }));
    await setDoc(doc(db, "users", accountId, "savedProverbs", p.passageId), rec, { merge: true })
      .catch(e => { if (__DEV__) console.warn("[Wisdom] save failed:", e?.code ?? e); });
  }, [accountId]);

  return (
    <WisdomCtx.Provider value={{ notes, saved, loading, noteFor, saveNote, isSaved, toggleSaved }}>
      {children}
    </WisdomCtx.Provider>
  );
}

export function useWisdom() {
  return useContext(WisdomCtx);
}
