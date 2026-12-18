import { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { doc, getDoc, setDoc } from "../trackedListeners";
import { db } from "../firebase";
import { maySync, type MyLifeDataKind } from "./dataPolicy";

// ─────────────────────────────────────────────────────────────────────────────
// One My Life document, local-first and (when the data policy allows) mirrored
// to the person's own account at users/{accountId}/myLife/{docId}.
//
// Every My Life store is one of these, so they all behave the same way:
//
//   • The device copy loads first and is what the screen shows. Nothing waits
//     on the network.
//   • The account copy is read once per account per launch; the one changed
//     more recently (`updatedAt`) wins, and the other is brought up to date.
//   • A failed account write is kept on the device and never blocks the UI.
//   • ACCOUNT ISOLATION: the device copy remembers which account wrote it. A
//     copy written for a different account is never merged into this one —
//     this account's own copy replaces it — so on a shared phone one person's
//     data cannot end up in another person's account.
//   • A kind the data policy marks device-only is never written remotely.
//
// Each document is plain JSON with a numeric `updatedAt`. The owning account
// id is kept only in the DEVICE copy; it is stripped before any remote write.
// ─────────────────────────────────────────────────────────────────────────────

export type Stamped = { updatedAt: number };

export type SyncedDocSpec<T extends Stamped> = {
  /** AsyncStorage key — must also be listed in lib/becomingLocalKeys. */
  localKey: string;
  /** Document id under users/{accountId}/myLife/. */
  docId: string;
  /** The data-policy kind; decides whether it may leave the device. */
  kind: MyLifeDataKind;
  /** Read anything (old versions, garbage, a Firestore doc) as valid T. */
  sanitise: (raw: unknown) => T;
  /** The value before anything is saved. */
  empty: () => T;
  /** Short tag for development warnings. */
  tag: string;
};

export type SyncedDocStore<T extends Stamped> = {
  /** The hook. `save` resolves to whether the ACCOUNT write landed. */
  use: (accountId: string | null) => { value: T; loading: boolean; save: (next: T) => Promise<boolean> };
  /** Current value without React — for reminder reconciliation and tests. */
  peek: () => T;
  /** Tests only. */
  __reset: () => void;
};

export const MY_LIFE_SUBCOLLECTION = "myLife";

export function createSyncedDoc<T extends Stamped>(spec: SyncedDocSpec<T>): SyncedDocStore<T> {
  let store: T = spec.empty();
  let hydrated = false;
  let hydrating: Promise<void> | null = null;
  let mergedFor: string | null = null;
  let localOwner: string | null = null;
  const listeners = new Set<() => void>();

  const newer = (a: T, b: T) => (b.updatedAt > a.updatedAt ? b : a);

  function publish(next: T) {
    store = next;
    for (const l of listeners) l();
  }

  function writeLocal(next: T, ownerId: string | null) {
    localOwner = ownerId;
    AsyncStorage.setItem(spec.localKey, JSON.stringify({ ...next, ownerId })).catch(() => {});
  }

  async function writeRemote(accountId: string, next: T): Promise<boolean> {
    if (!maySync(spec.kind)) return false;
    try {
      // JSON round-trip: Firestore rejects `undefined` anywhere in a document.
      const clean = JSON.parse(JSON.stringify(next));
      delete clean.ownerId;
      await setDoc(doc(db, "users", accountId, MY_LIFE_SUBCOLLECTION, spec.docId), clean);
      return true;
    } catch (e: any) {
      if (__DEV__) console.warn(`[MyLife:${spec.tag}] write failed (kept on this device):`, e?.code ?? e);
      return false;
    }
  }

  function hydrate(): Promise<void> {
    if (hydrated) return Promise.resolve();
    if (hydrating) return hydrating;
    hydrating = AsyncStorage.getItem(spec.localKey)
      .then(raw => {
        if (!raw) return;
        try {
          const parsed = JSON.parse(raw);
          localOwner = typeof parsed?.ownerId === "string" ? parsed.ownerId : null;
          publish(newer(spec.sanitise(parsed), store));
        } catch {}
      })
      .catch(() => {})
      .finally(() => { hydrated = true; hydrating = null; });
    return hydrating;
  }

  async function mergeRemote(accountId: string): Promise<void> {
    if (mergedFor === accountId) return;
    mergedFor = accountId;
    if (!maySync(spec.kind)) return;
    try {
      const snap = await getDoc(doc(db, "users", accountId, MY_LIFE_SUBCOLLECTION, spec.docId));
      const remote = snap.exists() ? spec.sanitise(snap.data()) : spec.empty();
      if (localOwner !== null && localOwner !== accountId) {
        // The device copy belongs to someone else. This account's own replaces it.
        publish(remote); writeLocal(remote, accountId);
        return;
      }
      const winner = newer(store, remote);
      if (winner !== store) { publish(winner); writeLocal(winner, accountId); }
      else if (store.updatedAt > remote.updatedAt) { writeLocal(store, accountId); void writeRemote(accountId, store); }
    } catch (e: any) {
      mergedFor = null;   // try again next time
      if (__DEV__) console.warn(`[MyLife:${spec.tag}] could not read the account copy:`, e?.code ?? e);
    }
  }

  function use(accountId: string | null) {
    const [value, setValue] = useState<T>(store);
    const [loading, setLoading] = useState(!hydrated);

    useEffect(() => {
      let live = true;
      const sync = () => { if (live) setValue(store); };
      listeners.add(sync);
      hydrate().then(() => {
        if (!live) return;
        sync();
        setLoading(false);
        if (accountId) void mergeRemote(accountId);
      });
      return () => { live = false; listeners.delete(sync); };
    }, [accountId]);

    const save = useCallback(async (next: T): Promise<boolean> => {
      publish(next);
      writeLocal(next, accountId);
      if (!accountId) return false;
      return writeRemote(accountId, next);
    }, [accountId]);

    return { value, loading, save };
  }

  return {
    use,
    peek: () => store,
    __reset: () => {
      store = spec.empty(); hydrated = false; hydrating = null; mergedFor = null; localOwner = null;
      listeners.clear();
    },
  };
}
