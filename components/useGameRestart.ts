import { useCallback, useState } from "react";
import { Alert } from "react-native";
import { useGameSessionActions } from "../context/GameSessionContext";

// ── Shared in-game "Start Over" ──────────────────────────────────────────────
// The ONE restart path every game's in-game restart action uses. Confirms, then
// runs restartConversationGame(sessionId) — which discards the old shared session
// FIRST and creates a fresh one with new prompts (synced to both partners via
// Firestore) — then navigates into the new session. Never fails silently.
//
// The confirm is a native Alert (not a React Modal), so it can't swallow the
// navigation the way a still-presented Modal can. This handler intentionally does
// NOT navigate: restartConversationGame marks the old session { abandoned, replacedBy }
// atomically, and play-game-session's single guarded auto-hop moves BOTH partners
// (initiator included) into the replacement exactly once. Navigating here too was
// the double-navigation that trapped the initiator on a dead screen. `restarting`
// clears when the game remounts on the new sessionId (play-game-session key=id).
export function useGameRestart(sessionId: string | null | undefined) {
  const { restartConversationGame } = useGameSessionActions();
  const [restarting, setRestarting] = useState(false);

  const restart = useCallback(() => {
    if (!sessionId || restarting) return;
    Alert.alert(
      "Start this game over?",
      "This will delete the current game and create a fresh one with new prompts.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Start Over",
          style: "destructive",
          onPress: async () => {
            setRestarting(true);
            try {
              const newId = await restartConversationGame(sessionId);
              if (!newId) {
                setRestarting(false);
                Alert.alert("Couldn't Start Over", "We couldn't restart the game. Please try again.");
              }
              // Success: the guarded auto-hop in play-game-session navigates both
              // partners into `newId`. Do NOT navigate here (avoids double-nav).
            } catch {
              setRestarting(false);
              Alert.alert("Couldn't Start Over", "We couldn't restart the game. Please try again.");
            }
          },
        },
      ],
    );
  }, [sessionId, restarting, restartConversationGame]);

  return { restart, restarting };
}
