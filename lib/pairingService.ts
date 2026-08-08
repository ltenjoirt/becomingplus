import {
  doc, setDoc, getDoc, updateDoc, onSnapshot, collection,
  type Unsubscribe,
} from "./trackedListeners";
import { arrayUnion } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage, auth, ensureAnonymousAuth } from "./firebase";
import { isExpectedTeardownError, isDeletionResetActive } from "./deletionState";

// This file's own diagnostic logging traces pairing/invite codes at every
// step (by design, useful for debugging the pairing flow) — those codes are
// effectively the app's pairing credential, so none of it should reach a
// production build's device logs. devLog is a drop-in console.log that's a
// no-op outside __DEV__; every trace log below goes through it.
function devLog(...args: unknown[]): void {
  if (__DEV__) console.log(...args);
}

export function makeCoupleId(a: string, b: string): string {
  return [a, b].sort().join("_");
}

// ── Partner record — the ONE source of truth for profile photos ───────────────
// Path: couples/{coupleId}/partners/{userId}
export type PartnerRecord = {
  userId:                string;
  displayName:           string;
  profileImageUrl:       string | null;
  profileImageUpdatedAt: number | null;  // epoch ms — used for cache busting
  role?:                 "partnerA" | "partnerB";
};

// Write (or overwrite) a partner's record in the couple's partners subcollection.
// Called after photo upload and at pairing time to seed initial data.
export async function writePartnerRecord(
  coupleId:        string,
  userId:          string,
  displayName:     string,
  profileImageUrl: string | null,
): Promise<void> {
  const [aId] = coupleId.split("_");
  const role: "partnerA" | "partnerB" = userId === aId ? "partnerA" : "partnerB";
  await setDoc(
    doc(db, "couples", coupleId, "partners", userId),
    {
      userId,
      displayName,
      profileImageUrl,
      profileImageUpdatedAt: profileImageUrl ? Date.now() : null,
      role,
    },
    { merge: true },
  );
}

// Write the user's photo URL back to their own user doc so pairing-time seeding
// can find it when the partner pairs later.
export async function updateUserPhotoUrl(userId: string, url: string): Promise<void> {
  await updateDoc(doc(db, "users", userId), { profileImageUrl: url }).catch(() => {});
}

// Real-time listener for all partner records in a couple.
// Fires on both devices whenever either partner updates their photo.
export function listenToPartners(
  coupleId: string,
  onUpdate: (records: PartnerRecord[]) => void,
): Unsubscribe {
  return onSnapshot(
    collection(db, "couples", coupleId, "partners"),
    (snap) => {
      onUpdate(snap.docs.map(d => d.data() as PartnerRecord));
    },
    (err) => {
      // Expected when the auth session is deleted under the listener during a
      // deliberate account deletion — stay silent for that case only.
      if (isExpectedTeardownError(err)) return;
      console.error("[Partners] Listener error:", err.message);
    },
  );
}

// One-shot fetch of a single partner record — used for self-healing.
export async function fetchPartnerRecord(
  coupleId: string,
  userId:   string,
): Promise<PartnerRecord | null> {
  try {
    const snap = await getDoc(doc(db, "couples", coupleId, "partners", userId));
    if (!snap.exists()) return null;
    return snap.data() as PartnerRecord;
  } catch {
    return null;
  }
}

// ── Firebase Storage upload ────────────────────────────────────────────────────
// Accepts a local file URI (from expo-image-picker / ImageManipulator) or a
// data URI, converts to Blob via fetch(), then uploads with uploadBytes().
// uploadString(base64) is NOT used — React Native Hermes doesn't support the
// underlying ArrayBuffer path that Firebase Storage falls back to internally.
// Storage path: profilePhotos/{coupleId}/{userId}/profile.jpg (solo: /{userId}/profile.jpg)
export async function uploadProfilePhotoToStorage(
  userId:   string,
  coupleId: string | null,
  uri:      string,
): Promise<string> {
  const response   = await fetch(uri);
  const blob       = await response.blob();
  const path       = coupleId
    ? `profilePhotos/${coupleId}/${userId}/profile.jpg`
    : `profilePhotos/${userId}/profile.jpg`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, blob, { contentType: "image/jpeg" });
  return getDownloadURL(storageRef);
}

