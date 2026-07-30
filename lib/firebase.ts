import { initializeApp, getApps } from "firebase/app";
import { initializeFirestore, getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import {
  initializeAuth, getAuth, getReactNativePersistence, signInAnonymously, type User,
} from "firebase/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { isDeletionResetActive, SIGNED_OUT_FLAG_KEY } from "./deletionState";

const firebaseConfig = {
  apiKey:            "AIzaSyBv5ypRNjRFxJgJGj86QUYN8d618E_wjXA",
  authDomain:        "usplus-6d303.firebaseapp.com",
  projectId:         "usplus-6d303",
  storageBucket:     "usplus-6d303.firebasestorage.app",
  messagingSenderId: "265740949089",
  appId:             "1:265740949089:web:9dd5630f4b452aa9c1fc20",
};

export const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

export const storage = getStorage(app);

// initializeFirestore with experimentalForceLongPolling fixes sporadic
// "Failed to get document because the client is offline" errors in React Native,
// where the default WebChannel transport can stall behind the JS networking layer.
// Falls back to getFirestore on hot-reload where it's already been initialized.
let _db: ReturnType<typeof getFirestore>;
try {
  _db = initializeFirestore(app, { experimentalForceLongPolling: true });
} catch {
  _db = getFirestore(app);
}
export const db = _db;

// Use initializeAuth with React Native AsyncStorage persistence so the anonymous
// session survives app restarts. Falls back to getAuth if already initialized
// (e.g. during hot-reload in Expo Go).
let _auth: ReturnType<typeof getAuth>;
try {
  _auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} catch {
  _auth = getAuth(app);
}
export const auth = _auth;

// Coalesces concurrent callers onto ONE in-flight anonymous sign-in, so React
// Strict Mode double-invokes, multiple screens, and the boot sequence can never
// launch duplicate anonymous sessions. Cleared once the attempt settles (success
// OR failure) so that a later signed-out state (see signOutOfAccount) or a retry
// after a transient failure starts a fresh attempt instead of reusing a stale
// resolved promise.
let anonSignInInFlight: Promise<User> | null = null;

// Establish (or reuse) an anonymous Firebase identity for the device and RETURN
// the authenticated user. Callers MUST await this before ANY Firestore
// read/write/transaction/listener: the live rules require request.auth != null,
// so an operation issued before the session resolves is denied with
// permission-denied. Safe to call any number of times and from anywhere — it
// always waits for Firebase's own restoration to settle first, reuses an
// existing session when present, and otherwise shares a single sign-in.
export async function ensureAnonymousAuth(): Promise<User> {
  // Phase 2 deletion-reset guard: after an account deletion we must NOT
  // auto-recreate an anonymous session. Throw (rather than sign in) so any
  // caller during the reset window is suppressed; callers that await this
  // already handle rejection. Normal startup/sign-out never hit this (the guard
  // is false then).
  if (isDeletionResetActive()) {
    throw new Error("ensureAnonymousAuth suppressed during account-deletion reset");
  }

  // Wait for Firebase's own persisted-session restoration to finish FIRST.
  // auth.currentUser is transiently null on a cold start even when a real
  // session (anonymous or signed-in) is about to be restored a moment later —
  // checking currentUser before this resolves would treat "still restoring" as
  // "signed out" and create a redundant session, orphaning the restored one.
  await auth.authStateReady();
  if (auth.currentUser) return auth.currentUser;

  if (!anonSignInInFlight) {
    if (__DEV__) console.log("[Auth] Anonymous sign-in starting…");
    anonSignInInFlight = (async () => {
      try {
        const cred = await signInAnonymously(auth);
        // Firebase UIDs aren't secrets, but only a dev build needs to print one.
        if (__DEV__) console.log("[Auth] Anonymous sign-in ready — uid:", cred.user.uid);
        return cred.user;
      } catch (err: any) {
        // auth/configuration-not-found | auth/operation-not-allowed →
        // Anonymous Auth not enabled in the Firebase console.
        console.error(
          "[Auth] Anonymous sign-in failed:",
          err?.code,
          "— Enable Anonymous Authentication in Firebase console → Authentication → Sign-in Methods",
        );
        throw err; // re-throw so awaiting callers get a clear failure
      } finally {
        anonSignInInFlight = null; // allow re-sign-in after sign-out / retry after failure
      }
    })();
  }
  return anonSignInInFlight;
}

// Runs exactly once, at true app boot (module load) — before any screen mounts,
// and before Fast Refresh can re-trigger it (module state persists across
// re-evaluation of dependents, not of this module itself). Resolves once
// Firebase Auth has fully settled: either a persisted session (anonymous or
// real) was restored, or a fresh anonymous session was established.
// context/UserContext.tsx awaits this before flipping `isLoaded`/
// `authInitializing`, so AppShell (app/_layout.tsx) never decides the user is
// "signed in" or "signed out" while auth is still restoring. Never rejects —
// failure is folded into null so the boot Promise.all can't hang; a caller that
// needs the guaranteed-non-null user must call ensureAnonymousAuth() directly.
export const authReady: Promise<User | null> = (async () => {
  // Respect a persisted Sign Out: a returning user who signed out must NOT get a
  // fresh anonymous baseline on the next launch — that would make the app treat
  // them as "signed in" and skip the Sign In Options screen. Wait for Firebase
  // to restore any real (Apple/email) session; create nothing if there is none.
  // Everyone else (never signed out) keeps the original behavior exactly.
  try {
    const signedOut = await AsyncStorage.getItem(SIGNED_OUT_FLAG_KEY);
    if (signedOut === "true") {
      if (__DEV__) console.log("[Auth] Persisted sign-out — not creating an anonymous baseline");
      await auth.authStateReady();
      return auth.currentUser; // real sessions persist across restart; anonymous ones don't
    }
  } catch {}
  return ensureAnonymousAuth().catch(() => null);
})();
