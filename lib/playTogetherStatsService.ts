import { useEffect, useState } from "react";
import { doc, getDoc, setDoc, onSnapshot } from "./trackedListeners";
import { db } from "./firebase";
import { PlayTogetherGameType } from "./gameHistoryService";

// Silent, background stats for Play Together — never shown mid-game, never
// gamified with a win condition. Just a quiet tally couples can glance at
// later on the Us tab. One singleton doc per couple, mirroring the
// familyNightBoards / meta-doc pattern used elsewhere in this app.

export type PlayTogetherStats = {
  gamesPlayed:               number;
  questionsAnsweredTogether: number;
  perGameCounts:             Partial<Record<PlayTogetherGameType, number>>;
  longestPlaySessionSec:     number;
  lastPlayedAt:              string | null;
  lastPlayedGameType:        PlayTogetherGameType | null;
};

const EMPTY_STATS: PlayTogetherStats = {
  gamesPlayed: 0, questionsAnsweredTogether: 0, perGameCounts: {},
  longestPlaySessionSec: 0, lastPlayedAt: null, lastPlayedGameType: null,
};

function statsRef(coupleId: string) {
  return doc(db, "couples", coupleId, "meta", "playTogetherStats");
}

export async function recordPlayTogetherCompletion(
  coupleId:    string,
  gameType:    PlayTogetherGameType,
  startedAtIso: string,
  questionsAnswered: number,
): Promise<void> {
  try {
    const ref = statsRef(coupleId);
    const snap = await getDoc(ref);
    const prev: PlayTogetherStats = snap.exists() ? (snap.data() as PlayTogetherStats) : EMPTY_STATS;
    const sessionSec = Math.max(0, Math.round((Date.now() - new Date(startedAtIso).getTime()) / 1000));
    const next: PlayTogetherStats = {
      gamesPlayed: prev.gamesPlayed + 1,
      questionsAnsweredTogether: prev.questionsAnsweredTogether + Math.max(0, questionsAnswered),
      perGameCounts: { ...prev.perGameCounts, [gameType]: (prev.perGameCounts[gameType] ?? 0) + 1 },
      longestPlaySessionSec: Math.max(prev.longestPlaySessionSec, sessionSec),
      lastPlayedAt: new Date().toISOString(),
      lastPlayedGameType: gameType,
    };
    await setDoc(ref, next);
  } catch {}
}

export function useFavoriteGame(perGameCounts: Partial<Record<PlayTogetherGameType, number>>): PlayTogetherGameType | null {
  const entries = Object.entries(perGameCounts) as [PlayTogetherGameType, number][];
  if (entries.length === 0) return null;
  return entries.reduce((best, cur) => (cur[1] > best[1] ? cur : best))[0];
}

export function usePlayTogetherStats(coupleId: string | null): { stats: PlayTogetherStats; loading: boolean } {
  const [stats, setStats] = useState<PlayTogetherStats>(EMPTY_STATS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!coupleId) { setStats(EMPTY_STATS); setLoading(false); return; }
    setLoading(true);
    const unsub = onSnapshot(
      statsRef(coupleId),
      snap => { setStats(snap.exists() ? (snap.data() as PlayTogetherStats) : EMPTY_STATS); setLoading(false); },
      () => setLoading(false),
    );
    return () => unsub();
  }, [coupleId]);

  return { stats, loading };
}
