import {
  doc, setDoc, getDoc, updateDoc, onSnapshot,
  type Unsubscribe,
} from "./trackedListeners";
import { arrayUnion } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage, ensureAnonymousAuth } from "./firebase";
import { isExpectedTeardownError, isDeletionResetActive } from "./deletionState";

// ─────────────────────────────────────────────────────────────────────────────
// AccountService — the single authoritative API for this app's ONE user.
//
// Before+ is solo: there is no second account, no pairing, and no shared
// couple document. Every account owns exactly one Firestore document at
// users/{accountId}, and all of that user's data lives in subcollections
// beneath it (users/{accountId}/…).
//
// Replaces the former lib/pairingService.ts. The pairing half of that module
// (pairByCodes / unpairByCodes / couple documents / the partners subcollection /
// invite-code entry) is gone; the account, photo, and push-token halves are
// preserved unchanged because they are entirely single-user concerns.
// ─────────────────────────────────────────────────────────────────────────────

function devLog(...args: unknown[]): void {
  if (__DEV__) console.log(...args);
}

// ── Firebase Storage upload ────────────────────────────────────────────────────
// Accepts a local file URI (from expo-image-picker / ImageManipulator) or a
// data URI, converts to Blob via fetch(), then uploads with uploadBytes().
// uploadString(base64) is NOT used — React Native Hermes doesn't support the
// underlying ArrayBuffer path that Firebase Storage falls back to internally.
// Storage path: profilePhotos/{accountId}/profile.jpg
export async function uploadProfilePhotoToStorage(
  accountId: string,
  uri:       string,
): Promise<string> {
  const response   = await fetch(uri);
  const blob       = await response.blob();
  const storageRef = ref(storage, `profilePhotos/${accountId}/profile.jpg`);
  await uploadBytes(storageRef, blob, { contentType: "image/jpeg" });
  return getDownloadURL(storageRef);
}

// ── User document ─────────────────────────────────────────────────────────────

export type FirestoreUser = {
  name:             string;
  accountId:        string;
  ownerUid?:        string | null;
  updatedAt?:       string;
  profileImageUrl?: string | null;
  priorities?:      string[];
  fitnessBaselines?: Record<string, number>;
};

// Reverse index — userCodes/{uid} -> { uid, accountId, updatedAt }. Firestore
// rules can't query "find the doc where field X = Y", only get()/exists() by
// exact path, so rules need this to resolve "which account does this uid own"
// from request.auth.uid alone. Keyed by the doc's ACTUAL ownerUid, never the
// calling session's uid, so it can't misattribute an account to the wrong uid.
async function upsertUserCodeIndex(uid: string, accountId: string, updatedAt: string): Promise<void> {
  await setDoc(
    doc(db, "userCodes", uid),
    { uid, accountId, updatedAt },
    { merge: true },
  ).catch((err) => {
    if (__DEV__) console.error("[Account] upsertUserCodeIndex: write failed for uid " + uid, err);
  });
}

// Register or refresh a user document on app start.
export async function registerUser(accountId: string, name: string): Promise<void> {
  // Deletion-reset guard: do not recreate a profile document after an account
  // deletion. No-op while the guard is active.
  if (isDeletionResetActive()) return;

  // Auth MUST be ready before ANY Firestore op — the live rules require
  // request.auth != null, so a write issued before the anonymous session
  // resolves is denied (permission-denied). ensureAnonymousAuth() waits for and
  // coalesces the in-flight sign-in and returns a guaranteed-non-null user; we
  // never proceed on a null uid.
  const authedUser = await ensureAnonymousAuth();
  const currentUid = authedUser.uid;
  devLog("[Account] registerUser: auth ready — writing users/" + accountId + " (uid " + currentUid + ")");
  const userRef = doc(db, "users", accountId);
  const now = new Date().toISOString();
  try {
    const snap = await getDoc(userRef);
    let ownerUid: string | null = null;
    if (!snap.exists()) {
      await setDoc(userRef, { name, accountId, ownerUid: currentUid, updatedAt: now });
      ownerUid = currentUid;
      devLog("[Account] registerUser: created new users/" + accountId + " doc");
    } else {
      // Backward-compatible backfill for docs created before ownerUid/accountId
      // existed. Never overwrites an ownerUid that's already set.
      const existing = snap.data() as FirestoreUser;
      const patch: Partial<FirestoreUser> = { name, updatedAt: now };
      if (!existing.ownerUid && currentUid) patch.ownerUid = currentUid;
      if (!existing.accountId) patch.accountId = accountId;
      await updateDoc(userRef, patch);
      ownerUid = existing.ownerUid ?? patch.ownerUid ?? null;
      devLog("[Account] registerUser: updated existing users/" + accountId + " doc");
    }

    if (ownerUid) await upsertUserCodeIndex(ownerUid, accountId, now);
  } catch (err) {
    if (__DEV__) console.error("[Account] registerUser: Firestore write failed for users/" + accountId, err);
    throw err;
  }
}

// ── Account id generation lives in lib/installationId now ───────────────────
//
// `generateUniqueAccountId()` used to sit here. It probed Firestore up to ten
// times for a free id and threw "Could not generate a unique account id after
// 10 attempts." when it could not read one — so a first launch could fail
// because of the network, on an app that does not require an account at all.
//
// The probe existed because the id was once a FOUR-DIGIT pairing code that Us+
// partners read to each other. Nothing reads an id aloud now, so a long local
// one needs no verification. Removed rather than left dormant: it had exactly
// one caller, and that caller is the crash.

