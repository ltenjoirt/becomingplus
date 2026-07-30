import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";
import type { UserProfile, PartnerProfile, OnboardingProgress } from "../context/UserContext";

// ─────────────────────────────────────────────────────────────────────────────
// Per-account profile snapshot, keyed by the Firebase Auth uid (NOT the invite
// code). This is the SOURCE OF TRUTH a returning user's device reads right after
// Sign in with Apple / email to decide Home vs. onboarding and to restore their
// profile — it survives a Sign Out that wipes the local record. Written
// (best-effort, merge) whenever a REAL account's local state changes; read once
// per sign-in. Anonymous baseline sessions never get one.
//
// The whole thing mirrors the local save() payload, so restoring it hydrates the
// exact same UserContext state (name, invite code, partner/couple, onboarding
// progress, first-journey flag). Couple-scoped data (score, streak, saved
// content) is NOT duplicated here — it lives in its own coupleId-keyed Firestore
// collections and reloads automatically once user + partner (→ coupleId) are
// restored.
// ─────────────────────────────────────────────────────────────────────────────
export type AccountProfileDoc = {
  onboardingComplete:   boolean;
  pairingComplete:      boolean;
  user:                 UserProfile | null;
  partner:              PartnerProfile | null;
  firstJourneyComplete: boolean;
  onboardingProgress:   OnboardingProgress | null;
  updatedAt?:           unknown;
};

export const ACCOUNT_PROFILE_COLLECTION = "accountProfiles";
const COLLECTION = ACCOUNT_PROFILE_COLLECTION;

// The exact Firestore document path for an account — used verbatim by BOTH the
// onboarding-completion write and the post-sign-in read, so the two can never
// diverge on collection or uid.
export function accountProfilePath(uid: string): string {
  return `${ACCOUNT_PROFILE_COLLECTION}/${uid}`;
}

// Read the authenticated account's saved profile. Returns null when the account
// has none yet (brand-new account → onboarding).
export async function loadAccountProfile(uid: string): Promise<AccountProfileDoc | null> {
  const snap = await getDoc(doc(db, COLLECTION, uid));
  return snap.exists() ? (snap.data() as AccountProfileDoc) : null;
}

// Write (merge) the current local snapshot up to the account's profile doc. The
// JSON round-trip strips `undefined` values (Firestore rejects them; UserProfile
// has many optional fields) without changing any real data.
export async function saveAccountProfile(
  uid: string,
  data: Omit<AccountProfileDoc, "updatedAt">,
): Promise<void> {
  const clean = JSON.parse(JSON.stringify(data));
  await setDoc(
    doc(db, COLLECTION, uid),
    { ...clean, updatedAt: serverTimestamp() },
    { merge: true },
  );
}