// ── User document ─────────────────────────────────────────────────────────────

export type FirestoreUser = {
  name:           string;
  code:           string;
  // Added for uid-based identity (Firestore rules can't yet rely on these —
  // see SECURITY_AUDIT.md C4). Optional because docs created before this
  // field existed won't have it until registerUser backfills it.
  inviteCode?:    string;
  ownerUid?:      string | null;
  updatedAt?:     string;
  pairedWithCode: string | null;
  pairedWithName: string | null;
  connectedSince: string | null;
  profileImageUrl?: string | null;
  isPaired?:      boolean;
  partnerId?:     string | null;
  coupleId?:      string | null;
  pairedAt?:      string | null;
  priorities?:    string[];
  fitnessBaselines?: Record<string, number>;
};

// Reverse index — userCodes/{uid} -> { uid, inviteCode, updatedAt }. Firestore
// rules can't query "find the doc where field X = Y", only get()/exists() by
// exact path, so future rules need this to resolve "which code does this uid
// own" from request.auth.uid alone. Keyed by the doc's ACTUAL ownerUid, never
// the calling session's uid, so it can't misattribute a code to the wrong uid.
async function upsertUserCodeIndex(uid: string, code: string, updatedAt: string): Promise<void> {
  await setDoc(
    doc(db, "userCodes", uid),
    { uid, inviteCode: code, updatedAt },
    { merge: true },
  ).catch((err) => {
    if (__DEV__) console.error("[InviteCode] upsertUserCodeIndex: write failed for uid " + uid, err);
  });
}

// Register or refresh a user document on app start.
export async function registerUser(code: string, name: string): Promise<void> {
  // Phase 2 deletion-reset guard: do not recreate a profile document after an
  // account deletion. No-op while the guard is active.
  if (isDeletionResetActive()) return;

  // Auth MUST be ready before ANY Firestore op — the live rules require
  // request.auth != null, so a write issued before the anonymous session
  // resolves is denied (permission-denied). ensureAnonymousAuth() waits for and
  // coalesces the in-flight sign-in and returns a guaranteed-non-null user; we
  // never proceed on a null uid.
  const authedUser = await ensureAnonymousAuth();
  const currentUid = authedUser.uid;
  devLog("[InviteCode] registerUser: auth ready — writing users/" + code + " (uid " + currentUid + ")");
  const userRef = doc(db, "users", code);
  const now = new Date().toISOString();
  try {
    const snap = await getDoc(userRef);
    let ownerUid: string | null = null;
    if (!snap.exists()) {
      await setDoc(userRef, {
        name,
        code,
        inviteCode: code,
        ownerUid: currentUid,
        updatedAt: now,
        pairedWithCode: null,
        pairedWithName: null,
        connectedSince: null,
      });
      ownerUid = currentUid;
      devLog("[InviteCode] registerUser: created new users/" + code + " doc");
    } else {
      // Backward-compatible backfill for docs created before ownerUid/inviteCode
      // existed. Never overwrites an ownerUid that's already set.
      const existing = snap.data() as FirestoreUser;
      const patch: Partial<FirestoreUser> = { name, updatedAt: now };
      if (!existing.ownerUid && currentUid) patch.ownerUid = currentUid;
      if (!existing.inviteCode) patch.inviteCode = code;
      await updateDoc(userRef, patch);
      ownerUid = existing.ownerUid ?? patch.ownerUid ?? null;
      devLog("[InviteCode] registerUser: updated existing users/" + code + " doc");
    }

    if (ownerUid) await upsertUserCodeIndex(ownerUid, code, now);
  } catch (err) {
    if (__DEV__) console.error("[InviteCode] registerUser: Firestore write failed for users/" + code, err);
    throw err;
  }
}

