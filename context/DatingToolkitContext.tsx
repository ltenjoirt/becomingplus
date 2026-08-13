import React, { createContext, useContext, useCallback, useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { doc, collection, onSnapshot, setDoc, deleteDoc } from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";
import {
  withQuestionToggled, emptyPurityPlan, emptyChecklist,
  type Standard, type DatingBoundary, type PurityPlan,
  type AfterDateReflection, type ChecklistState,
} from "../lib/datingToolkit";
import { sortNonNegotiables, type NonNegotiable } from "../lib/nonNegotiables";
import { normalizeChecklist, normalizePurityPlan } from "../lib/datingToolkit";

// ─────────────────────────────────────────────────────────────────────────────
// Dating Toolkit store.
//
//   users/{accountId}/datingToolkit/saved       — { questionIds: string[] }
//   users/{accountId}/datingToolkit/purityPlan  — PurityPlan
//   users/{accountId}/datingToolkit/checklist   — ChecklistState
//   users/{accountId}/datingStandards/{id}      — Standard
//   users/{accountId}/datingBoundaries/{id}     — DatingBoundary
//   users/{accountId}/datingReflections/{id}    — AfterDateReflection
//   users/{accountId}/datingNonNegotiables/{id} — NonNegotiable
//
// Everything is under the signed-in account and reachable by no one else. There
// is no partner document, no invitation, no shared collection, and no record of
// the person being dated — they need no Before+ account and never see any of
// this.
//
// The three singleton documents live together under `datingToolkit` because
// each is one-per-user; the three collections are per-item.
// ─────────────────────────────────────────────────────────────────────────────

const LOCAL_KEY = "beforeplus_dating_toolkit_v1";

type Cache = {
  savedIds:    string[];
  nonNegotiables: NonNegotiable[];
  standards:   Standard[];
  boundaries:  DatingBoundary[];
  reflections: AfterDateReflection[];
  purityPlan:  PurityPlan | null;
  checklist:   ChecklistState | null;
};

const EMPTY: Cache = {
  savedIds: [], nonNegotiables: [], standards: [], boundaries: [], reflections: [],
  purityPlan: null, checklist: null,
};

type Ctx = Cache & {
  loading: boolean;
  newId: () => string;
  toggleSavedQuestion: (id: string) => Promise<void>;
  saveNonNegotiable:    (n: NonNegotiable) => Promise<void>;
  saveNonNegotiables:   (list: NonNegotiable[]) => Promise<void>;
  removeNonNegotiable:  (id: string) => Promise<void>;
  saveStandard:   (s: Standard) => Promise<void>;
  removeStandard: (id: string) => Promise<void>;
  saveBoundary:   (b: DatingBoundary) => Promise<void>;
  removeBoundary: (id: string) => Promise<void>;
  saveReflection: (r: AfterDateReflection) => Promise<void>;
  removeReflection: (id: string) => Promise<void>;
  savePurityPlan: (p: PurityPlan) => Promise<void>;
  saveChecklist:  (c: ChecklistState) => Promise<void>;
};

const noop = async () => {};
const DatingToolkitCtx = createContext<Ctx>({
  ...EMPTY, loading: true, newId: () => "",
  toggleSavedQuestion: noop,
  saveNonNegotiable: noop, saveNonNegotiables: noop, removeNonNegotiable: noop,
  saveStandard: noop, removeStandard: noop,
  saveBoundary: noop, removeBoundary: noop, saveReflection: noop,
  removeReflection: noop, savePurityPlan: noop, saveChecklist: noop,
});

/**
 * Coerce anything that claims to be a Cache into a real one.
 *
 * This exists because of a real crash. The local cache used to be restored by
 * REPLACING state with `JSON.parse(raw)` wholesale — so a cache written by a
 * build that predated a field simply didn't have that key, and the first
 * `[...list]` on it threw "Cannot convert undefined value to object" and took
 * the whole provider down on launch.
 *
 * Merging over EMPTY rather than replacing means adding a field to Cache in
 * future is automatically safe for every existing install, and a partially
 * written or hand-edited document degrades to empty instead of crashing.
 * Nothing is discarded that was actually there.
 */
function normalizeCache(raw: unknown): Cache {
  const c = (raw && typeof raw === "object") ? raw as Partial<Cache> : {};
  const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? v as T[] : []);
  return {
    savedIds:       arr<string>(c.savedIds),
    nonNegotiables: arr<NonNegotiable>(c.nonNegotiables),
    standards:      arr<Standard>(c.standards),
    boundaries:     arr<DatingBoundary>(c.boundaries),
    reflections:    arr<AfterDateReflection>(c.reflections),
    // Kept nullable so "never written" stays distinguishable from "written empty".
    purityPlan:     c.purityPlan ? normalizePurityPlan(c.purityPlan) : null,
    checklist:      c.checklist  ? normalizeChecklist(c.checklist)   : null,
  };
}

