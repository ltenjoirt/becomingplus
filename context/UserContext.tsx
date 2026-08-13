import React, { createContext, useContext, useEffect, useState, useRef } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AccountService } from "../lib/accountService";
import type {
  RelationshipStage, BeforePlusReason, MarriageValue, FaithPreference,
} from "../constants/onboardingContent";
import type { CoreAreaId } from "../constants/coreAreas";

// Alias for readability inside this file
const { fetchUserProfilePicture } = AccountService;
import { saveOnboardingAnswers } from "../lib/accountService";
import type { BecomingAreaId } from "../constants/becomingAreas";
import { onIdTokenChanged, signOut as firebaseSignOut, deleteUser } from "firebase/auth";
import { auth, authReady } from "../lib/firebase";
import { deleteUserOwnedData } from "../lib/accountDeletionService";
import { loadAccountProfile, saveAccountProfile, accountProfilePath, type AccountProfileDoc } from "../lib/accountProfileService";
import { ensureFirstRunSeed } from "../lib/seedService";
import { setDeletingAccount, armProvidersUnmountedSignal, setDeletionResetActive, ONBOARDED_FLAG_KEY, SIGNED_OUT_FLAG_KEY } from "../lib/deletionState";
import { teardownAllListeners, activeListenerCount } from "../lib/trackedListeners";

// Re-exported so the many existing `import { FaithPreference } from UserContext`
// call sites keep working; the definition lives with the question that sets it.
export type { FaithPreference } from "../constants/onboardingContent";

export type FocusArea = "Faith" | "Fitness" | "Finances" | "Relationships" | "Family" | "Projects" | "Health";

// Before+ is a SOLO product: there is exactly one user and no second account.
// `relationshipType` is retained because a lot of content selection reads it,
// but it now describes the user's own relationship SITUATION (what they are
// preparing for / where they are today) — never a link to another account.
export type RelationshipType = "solo" | "single" | "dating" | "engaged" | "other";



export type UserProfile = {
  name:                   string;
  // Stable per-account identifier. Doubles as the Firestore document id for
  // this user's own document AND the root of every piece of their data
  // (users/{accountId}/…). Formerly `inviteCode`, when it was a shareable
  // 4-digit pairing code — it is no longer generated for sharing, never
  // displayed, and never entered by anyone else.
  accountId:              string;
  focusAreas:             FocusArea[];
  relationshipType:       RelationshipType;
  profilePicture?:        string;
  priorities?:            string[];
  primaryFocus?:          string;
  challenges?:            string[];
  biggestChallenge?:      string;
  competitivenessScore?:  number;
  onboardingFirstGoal?:   string;
  // ── Before+ onboarding answers (Phase 3) ────────────────────────────────
  // The user's first name, asked once at the start of onboarding. `name` above
  // is kept in sync with this so the ~30 existing `user?.name` call sites
  // (greetings, headers, share text) pick it up without change; firstName is
  // the canonical field going forward.
  firstName?:             string;
  // Personalization only. NOTHING here may branch into partner functionality:
  // a user who answers "Engaged" gets different emphasis, never a second seat.
  //
  // Where the user is today. Shapes tone and content emphasis, nothing else.
  relationshipStage?:     RelationshipStage;
  // Why they came. Multi-select.
  beforePlusReasons?:     BeforePlusReason[];
  // Which of the nine core areas they want to grow in (constants/coreAreas).
  // Same vocabulary the content taxonomy uses, so no mapping is needed later.
  /**
   * Growth areas this user is working on.
   *
   * Holds EITHER form: the legacy Us+ `CoreAreaId` values written by the old
   * onboarding, or the `BecomingAreaId` values the current one writes. Every
   * reader already goes through `migrateGrowthAreas`, which accepts both and
   * normalises to a BecomingAreaId — so widening the type here describes what
   * was always true at runtime rather than forcing a cast at the write site.
   */
  growthAreas?:           (CoreAreaId | BecomingAreaId)[];
  /**
   * The onboarding focus selections, as the user picked them.
   *
   * Kept alongside `growthAreas` rather than instead of it: `growthAreas` is
   * what content steers by, but three options (Confidence, Communication,
   * Patience) have no area of their own and would otherwise be lost. This is
   * the answer; growthAreas is the consequence.
   */
  becomingFocus?:         string[];
  /** "I want to become someone who…" — their own words. Optional. */
  becomingIntention?:     string;
  /**
   * When Reflect Tonight becomes available, as "HH:MM" in 24-hour LOCAL time.
   *
   * Wall-clock rather than an instant on purpose: someone's evening is a fact
   * about where they are, and an absolute time would shift their reflection
   * when they travelled. Absent means the default — never means "off".
   */
  reflectionTime?:        string;
  // What they most want in a future marriage. Up to 3. NOT a compatibility
  // score and never compared against anyone.
  futureMarriageValues?:  MarriageValue[];
  // The user's OWN sense of readiness, 1-5, captured on day one. Never shown
  // as a Before+ readiness score; kept so a future assessment has a baseline.
  selfRatedReadiness?:    1 | 2 | 3 | 4 | 5;
  // How prominently faith content should appear. Not a denomination.
  faithPreference?:       FaithPreference;
  // True once the Before+ onboarding (not the legacy Us+ one) has been
  // completed. The root navigator requires this, so a user migrating from an
  // old build receives the new onboarding even though their legacy completion
  // flag is set.
  onboardingCompleted?:   boolean;
  onboardingCompletedAt?: string;
  relationshipCheckIn?:   boolean;
  expoPushToken?:         string;
  enableDailyCheckIn?:    boolean;
  enablePushNotifications?: boolean;
  enablePulseInsights?:   boolean;
  appearanceTheme?:       string;
  appearanceMode?:        "light" | "dark";
  // Set during onboarding's daily-commitment screen (3/5/10/15 minutes) —
  // powers how much content/how many reminders the daily-recommendation
  // engine surfaces after onboarding.
  dailyTimeCommitmentMinutes?: number;
  // The user's own interests (activity ids from constants/dateActivities.ts),
  // chosen during onboarding. Used to personalise their own recommendations.
  interests?:             string[];
  // Legacy alias for `interests` (older accounts) — still read as a fallback.
  favoriteActivities?:    string[];
  // Self-reported "comfortable single-set" numbers per exercise (keyed by
  // variant id, e.g. "gym_pushups") — powers adaptive targets so personal
  // fitness challenges scale to the user's own level.
  fitnessBaselines?:      Record<string, number>;
};