// Generate a 4-digit invite code that is not already in use, by checking
// Firestore (users/{code}) before accepting it. Retries on collision.
export async function generateUniqueInviteCode(maxAttempts = 10): Promise<string> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const code = `${Math.floor(1000 + Math.random() * 9000)}`;
    devLog(`[InviteCode] generateUniqueInviteCode: attempt ${attempt} → checking code ${code}`);
    try {
      const snap = await getDoc(doc(db, "users", code));
      if (!snap.exists()) {
        devLog(`[InviteCode] generateUniqueInviteCode: ${code} is unique — using it`);
        return code;
      }
      if (__DEV__) console.warn(`[InviteCode] generateUniqueInviteCode: ${code} already taken — retrying`);
    } catch (err: any) {
      // Auth is guaranteed ready before this runs (callers await
      // ensureAnonymousAuth), and the users/{code} rule now permits reading a
      // NON-existent doc — so a permission-denied here means the doc EXISTS and
      // is owned by someone else: the code is TAKEN. Treat it exactly like a
      // collision (retry), instead of surfacing it as a hard failure.
      if (err?.code === "permission-denied") {
        if (__DEV__) console.warn(`[InviteCode] generateUniqueInviteCode: ${code} taken (owned) — retrying`);
        continue;
      }
      console.error("[InviteCode] generateUniqueInviteCode: Firestore read failed", err);
      throw err;
    }
  }
  throw new Error("Could not generate a unique invite code after " + maxAttempts + " attempts.");
}

// All pairing fields written by pairByCodes — every one must be cleared on unpair.
// Defined here so pairByCodes can use it for self-healing stale docs.
const PAIRING_CLEAR = {
  pairedWithCode: null,
  pairedWithName: null,
  connectedSince: null,
  isPaired:       false,
  partnerId:      null,
  coupleId:       null,
  pairedAt:       null,
} as const;

