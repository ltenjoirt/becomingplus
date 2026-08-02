import React, { createContext, useContext, useEffect, useState, useRef } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { PairingService } from "../lib/pairingService";
import type { PartnerRecord } from "../lib/pairingService";

// Alias for readability inside this file
const {
  registerUser, pairUsers, unpairUsers, listenToUser,
  makeCoupleId, listenToPartners, fetchPartnerRecord, writePartnerRecord,
  saveCoupleImprovementAreas, repairStalePairingState, fetchUserProfilePicture,
} = PairingService;
import type { Unsubscribe } from "firebase/firestore";
import { onIdTokenChanged, signOut as firebaseSignOut, deleteUser } from "firebase/auth";
import { auth, authReady } from "../lib/firebase";
import { deleteUserOwnedData } from "../lib/accountDeletionService";
import { loadAccountProfile, saveAccountProfile, accountProfilePath, type AccountProfileDoc } from "../lib/accountProfileService";
import { ensureFirstRunSeed } from "../lib/seedService";
import { setDeletingAccount, armProvidersUnmountedSignal, setDeletionResetActive, ONBOARDED_FLAG_KEY, SIGNED_OUT_FLAG_KEY } from "../lib/deletionState";
import { teardownAllListeners, activeListenerCount } from "../lib/trackedListeners";

export type FocusArea = "Faith" | "Fitness" | "Finances" | "Relationships" | "Family" | "Projects" | "Health";
export type RelationshipType = "solo" | "couple" | "friends" | "family" | "dating" | "engaged" | "married" | "other";
export type FaithPreference =
  // Christian traditions — enables devotionals, verse of the day, prayer suggestions
  | "christian" | "catholic" | "lds"
  // Other world faiths — enables respectful encouragement, reflection, gratitude prompts
  | "jewish" | "muslim" | "hindu" | "buddhist" | "other"
  // Spiritual without religion — enables mindfulness, gratitude, meditation content
  | "spiritual"
  // No faith content — replaces faith cards with wellness and relationship content
  | "prefer-not-to-say" | "none";

export type UserProfile = {
  name:                   string;
  inviteCode:             string;
  focusAreas:             FocusArea[];
  relationshipType:       RelationshipType;
  profilePicture?:        string;
  relationshipStartDate?: string;
  priorities?:            string[];
  primaryFocus?:          string;
  challenges?:            string[];
  biggestChallenge?:      string;
  competitivenessScore?:  number;
  onboardingFirstGoal?:   string;
  faithPreference?:       FaithPreference;
  appMode?:               "solo" | "couple";
  hasEverBeenPaired?:     boolean;
  relationshipCheckIn?:   boolean;
  expoPushToken?:         string;
  enableDailyCheckIn?:    boolean;
  enablePushNotifications?: boolean;
  enablePulseInsights?:   boolean;
  enableIntimacyCheckIn?: boolean;
  appearanceTheme?:       string;
  appearanceMode?:        "light" | "dark";
  joinMethod?:            "createdCode" | "enteredCode" | "solo";
  // Set during onboarding's daily-commitment screen (3/5/10/15 minutes) —
  // powers how much content/how many reminders the daily-recommendation
  // engine surfaces after onboarding.
  dailyTimeCommitmentMinutes?: number;
  // This user's OWN date interests (activity ids from constants/dateActivities.ts),
  // chosen independently during onboarding — never merged with the partner's.
  // Mirrored into couples/{id}.datePreferences.interestsByUser so the couple's
  // combined profile (shared vs partner-only) can be built for date recs.
  interests?:             string[];
  // Legacy alias for `interests` (older accounts) — still read as a fallback.
  favoriteActivities?:    string[];
  // Self-reported "comfortable single-set" numbers per Gym Gauntlet exercise
  // (keyed by variant id, e.g. "gym_pushups") — powers adaptive ability
  // balancing so duels scale to each partner's own fitness level instead of
  // racing both to the same raw number.
  fitnessBaselines?:      Record<string, number>;
};

export function getConnectionLabel(relType: RelationshipType | undefined) {
  switch (relType) {
    case "friends": return {
      partnerWord: "friend", PartnerWord: "Friend", statusCard: "Friend Status",
      statusTitle: "Friendship Status", pairedEmoji: "🤝",
      shareText: "Share this with your friend", inviteBtn: "Invite Friend",
      unpairLabel: "Disconnect", pairTitle: "Link with a friend",
    };
    case "family": return {
      partnerWord: "teammate", PartnerWord: "Teammate", statusCard: "Team Status",
      statusTitle: "Team Status", pairedEmoji: "🏠",
      shareText: "Share this with your teammate", inviteBtn: "Invite Teammate",
      unpairLabel: "Disconnect", pairTitle: "Link with a teammate",
    };
    case "engaged":
    case "married": return {
      partnerWord: relType === "married" ? "spouse" : "partner",
      PartnerWord: relType === "married" ? "Spouse" : "Partner",
      statusCard: relType === "married" ? "Marriage Status" : "Engagement Status",
      statusTitle: "Relationship Status", pairedEmoji: "💍",
      shareText: "Share this with your partner", inviteBtn: "Invite Partner",
      unpairLabel: "Unpair", pairTitle: "Pair with someone",
    };
    case "dating": return {
      partnerWord: "partner", PartnerWord: "Partner",
      statusCard: "Relationship Status", statusTitle: "Relationship Status", pairedEmoji: "❤️",
      shareText: "Share this with your partner", inviteBtn: "Invite Partner",
      unpairLabel: "Unpair", pairTitle: "Pair with someone",
    };
    default: return {
      partnerWord: "partner", PartnerWord: "Partner",
      statusCard: "Partner Status", statusTitle: "Relationship Status", pairedEmoji: "❤️",
      shareText: "Share this with your partner", inviteBtn: "Invite Partner",
      unpairLabel: "Unpair", pairTitle: "Pair with someone",
    };
  }
}

export type PartnerProfile = {
  name:            string;
  inviteCode:      string;
  connectedSince:  string;
  profilePicture?: string;
};

type PairResult =
  | { success: true; partner: PartnerProfile; priorities: string[] }
  | { success: false; error: string };

