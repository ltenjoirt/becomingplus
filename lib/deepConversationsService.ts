import { useEffect, useState } from "react";
import {
  collection, doc, setDoc, deleteDoc, onSnapshot,
} from "./trackedListeners";
import { db } from "./firebase";
import type { ConversationQuestion } from "./deepConversationsContent";

// couples/{accountId}/favoriteConversations/{questionId} — mirrors the
// couples/{accountId}/{subcollection} pattern used by CalendarContext /
// gameHistoryService, so favorited questions sync instantly between
// partners the same way everything else in Grow does.

export type FavoriteConversationQuestion = ConversationQuestion & { favoritedAt: string };

export async function setFavoriteQuestion(
  accountId: string,
  question: ConversationQuestion,
  favorited: boolean,
): Promise<void> {
  const ref = doc(db, "users", accountId, "favoriteConversations", question.id);
  if (favorited) {
    await setDoc(ref, { ...question, favoritedAt: new Date().toISOString() });
  } else {
    await deleteDoc(ref).catch(() => {});
  }
}

export function useFavoriteConversationQuestions(accountId: string | null) {
  const [favorites, setFavorites] = useState<Record<string, FavoriteConversationQuestion>>({});
  const [loading, setLoading]     = useState(true);

  useEffect(() => {
    if (!accountId) { setFavorites({}); setLoading(false); return; }
    setLoading(true);
    let unsub: (() => void) | undefined;
    try {
      unsub = onSnapshot(
        collection(db, "users", accountId, "favoriteConversations"),
        snap => {
          const map: Record<string, FavoriteConversationQuestion> = {};
          snap.docs.forEach(d => { map[d.id] = d.data() as FavoriteConversationQuestion; });
          setFavorites(map);
          setLoading(false);
        },
        () => setLoading(false),
      );
    } catch {
      setLoading(false);
    }
    return () => unsub?.();
  }, [accountId]);

  return { favorites, loading };
}
