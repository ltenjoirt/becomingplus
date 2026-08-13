import React, { createContext, useContext, useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { doc, collection, onSnapshot, setDoc, deleteDoc } from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";
import { deleteMemoryPhoto } from "../lib/singleSeasonPhotos";
import {
  createMemory, withEdits, withMilestone, sortMemories,
  type Memory, type MemoryDraft,
} from "../lib/singleSeason";

// ─────────────────────────────────────────────────────────────────────────────
// My Single Season store.
//
//   users/{accountId}/singleSeasonMemories/{memoryId}
//
// One document per memory, under the authenticated user and nowhere else.
// There is no query path by which one account can read another's memories:
// the collection reference is built from the signed-in account's own id, and
// the Firestore rule is the same ownsAccount() check every other Before+
// subcollection uses.
//
// Local-first: an AsyncStorage copy hydrates the timeline immediately so it
// never flashes empty on a cold start, then Firestore takes over.
// ─────────────────────────────────────────────────────────────────────────────

const LOCAL_KEY = "beforeplus_single_season_v1";

type Ctx = {
  memories: Memory[];
  loading:  boolean;
  /**
   * `id` is optional, and matters: when a photo was uploaded first it went to
   * an object path built from a pre-allocated id, so the document has to be
   * written under that same id or the two drift apart.
   */
  addMemory:    (draft: MemoryDraft, id?: string) => Promise<Memory | null>;
  updateMemory: (memory: Memory, draft: MemoryDraft) => Promise<void>;
  toggleMilestone: (memory: Memory) => Promise<void>;
  removeMemory: (memory: Memory) => Promise<void>;
  /** Pre-allocated id, so a photo can be uploaded before the doc is written. */
  newMemoryId:  () => string;
};

const defaultCtx: Ctx = {
  memories: [], loading: true,
  addMemory: async () => null, updateMemory: async () => {},
  toggleMilestone: async () => {}, removeMemory: async () => {},
  newMemoryId: () => "",
};

const SingleSeasonCtx = createContext<Ctx>(defaultCtx);

export function SingleSeasonProvider({ children }: { children: React.ReactNode }) {
  const { accountId } = useUser();
  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoad]      = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(LOCAL_KEY)
      .then(raw => { if (raw) setMemories(prev => (prev.length ? prev : JSON.parse(raw))); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!accountId) { setMemories([]); setLoad(false); return; }
    setLoad(true);
    const unsub = onSnapshot(
      collection(db, "users", accountId, "singleSeasonMemories"),
      snap => {
        const next = snap.docs.map(d => d.data() as Memory);
        setMemories(next);
        AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(next)).catch(() => {});
        setLoad(false);
      },
      () => setLoad(false),   // offline / permission — keep the local copy
    );
    return () => unsub();
  }, [accountId]);

  // Signing out must not leave the previous account's memories cached on disk
  // for the next person to sign in on this device.
  useEffect(() => {
    if (!accountId) AsyncStorage.removeItem(LOCAL_KEY).catch(() => {});
  }, [accountId]);

  const newMemoryId = useCallback(
    () => `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    [],
  );

  const write = useCallback(async (memory: Memory) => {
    setMemories(prev => {
      const next = [...prev.filter(m => m.id !== memory.id), memory];
      AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
    if (!accountId) return;
    const clean = JSON.parse(JSON.stringify(memory));   // Firestore rejects undefined
    await setDoc(doc(db, "users", accountId, "singleSeasonMemories", memory.id), clean)
      .catch(e => { if (__DEV__) console.warn("[SingleSeason] write failed (kept locally):", e?.code ?? e); });
  }, [accountId]);

  const addMemory = useCallback(async (draft: MemoryDraft, id?: string) => {
    if (!accountId) return null;
    const memory = createMemory(draft, accountId, id ?? newMemoryId());
    if (!memory) return null;
    await write(memory);
    return memory;
  }, [accountId, newMemoryId, write]);

  const updateMemory = useCallback(async (memory: Memory, draft: MemoryDraft) => {
    const next = withEdits(memory, draft);
    // A photo that was replaced or removed is deleted from Storage rather than
    // orphaned in the bucket.
    if (memory.photoPath && memory.photoPath !== next.photoPath) {
      await deleteMemoryPhoto(memory.photoPath);
    }
    await write(next);
  }, [write]);

  const toggleMilestone = useCallback(async (memory: Memory) => {
    await write(withMilestone(memory, !memory.isMilestone));
  }, [write]);

  const removeMemory = useCallback(async (memory: Memory) => {
    setMemories(prev => {
      const next = prev.filter(m => m.id !== memory.id);
      AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
    if (memory.photoPath) await deleteMemoryPhoto(memory.photoPath);
    if (!accountId) return;
    await deleteDoc(doc(db, "users", accountId, "singleSeasonMemories", memory.id))
      .catch(e => { if (__DEV__) console.warn("[SingleSeason] delete failed:", e?.code ?? e); });
  }, [accountId]);

  return (
    <SingleSeasonCtx.Provider value={{
      memories: sortMemories(memories),
      loading, addMemory, updateMemory, toggleMilestone, removeMemory, newMemoryId,
    }}>
      {children}
    </SingleSeasonCtx.Provider>
  );
}

export function useSingleSeason() {
  return useContext(SingleSeasonCtx);
}
