import { useCallback } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import { updateDoc } from "firebase/firestore";
import { doc } from "./trackedListeners";
import { db } from "./firebase";

// ── Reusable match presence (multiplayer) ─────────────────────────────────────
// A generic lobby/connection heartbeat for ANY match-doc collection: while a
// player is on a match screen (focused + foregrounded), it stamps
// `presence.{code}` with the current time every few seconds; on leave/background
// it marks itself offline. Partners read the map and treat a stamp older than
// PRESENCE_TTL_MS as offline — so reconnects "just work" (the next heartbeat
// flips them back online). Reusable by future multiplayer games.
// ──────────────────────────────────────────────────────────────────────────────

export const PRESENCE_TTL_MS = 30_000;
const HEARTBEAT_MS = 12_000;

export function isPresent(
  presence: Record<string, string> | undefined, code: string | null | undefined, ttlMs = PRESENCE_TTL_MS,
): boolean {
  if (!presence || !code) return false;
  const ts = presence[code];
  if (!ts) return false;
  const t = Date.parse(ts);
  return !isNaN(t) && Date.now() - t < ttlMs;
}

export function useMatchPresence(collectionName: string, matchId: string | null, code: string | null): void {
  useFocusEffect(
    useCallback(() => {
      if (!matchId || !code) return;
      let alive = true;
      const stamp = (value: string) => updateDoc(doc(db, collectionName, matchId), { [`presence.${code}`]: value }).catch(() => {});
      const beat = () => { if (alive && AppState.currentState === "active") stamp(new Date().toISOString()); };
      beat();
      const iv = setInterval(beat, HEARTBEAT_MS);
      const sub = AppState.addEventListener("change", s => { if (s === "active") beat(); else stamp(""); });
      return () => { alive = false; clearInterval(iv); sub.remove(); stamp(""); };  // mark offline on leave
    }, [collectionName, matchId, code]),
  );
}
