import {
  doc, deleteDoc, getDocs, collection, query, where,
} from "firebase/firestore";
import { ref, deleteObject } from "firebase/storage";
import { db, storage } from "./firebase";
import { USER_SUBCOLLECTIONS } from "../constants/userSubcollections";

// ── Account Deletion (client-side, user-owned data only) ──────────────────────
//
// Before+ is solo, so EVERY document this touches belongs to exactly one user
// and nothing is shared with another account — deletion no longer has to
// preserve a partner's half of anything. Best-effort by design: every step is
// independently guarded so one failure can't block the others, and so the caller
// can still proceed to the (mandatory, last) Firebase Auth deletion. Returns the
// list of non-fatal errors rather than throwing.
//
// Modular on purpose: an Apple token revoke, or Admin-SDK server-side deletion,
// can wrap or replace this without touching call sites. This module does NOT
// touch Firebase Auth or local storage — those are orchestrated by
// UserContext.deleteAccount() in the correct order.

export { USER_SUBCOLLECTIONS };

export type DeleteUserDataResult = { errors: string[] };


export async function deleteUserOwnedData(params: {
  accountId: string;
  uid:       string;
}): Promise<DeleteUserDataResult> {
  const { accountId, uid } = params;
  const errors: string[] = [];

  // Runs one deletion step, swallowing "already gone" cases and recording any
  // real failure without aborting the rest of the sequence.
  const attempt = async (label: string, fn: () => Promise<unknown>) => {
    try {
      await fn();
    } catch (e: any) {
      // Nothing to delete is a success, not an error.
      if (e?.code === "storage/object-not-found") return;
      const detail = e?.code ?? e?.message ?? "failed";
      errors.push(`${label}: ${detail}`);
      if (__DEV__) console.warn(`[DeleteAccount] ${label} failed (continuing):`, detail);
    }
  };

  // ── Storage: My Single Season memory photos ──────────────────────────────
  // Read BEFORE the subcollection sweep below deletes the documents that name
  // the objects. The client SDK can't list a Storage prefix under these rules,
  // so each photo's exact path comes off its own memory document — which is
  // why memories store photoPath alongside photoUrl.
  await attempt("storage(memory photos)", async () => {
    const snap = await getDocs(collection(db, "users", accountId, "singleSeasonMemories"));
    const paths = snap.docs
      .map(d => (d.data() as { photoPath?: string }).photoPath)
      .filter((p): p is string => !!p);
    await Promise.all(paths.map(path =>
      deleteObject(ref(storage, path)).catch((e: any) => {
        if (e?.code !== "storage/object-not-found") throw e;
      })));
  });

  // ── Firestore: everything under users/{accountId}/… ──────────────────────
  for (const sub of USER_SUBCOLLECTIONS) {
    await attempt(`users/${sub}`, async () => {
      const snap = await getDocs(collection(db, "users", accountId, sub));
      await Promise.all(snap.docs.map(d => deleteDoc(d.ref)));
    });
  }

  // ── Firestore: single user-owned documents ───────────────────────────────
  await attempt("users",            () => deleteDoc(doc(db, "users", accountId)));
  await attempt("userCodes",        () => deleteDoc(doc(db, "userCodes", uid)));
  await attempt("fitness_profiles", () => deleteDoc(doc(db, "fitness_profiles", accountId)));

  // ── Firestore: reflections/{accountId}/entries/* then the parent doc ──────
  await attempt("reflections/entries", async () => {
    const snap = await getDocs(collection(db, "reflections", accountId, "entries"));
    await Promise.all(snap.docs.map(d => deleteDoc(d.ref)));
  });
  await attempt("reflections", () => deleteDoc(doc(db, "reflections", accountId)));

  // ── Firestore: this user's OWN workout sessions (userId field) ────────────
  await attempt("workout_sessions", async () => {
    const snap = await getDocs(query(collection(db, "workout_sessions"), where("userId", "==", accountId)));
    await Promise.all(snap.docs.map(d => deleteDoc(d.ref)));
  });

  // ── Firestore: this user's OWN check-ins (userId field) ───────────────────
  await attempt("checkIns", async () => {
    const snap = await getDocs(query(collection(db, "checkIns"), where("userId", "==", accountId)));
    await Promise.all(snap.docs.map(d => deleteDoc(d.ref)));
  });

  // ── Storage: this user's profile photo ────────────────────────────────────
  await attempt("storage(profile photo)", () =>
    deleteObject(ref(storage, `profilePhotos/${accountId}/profile.jpg`)));

  return { errors };
}
