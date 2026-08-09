import { useEffect, useState } from "react";
import { collection, doc, setDoc, onSnapshot } from "./trackedListeners";
import { db } from "./firebase";
import type { LoveLanguageId } from "./loveLanguagesContent";

export type LoveLanguageResult = {
  userId:      string;
  userName:    string;
  primary:     LoveLanguageId;
  secondary:   LoveLanguageId;
  scores:      Record<LoveLanguageId, number>;
  completedAt: string;
};

// couples/{accountId}/loveLanguageResults/{userId} — one doc per partner, both
// readable by the couple (unlike Reflection, the whole point here is seeing
// both results side by side).
export async function saveLoveLanguageResult(accountId: string, result: LoveLanguageResult): Promise<void> {
  await setDoc(doc(db, "users", accountId, "loveLanguageResults", result.userId), result);
}

export function useLoveLanguageResults(accountId: string | null) {
  const [results, setResults] = useState<Record<string, LoveLanguageResult>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!accountId) { setResults({}); setLoading(false); return; }
    setLoading(true);
    let unsub: (() => void) | undefined;
    try {
      unsub = onSnapshot(
        collection(db, "users", accountId, "loveLanguageResults"),
        snap => {
          const map: Record<string, LoveLanguageResult> = {};
          snap.docs.forEach(d => { map[d.id] = d.data() as LoveLanguageResult; });
          setResults(map);
          setLoading(false);
        },
        () => setLoading(false),
      );
    } catch {
      setLoading(false);
    }
    return () => unsub?.();
  }, [accountId]);

  return { results, loading };
}

// Quiet, non-competitive daily-act tracking — no points, no streaks, nothing
// gamified. Just remembers which of today's suggestions were marked done so
// the checkmark persists if the app closes and reopens the same day.
function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export async function markDailyActDone(accountId: string, userId: string, suggestionKey: string, done: boolean): Promise<void> {
  const ref = doc(db, "users", accountId, "loveLanguageActs", todayKey());
  await setDoc(ref, { [`${userId}_${suggestionKey}`]: done }, { merge: true }).catch(() => {});
}

export function useDailyActs(accountId: string | null) {
  const [done, setDone] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!accountId) { setDone({}); return; }
    let unsub: (() => void) | undefined;
    try {
      unsub = onSnapshot(doc(db, "users", accountId, "loveLanguageActs", todayKey()), snap => {
        setDone((snap.data() as Record<string, boolean>) ?? {});
      }, () => {});
    } catch {}
    return () => unsub?.();
  }, [accountId]);

  return done;
}
