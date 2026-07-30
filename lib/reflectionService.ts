import { useEffect, useState } from "react";
import {
  collection, doc, setDoc, updateDoc, onSnapshot, query, orderBy, limit,
} from "./trackedListeners";
import { db } from "./firebase";
import type { ReflectionPrompt } from "./reflectionContent";

// Private by default — reflections/{userId}/entries/{entryId}. Deliberately
// NOT under couples/{coupleId} like everything else in Grow Together: this
// is solo journaling, and only ever becomes couple-visible if the user
// explicitly shares a specific entry (see shareReflectionEntry below).

export type ReflectionEntry = {
  id:         string;
  userId:     string;
  promptId:   string;
  promptText: string;
  notes:      string;       // always has content — the screen only calls saveReflectionEntry once something's been written
  createdAt:  string;
  shared:     boolean;
};

export async function saveReflectionEntry(
  userId: string,
  prompt: ReflectionPrompt,
  notes: string,
): Promise<string> {
  const id = `${userId}_${Date.now()}`;
  const entry: ReflectionEntry = {
    id, userId, promptId: prompt.id, promptText: prompt.text,
    notes: notes.trim(), createdAt: new Date().toISOString(), shared: false,
  };
  await setDoc(doc(db, "reflections", userId, "entries", id), entry);
  return id;
}

// Explicit, per-entry opt-in — copies just this one entry into the couple's
// shared space and flips `shared` on the private copy. Nothing else about a
// user's reflections is ever visible to their partner.
export async function shareReflectionEntry(
  userId: string,
  coupleId: string,
  entry: ReflectionEntry,
  sharedByName: string,
): Promise<void> {
  await setDoc(doc(db, "couples", coupleId, "sharedReflections", entry.id), {
    ...entry, shared: true, sharedByName, sharedAt: new Date().toISOString(),
  });
  await updateDoc(doc(db, "reflections", userId, "entries", entry.id), { shared: true }).catch(() => {});
}

export function useReflectionHistory(userId: string | null, capped = 30) {
  const [entries, setEntries] = useState<ReflectionEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) { setEntries([]); setLoading(false); return; }
    setLoading(true);
    let unsub: (() => void) | undefined;
    try {
      unsub = onSnapshot(
        query(collection(db, "reflections", userId, "entries"), orderBy("createdAt", "desc"), limit(capped)),
        snap => { setEntries(snap.docs.map(d => d.data() as ReflectionEntry)); setLoading(false); },
        () => setLoading(false),
      );
    } catch {
      setLoading(false);
    }
    return () => unsub?.();
  }, [userId, capped]);

  return { entries, loading };
}

export type SharedReflectionEntry = ReflectionEntry & { sharedByName: string; sharedAt: string };

export function useSharedReflections(coupleId: string | null, capped = 30) {
  const [entries, setEntries] = useState<SharedReflectionEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!coupleId) { setEntries([]); setLoading(false); return; }
    setLoading(true);
    let unsub: (() => void) | undefined;
    try {
      unsub = onSnapshot(
        query(collection(db, "couples", coupleId, "sharedReflections"), orderBy("sharedAt", "desc"), limit(capped)),
        snap => { setEntries(snap.docs.map(d => d.data() as SharedReflectionEntry)); setLoading(false); },
        () => setLoading(false),
      );
    } catch {
      setLoading(false);
    }
    return () => unsub?.();
  }, [coupleId, capped]);

  return { entries, loading };
}

// Simple day-streak over the user's own reflection history — same "did they
// show up today/yesterday" shape as calcStreak in FitnessContext.
export function calcReflectionStreak(entries: ReflectionEntry[]): number {
  const days = new Set(entries.map(e => e.createdAt.split("T")[0]));
  let streak = 0;
  const d = new Date();
  for (let i = 0; i < 90; i++) {
    const iso = d.toISOString().split("T")[0];
    if (days.has(iso)) { streak++; d.setDate(d.getDate() - 1); }
    else if (i === 0) { d.setDate(d.getDate() - 1); }
    else break;
  }
  return streak;
}