export function DatingToolkitProvider({ children }: { children: React.ReactNode }) {
  const { accountId } = useUser();
  const [cache, setCache] = useState<Cache>(EMPTY);
  const [loading, setLoad] = useState(true);
  /** Has anything been written since mount? Guards the local restore. */
  const touched = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(LOCAL_KEY)
      .then(raw => {
        if (!raw) return;
        let parsed: unknown;
        try { parsed = JSON.parse(raw); } catch { return; }   // corrupt cache is not fatal
        // Never clobber data that already arrived from Firestore.
        setCache(prev => (touched.current ? prev : normalizeCache(parsed)));
      })
      .catch(() => {});
  }, []);

  const persistLocal = useCallback((next: Cache) => {
    touched.current = true;
    AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(next)).catch(() => {});
    return next;
  }, []);

  // Signing out must not leave one account's private reflections cached on the
  // device for whoever signs in next.
  useEffect(() => {
    if (!accountId) {
      touched.current = false;
      setCache(EMPTY);
      AsyncStorage.removeItem(LOCAL_KEY).catch(() => {});
      setLoad(false);
    }
  }, [accountId]);

  useEffect(() => {
    if (!accountId) return;
    setLoad(true);
    const unsubs = [
      // The three singleton documents. Each may be absent for an account that
      // predates the feature, and each is normalized rather than trusted.
      onSnapshot(collection(db, "users", accountId, "datingToolkit"), snap => {
        const byId = Object.fromEntries(snap.docs.map(d => [d.id, d.data()]));
        const savedIds = (byId.saved as any)?.questionIds;
        setCache(prev => persistLocal({
          ...prev,
          savedIds:   Array.isArray(savedIds) ? savedIds : prev.savedIds,
          purityPlan: byId.purityPlan ? normalizePurityPlan(byId.purityPlan) : prev.purityPlan,
          checklist:  byId.checklist  ? normalizeChecklist(byId.checklist)   : prev.checklist,
        }));
        setLoad(false);
      }, () => setLoad(false)),

      onSnapshot(collection(db, "users", accountId, "datingStandards"), snap => {
        const items = snap.docs
          .map(d => ({ id: d.id, ...(d.data() as object) }) as Standard)
          .filter(x => !!x?.id);
        setCache(prev => persistLocal({ ...prev, standards: items }));
      }, () => {}),

      onSnapshot(collection(db, "users", accountId, "datingBoundaries"), snap => {
        const items = snap.docs
          .map(d => ({ id: d.id, ...(d.data() as object) }) as DatingBoundary)
          .filter(x => !!x?.id);
        setCache(prev => persistLocal({ ...prev, boundaries: items }));
      }, () => {}),

      onSnapshot(collection(db, "users", accountId, "datingReflections"), snap => {
        const items = snap.docs
          .map(d => ({ id: d.id, ...(d.data() as object) }) as AfterDateReflection)
          .filter(x => !!x?.id);
        setCache(prev => persistLocal({ ...prev, reflections: items }));
      }, () => {}),

      onSnapshot(collection(db, "users", accountId, "datingNonNegotiables"), snap => {
        const items = snap.docs
          .map(d => ({ id: d.id, ...(d.data() as object) }) as NonNegotiable)
          .filter(x => !!x?.id);
        setCache(prev => persistLocal({ ...prev, nonNegotiables: items }));
      }, () => {}),
    ];
    return () => unsubs.forEach(u => u());
  }, [accountId, persistLocal]);

  const newId = useCallback(
    () => `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    [],
  );

  const writeDoc = useCallback(async (path: [string, string], data: unknown) => {
    if (!accountId) return;
    const clean = JSON.parse(JSON.stringify(data));   // Firestore rejects undefined
    await setDoc(doc(db, "users", accountId, path[0], path[1]), clean)
      .catch(e => { if (__DEV__) console.warn("[DatingToolkit] write failed (kept locally):", e?.code ?? e); });
  }, [accountId]);

  const removeDoc = useCallback(async (sub: string, id: string) => {
    if (!accountId) return;
    await deleteDoc(doc(db, "users", accountId, sub, id))
      .catch(e => { if (__DEV__) console.warn("[DatingToolkit] delete failed:", e?.code ?? e); });
  }, [accountId]);

  const toggleSavedQuestion = useCallback(async (id: string) => {
    let next: string[] = [];
    setCache(prev => {
      next = withQuestionToggled(prev.savedIds, id);
      return persistLocal({ ...prev, savedIds: next });
    });
    await writeDoc(["datingToolkit", "saved"], { questionIds: next });
  }, [persistLocal, writeDoc]);

  const saveNonNegotiable = useCallback(async (n: NonNegotiable) => {
    setCache(prev => persistLocal({
      ...prev, nonNegotiables: [...prev.nonNegotiables.filter(x => x.id !== n.id), n],
    }));
    await writeDoc(["datingNonNegotiables", n.id], n);
  }, [persistLocal, writeDoc]);

  /** Reordering changes several items at once — write them together. */
  const saveNonNegotiables = useCallback(async (list: NonNegotiable[]) => {
    setCache(prev => persistLocal({ ...prev, nonNegotiables: list }));
    await Promise.all(list.map(n => writeDoc(["datingNonNegotiables", n.id], n)));
  }, [persistLocal, writeDoc]);

  const removeNonNegotiable = useCallback(async (id: string) => {
    setCache(prev => persistLocal({ ...prev, nonNegotiables: prev.nonNegotiables.filter(x => x.id !== id) }));
    await removeDoc("datingNonNegotiables", id);
  }, [persistLocal, removeDoc]);

  const saveStandard = useCallback(async (s: Standard) => {
    setCache(prev => persistLocal({ ...prev, standards: [...prev.standards.filter(x => x.id !== s.id), s] }));
    await writeDoc(["datingStandards", s.id], s);
  }, [persistLocal, writeDoc]);

  const removeStandard = useCallback(async (id: string) => {
    setCache(prev => persistLocal({ ...prev, standards: prev.standards.filter(x => x.id !== id) }));
    await removeDoc("datingStandards", id);
  }, [persistLocal, removeDoc]);

  const saveBoundary = useCallback(async (b: DatingBoundary) => {
    setCache(prev => persistLocal({ ...prev, boundaries: [...prev.boundaries.filter(x => x.id !== b.id), b] }));
    await writeDoc(["datingBoundaries", b.id], b);
  }, [persistLocal, writeDoc]);

  const removeBoundary = useCallback(async (id: string) => {
    setCache(prev => persistLocal({ ...prev, boundaries: prev.boundaries.filter(x => x.id !== id) }));
    await removeDoc("datingBoundaries", id);
  }, [persistLocal, removeDoc]);

  const saveReflection = useCallback(async (r: AfterDateReflection) => {
    setCache(prev => persistLocal({ ...prev, reflections: [...prev.reflections.filter(x => x.id !== r.id), r] }));
    await writeDoc(["datingReflections", r.id], r);
  }, [persistLocal, writeDoc]);

  const removeReflection = useCallback(async (id: string) => {
    setCache(prev => persistLocal({ ...prev, reflections: prev.reflections.filter(x => x.id !== id) }));
    await removeDoc("datingReflections", id);
  }, [persistLocal, removeDoc]);

  const savePurityPlan = useCallback(async (p: PurityPlan) => {
    setCache(prev => persistLocal({ ...prev, purityPlan: p }));
    await writeDoc(["datingToolkit", "purityPlan"], p);
  }, [persistLocal, writeDoc]);

  const saveChecklist = useCallback(async (c: ChecklistState) => {
    setCache(prev => persistLocal({ ...prev, checklist: c }));
    await writeDoc(["datingToolkit", "checklist"], c);
  }, [persistLocal, writeDoc]);

  return (
    <DatingToolkitCtx.Provider value={{
      ...cache,
      // Consumers get normalized values, so no screen has to defend itself.
      nonNegotiables: sortNonNegotiables(cache.nonNegotiables),
      savedIds:    cache.savedIds    ?? [],
      standards:   cache.standards   ?? [],
      boundaries:  cache.boundaries  ?? [],
      reflections: cache.reflections ?? [],
      purityPlan:  normalizePurityPlan(cache.purityPlan ?? emptyPurityPlan()),
      checklist:   normalizeChecklist(cache.checklist ?? emptyChecklist()),
      loading, newId,
      toggleSavedQuestion,
      saveNonNegotiable, saveNonNegotiables, removeNonNegotiable,
      saveStandard, removeStandard,
      saveBoundary, removeBoundary, saveReflection, removeReflection,
      savePurityPlan, saveChecklist,
    }}>
      {children}
    </DatingToolkitCtx.Provider>
  );
}

export function useDatingToolkit() {
  return useContext(DatingToolkitCtx);
}