// Enter someone's 4-digit code → link both users and create the couple record.
// Validation reads the authoritative couple document to distinguish genuinely
// active pairings from stale user-doc state left by partially-failed unpairs.
// Stale data is auto-healed before proceeding rather than blocking the user.
export async function pairByCodes(
  myCode:     string,
  myName:     string,
  theirCode:  string,
  myPhotoUrl?: string,
): Promise<{ name: string; code: string; connectedSince: string; coupleId: string; profilePicture?: string; priorities?: string[] }> {
  if (myCode === theirCode) throw new Error("That's your own code.");

  // ── Fresh Firestore reads — never rely on cached local state ───────────────
  devLog("[pairByCodes] ═══ PAIRING ATTEMPT ═══");
  devLog("[pairByCodes] caller:", myCode, "→ target:", theirCode);

  const theirRef = doc(db, "users", theirCode);
  const myRef    = doc(db, "users", myCode);

  const [theirSnap, mySnap] = await Promise.all([getDoc(theirRef), getDoc(myRef)]);

  if (!theirSnap.exists()) throw new Error("Code not found. Check the number and try again.");

  const theirData = theirSnap.data() as FirestoreUser;
  const myData    = mySnap.exists() ? (mySnap.data() as FirestoreUser) : null;

  devLog("[pairByCodes] theirDoc (users/" + theirCode + "):", {
    isPaired:       theirData.isPaired ?? false,
    pairedWithCode: theirData.pairedWithCode ?? null,
    coupleId:       theirData.coupleId ?? "—",
    pairedAt:       theirData.pairedAt ?? "—",
  });
  devLog("[pairByCodes] myDoc (users/" + myCode + "):", myData ? {
    isPaired:       myData.isPaired ?? false,
    pairedWithCode: myData.pairedWithCode ?? null,
    coupleId:       myData.coupleId ?? "—",
    pairedAt:       myData.pairedAt ?? "—",
  } : "not found");

  // ── Validation ────────────────────────────────────────────────────────────
  //
  // Strategy: the couple document is the authoritative source for relationship
  // status; user doc fields (isPaired, pairedWithCode) can be stale after a
  // failed or partial unpair write.
  //
  // TWO DIFFERENT RULES for THEIR doc vs MY doc:
  //
  // THEIR doc → block only if couple is "active" with someone other than me.
  //   We don't control their device, so we respect their Firestore state.
  //
  // MY doc → NEVER block. If calling pairByCodes the app believes we're
  //   unpaired (the UI only reaches this path post-unpair). An active couple
  //   on MY doc means a previous unpairByCodes write failed (network/offline).
  //   Force-archive the stale couple and repair my doc so the new pair can proceed.
  //
  // Both cases also catch `isPaired: null/undefined` with stale pairedWithCode —
  // those can't block (no active couple doc exists), but we still clean them up.

  // ── Check THEIR doc ──────────────────────────────────────────────────────
  const theirOldPairedWith = theirData.pairedWithCode;
  // Only relevant if they show paired with someone OTHER than us
  if (!!theirOldPairedWith && theirOldPairedWith !== myCode) {
    const oldCoupleId = theirData.coupleId ?? makeCoupleId(theirCode, theirOldPairedWith);
    devLog("[pairByCodes] their doc has pairedWithCode — reading couple doc:", oldCoupleId);
    const oldCoupleSnap = await getDoc(doc(db, "couples", oldCoupleId));
    const coupleStatus  = oldCoupleSnap.exists()
      ? ((oldCoupleSnap.data() as any).status as string | undefined) ?? "unknown"
      : "missing";
    devLog("[pairByCodes] their old couple status:", coupleStatus, "| isPaired:", theirData.isPaired);

    if (coupleStatus === "active") {
      // Genuine active pairing with someone else — block.
      devLog("[pairByCodes] ✗ their account is genuinely paired with someone else (couple=active)");
      throw new Error("One of these accounts is already paired.");
    }
    // Not active — stale user doc. Heal it.
    devLog("[pairByCodes] their couple is " + coupleStatus + " — auto-healing stale user doc");
    await setDoc(theirRef, PAIRING_CLEAR, { merge: true }).catch(e =>
      console.warn("[pairByCodes] their auto-heal write failed (continuing anyway):", e.message),
    );
  }

  // ── Check MY doc ─────────────────────────────────────────────────────────
  // The caller IS this user. If we reach pairByCodes, the app has already
  // locally unpaired. Any stale Firestore state is from a failed prior unpair.
  // We MUST NOT block — force-repair and proceed.
  if (myData) {
    const myOldPairedWith = myData.pairedWithCode;
    if (!!myOldPairedWith && myOldPairedWith !== theirCode) {
      const oldCoupleId = myData.coupleId ?? makeCoupleId(myCode, myOldPairedWith);
      devLog("[pairByCodes] my doc has pairedWithCode — reading couple doc:", oldCoupleId);
      const oldCoupleSnap = await getDoc(doc(db, "couples", oldCoupleId));
      const coupleStatus  = oldCoupleSnap.exists()
        ? ((oldCoupleSnap.data() as any).status as string | undefined) ?? "unknown"
        : "missing";
      devLog("[pairByCodes] my old couple status:", coupleStatus, "| isPaired:", myData.isPaired);

      if (coupleStatus === "active") {
        // Still shows active → the previous unpair's Firestore write failed entirely.
        // The local app state already shows us as unpaired (that's why we're here).
        // Force-archive the stale couple so the partner can also re-pair freely.
        console.warn("[pairByCodes] my old couple is STILL active — prior unpair write failed. Force-archiving.");
        await setDoc(doc(db, "couples", oldCoupleId), {
          status:        "archived",
          archivedAt:    new Date().toISOString(),
          archivedBy:    myCode,
          archivedReason: "force-repair-stale-active",
        }, { merge: true }).catch(e =>
          console.warn("[pairByCodes] force-archive write failed (will retry on next pair):", e.message),
        );
      } else {
        devLog("[pairByCodes] my old couple is " + coupleStatus + " — stale user doc");
      }
      // In ALL cases (active or not), clear my stale pairing fields and proceed.
      await setDoc(myRef, PAIRING_CLEAR, { merge: true }).catch(e =>
        console.warn("[pairByCodes] my auto-heal write failed:", e.message),
      );
    }
  }

  // ── Create fresh relationship ──────────────────────────────────────────────
  const now      = new Date().toISOString();
  const today    = now.split("T")[0];
  const coupleId = [myCode, theirCode].sort().join("_");

  devLog("[pairByCodes] validation passed — creating relationship:", coupleId);

  // Resolve member uids from Firebase Auth (my own live session) and Firestore
  // (their doc's ownerUid, stamped by registerUser — see SECURITY_AUDIT.md C4).
  // pairByCodes takes no uid argument from the caller, so there is no user
  // input to trust or reject here — both uids come from the platform itself.
  const memberCodes: string[] = [myCode, theirCode].sort();
  const myUid    = auth.currentUser?.uid ?? myData?.ownerUid ?? null;
  const theirUid = theirData.ownerUid ?? null;
  const memberUids: string[] = [myUid, theirUid].filter((u): u is string => !!u);

  if (__DEV__ && memberUids.length < 2) {
    console.warn(
      "[pairByCodes] memberUids incomplete (" + memberUids.length + "/2) — " +
      "one or both users haven't had registerUser stamp an ownerUid yet.",
    );
  }

  // Full overwrite (no merge) so every prior field is gone, not inherited
  await setDoc(doc(db, "couples", coupleId), {
    userAId:        memberCodes[0],
    userBId:        memberCodes[1],
    coupleId,
    memberCodes,
    memberUids,
    pairedAt:       now,
    connectedSince: today,
    status:         "active",
    appMode:        "couple",
  });

  await updateDoc(theirRef, {
    pairedWithCode: myCode,
    pairedWithName: myName,
    connectedSince: today,
    isPaired:       true,
    partnerId:      myCode,
    coupleId,
    pairedAt:       now,
  });
  await setDoc(myRef, {
    pairedWithCode: theirCode,
    pairedWithName: theirData.name,
    connectedSince: today,
    isPaired:       true,
    partnerId:      theirCode,
    coupleId,
    pairedAt:       now,
  }, { merge: true });

  // Seed partners subcollection so photo listeners fire immediately on both devices
  const theirPhoto = theirData.profileImageUrl ?? null;
  await Promise.all([
    writePartnerRecord(coupleId, theirCode, theirData.name, theirPhoto),
    writePartnerRecord(coupleId, myCode, myName, myPhotoUrl ?? null),
  ]).catch(() => {});

  devLog("[pairByCodes] ✓ paired successfully:", myCode, "↔", theirCode, "| coupleId:", coupleId);

  return {
    name:           theirData.name,
    code:           theirCode,
    connectedSince: today,
    coupleId,
    profilePicture: theirPhoto ?? undefined,
    priorities:     theirData.priorities ?? undefined,
  };
}

