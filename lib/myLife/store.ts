import { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { doc, getDoc, setDoc } from "../trackedListeners";
import { db } from "../firebase";
import {
  emptySettings, newerSettings, sanitiseSettings, withAreas,
  type MyLifeSettings,
} from "./model";
import type { BecomingAreaId } from "../../constants/becomingAreas";
import { maySync } from "./dataPolicy";

// ─────────────────────────────────────────────────────────────────────────────
// My Life settings — local-first, mirrored to the account.
//
// The same shape as every other Becoming+ store: the device copy loads first
// and is what the screen shows; the account copy (users/{accountId}/myLife/
// settings) is read once per account and the more recent of the two wins.
// A failed write is kept locally and never blocks the screen.
//
// A module store rather than a context: My Life is two screens reached on
// demand, so nothing here mounts at launch or costs the daily loop anything.
//
// Only `settings` is handled here, and the data policy allows it to sync. The
// device-only kinds (mental wellness, injury recovery) will get their own store
// with no Firestore import at all — see lib/myLife/dataPolicy.
// ─────────────────────────────────────────────────────────────────────────────

/** Device copy. Listed in lib/becomingLocalKeys, so Reset clears it. */
export const MY_LIFE_LOCAL_KEY = "becomingplus_my_life_v1";

/** users/{accountId}/myLife/{SETTINGS_DOC} */
export const MY_LIFE_SUBCOLLECTION = "myLife";
export const MY_LIFE_SETTINGS_DOC = "settings";

let store: MyLifeSettings = emptySettings();
let hydrated = false;
let hydrating: Promise<void> | null = null;
/** The account whose remote copy has already been merged in this launch. */
let mergedFor: string | null = null;
/**
 * The account the device copy was last written for, or null if it was written
 * signed out. A copy that belongs to a DIFFERENT account is never merged into
 * this one: on a shared phone, one person's choices must not become another's.
 */
let localOwner: string | null = null;
const listeners = new Set<() => void>();

function publish(next: MyLifeSettings) {
  store = next;
  for (const l of listeners) l();
}

function writeLocal(next: MyLifeSettings, ownerId: string | null) {
  localOwner = ownerId;
  AsyncStorage.setItem(MY_LIFE_LOCAL_KEY, JSON.stringify({ ...next, ownerId })).catch(() => {});
}

async function writeRemote(accountId: string, next: MyLifeSettings): Promise<boolean> {
  if (!maySync("settings")) return false;
  try {
    await setDoc(doc(db, "users", accountId, MY_LIFE_SUBCOLLECTION, MY_LIFE_SETTINGS_DOC), next, { merge: true });
    return true;
  } catch (e: any) {
    if (__DEV__) console.warn("[MyLife] write failed (kept on this device):", e?.code ?? e);
    return false;
  }
}

/** Load the device copy, once per launch. */
function hydrate(): Promise<void> {
  if (hydrated) return Promise.resolve();
  if (hydrating) return hydrating;
  hydrating = AsyncStorage.getItem(MY_LIFE_LOCAL_KEY)
    .then(raw => {
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw);
        localOwner = typeof parsed?.ownerId === "string" ? parsed.ownerId : null;
        publish(newerSettings(sanitiseSettings(parsed), store));
      } catch {}
    })
    .catch(() => {})
    .finally(() => { hydrated = true; hydrating = null; });
  return hydrating;
}

/**
 * Bring in the account copy, once per account per launch. Whichever side is
 * newer wins, and the loser is brought up to date so the two agree.
 */
async function mergeRemote(accountId: string): Promise<void> {
  if (mergedFor === accountId) return;
  mergedFor = accountId;
  try {
    const snap = await getDoc(doc(db, "users", accountId, MY_LIFE_SUBCOLLECTION, MY_LIFE_SETTINGS_DOC));
    const remote = snap.exists() ? sanitiseSettings(snap.data()) : emptySettings();
    if (localOwner !== null && localOwner !== accountId) {
      // The device copy is someone else's. This account's own copy replaces it.
      publish(remote); writeLocal(remote, accountId);
      return;
    }
    const winner = newerSettings(store, remote);
    if (winner !== store) { publish(winner); writeLocal(winner, accountId); }
    else if (store.updatedAt > remote.updatedAt) { writeLocal(store, accountId); void writeRemote(accountId, store); }
  } catch (e: any) {
    // Offline or not yet permitted: the device copy stands, and the next
    // launch tries again.
    mergedFor = null;
    if (__DEV__) console.warn("[MyLife] could not read the account copy:", e?.code ?? e);
  }
}

/** Reset the module store. Tests only — a launch starts empty anyway. */
export function __resetMyLifeStore() {
  store = emptySettings(); hydrated = false; hydrating = null; mergedFor = null; localOwner = null;
  listeners.clear();
}

/**
 * My Life settings, as a hook.
 *
 * `loading` is true only until the device copy has been read, so the screen
 * never waits on the network. Saving updates the screen at once, writes the
 * device copy, then mirrors to the account; it resolves to whether the account
 * write landed (false offline, signed out, or on error — the change is still
 * kept on the device).
 */
export function useMyLife(accountId: string | null) {
  const [settings, setSettings] = useState<MyLifeSettings>(store);
  const [loading, setLoading] = useState(!hydrated);

  useEffect(() => {
    let live = true;
    const sync = () => { if (live) setSettings(store); };
    listeners.add(sync);
    hydrate().then(() => {
      if (!live) return;
      sync();
      setLoading(false);
      if (accountId) void mergeRemote(accountId);
    });
    return () => { live = false; listeners.delete(sync); };
  }, [accountId]);

  const saveAreas = useCallback(async (areas: BecomingAreaId[]): Promise<boolean> => {
    const next = withAreas(store, areas, Date.now());
    publish(next);
    writeLocal(next, accountId);
    if (!accountId) return false;
    return writeRemote(accountId, next);
  }, [accountId]);

  return { settings, loading, saveAreas };
}
