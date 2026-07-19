import { initializeApp, getApps } from "firebase/app";
import { initializeFirestore, getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import {
  initializeAuth, getAuth, getReactNativePersistence, signInAnonymously,
} from "firebase/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";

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

// Establish an anonymous Firebase identity for the device.
// Called at app boot so Firestore + Storage rules (request.auth != null) pass
// without requiring a real user account.
export async function ensureAnonymousAuth(): Promise<void> {
  try {
    if (auth.currentUser) return;
    await signInAnonymously(auth);
    console.log("[Auth] Anonymous sign-in complete:", auth.currentUser?.uid);
  } catch (err: any) {
    // auth/configuration-not-found → Anonymous Auth not enabled in Firebase console
    // auth/operation-not-allowed   → same root cause
    // Both are non-fatal — log the issue so developers can enable it
    console.error(
      "[Auth] Anonymous sign-in failed:",
      err?.code,
      "— Enable Anonymous Authentication in Firebase console → Authentication → Sign-in Methods",
    );
    throw err; // re-throw so callers can surface this to the user if needed
  }
}