type UserContextType = {
  user:               UserProfile | null;
  partner:            PartnerProfile | null;
  coupleId:           string | null;
  mode:               "solo" | "paired";
  onboardingComplete: boolean;
  pairingComplete:    boolean;
  pairing:            boolean;
  partnerUnpairedUs:  boolean;
  partnerWhoUnpairedName: string | null;
  photoListenerActive: boolean;
  partnerRecords:      PartnerRecord[];
  // Set when the OTHER phone initiated pairing and wrote to our user doc.
  // PairingScreen watches this to show "You're Connected!" on the passive device.
  incomingPartnerCelebration: PartnerProfile | null;
  clearIncomingPartnerCelebration: () => void;
  updateUser:          (patch: Partial<UserProfile>) => void;
  pairWithPartner:     (theirCode: string) => Promise<PairResult>;
  unpair:              () => Promise<void>;
  clearPartnerUnpairedNotice: () => void;
  finishOnboarding:    (u: UserProfile) => Promise<{ ok: boolean; error?: string }>;
  goBackToOnboarding:  () => void;
  // Resolves once the couple's Firestore writes (improvement areas, partner
  // photo records) have settled — lets callers that want to (e.g. the
  // post-pairing loading screen) wait for real completion instead of a
  // fixed timer alone. Existing callers that don't await it are unaffected.
  completePairing:     (partner: PartnerProfile | null, priorities?: string[], joinMethod?: "createdCode" | "enteredCode" | "solo") => Promise<void>;
  resetApp:            () => void;
  healPartnerPhoto:    () => Promise<void>;
  repairPairingState:  () => Promise<void>;
  pairingStartChoice:    "create" | "enter" | null;
  setPairingStartChoice: (c: "create" | "enter" | null) => void;
  isLoaded: boolean;
  // True until Firebase Auth has finished restoring/establishing a session
  // (see lib/firebase.ts's authReady) — folded into `isLoaded` below as
  // well, but exposed on its own so any consumer that only cares about auth
  // specifically (not local-storage load) doesn't have to know that detail.
  authInitializing: boolean;
  // Reactive Firebase Auth session state — separate from this app's own
  // local profile/pairing state (which is keyed by the local invite code,
  // not the Firebase uid, and is untouched by any of this). `hasRealAccount`
  // is true only for a real email/password session, never the anonymous
  // baseline every device otherwise has.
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
  // derived from profile existence / inviteCode.
  everOnboarded:    boolean;
  signOutOfAccount: () => Promise<{ ok: boolean; error?: string }>;
  // Permanently deletes THIS user's account: unpair (partner-safe), delete
  // user-owned Firestore docs + profile photo, then the Firebase Auth user
  // LAST, then wipe local state (routing back to onboarding). Couple-shared
  // data is preserved for the partner. Reauthentication (for real accounts) is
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
  // leaving the account, partner, pairing status, and all app data alone.
  // Distinct from goBackToOnboarding, which resumes near the pairing step
  // and no-ops once truly paired — this must work even when already paired.
  resetOnboardingOnly:        () => void;
  replayOnboardingFromStart:  boolean;
  setReplayOnboardingFromStart: (v: boolean) => void;
  markOnboardingComplete:     () => void;
  // First Journey (post-pairing one-time flow). Local-only flag persisted in
  // the same usplus_user_v4 AsyncStorage record — no Firestore field, no
  // routing/pairing changes live here. markFirstJourneyComplete() flips it once
  // the couple finishes that flow and is idempotent/safe to call repeatedly.
  firstJourneyComplete:     boolean;
  markFirstJourneyComplete: () => Promise<void>;
  // Transient (in-memory) "inside the guided flow" signal — hides the welcome
  // overlay without marking the journey complete. See startFirstJourney().
  firstJourneyStarted:      boolean;
  startFirstJourney:        () => void;
};

const KEY = "usplus_user_v4"; // bumped to v4 — clears all prior test state

export type OnboardingProgress = {
  hasSeenWelcome:                boolean;
  relationshipModeComplete:      boolean;
  themeComplete:                 boolean;
  faithComplete:                 boolean;
  profileIntroComplete:          boolean;
  nameComplete:                  boolean;
  profilePhotoComplete:          boolean;
  relationshipStatusComplete:    boolean;
  relationshipStartDateComplete: boolean;
  growthAreasComplete:           boolean;
  pairingComplete:               boolean;
};

const PROGRESS_DEFAULT: OnboardingProgress = {
  hasSeenWelcome:                false,
  relationshipModeComplete:      false,
  themeComplete:                 false,
  faithComplete:                 false,
  profileIntroComplete:          false,
  nameComplete:                  false,
  profilePhotoComplete:          false,
  relationshipStatusComplete:    false,
  relationshipStartDateComplete: false,
  growthAreasComplete:           false,
  pairingComplete:               false,
};

// All pre-pairing steps done — used when finishOnboarding is called
const PROGRESS_PRE_PAIRING_COMPLETE: OnboardingProgress = {
  ...PROGRESS_DEFAULT,
  hasSeenWelcome:                true,
  relationshipModeComplete:      true,
  themeComplete:                 true,
  faithComplete:                 true,
  profileIntroComplete:          true,
  nameComplete:                  true,
  profilePhotoComplete:          true,
  relationshipStatusComplete:    true,
  relationshipStartDateComplete: true,
  growthAreasComplete:           true,
  pairingComplete:               false,
};