// Write the user's photo URL to their own user doc.
export async function updateUserPhotoUrl(accountId: string, url: string | null): Promise<void> {
  await updateDoc(doc(db, "users", accountId), { profileImageUrl: url }).catch(() => {});
}

// Fetch the latest profile picture URL for the account from its user doc.
export async function fetchUserProfilePicture(accountId: string): Promise<string | null> {
  const snap = await getDoc(doc(db, "users", accountId));
  if (!snap.exists()) return null;
  const pic = (snap.data() as FirestoreUser).profileImageUrl;
  if (!pic || pic.startsWith("data:")) return null;
  return pic;
}

// Write the user's onboarding priorities to their Firestore doc.
export async function updateUserPriorities(accountId: string, priorities: string[]): Promise<void> {
  await updateDoc(doc(db, "users", accountId), { priorities }).catch(() => {});
}

// ── Adaptive ability balancing ────────────────────────────────────────────────
// The user's self-reported "comfortable single-set" baseline per exercise,
// stored on their own user doc so personal fitness targets can scale to their
// actual level instead of a fixed number.
export async function updateUserFitnessBaseline(accountId: string, exerciseId: string, reps: number): Promise<void> {
  await updateDoc(doc(db, "users", accountId), { [`fitnessBaselines.${exerciseId}`]: reps }).catch(() => {});
}

export async function fetchUserFitnessBaselines(accountId: string): Promise<Record<string, number> | null> {
  const snap = await getDoc(doc(db, "users", accountId));
  if (!snap.exists()) return null;
  return (snap.data() as FirestoreUser).fitnessBaselines ?? null;
}

// Store Expo push token so the server can send this user's own reminders.
// Multi-device: accumulate into pushTokens[] (deduped by arrayUnion) while
// keeping the legacy single expoPushToken field for backward compatibility.
export async function savePushToken(accountId: string, token: string): Promise<void> {
  await updateDoc(doc(db, "users", accountId), {
    expoPushToken: token,
    pushTokens: arrayUnion(token),
  });
}

/**
 * @deprecated No-op. In Us+ this pushed a notification to the OTHER partner's
 * device. Before+ is solo — there is no second device to notify, so every
 * remaining call site sits inside an unreachable `if (partner)` branch (see the
 * solo shims in context/UserContext).
 *
 * Kept as a no-op rather than deleted so those ~30 dead branches don't all have
 * to be rewritten during a foundation conversion. Delete this together with the
 * partner shim in Phase 2.
 */
export async function sendConnectionPush(
  _toAccountId: string,
  _title:       string,
  _body:        string,
  _data?:       Record<string, string>,
): Promise<void> {
  if (__DEV__) console.warn("[Account] sendConnectionPush is a no-op in Before+ (solo) — call site is dead code");
}

/**
 * Persist the Before+ onboarding answers onto the user's OWN document.
 *
 * accountProfiles/{uid} already mirrors the whole profile, but only for a REAL
 * account — an anonymous session has no such document. Writing here too means
 * the answers survive for every user, live under the authenticated account
 * (users/{accountId}), and are queryable without unpacking a mirrored blob.
 *
 * Merge, never overwrite: this doc also holds the account identity written by
 * registerUser. No couple document is created and no partner/couple identifier
 * is written anywhere.
 */
export async function saveOnboardingAnswers(
  accountId: string,
  name: string,
  answers: {
    firstName?:             string;
    relationshipStage?:     string;
    beforePlusReasons?:     string[];
    growthAreas?:           string[];
    futureMarriageValues?:  string[];
    selfRatedReadiness?:    number;
    faithPreference?:       string;
    becomingFocus?:         string[];
    becomingIntention?:     string;
    reflectionTime?:        string;
    onboardingCompleted:    boolean;
    onboardingCompletedAt:  string;
  },
): Promise<void> {
  // The document must EXIST before this merge. Onboarding is the first thing a
  // brand-new user does, and registerUser (which stamps ownerUid + name) is
  // normally triggered by the profile effect — which hasn't run yet, because the
  // profile is being created by this very call. Without this the merge would hit
  // the CREATE rule with a payload carrying no ownerUid and be denied.
  // registerUser is idempotent, so calling it here is safe on every path.
  await registerUser(accountId, name);

  // Firestore rejects undefined; the JSON round-trip drops those keys without
  // touching any real value.
  const clean = JSON.parse(JSON.stringify(answers));
  await setDoc(doc(db, "users", accountId), clean, { merge: true });
}

// Real-time listener — fires whenever the user's own Firestore doc changes
// (e.g. a photo uploaded from another device signed into the same account).
export function listenToAccount(accountId: string, onUpdate: (data: FirestoreUser) => void): Unsubscribe {
  return onSnapshot(
    doc(db, "users", accountId),
    (snap) => {
      if (snap.exists()) onUpdate(snap.data() as FirestoreUser);
    },
    (err) => {
      // Expected when auth is deleted under the listener during a deliberate
      // account deletion — otherwise surface it.
      if (isExpectedTeardownError(err)) return;
      if (__DEV__) console.error("[Account] listenToAccount error:", err.message);
    },
  );
}

// ── AccountService ─────────────────────────────────────────────────────────────
export const AccountService = {
  // Account lifecycle
  registerUser,

  // Listener
  listenToAccount,

  // Profile photo (storage, not Firestore identity state)
  uploadProfilePhoto: uploadProfilePhotoToStorage,
  updateUserPhotoUrl,
  fetchUserProfilePicture,

  // User preferences
  updateUserPriorities,

  // Adaptive ability balancing
  updateUserFitnessBaseline,
  fetchUserFitnessBaselines,

  // Push notifications
  savePushToken,
} as const;