/**
 * @deprecated Retained ONLY to type the permanently-null `partner` shim above.
 * Before+ never populates one. Delete together with the shim in Phase 2.
 */
export type PartnerProfile = {
  name:            string;
  accountId:       string;
  connectedSince:  string;
  profilePicture?: string;
};

/**
 * The name to show the user. `firstName` is canonical; `name` is kept in sync
 * with it, but a profile written before firstName existed can carry an empty
 * `name` — and `name ?? "You"` does NOT catch an empty string, so those screens
 * would render blank. Prefer this helper at any new call site.
 */
export function userDisplayName(u: UserProfile | null | undefined): string {
  return u?.firstName?.trim() || u?.name?.trim() || "You";
}

/**
 * Guarantees `name` mirrors `firstName` whenever one exists, so the ~18
 * existing `user?.name ?? "You"` readers show the real name without each
 * having to change. Applied wherever a profile enters state.
 */
function normalizeProfile(u: UserProfile | null): UserProfile | null {
  if (!u) return u;
  const first = u.firstName?.trim();
  const name  = u.name?.trim();
  if (first && name !== first) return { ...u, name: first };
  return u;
}

type UserContextType = {
  user:               UserProfile | null;
  // Root of every piece of this user's data: users/{accountId}/…
  // Non-null for any onboarded user — Before+ never requires a second account
  // for data to have a home, so no screen can be left waiting for a partner.
  // Centralised here on purpose: switching the data root to the Firebase Auth
  // uid later is a one-line change in this file.
  accountId:          string | null;
  onboardingComplete: boolean;

  // ── Phase 1 solo shims (deprecated — scheduled for removal in Phase 2) ──────
  // Before+ has no second account, so these are permanently null / "solo".
  // They exist ONLY so the many guarded branches inherited from Us+
  // (`partner?.name ?? "Partner"`, `if (partner) …`, `mode === "solo"`) keep
  // compiling and resolve to the single-user path, instead of forcing a
  // feature-by-feature rewrite during a foundation conversion.
  //
  // Nothing can ever set them: pairing, the couple document, the partner
  // listener, and every partner write are gone from this provider. Any code
  // that needs a NON-null partner fails to typecheck — that is deliberate, and
  // is how "cannot function without a partner" screens were identified.
  //
  // The TYPES stay wide (`PartnerProfile | null`, `"solo" | "paired"`) on
  // purpose: narrowing them to `null` / `"solo"` would make every guarded
  // branch a type error at once, which is a Phase 2 rewrite, not a Phase 1
  // foundation change. The VALUES are hard-coded below and nothing can change
  // them, so the paired branches are unreachable dead code at runtime.
  //
  // Phase 2 cleanup list:  grep -rn "\bpartner\b" app components context
  /** @deprecated Always null at runtime — Before+ is solo. */
  partner:            PartnerProfile | null;
  /** @deprecated Always "solo" at runtime — Before+ is solo. */
  mode:               "solo" | "paired";
  updateUser:          (patch: Partial<UserProfile>) => void;
  finishOnboarding:    (u: UserProfile) => Promise<{ ok: boolean; error?: string }>;
  resetApp:            () => void;
  isLoaded: boolean;
  // True until Firebase Auth has finished restoring/establishing a session
  // (see lib/firebase.ts's authReady) — folded into `isLoaded` below as
  // well, but exposed on its own so any consumer that only cares about auth
  // specifically (not local-storage load) doesn't have to know that detail.
  authInitializing: boolean;
  // Reactive Firebase Auth session state — separate from this app's own
  // local profile state (which is keyed by the local account id, not the
  // Firebase uid, and is untouched by any of this). `hasRealAccount` is true
  // only for a real email/Apple session, never the anonymous baseline every
  // device otherwise has.
  hasRealAccount:   boolean;
  // Reactive "a live Firebase session exists" flag (anonymous baseline OR a real
  // account) — the SOURCE OF TRUTH the root navigator uses to decide whether the
  // authenticated app shell may render at all. Distinct from hasRealAccount
  // (which is real-account-only) and from any local profile/onboarding flag.
  // False only when the device is genuinely signed out (e.g. right after Sign
  // Out, which deliberately does not recreate an anonymous session).
  sessionActive:    boolean;
  // Persistent "previously completed onboarding" indicator — the value the root
  // navigator uses to tell a signed-out RETURNING user (→ Sign In Options) apart
  // from a brand-new one (→ onboarding). NOT an authentication signal and NOT
  // derived from profile existence / account id.
  everOnboarded:    boolean;
  signOutOfAccount: () => Promise<{ ok: boolean; error?: string }>;
  // Permanently deletes THIS user's account: delete user-owned Firestore docs +
  // profile photo, then the Firebase Auth user LAST, then wipe local state
  // (routing back to onboarding). Reauthentication (for real accounts) is
  // handled by the caller (app/delete-account.tsx) BEFORE calling this; a
  // returned error of "requires-recent-login" signals reauth is still needed.
  deleteAccount:    () => Promise<{ ok: boolean; error?: string; code?: string }>;
  // True while first-run structural seeding / self-heal runs at boot. Boot holds
  // the splash (isLoaded) until it finishes, so the app never renders with
  // missing structural documents after an empty-database reset.
  seeding:          boolean;
  // True from the moment account deletion begins its teardown until the
  // replacement anonymous session is ready. While true, AppShell shows a
  // full-screen loader and providers must not (re)start Firestore listeners.
  isDeletingAccount: boolean;
  // True while the authenticated account's Firestore profile is being loaded
  // right after a returning Apple/email sign-in. AppShell holds a loading screen
  // during it (never onboarding/Home) until the destination is known.
  resolvingAccount:  boolean;
  onboardingProgress:       OnboardingProgress;
  updateOnboardingProgress: (patch: Partial<OnboardingProgress>) => void;
  // Dev-menu "Reset Onboarding Only": clears onboarding completion/progress
  // flags and asks the wizard to start at step 1 next time it mounts, while
  // leaving the account and all app data alone.
  resetOnboardingOnly:        () => void;
  setReflectionTime:          (time: string) => void;
  replayOnboardingFromStart:  boolean;
  setReplayOnboardingFromStart: (v: boolean) => void;
  markOnboardingComplete:     () => void;
  // First Journey (post-onboarding one-time flow). Local-only flag persisted in
  // the same beforeplus_user_v5 AsyncStorage record — no Firestore field, no
  // routing changes live here. markFirstJourneyComplete() flips it once the user
  // finishes that flow and is idempotent/safe to call repeatedly.
  firstJourneyComplete:     boolean;
  markFirstJourneyComplete: () => Promise<void>;
  // Transient (in-memory) "inside the guided flow" signal — hides the welcome
  // overlay without marking the journey complete. See startFirstJourney().
  firstJourneyStarted:      boolean;
  startFirstJourney:        () => void;
};