const Ctx = createContext<UserContextType>({
  user: null, partner: null, coupleId: null, mode: "solo",
  onboardingComplete: false, pairingComplete: false,
  pairing: false, partnerUnpairedUs: false, partnerWhoUnpairedName: null,
  photoListenerActive: false, partnerRecords: [],
  incomingPartnerCelebration: null, clearIncomingPartnerCelebration: () => {},
  updateUser: () => {}, pairWithPartner: async () => ({ success: false, error: "" }),
  unpair: async () => {}, clearPartnerUnpairedNotice: () => {},
  finishOnboarding: async () => ({ ok: true }), goBackToOnboarding: () => {}, completePairing: async () => {}, resetApp: () => {},
  healPartnerPhoto: async () => {}, repairPairingState: async () => {},
  pairingStartChoice: null, setPairingStartChoice: () => {},
  isLoaded: false, seeding: false, isDeletingAccount: false, resolvingAccount: false,
  authInitializing: true,
  hasRealAccount: false, sessionActive: false, everOnboarded: false, signOutOfAccount: async () => ({ ok: false }),
  deleteAccount: async () => ({ ok: false }),
  onboardingProgress: PROGRESS_DEFAULT, updateOnboardingProgress: () => {},
  resetOnboardingOnly: () => {}, replayOnboardingFromStart: false, setReplayOnboardingFromStart: () => {},
  markOnboardingComplete: () => {},
  firstJourneyComplete: false, markFirstJourneyComplete: async () => {},
  firstJourneyStarted: false, startFirstJourney: () => {},
});

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [user,               setUser]               = useState<UserProfile | null>(null);
  const [partner,            setPartner]            = useState<PartnerProfile | null>(null);
  const [onboardingComplete, setOnboardingComplete] = useState(false);
  const [pairingComplete,    setPairingComplete]    = useState(false);
  const [firstJourneyComplete, setFirstJourneyComplete] = useState(false);
  const [firstJourneyStarted,  setFirstJourneyStarted]  = useState(false);
  // Persistent "onboarding was EVER completed" flag (backed by ONBOARDED_FLAG_KEY,
  // a key SEPARATE from the profile record so it survives a Sign Out wipe). Drives
  // the signed-out root route: a returning signed-out user who previously
  // completed onboarding sees Sign In Options, not the onboarding carousel.
  const [everOnboarded, setEverOnboarded] = useState(false);
  const [pairing,            setPairing]            = useState(false);
  const [partnerUnpairedUs,       setPartnerUnpairedUs]       = useState(false);
  const [partnerWhoUnpairedName,  setPartnerWhoUnpairedName]  = useState<string | null>(null);
  const [photoListenerActive, setPhotoListenerActive] = useState(false);
  const [partnerRecords,      setPartnerRecords]      = useState<PartnerRecord[]>([]);
  const [pairingStartChoice,  setPairingStartChoice]  = useState<"create" | "enter" | null>(null);
  const [isLoaded,            setIsLoaded]            = useState(false);
  const [authInitializing,    setAuthInitializing]    = useState(true);
  const [seeding,             setSeeding]             = useState(false);
  const [isDeletingAccount,   setIsDeletingAccount]   = useState(false);
  // True while the authenticated account's Firestore profile is being loaded
  // right after a returning Sign in with Apple / email — AppShell shows a loader
  // during it so onboarding/Home is never rendered (or flashed) before the
  // Firestore lookup that decides the destination has finished.
  const [resolvingAccount,    setResolvingAccount]    = useState(false);
  // Bumped after a sign-out re-establishes the anonymous session, to force
  // UserProvider's own user/partner listeners to re-subscribe under it.
  const [reListenEpoch,       setReListenEpoch]       = useState(0);
  // PRIMITIVE snapshot of Firebase auth (not the User object). Firebase mutates
  // the same User instance in place when an anonymous user is UPGRADED via
  // linkWithCredential (Apple sign-in) — so storing the object would keep the
  // same reference and never re-render. Storing {signedIn,isAnonymous} forces a
  // re-render exactly when isAnonymous flips.
  const [authSnapshot,        setAuthSnapshot]        = useState<{ signedIn: boolean; isAnonymous: boolean }>({ signedIn: false, isAnonymous: true });
  const [onboardingProgress,  setOnboardingProgress]  = useState<OnboardingProgress>(PROGRESS_DEFAULT);
  // One-shot signal consumed by the onboarding wizard on mount (same pattern
  // as pairingStartChoice) — tells it to start at step 1 even though `user`
  // already exists, overriding its normal "resume near pairing" default.
  const [replayOnboardingFromStart, setReplayOnboardingFromStart] = useState(false);

  const [incomingPartnerCelebration, setIncomingPartnerCelebration] = useState<PartnerProfile | null>(null);

  const unsubRef        = useRef<Unsubscribe | null>(null);
  const partnersUnsubRef = useRef<Unsubscribe | null>(null);
  const isUnpairingRef  = useRef(false);
  const onboardingCompleteRef = useRef(onboardingComplete);
  const pairingCompleteRef    = useRef(pairingComplete);
  const partnerRef            = useRef<PartnerProfile | null>(null);
  const userRef               = useRef<UserProfile | null>(null);
  const progressRef           = useRef<OnboardingProgress>(PROGRESS_DEFAULT);
  // Mirrors firstJourneyComplete so save() (which reads refs, not params) always
  // persists the current value without touching every existing save() call site.
  const firstJourneyCompleteRef = useRef(false);
  // Tracks the invite code we've already fired registerUser() for, so re-renders
  // and React Strict Mode's mount→cleanup→mount don't register the same code
  // twice. Reset to null on failure (so a retry can run) and when the code changes.
  const registeredCodeRef       = useRef<string | null>(null);
  // Tracks which partner code we last processed as an incoming celebration so we
  // don't re-trigger the celebration if the Firestore snapshot fires again (reconnect).
  // Cleared on unpair so the next pairing works correctly.
  const incomingCelebHandledRef = useRef<string | null>(null);
  // Post-sign-in account resolution (see the resolution effect below):
  //   • resolvedUidRef  — the uid we've already loaded the Firestore profile for,
  //     so token refreshes don't re-resolve. Reset on sign-out (resetApp) so a
  //     re-sign-in with the SAME uid resolves again.
  //   • prevSignedInRef — the previous auth "signed in" state, so a RETURNING
  //     sign-in (no session → real, from Sign In Options) is told apart from an
  //     in-app link (anon → real, from the Us tab / onboarding).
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
  useEffect(() => { pairingCompleteRef.current    = pairingComplete;     }, [pairingComplete]);
  useEffect(() => { partnerRef.current            = partner;             }, [partner]);
  useEffect(() => { userRef.current               = user;                }, [user]);
  useEffect(() => { progressRef.current           = onboardingProgress;  }, [onboardingProgress]);
  useEffect(() => { firstJourneyCompleteRef.current = firstJourneyComplete; }, [firstJourneyComplete]);
  useEffect(() => { isLoadedRef.current             = isLoaded;             }, [isLoaded]);
  useEffect(() => { everOnboardedRef.current         = everOnboarded;        }, [everOnboarded]);

  const save = (u: UserProfile | null, p: PartnerProfile | null, oComplete: boolean, pComplete: boolean) =>
    AsyncStorage.setItem(KEY, JSON.stringify({ user: u, partner: p, onboardingComplete: oComplete, pairingComplete: pComplete, onboardingProgress: progressRef.current, firstJourneyComplete: firstJourneyCompleteRef.current }));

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
    let bootPartner: PartnerProfile | null = null;
    let bootOnboardingComplete = false;
    const localLoad = AsyncStorage.getItem(KEY).then(async (raw) => {
      try {
        if (raw) {
          const saved = JSON.parse(raw);
          if (saved.user)               { setUser(saved.user);       bootUser = saved.user; }
          if (saved.partner)            { setPartner(saved.partner); bootPartner = saved.partner; }
          if (saved.onboardingComplete) { setOnboardingComplete(true); bootOnboardingComplete = true; }
          if (saved.pairingComplete)    setPairingComplete(true);
          // First Journey defaulting + grandfathering:
          //  - explicit stored boolean → honor it (a post-feature user who has
          //    paired but not yet finished the flow correctly stays false)
          //  - key MISSING but already paired → treat as true, so existing
          //    users who predate this flag never get pulled into the new flow
          //  - otherwise (fresh/never-paired) → false
          const grandfatheredFirstJourney =
            typeof saved.firstJourneyComplete === "boolean"
              ? saved.firstJourneyComplete
              : !!saved.pairingComplete;
          setFirstJourneyComplete(grandfatheredFirstJourney);
          firstJourneyCompleteRef.current = grandfatheredFirstJourney;
          if (saved.onboardingProgress) {
            const p: OnboardingProgress = { ...PROGRESS_DEFAULT, ...saved.onboardingProgress };
            setOnboardingProgress(p);
            progressRef.current = p;
          }
          if (__DEV__) console.log("[Boot] Stored state loaded:", {
            userId:             saved.user?.inviteCode ?? null,
            isPaired:           !!saved.partner,
            onboardingComplete: !!saved.onboardingComplete,
            pairingComplete:    !!saved.pairingComplete,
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

    Promise.all([localLoad, authReady]).then(async () => {
      // First-run / self-heal structural seeding — idempotent, best-effort, and
      // NON-blocking on failure. Runs while the splash is still up (isLoaded is
      // set only after this), so the app never reaches Home with missing
      // structural docs after an empty-database reset. authReady guarantees a
      // session exists for the writes. Skipped entirely for a brand-new user
      // (no stored invite code yet) — their docs are created by the normal
      // onboarding/pairing flow, which is left unchanged.
      if (bootUser?.inviteCode) {
        setSeeding(true);
        try {
          await ensureFirstRunSeed({
            myCode:          bootUser.inviteCode,
            myName:          bootUser.name,
            myPhotoUrl:      bootUser.profilePicture ?? null,
            partnerCode:     bootPartner?.inviteCode ?? null,
            partnerName:     bootPartner?.name ?? null,
            partnerPhotoUrl: bootPartner?.profilePicture ?? null,
          });
        } catch (e) {
          if (__DEV__) console.warn("[Seed] boot seed failed (continuing):", e);
        } finally {
          setSeeding(false);
        }
      }
      setAuthInitializing(false);
      setIsLoaded(true);
    });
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
        // registerUser / invite-code generation work again (this is what
        // otherwise left inviteCode empty after a prior deletion).
        setDeletionResetActive(false);
        // Also clear the persisted Sign Out marker: the user has signed back in,
        // so future launches may re-establish the anonymous baseline normally.
        AsyncStorage.removeItem(SIGNED_OUT_FLAG_KEY).catch(() => {});
        // Returning sign-in AFTER boot: arm the profile-resolution loader in the
        // SAME state batch as the auth change, so AppShell shows a loader and
        // never flashes onboarding before the Firestore lookup (below) decides
        // Home vs. onboarding. Armed ONLY for the Sign In Options flow — a
        // previously-onboarded user (everOnboarded) coming from a signed-OUT
        // state (!wasSignedIn). This excludes both an in-app account link from
        // the Us tab (anon → real, wasSignedIn true) and a post-deletion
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
  // user + partner derives coupleId, which makes the couple-scoped providers
  // reload score / streak / saved data on their own — no separate fetch here.
  const restoreFromDoc = (d: AccountProfileDoc) => {
    const u  = d.user ?? null;
    const p  = d.partner ?? null;
    const oc = !!d.onboardingComplete;
    const pc = !!d.pairingComplete;
    const fj = !!d.firstJourneyComplete;
    const prog: OnboardingProgress = { ...PROGRESS_DEFAULT, ...(d.onboardingProgress ?? {}) };
    userRef.current                 = u;    setUser(u);
    partnerRef.current              = p;    setPartner(p);
    onboardingCompleteRef.current   = oc;   setOnboardingComplete(oc);
    pairingCompleteRef.current      = pc;   setPairingComplete(pc);
    progressRef.current             = prog; setOnboardingProgress(prog);
    firstJourneyCompleteRef.current = fj;   setFirstJourneyComplete(fj);
    setEverOnboarded(oc || !!u);
    everOnboardedRef.current = oc || !!u;
    save(u, p, oc, pc);   // reads progressRef / firstJourneyCompleteRef (set above)
    if (oc) AsyncStorage.setItem(ONBOARDED_FLAG_KEY, "true").catch(() => {});
    AsyncStorage.removeItem(SIGNED_OUT_FLAG_KEY).catch(() => {});
    if (__DEV__) console.log("[Auth] Restored account profile from Firestore — onboardingComplete:", oc, "paired:", !!p);
  };

  // ── Post-sign-in routing: Firestore profile is the source of truth ───────────
  // Runs once per real-account uid (after boot). Loads accountProfiles/{uid}:
  //   A. doc.onboardingComplete === true → restore → AppShell routes to Home
  //      (or the pairing step) — never onboarding.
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
    // would clobber a completed server profile back to onboardingComplete: false
    // (the exact overwrite regression req #5 warns about). setDoc uses merge, so
    // this never wipes sibling fields either.
    if (resolvedUidRef.current !== u.uid) return;
    saveAccountProfile(u.uid, {
      onboardingComplete, pairingComplete,
      user, partner, firstJourneyComplete, onboardingProgress,
    }).catch(() => {});
  }, [hasRealAccount, resolvingAccount, onboardingComplete, pairingComplete, user, partner, firstJourneyComplete, onboardingProgress]);

  // ── Full sign-out ────────────────────────────────────────────────────────────
  // Ends the Firebase session AND removes the user from the authenticated app
  // shell entirely — a returning (previously onboarded) user lands on the
  // Sign In Options screen, NOT the onboarding carousel. Unlike deleteAccount(),
  // this deletes NOTHING on the server and PRESERVES onboarding-completion
  // history: the Firebase user, every Firestore document (including the couple),
  // and the persistent ONBOARDED flag all remain; only the LOCAL session and
  // LOCAL profile are cleared.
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
  //      profile, partner, couple, invite code, first-journey flags, cached
  //      streak, and the usplus_user_* records, and flip authSnapshot to
  //      signed-out. The ONBOARDED flag is a SEPARATE key resetApp never touches,
  //      so onboarding-completion history is kept.
  //   5. Drop the gate → AppShell re-renders with no session + everOnboarded ===
  //      true → the tab navigator stays unmounted and Sign In Options renders.
  // On failure the session is still live: we remount the app as-is, clear
  // nothing, route nowhere, and surface the real error.
  const signOutOfAccount = async (): Promise<{ ok: boolean; error?: string }> => {
    // (1) Unmount the authenticated tree (its tabs + every couple/user listener)
    //     and stop UserProvider's own listeners, BEFORE touching auth.
    const providersUnmounted = armProvidersUnmountedSignal();
    setDeletingAccount(true);     // module flag → suppress the expected transient permission error during the swap
    setIsDeletingAccount(true);   // DeletionGate unmounts the authenticated provider tree (the bottom tab navigator + all listeners)

    unsubRef.current?.();          unsubRef.current = null;
    partnersUnsubRef.current?.();  partnersUnsubRef.current = null;
    setPhotoListenerActive(false);
    setPartnerRecords([]);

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
        setReListenEpoch(n => n + 1);   // re-attach our own listeners (still signed in)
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
      // (7) signOut failed — the user is STILL signed in. Do not clear state, do
      //     not route to Welcome, do not claim success. Remount the app as it
      //     was and surface the real error.
      setDeletingAccount(false);
      setIsDeletingAccount(false);
      setReListenEpoch(n => n + 1);   // re-attach our own listeners (session intact)
      console.error("[SignOut] FAILED —", e?.code ?? "unknown", e?.message ?? e);
      return { ok: false, error: e?.message ?? "Failed to sign out. Please try again." };
    }
  };

  // ── Permanent account deletion (Phase 2, client-side) ───────────────────────
  // Strict ordering, because the live rules require request.auth != null:
  //   1. Unpair (archive couple + clear both user docs) — partner-safe, drops
  //      the partner to solo mode via their own listener.
  //   2. Delete user-owned Firestore docs + profile photo (best-effort).
  //   3. Delete the Firebase Auth user LAST — after this the session is null
  //      and no further Firestore/Storage cleanup would be permitted.
  //   4. Wipe local state (resetApp) → AppShell routes back to onboarding, and
  //      re-establish the baseline anonymous session for the fresh start.
  // Reauth (real accounts) is the caller's responsibility; if deleteUser still
  // reports requires-recent-login we surface that sentinel so the UI can prompt.
  const deleteAccount = async (): Promise<{ ok: boolean; error?: string; code?: string }> => {
    // (a) Capture uid + provider. SOURCE OF TRUTH for account existence is the
    //     Firebase session — never the local invite code. Reauth (Apple / email)
    //     is performed by the Delete Account SCREEN before this is called.
    const currentUser = auth.currentUser;
    if (!currentUser) return { ok: false, error: "You're not signed in. Please reopen the app and try again.", code: "no-current-user" };
    if (__DEV__) console.log("[DeleteAccount] start — providers:", currentUser.providerData.map(p => p.providerId).join(",") || "none");

    const me = userRef.current ?? user;
    const myCode      = (me?.inviteCode && me.inviteCode.length > 0) ? me.inviteCode : null;
    const partnerCode = myCode ? (partnerRef.current?.inviteCode ?? partner?.inviteCode ?? null) : null;
    const coupleIdVal = (myCode && partnerCode) ? makeCoupleId(myCode, partnerCode) : null;

    // (b) Stop listeners WITHOUT unmounting the Delete Account screen, so a
    //     deleteUser() failure can be shown to the user (req #7). The module flag
    //     suppresses the expected transient permission error during the auth swap.
    setDeletingAccount(true);
    isUnpairingRef.current = true;
    unsubRef.current?.();          unsubRef.current = null;
    partnersUnsubRef.current?.();  partnersUnsubRef.current = null;
    setPhotoListenerActive(false);
    setPartnerRecords([]);
    teardownAllListeners();
    if (__DEV__) console.log("[DeleteAccount] listeners stopped — active count:", activeListenerCount());

    try {
      // (c) Delete user-owned Firestore data (best-effort; auth still valid).
      if (myCode && partnerCode) {
        await unpairUsers(myCode, partnerCode).catch((e) => {
          if (__DEV__) console.warn("[DeleteAccount] unpair failed (continuing):", e?.message ?? e);
        });
      }
      if (myCode) {
        const { errors } = await deleteUserOwnedData({ myCode, uid: currentUser.uid, coupleId: coupleIdVal });
        if (__DEV__ && errors.length) console.warn("[DeleteAccount] cleanup errors (continuing):", errors.join(", "));
      }

      // (e) Delete the Firebase Auth user — AWAITED, errors NOT swallowed.
      if (__DEV__) console.log("[DeleteAccount] deleteUser about to run");
      await deleteUser(currentUser);
      if (__DEV__) console.log("[DeleteAccount] deleteUser resolved");

      // (f) Verify it actually completed.
      if (auth.currentUser) {
        setDeletingAccount(false); isUnpairingRef.current = false;
        setReListenEpoch(n => n + 1);   // re-attach our own listeners (still signed in)
        return { ok: false, error: "Deletion didn't complete — you're still signed in. Please try again.", code: "still-signed-in" };
      }
      if (__DEV__) console.log("[DeleteAccount] verified auth.currentUser is null");

      // (g) Clear UserContext + AsyncStorage, (h) route to onboarding — ONLY on
      //     confirmed success. No automatic anonymous recreation.
      setDeletionResetActive(true);
      resetApp();
      // Deletion starts COMPLETELY fresh (unlike Sign Out): drop onboarding-
      // completion history and any Sign Out marker so the next launch shows the
      // onboarding carousel (state C), not Sign In Options.
      setEverOnboarded(false);
      everOnboardedRef.current = false;
      AsyncStorage.removeItem(ONBOARDED_FLAG_KEY).catch(() => {});
      AsyncStorage.removeItem(SIGNED_OUT_FLAG_KEY).catch(() => {});
      isUnpairingRef.current = false;
      setDeletingAccount(false);
      if (__DEV__) console.log("[DeleteAccount] SUCCESS — state cleared → onboarding (fresh)");
      return { ok: true };
    } catch (e: any) {
      // (req #4/#5/#7) deleteUser (or a step) FAILED — do NOT clear, do NOT
      // route, do NOT claim success. Keep the user on the Delete Account screen
      // (it's still mounted) and surface the exact Firebase code + message.
      const code = e?.code ?? "unknown";
      const msg  = e?.message ?? "Failed to delete account.";
      console.error("[DeleteAccount] FAILED —", code, msg);
      setDeletingAccount(false);
      isUnpairingRef.current = false;
      setReListenEpoch(n => n + 1);   // re-attach our own listeners; the account still exists
      return { ok: false, error: msg, code };
    }
  };

  // ── Once we have a user AND auth is ready, register in Firestore and listen ──
  useEffect(() => {
    if (!user?.inviteCode) return;

    // Gate on auth. The live rules require request.auth != null, so no Firestore
    // op may run before the anonymous session has settled. authInitializing
    // flips false only after authReady resolves in the boot effect above; until
    // then, bail — the effect re-runs (authInitializing is a dep) once ready.
    if (authInitializing) {
      if (__DEV__) console.log("[InviteCode] Waiting for auth before registering", user.inviteCode);
      return;
    }

    const code = user.inviteCode;

    // Register once per code. registerUser() itself also awaits auth, but this
    // guard additionally prevents duplicate calls from re-renders / Strict Mode.
    if (registeredCodeRef.current !== code) {
      registeredCodeRef.current = code;
      if (__DEV__) console.log("[InviteCode] Auth ready — registering in Firestore:", code);
      registerUser(code, user.name).catch((err) => {
        registeredCodeRef.current = null; // allow a retry on the next render / code change
        if (__DEV__) console.error("[InviteCode] registerUser failed for", code, err);
      });
    }

    try {
      unsubRef.current?.();
      if (__DEV__) console.log("[Pairing] Auth ready — starting listenToUser for", code);
      unsubRef.current = listenToUser(user.inviteCode, (data) => {
        const myCode = userRef.current?.inviteCode ?? user.inviteCode;
        console.log("[Pairing] listenToUser fired for", myCode, {
          pairedWithCode:           data.pairedWithCode ?? null,
          currentLocalPartner:      partnerRef.current?.inviteCode ?? null,
          incomingCelebHandled:     incomingCelebHandledRef.current,
          didReceiveRelationshipUpdate: true,
        });

        if (data.pairedWithCode && data.pairedWithName) {
          const theirCode = data.pairedWithCode;

          // ── Initiator check ──────────────────────────────────────────────────
          // If we already have this partner in our local ref, WE initiated the
          // pair (pairWithPartner set partnerRef before the Firestore snapshot
          // could fire). Don't emit an incoming celebration signal.
          if (partnerRef.current?.inviteCode === theirCode) {
            console.log("[Pairing] self-initiated pair detected on listener — no incoming signal needed");
            return;
          }

          // ── Duplicate-guard: don't re-trigger for the same partner ───────────
          if (incomingCelebHandledRef.current === theirCode) {
            console.log("[Pairing] incoming celebration already handled for", theirCode, "— skipping");
            return;
          }
          incomingCelebHandledRef.current = theirCode;

          // ── Incoming pair from the other device — fetch photo & emit signal ──
          // Run async inside a void IIFE so the callback stays synchronous (void).
          void (async () => {
            let photo: string | undefined;
            try {
              const url = await fetchUserProfilePicture(theirCode);
              if (url) photo = url;
            } catch {}

            const newPartner: PartnerProfile = {
              // pairedWithName is non-null: we checked `data.pairedWithName` before the IIFE
              name:           data.pairedWithName!,
              inviteCode:     theirCode,
              connectedSince: data.connectedSince ?? new Date().toISOString().split("T")[0],
              profilePicture: photo,
            };

            if (__DEV__) console.log("[Pairing] INCOMING partner detected:", {
              partnerId:          theirCode,
              partnerProfilePhotoUrl: photo ?? null,
              didNavigateToConnectedSuccess: true,
            });

            // Signal to PairingScreen to show "You're Connected!" celebration.
            setIncomingPartnerCelebration(newPartner);

            // Also update partner state for Home screen (if celebration is skipped or
            // app restarts before celebration completes).
            partnerRef.current = newPartner;
            setPartner(newPartner);
            save(userRef.current, newPartner, onboardingCompleteRef.current, pairingCompleteRef.current);
          })();

        } else if (!data.pairedWithCode) {
          const selfInitiated = isUnpairingRef.current;
          const hadPartner    = partnerRef.current !== null;
          // Reset incoming-celebration guard so re-pairing works correctly.
          incomingCelebHandledRef.current = null;
          setPartner(prev => {
            if (!prev) return prev;
            save(userRef.current, null, onboardingCompleteRef.current, pairingCompleteRef.current);
            return null;
          });
          if (!selfInitiated && hadPartner) {
            setPartnerWhoUnpairedName(partnerRef.current?.name ?? null);
            setPartnerUnpairedUs(true);
          }
        }
      });
    } catch {}

    return () => { unsubRef.current?.(); };
  }, [user?.inviteCode, authInitializing, reListenEpoch]);

  // ── Real-time photo sync: ONE listener on couples/{coupleId}/partners ─────────
  // Single source of truth. Fires on both devices when either partner writes.
  // profileImageUpdatedAt (epoch ms) is appended as &v= for cache busting.
  useEffect(() => {
    partnersUnsubRef.current?.();
    partnersUnsubRef.current = null;
    setPhotoListenerActive(false);
    setPartnerRecords([]);

    if (!user?.inviteCode || !partner?.inviteCode) return;

    const myCode      = user.inviteCode;
    const partnerCode = partner.inviteCode;
    const coupleId    = makeCoupleId(myCode, partnerCode);

    console.log(`[Photo] Attaching partners listener → couples/${coupleId}/partners`);

    partnersUnsubRef.current = listenToPartners(coupleId, (records) => {
      setPhotoListenerActive(true);
      setPartnerRecords(records);
      console.log(`[Photo] Listener fired. Records: ${records.map(r => r.userId).join(", ")}`);

      for (const rec of records) {
        if (!rec.profileImageUrl || rec.profileImageUrl.startsWith("data:")) continue;

        // Append epoch timestamp as cache-buster so stale images are never shown
        const finalUrl = rec.profileImageUrl + (rec.profileImageUpdatedAt ? `&v=${rec.profileImageUpdatedAt}` : "");

        if (rec.userId === partnerCode) {
          setPartner(prev => {
            if (!prev || prev.profilePicture === finalUrl) return prev;
            console.log("[Photo] Partner photo updated:", finalUrl.slice(0, 80));
            const updated = { ...prev, profilePicture: finalUrl };
            AsyncStorage.getItem(KEY).then(raw => {
              if (!raw) return;
              try { AsyncStorage.setItem(KEY, JSON.stringify({ ...JSON.parse(raw), partner: updated })); } catch {}
            });
            return updated;
          });
        }

        if (rec.userId === myCode) {
          setUser(prev => {
            if (!prev || prev.profilePicture === finalUrl) return prev;
            console.log("[Photo] Own photo synced from cloud:", finalUrl.slice(0, 80));
            const updated = { ...prev, profilePicture: finalUrl };
            AsyncStorage.getItem(KEY).then(raw => {
              if (!raw) return;
              try { AsyncStorage.setItem(KEY, JSON.stringify({ ...JSON.parse(raw), user: updated })); } catch {}
            });
            return updated;
          });
        }
      }
    });

    return () => {
      partnersUnsubRef.current?.();
      partnersUnsubRef.current = null;
      setPhotoListenerActive(false);
    };
  }, [user?.inviteCode, partner?.inviteCode, reListenEpoch]);

  // ── Actions ───────────────────────────────────────────────────────────────────

  // updateUser only updates LOCAL state and AsyncStorage.
  // Photo uploads are handled in profile.tsx via writePartnerRecord — NOT here.
  const updateUser = (patch: Partial<UserProfile>) => {
    setUser(prev => {
      const next = prev ? { ...prev, ...patch } : null;
      save(next, partner, onboardingComplete, pairingComplete);
      return next;
    });
  };

  const updateOnboardingProgress = (patch: Partial<OnboardingProgress>) => {
    setOnboardingProgress(prev => {
      const next = { ...prev, ...patch };
      progressRef.current = next;
      save(userRef.current, partnerRef.current, onboardingCompleteRef.current, pairingCompleteRef.current);
      console.log("[OnboardingProgress] Updated:", patch, "→ Full:", next);
      return next;
    });
  };

  const pairWithPartner = async (theirCode: string): Promise<PairResult> => {
    if (!user) return { success: false, error: "No user loaded." };
    setPairing(true);
    console.log("[Pairing] pairWithPartner initiated", {
      currentUserId:   user.inviteCode,
      targetCode:      theirCode,
      currentPartnerId: partnerRef.current?.inviteCode ?? null,
    });
    try {
      const result = await pairUsers(
        user.inviteCode,
        user.name,
        theirCode.trim(),
        user.profilePicture,
      );
      const newPartner: PartnerProfile = {
        name:           result.name,
        inviteCode:     result.code,
        connectedSince: result.connectedSince,
        // Always use the freshly fetched photo — never a cached/stale image
        profilePicture: result.profilePicture,
      };
      console.log("[Pairing] pairWithPartner succeeded", {
        partnerId:          result.code,
        partnerProfilePhotoUrl: result.profilePicture ?? null,
        coupleId:           result.coupleId,
      });
      // Set partnerRef immediately (before React re-renders) so the Firestore
      // listenToUser snapshot — which may fire before the next render cycle —
      // correctly identifies us as the initiator and skips the incoming-celebration signal.
      partnerRef.current = newPartner;
      const updatedUser = { ...user, hasEverBeenPaired: true };
      setUser(updatedUser);
      setPartner(newPartner);
      save(updatedUser, newPartner, onboardingComplete, pairingComplete);
      return { success: true, partner: newPartner, priorities: result.priorities ?? [] };
    } catch (err: any) {
      return { success: false, error: err?.message ?? "Unable to connect. Please check your internet connection." };
    } finally {
      setPairing(false);
    }
  };

  const clearIncomingPartnerCelebration = () => {
    setIncomingPartnerCelebration(null);
  };

  const unpair = async () => {
    if (!user || !partner) return;
    isUnpairingRef.current = true;

    // Tear down the photo listener immediately so it doesn't fire during unpair
    partnersUnsubRef.current?.();
    partnersUnsubRef.current = null;
    setPhotoListenerActive(false);
    setPartnerRecords([]);

    // Clear any pending incoming celebration to avoid stale state on re-pair
    incomingCelebHandledRef.current = null;
    setIncomingPartnerCelebration(null);

    try {
      await unpairUsers(user.inviteCode, partner.inviteCode);
    } catch (err) {
      console.error("[unpair] Firestore write failed (local state still cleared):", err);
    }

    // Synchronously update the ref BEFORE clearing React state so the Firestore
    // listener — which fires asynchronously after the write — sees hadPartner=false
    // and skips the "partner unpaired us" notification for the initiating user.
    partnerRef.current = null;
    setPartner(null);
    // Write partner: null to AsyncStorage so stale photo can't be restored on restart
    save(user, null, onboardingComplete, pairingComplete);
    isUnpairingRef.current = false;
  };

  const finishOnboarding = async (u: UserProfile): Promise<{ ok: boolean; error?: string }> => {
    // Defensively mark all pre-pairing steps complete regardless of how user got here
    const fullProgress: OnboardingProgress = { ...PROGRESS_PRE_PAIRING_COMPLETE };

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
          pairingComplete:      false,
          user:                 u,
          partner:              null,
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

    // ── Local completion (only AFTER the server write succeeded) ────────────────
    setOnboardingProgress(fullProgress);
    progressRef.current = fullProgress;
    setUser(u);
    setOnboardingComplete(true);
    setPairingComplete(false);
    // Record onboarding completion in its own persistent key (survives a later
    // Sign Out wipe → routes returning users to Sign In Options), and clear any
    // stale Sign Out marker now that a fresh identity is being established.
    setEverOnboarded(true);
    everOnboardedRef.current = true;
    AsyncStorage.setItem(ONBOARDED_FLAG_KEY, "true").catch(() => {});
    AsyncStorage.removeItem(SIGNED_OUT_FLAG_KEY).catch(() => {});
    save(u, partner, true, false);
    if (__DEV__) console.log("[finishOnboarding] Pre-pairing steps complete — routing to PairingScreen. userId:", u.inviteCode);
    return { ok: true };
  };

  // Lets the user navigate back from the Pairing screen to the last onboarding step.
  // All user data (name, theme, faith, photo, invite code) is preserved.
  // Guard: once the user has completed pairing even once, this is a no-op. Pairing is
  // not onboarding — onboarding happens once, pairing can happen multiple times.
  const goBackToOnboarding = () => {
    if (pairingCompleteRef.current) return;
    setOnboardingComplete(false);
    save(user, partner, false, pairingComplete);
  };

  // Dev-menu "Reset Onboarding Only" — unlike goBackToOnboarding (which
  // no-ops once paired, and resumes near the pairing step since `user`
  // already exists), this always clears onboarding completion/progress and
  // forces the wizard to start at step 1, while explicitly NOT touching
  // user, partner, the real pairingComplete flag, or any app data.
  const resetOnboardingOnly = () => {
    setOnboardingComplete(false);
    setOnboardingProgress(PROGRESS_DEFAULT);
    progressRef.current = PROGRESS_DEFAULT;
    setReplayOnboardingFromStart(true);
    save(user, partner, false, pairingCompleteRef.current);
  };

  // Finishes a replayed onboarding wizard on an account that's already
  // paired — sets onboardingComplete without touching user, partner, or the
  // real pairingComplete flag, unlike finishOnboarding (which overwrites the
  // user profile) or completePairing (which is for a fresh pairing).
  const markOnboardingComplete = () => {
    setOnboardingComplete(true);
    setEverOnboarded(true);
    AsyncStorage.setItem(ONBOARDED_FLAG_KEY, "true").catch(() => {});
    save(user, partner, true, pairingCompleteRef.current);
  };

  // First Journey (Phase 2): flip the one-time local flag once the couple
  // finishes the post-pairing First Journey flow. Idempotent. Persists via the
  // same save()/usplus_user_v4 path as every other flag (save() reads the ref,
  // so the ref must be set first), and leaves all unrelated user/partner/
  // onboarding/pairing state untouched. Errors are caught and logged clearly.
  // Awaitable: PERSISTS first, then flips the reactive flag — so a caller (the
  // devotional completion) can await it and, on failure, keep the user on the
  // completion state with a Retry rather than navigating. Rolls the ref back on
  // failure so nothing is left half-marked. (The transient firstJourneyStarted
  // flag keeps the welcome overlay hidden throughout, so a failed persist never
  // re-shows the welcome mid-flow.)
  const markFirstJourneyComplete = async (): Promise<void> => {
    firstJourneyCompleteRef.current = true;   // save() reads the ref → must be set first
    try {
      await save(userRef.current, partnerRef.current, onboardingCompleteRef.current, pairingCompleteRef.current);
      setFirstJourneyComplete(true);
    } catch (e) {
      firstJourneyCompleteRef.current = false; // roll back — not actually persisted
      throw e;
    }
  };

  // Transient (in-memory) signal that the couple TAPPED "Begin Day 1" and is now
  // inside the guided flow (gratitude → devotional). Hides the welcome overlay
  // WITHOUT marking the journey complete. Resets on app restart (so an
  // interrupted flow re-shows the welcome) and on account reset.
  const startFirstJourney = () => setFirstJourneyStarted(true);

  const completePairing = (
    newPartner:  PartnerProfile | null,
    priorities?: string[],
    joinMethod?: "createdCode" | "enteredCode" | "solo",
  ): Promise<void> => {
    // Collected from inside the setUser updater below (which still runs
    // synchronously) so the caller can await real Firestore completion
    // instead of just a fixed timer.
    const pendingWrites: Promise<unknown>[] = [];
    setUser(prev => {
      if (!prev) return prev;
      const updated: UserProfile = {
        ...prev,
        ...(priorities && priorities.length > 0 ? { priorities } : {}),
        ...(joinMethod ? { joinMethod } : {}),
        ...(newPartner ? { hasEverBeenPaired: true } : {}),
      };
      if (newPartner) {
        setPartner(newPartner);
        if (joinMethod === "createdCode" && priorities && priorities.length > 0) {
          const coupleId = makeCoupleId(prev.inviteCode, newPartner.inviteCode);
          pendingWrites.push(saveCoupleImprovementAreas(coupleId, priorities).catch(() => {}));
        }
        // Seed partner's photo into the subcollection if we have it
        if (newPartner.profilePicture) {
          const coupleId = makeCoupleId(prev.inviteCode, newPartner.inviteCode);
          pendingWrites.push(writePartnerRecord(coupleId, newPartner.inviteCode, newPartner.name, newPartner.profilePicture).catch(() => {}));
        }
        // Seed my own photo into the subcollection (in case I uploaded before pairing)
        if (prev.profilePicture) {
          const coupleId = makeCoupleId(prev.inviteCode, newPartner.inviteCode);
          pendingWrites.push(writePartnerRecord(coupleId, prev.inviteCode, prev.name, prev.profilePicture).catch(() => {}));
        }
      }
      const pairedProgress: OnboardingProgress = { ...progressRef.current, pairingComplete: true };
      setOnboardingProgress(pairedProgress);
      progressRef.current = pairedProgress;
      setPairingComplete(true);
      save(updated, newPartner ?? partner, true, true);
      console.log("[completePairing] Pairing complete — routing to main app");
      return updated;
    });
    if (!newPartner) {
      const soloProgress: OnboardingProgress = { ...progressRef.current, pairingComplete: true };
      setOnboardingProgress(soloProgress);
      progressRef.current = soloProgress;
      setPairingComplete(true);
    }
    return Promise.all(pendingWrites).then(() => {});
  };

  const clearPartnerUnpairedNotice = () => {
    setPartnerUnpairedUs(false);
    setPartnerWhoUnpairedName(null);
  };

  const resetApp = () => {
    unsubRef.current?.();
    partnersUnsubRef.current?.();
    incomingCelebHandledRef.current = null;
    registeredCodeRef.current = null;
    resolvedUidRef.current = null;   // a later re-sign-in (even same uid) must re-load its Firestore profile
    setUser(null);                                          // name, profile photo, invite code, priorities, cached profile
    setPartner(null);                                       // pairedWithCode, connectedSince (coupleId derives → null)
    setAuthSnapshot({ signedIn: false, isAnonymous: true }); // Firebase user + hasRealAccount / account-type state
    setIncomingPartnerCelebration(null);
    setOnboardingComplete(false);
    setPairingComplete(false);
    setFirstJourneyComplete(false);
    setFirstJourneyStarted(false);
    firstJourneyCompleteRef.current = false;
    setOnboardingProgress(PROGRESS_DEFAULT);
    progressRef.current = PROGRESS_DEFAULT;
    setPhotoListenerActive(false);
    setPartnerRecords([]);
    AsyncStorage.removeItem(KEY).catch(() => {});              // usplus_user_v4 — persisted profile record
    AsyncStorage.removeItem("usplus_user_v3").catch(() => {});
    AsyncStorage.removeItem("usplus_user_v2").catch(() => {});
    AsyncStorage.removeItem("usplus_streak_v1").catch(() => {}); // locally-cached streak (UsScore is Firestore/couple-scoped)
    console.log("[resetApp] All stored state cleared — app reset to fresh user");
  };

  // Self-healing: one-shot fetch of the partner's photo from the subcollection.
  const healPartnerPhoto = async (): Promise<void> => {
    const partnerCode = partnerRef.current?.inviteCode;
    const myCode      = userRef.current?.inviteCode;
    if (!partnerCode || !myCode) return;

    const coupleId = makeCoupleId(myCode, partnerCode);
    const rec = await fetchPartnerRecord(coupleId, partnerCode).catch(() => null);
    if (!rec?.profileImageUrl || rec.profileImageUrl.startsWith("data:")) {
      console.log("[Photo] Heal: no photo found for partner in subcollection");
      return;
    }

    const finalUrl = rec.profileImageUrl + (rec.profileImageUpdatedAt ? `&v=${rec.profileImageUpdatedAt}` : "");
    console.log("[Photo] Heal: found partner photo:", finalUrl.slice(0, 80));
    setPartner(prev => {
      if (!prev || prev.profilePicture === finalUrl) return prev;
      const updated = { ...prev, profilePicture: finalUrl };
      AsyncStorage.getItem(KEY).then(raw => {
        if (!raw) return;
        try { AsyncStorage.setItem(KEY, JSON.stringify({ ...JSON.parse(raw), partner: updated })); } catch {}
      });
      return updated;
    });
  };

  // Run a stale-state repair on the current user's Firestore doc.
  // Safe to call at any time — no-ops if the account is genuinely paired.
  const repairPairingState = async (): Promise<void> => {
    const code = userRef.current?.inviteCode;
    if (!code) return;
    const repaired = await repairStalePairingState(code);
    if (repaired) {
      partnerRef.current = null;
      setPartner(null);
      save(userRef.current, null, onboardingCompleteRef.current, pairingCompleteRef.current);
      console.log("[repairPairingState] Stale data cleared — partner state reset");
    }
  };

  const coupleId = user?.inviteCode && partner?.inviteCode
    ? makeCoupleId(user.inviteCode, partner.inviteCode)
    : null;

  return (
    <Ctx.Provider value={{
      user, partner, coupleId,
      mode: partner ? "paired" : "solo",
      onboardingComplete, pairingComplete,
      pairing, partnerUnpairedUs, partnerWhoUnpairedName,
      photoListenerActive, partnerRecords,
      incomingPartnerCelebration, clearIncomingPartnerCelebration,
      updateUser, pairWithPartner, unpair,
      clearPartnerUnpairedNotice,
      finishOnboarding, goBackToOnboarding, completePairing, resetApp,
      healPartnerPhoto, repairPairingState,
      pairingStartChoice, setPairingStartChoice,
      isLoaded, seeding, isDeletingAccount, resolvingAccount, authInitializing,
      hasRealAccount, sessionActive: authSnapshot.signedIn, everOnboarded, signOutOfAccount, deleteAccount,
      onboardingProgress, updateOnboardingProgress,
      resetOnboardingOnly, replayOnboardingFromStart, setReplayOnboardingFromStart,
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
