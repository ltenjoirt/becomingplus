import { useCallback } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import { serverTimestamp } from "firebase/firestore";
import { doc, updateDoc } from "./trackedListeners";
import { db } from "./firebase";
import { useUser } from "../context/UserContext";

// ── Shared game presence (Phase 2) ────────────────────────────────────────────
// ONE reusable presence service for EVERY multiplayer game — replaces any
// game-specific presence. Writes the player's "which session am I looking at
// right now" to their own user doc so the server-side notification framework
// (Phase 3) can skip notifying a player who's already viewing that exact
// session. Nothing game-specific lives here.
//
//   users/{inviteCode}.activeGameScreen = { gameType, sessionId, isActive, updatedAt }
//
// Lifecycle (via useGamePresence): active on screen focus, inactive on blur /
// unmount / app-background, with a heartbeat while active so a long sit on the
// board keeps the record fresh. The server treats any record older than
// PRESENCE_TTL_MS as stale (→ not viewing → notify).
// ──────────────────────────────────────────────────────────────────────────────

export const PRESENCE_TTL_MS = 60_000;   // server-side staleness cutoff (~60s)
const HEARTBEAT_MS = 30_000;             // refresh cadence while actively viewing

export type ActiveGameScreen = {
  gameType:  string;
  sessionId: string;
  isActive:  boolean;
  updatedAt: any;   // Firestore serverTimestamp
};

// Fire-and-forget write of the player's current presence. Never throws (a
// presence failure must never affect gameplay).
export async function setActiveGameScreen(
  code: string, gameType: string, sessionId: string, isActive: boolean,
): Promise<void> {
  try {
    await updateDoc(doc(db, "users", code), {
      activeGameScreen: { gameType, sessionId, isActive, updatedAt: serverTimestamp() },
    });
    if (__DEV__) console.log(`[GamePresence] ${gameType}/${sessionId} isActive=${isActive}`);
  } catch (e: any) {
    if (__DEV__) console.log("[GamePresence] write failed (ignored):", e?.message);
  }
}

// Reusable presence for any multiplayer game screen. Call once, unconditionally,
// inside a screen that has a live sessionId. Marks the player active while the
// screen is focused and the app is foregrounded; inactive otherwise.
export function useGamePresence(gameType: string, sessionId: string | null | undefined): void {
  const { user } = useUser();
  const code = user?.inviteCode;

  useFocusEffect(
    useCallback(() => {
      if (!code || !sessionId) return;
      let stopped = false;
      const active = () => { if (!stopped) void setActiveGameScreen(code, gameType, sessionId, true); };
      const inactive = () => void setActiveGameScreen(code, gameType, sessionId, false);

      active();                                   // focused → active
      const beat = setInterval(() => {
        if (!stopped && AppState.currentState === "active") active();
      }, HEARTBEAT_MS);
      const appSub = AppState.addEventListener("change", s => {
        if (s === "active") active(); else inactive();   // background/inactive → not viewing
      });

      return () => {                              // blur / unmount → inactive
        stopped = true;
        clearInterval(beat);
        appSub.remove();
        inactive();
      };
    }, [code, gameType, sessionId]),
  );
}