// Fetch the latest profile picture URL for a user from their user doc.
// Used as a fallback only — the subcollection is the primary source.
export async function fetchUserProfilePicture(code: string): Promise<string | null> {
  const snap = await getDoc(doc(db, "users", code));
  if (!snap.exists()) return null;
  const data = snap.data() as FirestoreUser;
  const pic  = data.profileImageUrl;
  if (!pic || pic.startsWith("data:")) return null;
  return pic;
}

// Write the user's onboarding priorities to their Firestore doc.
export async function updateUserPriorities(code: string, priorities: string[]): Promise<void> {
  await updateDoc(doc(db, "users", code), { priorities }).catch(() => {});
}

// ── Gym Gauntlet adaptive ability balancing ────────────────────────────────────
// A partner's self-reported "comfortable single-set" baseline per exercise,
// stored on their own user doc so the OTHER partner can read it (one-shot,
// at duel-creation time) to compute fair, ability-scaled targets.
export async function updateUserFitnessBaseline(code: string, exerciseId: string, reps: number): Promise<void> {
  await updateDoc(doc(db, "users", code), { [`fitnessBaselines.${exerciseId}`]: reps }).catch(() => {});
}

export async function fetchUserFitnessBaselines(code: string): Promise<Record<string, number> | null> {
  const snap = await getDoc(doc(db, "users", code));
  if (!snap.exists()) return null;
  const data = snap.data() as FirestoreUser;
  return data.fitnessBaselines ?? null;
}

