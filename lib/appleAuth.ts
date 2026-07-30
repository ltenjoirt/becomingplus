import * as AppleAuthentication from "expo-apple-authentication";
import * as Crypto from "expo-crypto";
import Constants, { ExecutionEnvironment } from "expo-constants";
import {
  OAuthProvider, signInWithCredential, linkWithCredential, reauthenticateWithCredential,
  type AuthCredential,
} from "firebase/auth";
import { auth } from "./firebase";

// ─────────────────────────────────────────────────────────────────────────────
// Sign in with Apple, wired to Firebase Auth. The ONE place this app should
// ever call AppleAuthentication.signInAsync or build an apple.com
// OAuthCredential — reused by every entry point (currently onboarding's
// "Save Your Progress" step; the Us tab could call this same function
// later without any duplicated logic).
//
// Preserves the current anonymous session by linking rather than replacing
// it wherever possible — see linkOrSignIn below. Never touches Firestore,
// pairing, or any of this app's own local profile state (all of that is
// keyed by the local invite code, never the Firebase uid — see
// context/UserContext.tsx), so none of it needs migrating.
// ─────────────────────────────────────────────────────────────────────────────

const ERROR_MESSAGES: Record<string, string> = {
  "auth/network-request-failed":              "Couldn't reach the network. Check your connection and try again.",
  "auth/account-exists-with-different-credential": "An account already exists with this email using a different sign-in method. Try signing in with email instead.",
  "auth/invalid-credential":                  "That Apple sign-in couldn't be verified. Please try again.",
  "auth/user-disabled":                       "This account has been disabled. Contact support if you think that's a mistake.",
  "auth/too-many-requests":                   "Too many attempts. Please wait a moment and try again.",
  "auth/operation-not-allowed":                "Sign in with Apple isn't enabled for this app yet.",
  "auth/requires-recent-login":               "Please sign in again to continue.",
};
function friendlyAppleError(err: any): string {
  if (err?.code && ERROR_MESSAGES[err.code]) return ERROR_MESSAGES[err.code];
  // Unmapped error — during development, surface the real error instead of a
  // generic one so failures are actually diagnosable.
  if (__DEV__ && err?.message) return `${err?.code ?? "unknown"}: ${err.message}`;
  return "Something went wrong signing in with Apple. Please try again.";
}

export type AppleSignInResult =
  | { success: true }
  | { success: false; cancelled: true }
  | { success: false; cancelled: false; error: string };

// Random raw nonce + its SHA-256 hex digest, per Apple + Firebase's required
// nonce flow: the HASHED nonce goes to Apple (embedded in the signed
// identityToken it returns); the RAW nonce goes to Firebase, which verifies
// it against the hash inside that token. Neither value is ever persisted —
// generated fresh per attempt, held only in memory for this one call, and
// never written to AsyncStorage, SecureStore, or Firestore.
async function generateNonce(): Promise<{ raw: string; hashed: string }> {
  const bytes = await Crypto.getRandomBytesAsync(16);
  const raw = Array.from(bytes).map(b => b.toString(16).padStart(2, "0")).join("");
  const hashed = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, raw);
  return { raw, hashed };
}

// Links to the current anonymous session when there is one, preserving it
// as the SAME Firebase user (and therefore the same uid every existing
// Firestore document/listener already expects) instead of silently
// replacing it with an unrelated new account.
async function linkOrSignIn(credential: AuthCredential): Promise<void> {
  const current = auth.currentUser;
  if (!current?.isAnonymous) {
    if (__DEV__) console.log("[AppleAuth] Firebase sign-in/link started (sign-in)");
    const res = await signInWithCredential(auth, credential);
    if (__DEV__) console.log("[AppleAuth] Firebase sign-in/link resolved");
    if (__DEV__ && res.user?.uid) console.log("[AppleAuth] Firebase uid received");
    return;
  }
  try {
    // Anonymous → real: link so the SAME uid (and all existing Firestore
    // documents/listeners keyed to it) is preserved. This app's onboarding/
    // pairing state is keyed by the local invite code, never the uid, so it is
    // preserved regardless of which branch runs here.
    if (__DEV__) console.log("[AppleAuth] Firebase sign-in/link started (link anonymous → Apple)");
    const res = await linkWithCredential(current, credential);
    if (__DEV__) console.log("[AppleAuth] Firebase sign-in/link resolved");
    if (__DEV__ && res.user?.uid) console.log("[AppleAuth] Firebase uid received");
  } catch (err: any) {
    if (err?.code === "auth/credential-already-in-use" || err?.code === "auth/provider-already-linked") {
      // This Apple ID already has its own real Firebase account, separate from
      // the anonymous one — linking would conflict, so sign into the existing
      // account instead of failing outright. Never leaves us on the anonymous
      // user, and creates no duplicate (the existing Apple account is reused).
      const existing = OAuthProvider.credentialFromError(err);
      if (existing) {
        if (__DEV__) console.log("[AppleAuth] credential-already-in-use → signing into existing Apple account");
        const res = await signInWithCredential(auth, existing);
        if (__DEV__) console.log("[AppleAuth] Firebase sign-in/link resolved");
        if (__DEV__ && res.user?.uid) console.log("[AppleAuth] Firebase uid received");
        return;
      }
    }
    throw err;
  }
}

// True when running inside Expo Go (the StoreClient). Apple returns an ID token
// whose audience is Expo Go's bundle id (host.exp.Exponent), which Firebase
// rejects for THIS app's provider — so Apple sign-in can NEVER work in Expo Go.
// It only works in a native development build / TestFlight, where the audience
// is the real bundle id (com.andrewmckenzie.usplus).
const IS_EXPO_GO = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