// v5 — Before+ solo model. The v4 record held couple/pairing state that no
// longer has a meaning here, so it is deliberately NOT migrated.
const KEY = "beforeplus_user_v5";
const LEGACY_KEYS = ["usplus_user_v4", "usplus_user_v3", "usplus_user_v2"];

// Retained ONLY so accountProfiles documents written by earlier builds still
// parse, and so a partially-migrated profile round-trips without losing data.
// The Before+ flow does not use it: answers live in component state for the
// duration of onboarding and are written once at the end.
// @deprecated Remove once no live accountProfiles doc carries it.
export type OnboardingProgress = Record<string, boolean>;

const PROGRESS_DEFAULT: OnboardingProgress = {};

const Ctx = createContext<UserContextType>({
  user: null, accountId: null,
  onboardingComplete: false,
  partner: null, mode: "solo",
  updateUser: () => {},
  finishOnboarding: async () => ({ ok: true }), resetApp: () => {},
  isLoaded: false, seeding: false, isDeletingAccount: false, resolvingAccount: false,
  authInitializing: true,
  hasRealAccount: false, sessionActive: false, everOnboarded: false, signOutOfAccount: async () => ({ ok: false }),
  deleteAccount: async () => ({ ok: false }),
  onboardingProgress: PROGRESS_DEFAULT, updateOnboardingProgress: () => {},
  resetOnboardingOnly: () => {}, replayOnboardingFromStart: false, setReplayOnboardingFromStart: () => {},
  setReflectionTime: () => {},
  markOnboardingComplete: () => {},
  firstJourneyComplete: false, markFirstJourneyComplete: async () => {},
  firstJourneyStarted: false, startFirstJourney: () => {},
});

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [user,               setUser]               = useState<UserProfile | null>(null);
  const [onboardingComplete, setOnboardingComplete] = useState(false);
  const [firstJourneyComplete, setFirstJourneyComplete] = useState(false);
  const [firstJourneyStarted,  setFirstJourneyStarted]  = useState(false);
  // Persistent "onboarding was EVER completed" flag (backed by ONBOARDED_FLAG_KEY,
  // a key SEPARATE from the profile record so it survives a Sign Out wipe). Drives
  // the signed-out root route: a returning signed-out user who previously
  // completed onboarding sees Sign In Options, not the onboarding carousel.
  const [everOnboarded, setEverOnboarded] = useState(false);
  const [isLoaded,            setIsLoaded]            = useState(false);
  const [authInitializing,    setAuthInitializing]    = useState(true);
  const [seeding,             setSeeding]             = useState(false);
  const [isDeletingAccount,   setIsDeletingAccount]   = useState(false);
  // True while the authenticated account's Firestore profile is being loaded
  // right after a returning Sign in with Apple / email — AppShell shows a loader
  // during it so onboarding/Home is never rendered (or flashed) before the
  // Firestore lookup that decides the destination has finished.
  const [resolvingAccount,    setResolvingAccount]    = useState(false);
  // PRIMITIVE snapshot of Firebase auth (not the User object). Firebase mutates
  // the same User instance in place when an anonymous user is UPGRADED via
  // linkWithCredential (Apple sign-in) — so storing the object would keep the
  // same reference and never re-render. Storing {signedIn,isAnonymous} forces a
  // re-render exactly when isAnonymous flips.
  const [authSnapshot,        setAuthSnapshot]        = useState<{ signedIn: boolean; isAnonymous: boolean }>({ signedIn: false, isAnonymous: true });
  const [onboardingProgress,  setOnboardingProgress]  = useState<OnboardingProgress>(PROGRESS_DEFAULT);
  // One-shot signal consumed by the onboarding wizard on mount — tells it to
  // start at step 1 even though `user` already exists.
  const [replayOnboardingFromStart, setReplayOnboardingFromStart] = useState(false);

  const onboardingCompleteRef = useRef(onboardingComplete);
  const userRef               = useRef<UserProfile | null>(null);
  const progressRef           = useRef<OnboardingProgress>(PROGRESS_DEFAULT);
  // Mirrors firstJourneyComplete so save() (which reads refs, not params) always
  // persists the current value without touching every existing save() call site.
  const firstJourneyCompleteRef = useRef(false);
  // Post-sign-in account resolution (see the resolution effect below):
  //   • resolvedUidRef  — the uid we've already loaded the Firestore profile for,
  //     so token refreshes don't re-resolve. Reset on sign-out (resetApp) so a
  //     re-sign-in with the SAME uid resolves again.
  //   • prevSignedInRef — the previous auth "signed in" state, so a RETURNING
  //     sign-in (no session → real, from Sign In Options) is told apart from an
  //     in-app link (anon → real, from the Me tab / onboarding).
  //   • isLoadedRef      — lets the auth listener read isLoaded synchronously.
  const resolvedUidRef  = useRef<string | null>(null);
  const prevSignedInRef = useRef(false);
  const isLoadedRef     = useRef(false);
  // Mirrors everOnboarded for the auth listener: the resolution LOADER is armed
  // only for a RETURNING sign-in (a user who previously completed onboarding),
  // never for a user still IN onboarding — otherwise a mid-onboarding Apple
  // sign-in that has no anonymous baseline (e.g. right after account deletion)
  // would be misread as "returning" and tear the wizard down.
  const everOnboardedRef = useRef(false);

  useEffect(() => { onboardingCompleteRef.current = onboardingComplete;  }, [onboardingComplete]);
  useEffect(() => { userRef.current               = user;                }, [user]);
  useEffect(() => { progressRef.current           = onboardingProgress;  }, [onboardingProgress]);
  useEffect(() => { firstJourneyCompleteRef.current = firstJourneyComplete; }, [firstJourneyComplete]);
  useEffect(() => { isLoadedRef.current             = isLoaded;             }, [isLoaded]);
  useEffect(() => { everOnboardedRef.current         = everOnboarded;        }, [everOnboarded]);

  const save = (u: UserProfile | null, oComplete: boolean) =>
    AsyncStorage.setItem(KEY, JSON.stringify({ user: u, onboardingComplete: oComplete, onboardingProgress: progressRef.current, firstJourneyComplete: firstJourneyCompleteRef.current }));

  // ── Boot: load from AsyncStorage, AND wait for Firebase Auth to finish
  // restoring/establishing a session ──────────────────────────────────────────
  // isLoaded (and authInitializing) don't flip true until BOTH the local
  // profile load and authReady (lib/firebase.ts) are done — so AppShell
  // (app/_layout.tsx), which gates its SplashScreen and every routing
  // decision on isLoaded, never treats a merely-still-restoring Firebase
  // session as "signed out", and never flashes onboarding or a protected
  // screen before auth has actually settled.
  useEffect(() => {
    // Captured from the parsed record so the seed step below (which runs after
    // both localLoad and authReady) can seed without waiting on React state.
    let bootUser:    UserProfile | null    = null;
    let bootOnboardingComplete = false;
    const localLoad = AsyncStorage.getItem(KEY).then(async (raw) => {
      try {
        if (raw) {
          const saved = JSON.parse(raw);
          if (saved.user)               { const nu = normalizeProfile(saved.user); setUser(nu); bootUser = nu; }
          if (saved.onboardingComplete) { setOnboardingComplete(true); bootOnboardingComplete = true; }
          const fj = !!saved.firstJourneyComplete;
          setFirstJourneyComplete(fj);
          firstJourneyCompleteRef.current = fj;
          if (saved.onboardingProgress) {
            const p: OnboardingProgress = { ...PROGRESS_DEFAULT, ...saved.onboardingProgress };
            setOnboardingProgress(p);
            progressRef.current = p;
          }
          if (__DEV__) console.log("[Boot] Stored state loaded:", {
            accountId:          saved.user?.accountId ?? null,
            onboardingComplete: !!saved.onboardingComplete,
            onboardingProgress: saved.onboardingProgress ?? "none (fresh user)",
          });
        } else {
          if (__DEV__) console.log("[Boot] No stored state — fresh user, starting Welcome screen");
        }
      } catch (e) {
        console.warn("[Boot] Failed to parse stored state:", e);
      }

      // Resolve the persistent "ever onboarded" flag from its own key (which
      // survives a Sign Out profile wipe). Migrate legacy users who completed
      // onboarding before this key existed, so they still route to Sign In
      // Options — not the onboarding carousel — after signing out.
      try {
        let onboarded = (await AsyncStorage.getItem(ONBOARDED_FLAG_KEY)) === "true";
        if (!onboarded && bootOnboardingComplete) {
          onboarded = true;
          AsyncStorage.setItem(ONBOARDED_FLAG_KEY, "true").catch(() => {});
        }
        setEverOnboarded(onboarded);
      } catch {}
    }).catch((e) => {
      console.warn("[Boot] AsyncStorage read error:", e);
    });

    // ── Local state alone opens the app ──────────────────────────────────────
    //
    // `isLoaded` is what the splash waits on, so it must depend on nothing but
    // AsyncStorage. It used to also await authReady, which meant a launch could
    // not finish until Firebase had restored or created a session — and
    // signInAnonymously has no timeout, so a slow or offline network held the
    // splash for as long as Firebase kept retrying. Becoming+ is local-first
    // and needs no session to show anyone their own data, so the network is no
    // longer on the path between opening the app and using it.
    localLoad.then(() => setIsLoaded(true));

    // Auth and structural seeding continue in the background. Nothing renders
    // behind them and nothing waits for them; if they never finish, the app is
    // simply local-only for this launch.
    Promise.all([localLoad, authReady]).then(async () => {
      // First-run / self-heal structural seeding — idempotent, best-effort, and
      // NON-blocking on failure, so a missing structural doc is repaired after
      // an empty-database reset. authReady guarantees a session exists for the
      // writes. Skipped entirely for a brand-new user (no stored account id
      // yet) — their docs are created by the normal onboarding flow, which is
      // left unchanged.
      if (bootUser?.accountId) {
        setSeeding(true);
        try {
          await ensureFirstRunSeed({
            accountId: bootUser.accountId,
            name:      bootUser.name,
            photoUrl:  bootUser.profilePicture ?? null,
          });
        } catch (e) {
          if (__DEV__) console.warn("[Seed] boot seed failed (continuing):", e);
        } finally {
          setSeeding(false);
        }
      }
      setAuthInitializing(false);
    }).catch(() => setAuthInitializing(false));
  }, []);

  // ── Reactive Firebase Auth session state ────────────────────────────────────
  // onIdTokenChanged (NOT onAuthStateChanged): the latter does not fire when an
  // anonymous user is upgraded in place via linkWithCredential (Apple sign-in),
  // so hasRealAccount would never flip and onboarding would never advance.
  // onIdTokenChanged fires on sign-in, sign-out, session restore, AND that link.
  useEffect(() => {
    const unsub = onIdTokenChanged(auth, (u) => {
      const wasSignedIn = prevSignedInRef.current;
      const next = { signedIn: !!u, isAnonymous: u?.isAnonymous ?? true };
      prevSignedInRef.current = next.signedIn;
      setAuthSnapshot(prev =>
        (prev.signedIn === next.signedIn && prev.isAnonymous === next.isAnonymous) ? prev : next,
      );
      if (u && !u.isAnonymous) {
        // A real (Apple / email sign-in / email account creation) session has
        // begun — end the post-deletion reset window so ensureAnonymousAuth /
        // registerUser / account-id generation work again (this is what
        // otherwise left accountId empty after a prior deletion).
        setDeletionResetActive(false);
        // Also clear the persisted Sign Out marker: the user has signed back in,
        // so future launches may re-establish the anonymous baseline normally.
        AsyncStorage.removeItem(SIGNED_OUT_FLAG_KEY).catch(() => {});
        // Returning sign-in AFTER boot: mark a profile resolution as in flight,
        // so the Firestore mirror effect below does not echo a half-restored
        // profile back to the server while the read is still running.
        //
        // This no longer influences routing. It used to also hold a full-screen
        // loader in AppShell so onboarding could not flash before the lookup
        // decided Home vs. onboarding — that mattered when a Firebase session
        // decided the destination. Startup is now local-only and never waits on
        // Firestore, so the loader is gone and this is purely an echo guard.
        // Armed ONLY for a returning sign-in — a
        // previously-onboarded user (everOnboarded) coming from a signed-OUT
        // state (!wasSignedIn). This excludes both an in-app account link from
        // the Me tab (anon → real, wasSignedIn true) and a post-deletion
        // re-onboarding whose Apple sign-in has no anonymous baseline
        // (everOnboarded false) — neither should be torn down mid-flow.
        if (!wasSignedIn && everOnboardedRef.current && isLoadedRef.current && resolvedUidRef.current !== u.uid) {
          setResolvingAccount(true);
        }
        if (__DEV__) console.log("[Auth] Real account session — deletion-reset & signed-out flag cleared");
      }
    });
    return unsub;
  }, []);

  const hasRealAccount = authSnapshot.signedIn && !authSnapshot.isAnonymous;

  useEffect(() => {
    if (__DEV__ && hasRealAccount) console.log("[AppleAuth] UserContext real-account state updated");
  }, [hasRealAccount]);

  // ── Restore UserContext from an account's saved Firestore profile ────────────
  // Hydrates the exact same state save() persists, then writes it to local
  // storage so a later cold boot (still signed in) restores instantly. Setting
  // `user` establishes accountId, which makes every user-scoped provider reload
  // score / streak / saved data on their own — no separate fetch here.
  const restoreFromDoc = (d: AccountProfileDoc) => {
    const u  = normalizeProfile(d.user ?? null);
    const oc = !!d.onboardingComplete;
    const fj = !!d.firstJourneyComplete;
    const prog: OnboardingProgress = { ...PROGRESS_DEFAULT, ...(d.onboardingProgress ?? {}) };
    userRef.current                 = u;    setUser(u);
    onboardingCompleteRef.current   = oc;   setOnboardingComplete(oc);
    progressRef.current             = prog; setOnboardingProgress(prog);
    firstJourneyCompleteRef.current = fj;   setFirstJourneyComplete(fj);
    setEverOnboarded(oc || !!u);
    everOnboardedRef.current = oc || !!u;
    save(u, oc);   // reads progressRef / firstJourneyCompleteRef (set above)
    if (oc) AsyncStorage.setItem(ONBOARDED_FLAG_KEY, "true").catch(() => {});
    AsyncStorage.removeItem(SIGNED_OUT_FLAG_KEY).catch(() => {});
    if (__DEV__) console.log("[Auth] Restored account profile from Firestore — onboardingComplete:", oc);
  };

  // ── Post-sign-in routing: Firestore profile is the source of truth ───────────
  // Runs once per real-account uid (after boot). Loads accountProfiles/{uid}:
  //   A. doc.onboardingComplete === true → restore → AppShell routes to Home
  //      — never onboarding.
  //   B. doc exists, onboardingComplete !== true → restore → continue setup at
  //      the correct step.
  //   C. no doc (brand-new account) → leave state as-is → onboarding; the mirror
  //      effect below seeds the doc from local state.
  // The `haveLocalComplete` guard avoids clobbering an already-loaded local
  // profile (e.g. an in-session token refresh, or boot with a live session) —
  // it never DECIDES the destination (Firestore does), it only skips a redundant
  // overwrite when local already holds the finished profile.
  useEffect(() => {
    if (!isLoaded) return;
    const u = auth.currentUser;
    if (!u || u.isAnonymous) return;
    if (resolvedUidRef.current === u.uid) return;

    let cancelled = false;
    (async () => {
      const path = accountProfilePath(u.uid);
      try {
        console.log("[OnboardingPersist] post-sign-in resolve — uid:", u.uid, "reading path:", path);
        const docData = await loadAccountProfile(u.uid);
        if (cancelled) return;
        const haveLocalComplete = !!userRef.current && onboardingCompleteRef.current;
        console.log("[OnboardingPersist] read result — path:", path, "profileExists:", !!docData, "onboardingComplete(server):", docData?.onboardingComplete ?? null);
        let route: "Home/restore" | "incomplete-onboarding" | "brand-new-onboarding" | "keep-local";
        if (docData && !haveLocalComplete && (docData.onboardingComplete || docData.user)) {
          restoreFromDoc(docData);   // A / B
          route = docData.onboardingComplete ? "Home/restore" : "incomplete-onboarding";
        } else if (!docData) {
          route = "brand-new-onboarding";   // C
        } else {
          route = "keep-local";             // local already holds the finished profile
        }
        console.log("[OnboardingPersist] resolve → route:", route);
        resolvedUidRef.current = u.uid;
      } catch (e) {
        console.warn("[OnboardingPersist] resolve FAILED (continuing) — path:", path, e);
        // Leave unresolved so a later auth change retries.
      } finally {
        if (!cancelled) setResolvingAccount(false);
      }
    })();
    return () => { cancelled = true; };
  }, [authSnapshot.signedIn, authSnapshot.isAnonymous, isLoaded]);

  // ── Mirror local state → the account's Firestore profile ─────────────────────
  // Keeps accountProfiles/{uid} current for a REAL account, so a future sign-in
  // has fresh data to restore. Best-effort; skipped for anonymous sessions and
  // while a restore FROM Firestore is in flight (so it doesn't echo it back
  // mid-resolution). A normal Sign Out never runs it (auth is gone by then), so
  // it never modifies the profile document on sign-out.
  useEffect(() => {
    if (!hasRealAccount || resolvingAccount) return;
    const u = auth.currentUser;
    if (!u || u.isAnonymous) return;
    // Only mirror AFTER this uid's profile has been resolved (loaded/seeded).
    // Before resolution, local state is the empty post-sign-in shell — writing it
    // would clobber a completed server profile back to onboardingComplete: false.
    // setDoc uses merge, so this never wipes sibling fields either.
    if (resolvedUidRef.current !== u.uid) return;
    saveAccountProfile(u.uid, {
      onboardingComplete,
      user, firstJourneyComplete, onboardingProgress,
    }).catch(() => {});
  }, [hasRealAccount, resolvingAccount, onboardingComplete, user, firstJourneyComplete, onboardingProgress]);

  // ── Full sign-out ────────────────────────────────────────────────────────────
  // Ends the Firebase session AND removes the user from the authenticated app
  // shell entirely — a returning (previously onboarded) user lands on the
  // Sign In Options screen, NOT the onboarding carousel. Unlike deleteAccount(),
  // this deletes NOTHING on the server and PRESERVES onboarding-completion
  // history: the Firebase user, every Firestore document, and the persistent
  // ONBOARDED flag all remain; only the LOCAL session and LOCAL profile are cleared.
  //
  // Ordering (each step matters because the live rules require request.auth != null):
  //   1. Unmount the authenticated provider tree + tear down every listener
  //      BEFORE the auth change, so nothing reads Firestore while currentUser
  //      is null (avoids the permission-denied listener races).
  //   2. await signOut(auth) — end the session.
  //   3. Verify auth.currentUser === null before reporting success. NOTHING
  //      recreates an anonymous user here: the device is deliberately left with
  //      no session, so the user is verifiably signed out.
  //   4. Persist the Sign Out marker (survives restart), then resetApp() — clear
  //      profile, account id, first-journey flags, cached streak, and the
  //      profile records, and flip authSnapshot to signed-out. The ONBOARDED flag
  //      is a SEPARATE key resetApp never touches, so onboarding-completion
  //      history is kept.
  //   5. Drop the gate → AppShell re-renders with no session + everOnboarded ===
  //      true → the tab navigator stays unmounted and Sign In Options renders.
  // On failure the session is still live: we remount the app as-is, clear
  // nothing, route nowhere, and surface the real error.
  const signOutOfAccount = async (): Promise<{ ok: boolean; error?: string }> => {
    // (1) Unmount the authenticated tree (its tabs + every user listener)
    //     and stop UserProvider's own listener, BEFORE touching auth.
    const providersUnmounted = armProvidersUnmountedSignal();
    setDeletingAccount(true);     // module flag → suppress the expected transient permission error during the swap
    setIsDeletingAccount(true);   // DeletionGate unmounts the authenticated provider tree (the bottom tab navigator + all listeners)


    try {
      await providersUnmounted;   // deterministic: every provider listener is now unsubscribed
      teardownAllListeners();     // belt-and-suspenders — registry is now empty

      // (2) End the Firebase session — awaited. No anonymous session is created.
      await firebaseSignOut(auth);

      // (3) Verify it actually ended before doing anything destructive to local
      //     state or claiming success.
      if (auth.currentUser) {
        setDeletingAccount(false);
        setIsDeletingAccount(false);
        return { ok: false, error: "Sign-out didn't complete — you're still signed in. Please try again." };
      }

      // (4a) Persist the Sign Out marker FIRST — this is what keeps the device
      //      signed out across a force-close (authReady reads it and skips the
      //      anonymous baseline). It is set BEFORE the profile wipe so a crash in
      //      between still leaves the device correctly signed out.
      await AsyncStorage.setItem(SIGNED_OUT_FLAG_KEY, "true").catch(() => {});

      // (4b) Wipe local/auth-dependent PROFILE state so nothing stale can render.
      //      resetApp() clears the profile record but does NOT touch the
      //      ONBOARDED_FLAG_KEY (onboarding completion history) — so a returning
      //      signed-out user routes to Sign In Options, never the carousel.
      resetApp();

      // (5) Drop the gate. AppShell re-renders: no session + everOnboarded === true
      //     → Sign In Options (tabs stay unmounted). No anonymous user is recreated.
      setDeletingAccount(false);
      setIsDeletingAccount(false);
      if (__DEV__) console.log("[SignOut] SUCCESS — session ended, profile cleared, onboarding history kept → Sign In Options");
      return { ok: true };
    } catch (e: any) {
      // signOut failed — the user is STILL signed in. Do not clear state, do
      // not route to Welcome, do not claim success. Remount the app as it
      // was and surface the real error.
      setDeletingAccount(false);
      setIsDeletingAccount(false);
      console.error("[SignOut] FAILED —", e?.code ?? "unknown", e?.message ?? e);
      return { ok: false, error: e?.message ?? "Failed to sign out. Please try again." };
    }
  };

  // ── Permanent account deletion (client-side) ────────────────────────────────
  // Strict ordering, because the live rules require request.auth != null:
  //   1. Delete user-owned Firestore docs + profile photo (best-effort).
  //   2. Delete the Firebase Auth user LAST — after this the session is null
  //      and no further Firestore/Storage cleanup would be permitted.
  //   3. Wipe local state (resetApp) → AppShell routes back to onboarding.
  // Reauth (real accounts) is the caller's responsibility; if deleteUser still
  // reports requires-recent-login we surface that sentinel so the UI can prompt.
  const deleteAccount = async (): Promise<{ ok: boolean; error?: string; code?: string }> => {
    // (a) Capture uid + provider. SOURCE OF TRUTH for account existence is the
    //     Firebase session — never the local account id. Reauth (Apple / email)
    //     is performed by the Delete Account SCREEN before this is called.
    const currentUser = auth.currentUser;
    if (!currentUser) return { ok: false, error: "You're not signed in. Please reopen the app and try again.", code: "no-current-user" };
    if (__DEV__) console.log("[DeleteAccount] start — providers:", currentUser.providerData.map(p => p.providerId).join(",") || "none");

    const me = userRef.current ?? user;
    const myId = (me?.accountId && me.accountId.length > 0) ? me.accountId : null;

    // (b) Stop listeners WITHOUT unmounting the Delete Account screen, so a
    //     deleteUser() failure can be shown to the user. The module flag
    //     suppresses the expected transient permission error during the auth swap.
    setDeletingAccount(true);
    teardownAllListeners();
    if (__DEV__) console.log("[DeleteAccount] listeners stopped — active count:", activeListenerCount());

    try {
      // (c) Delete user-owned Firestore data (best-effort; auth still valid).
      if (myId) {
        const { errors } = await deleteUserOwnedData({ accountId: myId, uid: currentUser.uid });
        if (__DEV__ && errors.length) console.warn("[DeleteAccount] cleanup errors (continuing):", errors.join(", "));
      }

      // (d) Delete the Firebase Auth user — AWAITED, errors NOT swallowed.
      if (__DEV__) console.log("[DeleteAccount] deleteUser about to run");
      await deleteUser(currentUser);
      if (__DEV__) console.log("[DeleteAccount] deleteUser resolved");

      // (e) Verify it actually completed.
      if (auth.currentUser) {
        setDeletingAccount(false);
        return { ok: false, error: "Deletion didn't complete — you're still signed in. Please try again.", code: "still-signed-in" };
      }
      if (__DEV__) console.log("[DeleteAccount] verified auth.currentUser is null");

      // (f) Clear UserContext + AsyncStorage, (g) route to onboarding — ONLY on
      //     confirmed success. No automatic anonymous recreation.
      setDeletionResetActive(true);
      resetApp();
      // Deletion starts COMPLETELY fresh (unlike Sign Out): drop onboarding-
      // completion history and any Sign Out marker so the next launch shows the
      // onboarding carousel, not Sign In Options.
      setEverOnboarded(false);
      everOnboardedRef.current = false;
      AsyncStorage.removeItem(ONBOARDED_FLAG_KEY).catch(() => {});
      AsyncStorage.removeItem(SIGNED_OUT_FLAG_KEY).catch(() => {});
      setDeletingAccount(false);
      if (__DEV__) console.log("[DeleteAccount] SUCCESS — state cleared → onboarding (fresh)");
      return { ok: true };
    } catch (e: any) {
      // deleteUser (or a step) FAILED — do NOT clear, do NOT route, do NOT
      // claim success. Keep the user on the Delete Account screen (it's still
      // mounted) and surface the exact Firebase code + message.
      const code = e?.code ?? "unknown";
      const msg  = e?.message ?? "Failed to delete account.";
      console.error("[DeleteAccount] FAILED —", code, msg);
      setDeletingAccount(false);
      return { ok: false, error: msg, code };
    }
  };

  // ── The account registration + listener: REMOVED (Becoming+) ────────────────
  //
  // This used to registerUser() into users/{accountId} and then hold a live
  // onSnapshot on that document, re-attaching on every id change and sign-out.
  //
  // It is gone because it was account machinery in an app that has no accounts.
  // What it actually did was sync a profile PHOTO between devices signed into
  // the same account — a feature that cannot exist without a login. Becoming+
  // has one device and one local profile, so there was nothing to sync and
  // nothing to listen for.
  //
  // It was also the source of the reported error. The Firestore rules require
  // request.auth != null, so with no session the snapshot failed on every
  // launch with "[Account] listenToAccount error: Missing or insufficient
  // permissions". That is fixed by not asking — deliberately NOT by loosening
  // the rules, which would have opened the document to anyone.
  //
  // lib/accountService.ts keeps registerUser/listenToAccount untouched for any
  // signed-in flow that still wants them; nothing in startup calls them now.

  // ── Actions ───────────────────────────────────────────────────────────────────

  // updateUser only updates LOCAL state and AsyncStorage.
  // Photo uploads are handled by the profile screen via AccountService — NOT here.
  const updateUser = (patch: Partial<UserProfile>) => {
    setUser(prev => {
      const next = normalizeProfile(prev ? { ...prev, ...patch } : null);
      save(next, onboardingComplete);
      return next;
    });
  };

  // @deprecated The Before+ flow holds answers in component state and writes
  // once at the end, so there are no per-step flags to record. Kept (as a
  // no-op) only so the context shape is unchanged for any remaining caller.
  const updateOnboardingProgress = (patch: Partial<OnboardingProgress>) => {
    setOnboardingProgress(prev => {
      const next: OnboardingProgress = { ...prev };
      for (const [k, v] of Object.entries(patch)) if (typeof v === "boolean") next[k] = v;
      progressRef.current = next;
      save(userRef.current, onboardingCompleteRef.current);
      return next;
    });
  };

  const finishOnboarding = async (raw: UserProfile): Promise<{ ok: boolean; error?: string }> => {
    const u = normalizeProfile(raw)!;
    const fullProgress: OnboardingProgress = {};

    // ── Persist onboardingComplete to Firestore FIRST (awaited) ─────────────────
    // The account doc (accountProfiles/{auth.currentUser.uid}) is the SOURCE OF
    // TRUTH a later sign-in reads to route Home vs. onboarding. For a real
    // account we MUST land onboardingComplete: true on the server before we mark
    // it complete locally or route — otherwise a signed-out → signed-in cycle
    // (or a recreated account) would read a missing/false value and drop the user
    // back into onboarding. Anonymous baseline sessions have no account doc, so
    // they skip this and complete locally only.
    const cu  = auth.currentUser;
    const uid = cu && !cu.isAnonymous ? cu.uid : null;
    if (uid) {
      const path = accountProfilePath(uid);
      console.log("[OnboardingPersist] finishing — uid:", uid, "path:", path, "onboardingComplete(before):", onboardingCompleteRef.current);
      try {
        await saveAccountProfile(uid, {
          onboardingComplete:   true,
          user:                 u,
          firstJourneyComplete: firstJourneyCompleteRef.current,
          onboardingProgress:   fullProgress,
        });
        console.log("[OnboardingPersist] Firestore write RESOLVED — path:", path, "onboardingComplete(after write): true");
      } catch (e: any) {
        console.error("[OnboardingPersist] Firestore onboardingComplete write FAILED — path:", path, "code:", e?.code ?? "unknown", e?.message ?? e);
        // Do NOT mark complete or route — stay on the final onboarding screen.
        return { ok: false, error: "We couldn't save your progress. Please check your connection and try again." };
      }
      resolvedUidRef.current = uid; // this uid is now known & complete → mirror may keep it in sync
    } else {
      console.log("[OnboardingPersist] finishing on anonymous session — no account doc to write (local completion only)");
    }

    // ── The user's own document ────────────────────────────────────────────────
    // Written for EVERY user, including anonymous sessions (which have no
    // accountProfiles doc). Best-effort: a failure here must not strand someone
    // on the final screen when their answers are already safe locally and, for a
    // real account, in accountProfiles.
    if (u.accountId && u.onboardingCompleted) {
      try {
        await saveOnboardingAnswers(u.accountId, u.name, {
          firstName:              u.firstName,
          relationshipStage:      u.relationshipStage,
          beforePlusReasons:      u.beforePlusReasons,
          growthAreas:            u.growthAreas,
          becomingFocus:          u.becomingFocus,
          becomingIntention:      u.becomingIntention,
          reflectionTime:         u.reflectionTime,
          futureMarriageValues:   u.futureMarriageValues,
          selfRatedReadiness:     u.selfRatedReadiness,
          faithPreference:        u.faithPreference,
          onboardingCompleted:    true,
          onboardingCompletedAt:  u.onboardingCompletedAt ?? new Date().toISOString(),
        });
        if (__DEV__) console.log("[Onboarding] answers written to users/" + u.accountId);
      } catch (e: any) {
        console.warn("[Onboarding] users/{accountId} write failed (answers still saved locally):", e?.code ?? e?.message ?? e);
      }
    }

    // ── Local completion (only AFTER the server write succeeded) ────────────────
    setOnboardingProgress(fullProgress);
    progressRef.current = fullProgress;
    setUser(u);
    setOnboardingComplete(true);
    // Record onboarding completion in its own persistent key (survives a later
    // Sign Out wipe → routes returning users to Sign In Options), and clear any
    // stale Sign Out marker now that a fresh identity is being established.
    setEverOnboarded(true);
    everOnboardedRef.current = true;
    AsyncStorage.setItem(ONBOARDED_FLAG_KEY, "true").catch(() => {});
    AsyncStorage.removeItem(SIGNED_OUT_FLAG_KEY).catch(() => {});
    save(u, true);
    if (__DEV__) console.log("[finishOnboarding] Onboarding complete — routing to Home. accountId:", u.accountId);
    return { ok: true };
  };

  // Dev-menu "Reset Onboarding Only" — always clears onboarding completion/
  // progress and forces the wizard to start at step 1, while explicitly NOT
  // touching the user profile or any app data.
  /**
   * Change the daily Reflection time.
   *
   * Local-first like every other preference: the profile is saved to
   * AsyncStorage immediately and mirrored to Firestore only if there is an
   * account. Changing it never requires one.
   */
  const setReflectionTime = (time: string) => {
    const current = userRef.current;
    if (!current) return;
    const next = { ...current, reflectionTime: time };
    userRef.current = next;
    setUser(next);
    save(next, onboardingCompleteRef.current);
  };

  const resetOnboardingOnly = () => {
    setOnboardingComplete(false);
    setOnboardingProgress(PROGRESS_DEFAULT);
    progressRef.current = PROGRESS_DEFAULT;
    setReplayOnboardingFromStart(true);
    save(user, false);
  };

  // Finishes a replayed onboarding wizard on an existing account — sets
  // onboardingComplete without overwriting the user profile the way
  // finishOnboarding does.
  const markOnboardingComplete = () => {
    setOnboardingComplete(true);
    setEverOnboarded(true);
    AsyncStorage.setItem(ONBOARDED_FLAG_KEY, "true").catch(() => {});
    save(user, true);
  };

  // First Journey: flip the one-time local flag once the user finishes the
  // post-onboarding First Journey flow. Idempotent. Persists via the same
  // save()/beforeplus_user_v5 path as every other flag (save() reads the ref, so
  // the ref must be set first), and leaves all unrelated user/onboarding state
  // untouched. Errors are caught and logged clearly. Awaitable: PERSISTS first,
  // then flips the reactive flag — so a caller (the devotional completion) can
  // await it and, on failure, keep the user on the completion state with a Retry
  // rather than navigating. Rolls the ref back on failure so nothing is left
  // half-marked. (The transient firstJourneyStarted flag keeps the welcome
  // overlay hidden throughout, so a failed persist never re-shows the welcome
  // mid-flow.)
  const markFirstJourneyComplete = async (): Promise<void> => {
    firstJourneyCompleteRef.current = true;   // save() reads the ref → must be set first
    try {
      await save(userRef.current, onboardingCompleteRef.current);
      setFirstJourneyComplete(true);
    } catch (e) {
      firstJourneyCompleteRef.current = false; // roll back — not actually persisted
      throw e;
    }
  };

  // Transient (in-memory) signal that the user TAPPED "Begin Day 1" and is now
  // inside the guided flow (gratitude → devotional). Hides the welcome overlay
  // WITHOUT marking the journey complete. Resets on app restart (so an
  // interrupted flow re-shows the welcome) and on account reset.
  const startFirstJourney = () => setFirstJourneyStarted(true);

  const resetApp = () => {
    resolvedUidRef.current = null;   // a later re-sign-in (even same uid) must re-load its Firestore profile
    setUser(null);                                          // name, profile photo, account id, priorities, cached profile
    setAuthSnapshot({ signedIn: false, isAnonymous: true }); // Firebase user + hasRealAccount / account-type state
    setOnboardingComplete(false);
    setFirstJourneyComplete(false);
    setFirstJourneyStarted(false);
    firstJourneyCompleteRef.current = false;
    setOnboardingProgress(PROGRESS_DEFAULT);
    progressRef.current = PROGRESS_DEFAULT;
    AsyncStorage.removeItem(KEY).catch(() => {});              // beforeplus_user_v5 — persisted profile record
    for (const k of LEGACY_KEYS) AsyncStorage.removeItem(k).catch(() => {});
    AsyncStorage.removeItem("usplus_streak_v1").catch(() => {}); // locally-cached streak
    console.log("[resetApp] All stored state cleared — app reset to fresh user");
  };

  const accountId = user?.accountId ?? null;

  return (
    <Ctx.Provider value={{
      user, accountId,
      onboardingComplete,
      partner: null, mode: "solo",
      updateUser,
      finishOnboarding, resetApp,
      isLoaded, seeding, isDeletingAccount, resolvingAccount, authInitializing,
      hasRealAccount, sessionActive: authSnapshot.signedIn, everOnboarded, signOutOfAccount, deleteAccount,
      onboardingProgress, updateOnboardingProgress,
      resetOnboardingOnly, replayOnboardingFromStart, setReplayOnboardingFromStart,
      setReflectionTime,
      markOnboardingComplete,
      firstJourneyComplete, markFirstJourneyComplete,
      firstJourneyStarted, startFirstJourney,
    }}>
      {children}
    </Ctx.Provider>
  );
}

export function useUser() {
  return useContext(Ctx);
}