// Unpair both users and archive the couple record.
// Archives the couple doc first (the authoritative status signal read by pairByCodes).
// User doc clears run via Promise.allSettled — if one write fails (network error,
// permissions), the other still completes. The stale doc will be auto-healed the
// next time pairByCodes runs and finds the couple doc is archived.
export async function unpairByCodes(myCode: string, theirCode: string): Promise<void> {
  const coupleId = [myCode, theirCode].sort().join("_");

  devLog("[unpairByCodes] ═══ UNPAIR ═══");
  devLog("[unpairByCodes] myCode:", myCode, "| theirCode:", theirCode, "| coupleId:", coupleId);

  // Archive first — this is what pairByCodes reads to confirm a pairing is
  // no longer active. Even if user doc clears fail, this is enough to unblock re-pairing.
  await setDoc(doc(db, "couples", coupleId), {
    status:     "archived",
    archivedAt: new Date().toISOString(),
    unpairedBy: myCode,
  }, { merge: true });
  devLog("[unpairByCodes] couple doc archived ✓");

  // Clear both user docs independently — allSettled means one failure doesn't
  // prevent the other from being cleared. A failed write is logged; pairByCodes
  // will detect the stale state via the couple doc and self-heal on the next attempt.
  const results = await Promise.allSettled([
    setDoc(doc(db, "users", myCode),    PAIRING_CLEAR, { merge: true }),
    setDoc(doc(db, "users", theirCode), PAIRING_CLEAR, { merge: true }),
  ]);

  const labels = ["own doc (users/" + myCode + ")", "partner doc (users/" + theirCode + ")"];
  results.forEach((r, i) => {
    if (r.status === "fulfilled") {
      devLog("[unpairByCodes] cleared " + labels[i] + " ✓");
    } else if (__DEV__) {
      console.warn(
        "[unpairByCodes] failed to clear " + labels[i] +
        " — pairByCodes will self-heal on next attempt:",
        (r.reason as any)?.message ?? r.reason,
      );
    }
  });
}

// Save couple's selected improvement areas to the shared couple document.
export async function saveCoupleImprovementAreas(coupleId: string, areas: string[]): Promise<void> {
  if (!areas.length) return;
  try {
    await updateDoc(doc(db, "couples", coupleId), { "preferences.improvementAreas": areas });
  } catch {
    await setDoc(doc(db, "couples", coupleId), {
      preferences: { improvementAreas: areas },
    }, { merge: true }).catch(() => {});
  }
}

// Store Expo push token so the server can send cross-device push notifications.
// Multi-device: accumulate into pushTokens[] (deduped by arrayUnion) while
// keeping the legacy single expoPushToken field for backward compatibility. No
// re-login needed; the server reads both. Invalid tokens are pruned server-side.
export async function savePushToken(code: string, token: string): Promise<void> {
  await updateDoc(doc(db, "users", code), {
    expoPushToken: token,
    pushTokens: arrayUnion(token),
  });
}

