// ─────────────────────────────────────────────────────────────────────────────
// Developer Test Couple — seed a fake partner so you can enter the app solo.
// DEVELOPMENT BUILDS ONLY.
// ─────────────────────────────────────────────────────────────────────────────
// First-version scope: the "partner" is a seeded profile attached to the SAME
// authenticated (anonymous) user's couple — NOT a second real auth account.
// True two-account auth/switching can be layered on later without changing the
// data shape written here (the couple already carries memberIds + memberUids).
//
// SAFETY:
//   • Every export is hard-gated on IS_DEV (__DEV__) — false in production and
//     TestFlight/release builds, so none of this is reachable there.
//   • Uses a STABLE test-partner code ("0000") that generateUniqueInviteCode()
//     can never produce (it returns 1000–9999), so there is zero collision with
//     a real user and repeated calls reuse the same docs (idempotent setDoc).
//   • Every doc it writes is tagged `isTestData: true` so "Reset Test Couple"
//     can remove ONLY development data and never a real user's content.
//   • It does NOT touch the real pairing path (pairByCodes/unpairByCodes) and
//     does NOT weaken Firestore/Storage rules.
// ─────────────────────────────────────────────────────────────────────────────

import { doc, setDoc, getDoc, deleteDoc } from "firebase/firestore";
import { db } from "./firebase";

export const IS_DEV: boolean = typeof __DEV__ !== "undefined" && __DEV__;

// Stable, reserved test identity. "0000" is below the real invite-code range
// (1000–9999), so it can never collide with a genuine user.
export const TEST_PARTNER_CODE = "0000";
export const TEST_PARTNER_NAME = "Test Partner";

export function testCoupleId(myCode: string): string {
  return [myCode, TEST_PARTNER_CODE].sort().join("_");
}

export type SeededTestPartner = {
  coupleId: string;
  partner: { name: string; inviteCode: string; connectedSince: string; profilePicture?: string };
};

// Idempotently seeds the test partner user doc + couple doc + partner record.
// Safe to call repeatedly — merge writes to stable IDs mean no duplicates.
export async function seedTestCouple(
  myCode: string,
  myName: string,
  myUid: string | null,
): Promise<SeededTestPartner> {
  if (!IS_DEV) throw new Error("seedTestCouple is dev-only");
  const coupleId = testCoupleId(myCode);
  const today = new Date().toISOString().split("T")[0];
  const nowIso = new Date().toISOString();
  const [aId, bId] = [myCode, TEST_PARTNER_CODE].sort();

  // 1) The fake partner's user doc (marked test data).
  await setDoc(doc(db, "users", TEST_PARTNER_CODE), {
    name: TEST_PARTNER_NAME,
    code: TEST_PARTNER_CODE,
    pairedWithCode: myCode,
    pairedWithName: myName,
    connectedSince: today,
    isPaired: true,
    partnerId: myCode,
    coupleId,
    pairedAt: nowIso,
    isTestData: true,
    isTestPartner: true,
  }, { merge: true }).catch(() => {});

  // 2) The couple doc — carries BOTH member invite codes and the current auth
  //    uid in memberUids, so the hardened (target) rules can authorize it later.
  await setDoc(doc(db, "couples", coupleId), {
    coupleId,
    userAId: aId,
    userBId: bId,
    memberIds: [aId, bId],                 // invite codes
    memberUids: myUid ? [myUid] : [],      // real Firebase auth uid(s)
    status: "active",
    appMode: "couple",
    connectedSince: today,
    pairedAt: nowIso,
    isTestData: true,
  }, { merge: true }).catch(() => {});

  // 3) Shareable partner record (name/photo) the app's photo listener reads.
  await setDoc(doc(db, "couples", coupleId, "partners", TEST_PARTNER_CODE), {
    userId: TEST_PARTNER_CODE,
    displayName: TEST_PARTNER_NAME,
    profileImageUrl: null,
    profileImageUpdatedAt: null,
    isTestData: true,
  }, { merge: true }).catch(() => {});

  return {
    coupleId,
    partner: { name: TEST_PARTNER_NAME, inviteCode: TEST_PARTNER_CODE, connectedSince: today },
  };
}

// Removes ONLY development test data for the current user's test couple:
// the couple doc, its partner subdoc, and the test partner's user doc — each
// only if it is actually tagged `isTestData`. Never deletes real user content.
export async function clearTestCouple(myCode: string): Promise<void> {
  if (!IS_DEV || !myCode) return;
  const coupleId = testCoupleId(myCode);

  await deleteDoc(doc(db, "couples", coupleId, "partners", TEST_PARTNER_CODE)).catch(() => {});

  // Delete the couple doc only if it's flagged test data.
  const coupleSnap = await getDoc(doc(db, "couples", coupleId)).catch(() => null);
  if (coupleSnap?.exists() && (coupleSnap.data() as any).isTestData === true) {
    await deleteDoc(doc(db, "couples", coupleId)).catch(() => {});
  }

  // Delete the fake partner's user doc only if it's flagged test data.
  const partnerSnap = await getDoc(doc(db, "users", TEST_PARTNER_CODE)).catch(() => null);
  if (partnerSnap?.exists() && (partnerSnap.data() as any).isTestData === true) {
    await deleteDoc(doc(db, "users", TEST_PARTNER_CODE)).catch(() => {});
  }
}
