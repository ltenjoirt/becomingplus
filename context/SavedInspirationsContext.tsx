import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useUser } from "./UserContext";
import { InspirationItem } from "../constants/InspirationContent";
import {
  SavedInspirationDoc, SaveResult, makeInspirationId,
  saveToLibrary, removeFromLibrary, toggleFavoriteInLibrary,
  listenToSavedInspirations,
} from "../lib/savedInspirationsService";

const SOLO_KEY = "usplus_saved_inspirations_v1";

type Ctx = {
  items:          SavedInspirationDoc[];
  loading:        boolean;
  saveItem:       (item: InspirationItem) => Promise<SaveResult>;
  removeItem:     (docId: string) => Promise<void>;
  toggleFavorite: (docId: string) => Promise<void>;
  isAlreadySaved: (content: string) => boolean;
};

const defaultCtx: Ctx = {
  items: [], loading: true,
  saveItem:       async () => "saved",
  removeItem:     async () => {},
  toggleFavorite: async () => {},
  isAlreadySaved: () => false,
};

const Ctx = createContext<Ctx>(defaultCtx);
export const useSavedInspirations = () => useContext(Ctx);

export function SavedInspirationsProvider({ children }: { children: React.ReactNode }) {
  const { user, accountId, mode } = useUser();
  const [items,   setItems]   = useState<SavedInspirationDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const unsubRef = useRef<(() => void) | null>(null);

  const userId = user?.accountId ?? null;

  useEffect(() => {
    if (mode === "paired" && accountId) {
      unsubRef.current?.();
      unsubRef.current = listenToSavedInspirations(accountId, docs => {
        setItems(docs);
        setLoading(false);
      });
      return () => { unsubRef.current?.(); };
    } else {
      // Solo: load from AsyncStorage
      AsyncStorage.getItem(SOLO_KEY).then(raw => {
        try { setItems(raw ? JSON.parse(raw) : []); } catch { setItems([]); }
        setLoading(false);
      });
    }
  }, [mode, accountId]);

  const persistSolo = (updated: SavedInspirationDoc[]) => {
    setItems(updated);
    AsyncStorage.setItem(SOLO_KEY, JSON.stringify(updated)).catch(() => {});
  };

  const saveItem = async (item: InspirationItem): Promise<SaveResult> => {
    if (!userId) return "saved";

    if (mode === "paired" && accountId) {
      return saveToLibrary(accountId, userId, item);
    }

    // Solo
    const id = makeInspirationId(item.content);
    const existing = items.find(i => i.id === id);
    if (existing?.savedBy.includes(userId)) return "already_saved";

    const now = Date.now();
    if (existing) {
      persistSolo(items.map(i =>
        i.id === id ? { ...i, savedBy: [...i.savedBy, userId], lastSavedAt: now } : i
      ));
    } else {
      persistSolo([...items, {
        id, type: item.type,
        content:   item.content,
        reference: item.reference,
        question:  item.question,
        savedBy:     [userId],
        savedAt:     now,
        lastSavedAt: now,
        favoritedBy: [],
      }]);
    }
    return "saved";
  };

  const removeItem = async (docId: string): Promise<void> => {
    if (!userId) return;
    if (mode === "paired" && accountId) {
      await removeFromLibrary(accountId, docId, userId);
      return;
    }
    const existing = items.find(i => i.id === docId);
    if (!existing) return;
    const remaining = existing.savedBy.filter(id => id !== userId);
    if (remaining.length === 0) {
      persistSolo(items.filter(i => i.id !== docId));
    } else {
      persistSolo(items.map(i => i.id === docId ? { ...i, savedBy: remaining } : i));
    }
  };

  const toggleFavorite = async (docId: string): Promise<void> => {
    if (!userId) return;
    if (mode === "paired" && accountId) {
      await toggleFavoriteInLibrary(accountId, docId, userId);
      return;
    }
    persistSolo(items.map(i => {
      if (i.id !== docId) return i;
      const isFav = i.favoritedBy.includes(userId);
      return {
        ...i,
        favoritedBy: isFav
          ? i.favoritedBy.filter(id => id !== userId)
          : [...i.favoritedBy, userId],
      };
    }));
  };

  const isAlreadySaved = (content: string): boolean => {
    if (!userId) return false;
    const id = makeInspirationId(content);
    return !!items.find(i => i.id === id)?.savedBy.includes(userId);
  };

  return (
    <Ctx.Provider value={{ items, loading, saveItem, removeItem, toggleFavorite, isAlreadySaved }}>
      {children}
    </Ctx.Provider>
  );
}
