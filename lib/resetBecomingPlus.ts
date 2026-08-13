import AsyncStorage from "@react-native-async-storage/async-storage";
import { deleteUserOwnedData } from "./accountDeletionService";
import { BECOMING_LOCAL_KEYS } from "./becomingLocalKeys";

// ─────────────────────────────────────────────────────────────────────────────
// Reset Becoming+.
//
// Becoming+ is a solo, local-first app. There is no account to delete, no
// partner, and nothing shared — so "reset" means exactly what it says: erase
// this person's own data and hand them a brand-new install.
//
// ── Why the cloud has to be swept too ────────────────────────────────────────
//
// Clearing local storage ALONE would appear to work and then quietly undo
// itself. Every Becoming+ store hydrates from AsyncStorage and then subscribes
// to users/{id}/… — so a local-only wipe is repopulated by the first snapshot
// that arrives. The sweep runs first, and the id is rotated afterwards, so
// there is nothing left to restore and nothing pointing at it.
//
// The key inventory lives in lib/becomingLocalKeys — reading what this app
// stores should not require importing Firestore.
// ─────────────────────────────────────────────────────────────────────────────

export type ResetResult = {
  ok: boolean;
  /** Non-fatal problems worth surfacing in development. */
  errors: string[];
};

/**
 * Erase this person's Becoming+ data.
 *
 * Best-effort and ordered: the cloud sweep first (while the id is still known),
 * then local storage. A failure in either half is recorded rather than thrown —
 * a reset that got most of the way is still better than one that stopped
 * halfway and said nothing.
 *
 * Deliberately does NOT touch Firebase Auth. Becoming+ requires no account, so
 * there is no account to delete here; the anonymous session is what lets the
 * next install write at all.
 */
export async function resetBecomingPlus(params: {
  /** The data root, when one is known. Null simply skips the cloud sweep. */
  accountId: string | null;
  uid: string | null;
}): Promise<ResetResult> {
  const errors: string[] = [];

  if (params.accountId && params.uid) {
    try {
      const res = await deleteUserOwnedData({ accountId: params.accountId, uid: params.uid });
      errors.push(...res.errors);
    } catch (e: any) {
      errors.push(`cloud: ${e?.code ?? e?.message ?? "failed"}`);
    }
  }

  try {
    await AsyncStorage.multiRemove(BECOMING_LOCAL_KEYS);
  } catch {
    // multiRemove is all-or-nothing on some platforms — fall back to one by one
    // so a single bad key cannot leave everything else behind.
    for (const k of BECOMING_LOCAL_KEYS) {
      await AsyncStorage.removeItem(k).catch(() => {
        errors.push(`local: ${k}`);
      });
    }
  }

  return { ok: true, errors };
}

export { BECOMING_LOCAL_KEYS } from "./becomingLocalKeys";
