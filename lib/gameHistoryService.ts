import { useEffect, useState } from "react";
import {
  collection, doc, setDoc, onSnapshot, query, orderBy, limit,
} from "./trackedListeners";
import { db } from "./firebase";

export type PlayTogetherGameType =
  | "most_likely"
  | "truth_or_dare"
  | "finish_sentence"
  | "caption_this"
  | "draw_together"
  | "photo_prompt"
  | "tic_tac_toe"
  | "connect_four"
  | "dots_and_boxes"
  | "hangman"
  | "rank_it";

export type GameHistoryEntry = {
  id:            string;
  gameType:      PlayTogetherGameType;
  title:         string;
  completedAt:   string;
  resultSummary: string;
  players:       { p1Name: string; p2Name: string };
  // The completed session's id — the ONLY field added for Play History (Phase
  // 7A), so a history card can reopen that session's read-only results/reveal/
  // replay. Optional: entries written before 7A won't have it (open is skipped).
  sessionId?:    string;
};

// couples/{coupleId}/gameHistory/{sessionId} — one doc per completed Play
// Together session, mirroring CalendarContext's exact subcollection pattern.
export async function saveGameHistory(
  coupleId: string,
  entry: Omit<GameHistoryEntry, "id">,
  // Optional stable doc id. Pass a deterministic value (e.g. `${gameType}_${sessionId}`)
  // when both partners may record the same completion at once, so the two writes
  // collapse onto ONE doc instead of creating duplicate history entries. Omit for
  // the legacy time-based id.
  id?: string,
): Promise<void> {
  const docId = id ?? `${entry.gameType}_${Date.now()}`;
  await setDoc(doc(db, "couples", coupleId, "gameHistory", docId), entry);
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