// Send a cross-device push notification to any user by their invite code.
// Fetches their Expo push token from Firestore, then calls the Expo push API.
export async function sendConnectionPush(
  toCode:  string,
  title:   string,
  body:    string,
  data?:   Record<string, string>,
): Promise<void> {
  try {
    const snap = await getDoc(doc(db, "users", toCode));
    if (!snap.exists()) return;
    const token = (snap.data() as any).expoPushToken as string | undefined;
    if (!token || !token.startsWith("ExponentPushToken")) return;
    await fetch("https://exp.host/--/api/v2/push/send", {
      method:  "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body:    JSON.stringify({
        to:    token,
        title,
        body,
        sound: "default",
        data:  { type: "connection", ...(data ?? {}) },
      }),
    });
  } catch {}
}

// Real-time listener — fires whenever a user's Firestore doc changes.
export function listenToUser(code: string, onUpdate: (data: FirestoreUser) => void): Unsubscribe {
  return onSnapshot(
    doc(db, "users", code),
    (snap) => {
      if (snap.exists()) onUpdate(snap.data() as FirestoreUser);
    },
    (err) => {
      // Expected when auth is deleted under the listener during a deliberate
      // account deletion — otherwise surface it.
      if (isExpectedTeardownError(err)) return;
      if (__DEV__) console.error("[Pairing] listenToUser error:", err.message);
    },
  );
}

// One-shot check: reads the user's doc, finds their couple doc, and clears stale
// pairing fields if the couple is archived or missing. Safe to call at any time —
// reads once, writes only when stale state is found.
export async function repairStalePairingState(code: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, "users", code));
    if (!snap.exists()) return false;

    const data = snap.data() as FirestoreUser;
    if (!data.isPaired && !data.pairedWithCode && !data.coupleId) return false;

    const oldCoupleId = data.coupleId
      ?? (data.pairedWithCode ? makeCoupleId(code, data.pairedWithCode) : null);

    if (oldCoupleId) {
      const coupleSnap = await getDoc(doc(db, "couples", oldCoupleId));
      if (coupleSnap.exists()) {
        const status = (coupleSnap.data() as any).status as string | undefined;
        if (status === "active") {
          devLog("[repairStalePairingState] users/" + code + " is genuinely paired — no repair needed");
          return false;
        }
      }
    }

    devLog("[repairStalePairingState] Clearing stale pairing fields on users/" + code);
    await setDoc(doc(db, "users", code), PAIRING_CLEAR, { merge: true });
    return true;
  } catch (e: any) {
    console.warn("[repairStalePairingState] Failed:", e.message);
    return false;
  }
}

// ── PairingService ─────────────────────────────────────────────────────────────
// The single authoritative API for all relationship pairing operations.
// Screens and contexts must call this service for any operation that touches
// relationship state — never write pairing fields to Firestore directly.
//
// Rule: if it creates, validates, archives, or removes a pairing, it belongs here.
export const PairingService = {
  // Code lifecycle
  generateInviteCode:       generateUniqueInviteCode,
  registerUser,

  // Pairing operations — the only permitted way to create or destroy relationships
  pairUsers:                pairByCodes,
  unpairUsers:              unpairByCodes,
  repairStalePairingState,

  // Listeners
  listenToUser,
  listenToPartners,

  // Partner subcollection
  writePartnerRecord,
  fetchPartnerRecord,

  // Profile photo (storage, not Firestore relationship state)
  uploadProfilePhoto:       uploadProfilePhotoToStorage,
  updateUserPhotoUrl,

  // User preferences
  updateUserPriorities,
  saveCoupleImprovementAreas,

  // Gym Gauntlet adaptive ability balancing
  updateUserFitnessBaseline,
  fetchUserFitnessBaselines,

  // Push notifications
  savePushToken,
  sendConnectionPush,

  // Utilities
  makeCoupleId,
  fetchUserProfilePicture,
} as const;