export async function signInWithApple(): Promise<AppleSignInResult> {
  // Fail fast with a clear developer-facing message in Expo Go instead of the
  // confusing "auth/invalid-credential — audience host.exp.Exponent" error.
  if (IS_EXPO_GO) {
    return {
      success: false,
      cancelled: false,
      error: "Sign in with Apple can't run in Expo Go — it needs a development build or TestFlight. Use email to sign in here.",
    };
  }

  // Declared here (not just inside the try) so the catch block's diagnostics
  // below can report which pieces of the exchange existed, even if the
  // failure happened partway through.
  let rawNonce:           string | undefined;
  let hashedNonce:        string | undefined;
  let identityToken:      string | null | undefined;
  let authorizationCode:  string | null | undefined;

  try {
    // ── 1. Generate ONE fresh, cryptographically random nonce for this
    //    attempt — never reused across attempts or regenerated after Apple
    //    responds. generateNonce() uses Crypto.getRandomBytesAsync, not
    //    Math.random, so rawNonce is unpredictable.
    const nonce = await generateNonce();
    rawNonce    = nonce.raw;
    hashedNonce = nonce.hashed;

    // ── 2. The HASHED nonce goes to Apple — it's embedded verbatim as the
    //    `nonce` claim in the signed identityToken Apple returns. The raw
    //    nonce must NEVER be sent to Apple.
    if (__DEV__) console.log("[AppleAuth] native request started");
    const appleCredential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce: hashedNonce,
    });
    if (__DEV__) console.log("[AppleAuth] native request resolved");

    identityToken     = appleCredential.identityToken;
    authorizationCode = appleCredential.authorizationCode;

    if (!identityToken) {
      return { success: false, cancelled: false, error: "Apple didn't return a valid credential. Please try again." };
    }
    if (__DEV__) console.log("[AppleAuth] identity token present");
    if (__DEV__ && rawNonce) console.log("[AppleAuth] raw nonce present");

    // ── 3. The RAW (unhashed) nonce goes to Firebase — it re-hashes this
    //    itself (SHA-256) and checks the result against the token's `nonce`
    //    claim. The hashed nonce must NEVER be sent here as rawNonce, and the
    //    authorizationCode is NEVER used as the Firebase idToken.
    const provider = new OAuthProvider("apple.com");
    const firebaseCredential = provider.credential({
      idToken: identityToken,
      rawNonce,
    });
    if (__DEV__) console.log("[AppleAuth] Firebase credential created");

    await linkOrSignIn(firebaseCredential);
    return { success: true };
  } catch (err: any) {
    // Cancellation isn't an authentication failure — handled first, before
    // any diagnostics or error UI below.
    if (err?.code === "ERR_REQUEST_CANCELED") {
      return { success: false, cancelled: true };
    }

    // Presence-only diagnostics: which pieces of the exchange existed and the
    // failure stage + Firebase error code — NEVER the token/nonce/uid values.
    // No Alert here: the single user-facing alert is shown by the caller from
    // the returned `error`, so we never stack two overlapping alerts.
    if (__DEV__) {
      const stage = !identityToken ? "apple-native"
        : "firebase-credential/link";
      console.log("[AppleAuth] failure stage:", stage, "code:", err?.code ?? "unknown", {
        hasIdentityToken:     !!identityToken,
        hasAuthorizationCode: !!authorizationCode,
        hasRawNonce:          !!rawNonce,
        hasHashedNonce:       !!hashedNonce,
      });
    }

    return { success: false, cancelled: false, error: friendlyAppleError(err) };
  }
}

// ── Reauthenticate the CURRENT Firebase user with a fresh Apple credential ──────
// Required before security-sensitive ops (e.g. deleteUser) when Firebase returns
// auth/requires-recent-login. Runs a fresh Sign in with Apple, builds the
// apple.com OAuth credential (identity token + raw nonce), and calls
// reauthenticateWithCredential on the SAME user — it does NOT create a new
// account or change the session. Separate from signInWithApple (unchanged).
export type AppleReauthResult =
  | { ok: true }
  | { ok: false; cancelled: true }
  | { ok: false; cancelled?: false; error: string; code?: string };

export async function reauthenticateWithApple(): Promise<AppleReauthResult> {
  if (IS_EXPO_GO) {
    return { ok: false, error: "Sign in with Apple can't run in Expo Go — use a development build or TestFlight." };
  }
  const current = auth.currentUser;
  if (!current) return { ok: false, error: "You're not signed in." };

  try {
    const nonce = await generateNonce();
    const appleCredential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce: nonce.hashed,   // hashed nonce → Apple
    });
    if (!appleCredential.identityToken) {
      return { ok: false, error: "Apple didn't return a valid credential. Please try again." };
    }
    const provider = new OAuthProvider("apple.com");
    const credential = provider.credential({
      idToken:  appleCredential.identityToken,
      rawNonce: nonce.raw,   // raw nonce → Firebase
    });
    await reauthenticateWithCredential(current, credential);
    return { ok: true };
  } catch (err: any) {
    if (err?.code === "ERR_REQUEST_CANCELED") return { ok: false, cancelled: true };
    if (__DEV__) console.log("[AppleAuth] reauth failed — code:", err?.code ?? "unknown");
    return { ok: false, error: friendlyAppleError(err), code: err?.code };
  }
}
