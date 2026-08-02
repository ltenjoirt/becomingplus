import { useCallback, useState } from "react";
import { Alert } from "react-native";
import { useRouter } from "expo-router";
import { useGameSessionActions } from "../context/GameSessionContext";

// ── Shared in-game "Start Over" ──────────────────────────────────────────────
// The ONE restart path every game's in-game restart action uses. Confirms, then
// runs restartConversationGame(sessionId) — which discards the old shared session
// FIRST and creates a fresh one with new prompts (synced to both partners via
// Firestore) — then navigates into the new session. Never fails silently.
//
// The confirm is a native Alert (not a React Modal), so it can't swallow the
// navigation the way a still-presented Modal can. After router.replace, the
// session screen remounts on the new sessionId (see play-game-session's
// key={session.id}), so `restarting` resets naturally with the fresh mount.
export function useGameRestart(sessionId: string | null | undefined) {
  const { restartConversationGame } = useGameSessionActions();
  const router = useRouter();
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
              if (newId) {
                router.replace({ pathname: "/play-game-session", params: { sessionId: newId } } as any);
              } else {
                setRestarting(false);
                Alert.alert("Couldn't Start Over", "We couldn't restart the game. Please try again.");
              }
            } catch {
              setRestarting(false);
              Alert.alert("Couldn't Start Over", "We couldn't restart the game. Please try again.");
            }
          },
        },
      ],
    );
  }, [sessionId, restarting, restartConversationGame, router]);

  return { restart, restarting };
}
