import { useEffect, useState } from "react";
import {
  collection, doc, setDoc, onSnapshot, query, orderBy, limit,
} from "firebase/firestore";
import { db } from "./firebase";

export type PlayTogetherGameType =
  | "would_you_rather"
  | "this_or_that"
  | "never_have_i_ever"
  | "most_likely"
  | "truth_or_dare";

export type GameHistoryEntry = {
  id:            string;
  gameType:      PlayTogetherGameType;
  title:         string;
  completedAt:   string;
  resultSummary: string;
  players:       { p1Name: string; p2Name: string };
};

// couples/{coupleId}/gameHistory/{sessionId} — one doc per completed Play
// Together session, mirroring CalendarContext's exact subcollection pattern.
export async function saveGameHistory(
  coupleId: string,
  entry: Omit<GameHistoryEntry, "id">,
): Promise<void> {
  const id = `${entry.gameType}_${Date.now()}`;
  await setDoc(doc(db, "couples", coupleId, "gameHistory", id), entry);
}

export function useGameHistory(coupleId: string | null, capped: number = 50) {
  const [history, setHistory] = useState<GameHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!coupleId) { setHistory([]); setLoading(false); return; }
    setLoading(true);
    let unsub: (() => void) | undefined;
    try {
      unsub = onSnapshot(
        query(
          collection(db, "couples", coupleId, "gameHistory"),
          orderBy("completedAt", "desc"),
          limit(capped),
        ),
        snap => {
          setHistory(snap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<GameHistoryEntry, "id">) })));
          setLoading(false);
        },
        err => {
          console.error("[GameHistory] Listener error:", err?.message);
          setLoading(false);
        },
      );
    } catch (err: any) {
      console.error("[GameHistory] Failed to attach listener:", err?.message);
      setLoading(false);
    }
    return () => unsub?.();
  }, [coupleId, capped]);

  return { history, loading };
}
