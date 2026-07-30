import {
  doc, deleteDoc, getDocs, collection, query, where,
} from "firebase/firestore";
import { ref, deleteObject } from "firebase/storage";
import { db, storage } from "./firebase";

// ── Account Deletion — Phase 2 (client-side, user-owned data only) ────────────
//
// Deletes ONLY the data owned by a single user (keyed by their invite code /
// uid), and NEVER any couple-shared document — see the audit's data
// classification. Best-effort by design: every step is independently guarded so
// one failure can't block the others, and so the caller can still proceed to
// the (mandatory, last) Firebase Auth deletion. Returns the list of non-fatal
// errors rather than throwing.
//
// Modular on purpose: Phase 3 (Apple token revoke) and Phase 4 (Admin-SDK
// server-side deletion) can wrap or replace this without touching call sites.
// This module does NOT touch Firebase Auth, local storage, or pairing state —
// those are orchestrated by UserContext.deleteAccount() in the correct order.

export type DeleteUserDataResult = { errors: string[] };

export async function deleteUserOwnedData(params: {
  myCode:   string;
  uid:      string;
  coupleId: string | null;
}): Promise<DeleteUserDataResult> {
  const { myCode, uid, coupleId } = params;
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

  // ── Firestore: single user-owned documents ───────────────────────────────
  await attempt("users",            () => deleteDoc(doc(db, "users", myCode)));
  await attempt("userCodes",        () => deleteDoc(doc(db, "userCodes", uid)));
  await attempt("fitness_profiles", () => deleteDoc(doc(db, "fitness_profiles", myCode)));

  // ── Firestore: reflections/{myCode}/entries/* then the parent doc ─────────
  await attempt("reflections/entries", async () => {
    const snap = await getDocs(collection(db, "reflections", myCode, "entries"));
    await Promise.all(snap.docs.map(d => deleteDoc(d.ref)));
  });
  await attempt("reflections", () => deleteDoc(doc(db, "reflections", myCode)));

  // ── Firestore: this user's OWN workout sessions (userId field) ────────────
  await attempt("workout_sessions", async () => {
    const snap = await getDocs(query(collection(db, "workout_sessions"), where("userId", "==", myCode)));
    await Promise.all(snap.docs.map(d => deleteDoc(d.ref)));
  });

  // ── Firestore: this user's OWN check-ins (userId field) ───────────────────
  // Keyed by userId, so this only ever matches this user's docs — the
  // partner's check-ins (userId == partnerCode) are untouched.
  await attempt("checkIns", async () => {
    const snap = await getDocs(query(collection(db, "checkIns"), where("userId", "==", myCode)));
    await Promise.all(snap.docs.map(d => deleteDoc(d.ref)));
  });

  // ── Storage: this user's profile photo (couple-scoped + solo paths) ───────
  // Couple MEMORIES (memories/{coupleId}/*) are shared and intentionally kept.
  if (coupleId) {
    await attempt("storage(couple photo)", () =>
      deleteObject(ref(storage, `profilePhotos/${coupleId}/${myCode}/profile.jpg`)));
  }
  await attempt("storage(solo photo)", () =>
    deleteObject(ref(storage, `profilePhotos/${myCode}/profile.jpg`)));

  return { errors };
}
