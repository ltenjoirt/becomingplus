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
import { auth, ensureAnonymousAuth } from "../lib/firebase";
import { seedTestCouple, clearTestCouple, IS_DEV as IS_DEV_BUILD } from "../lib/devTestCouple";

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
  showPairingPrompt:  boolean;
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
  dismissPairingPrompt: () => void;
  finishOnboarding:    (u: UserProfile) => void;
  goBackToOnboarding:  () => void;
  // Resolves once the couple's Firestore writes (improvement areas, partner
  // photo records) have settled — lets callers that want to (e.g. the
  // post-pairing loading screen) wait for real completion instead of a
  // fixed timer alone. Existing callers that don't await it are unaffected.
  completePairing:     (partner: PartnerProfile | null, priorities?: string[], joinMethod?: "createdCode" | "enteredCode" | "solo") => Promise<void>;
  resetApp:            () => void;
  healPartnerPhoto:    () => Promise<void>;
  repairPairingState:  () => Promise<void>;
  // Dev-only (no-ops in production/TestFlight): seed a fake "Test Partner"
  // couple so a solo developer can enter the app, and remove that test data.
  devEnterAsTestCouple: () => Promise<{ ok: boolean; error?: string }>;
  devResetTestCouple:   () => Promise<void>;
  pairingStartChoice:    "create" | "enter" | null;
  setPairingStartChoice: (c: "create" | "enter" | null) => void;
  isLoaded: boolean;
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
  pairing: false, partnerUnpairedUs: false, partnerWhoUnpairedName: null, showPairingPrompt: false,
  photoListenerActive: false, partnerRecords: [],
  incomingPartnerCelebration: null, clearIncomingPartnerCelebration: () => {},
  updateUser: () => {}, pairWithPartner: async () => ({ success: false, error: "" }),
  unpair: async () => {}, clearPartnerUnpairedNotice: () => {}, dismissPairingPrompt: () => {},
  finishOnboarding: () => {}, goBackToOnboarding: () => {}, completePairing: async () => {}, resetApp: () => {},
  healPartnerPhoto: async () => {}, repairPairingState: async () => {},
  devEnterAsTestCouple: async () => ({ ok: false }), devResetTestCouple: async () => {},
  pairingStartChoice: null, setPairingStartChoice: () => {},
  isLoaded: false,
  onboardingProgress: PROGRESS_DEFAULT, updateOnboardingProgress: () => {},
  resetOnboardingOnly: () => {}, replayOnboardingFromStart: false, setReplayOnboardingFromStart: () => {},
  markOnboardingComplete: () => {},
});

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [user,               setUser]               = useState<UserProfile | null>(null);
  const [partner,            setPartner]            = useState<PartnerProfile | null>(null);
  const [onboardingComplete, setOnboardingComplete] = useState(false);
  const [pairingComplete,    setPairingComplete]    = useState(false);
  const [pairing,            setPairing]            = useState(false);
  const [partnerUnpairedUs,       setPartnerUnpairedUs]       = useState(false);
  const [partnerWhoUnpairedName,  setPartnerWhoUnpairedName]  = useState<string | null>(null);
  const [promptDismissed,    setPromptDismissed]    = useState(false);
  const [photoListenerActive, setPhotoListenerActive] = useState(false);
  const [partnerRecords,      setPartnerRecords]      = useState<PartnerRecord[]>([]);
  const [pairingStartChoice,  setPairingStartChoice]  = useState<"create" | "enter" | null>(null);
  const [isLoaded,            setIsLoaded]            = useState(false);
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
  // Tracks which partner code we last processed as an incoming celebration so we
  // don't re-trigger the celebration if the Firestore snapshot fires again (reconnect).
  // Cleared on unpair so the next pairing works correctly.
  const incomingCelebHandledRef = useRef<string | null>(null);

  useEffect(() => { onboardingCompleteRef.current = onboardingComplete;  }, [onboardingComplete]);
  useEffect(() => { pairingCompleteRef.current    = pairingComplete;     }, [pairingComplete]);
  useEffect(() => { partnerRef.current            = partner;             }, [partner]);
  useEffect(() => { userRef.current               = user;                }, [user]);
  useEffect(() => { progressRef.current           = onboardingProgress;  }, [onboardingProgress]);

  const save = (u: UserProfile | null, p: PartnerProfile | null, oComplete: boolean, pComplete: boolean) =>
    AsyncStorage.setItem(KEY, JSON.stringify({ user: u, partner: p, onboardingComplete: oComplete, pairingComplete: pComplete, onboardingProgress: progressRef.current }));

  // ── Boot: load from AsyncStorage ─────────────────────────────────────────────
  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => {
      try {
        if (raw) {
          const saved = JSON.parse(raw);
          if (saved.user)               setUser(saved.user);
          if (saved.partner)            setPartner(saved.partner);
          if (saved.onboardingComplete) setOnboardingComplete(true);
          if (saved.pairingComplete)    setPairingComplete(true);
          if (saved.onboardingProgress) {
            const p: OnboardingProgress = { ...PROGRESS_DEFAULT, ...saved.onboardingProgress };
            setOnboardingProgress(p);
            progressRef.current = p;
          }
          console.log("[Boot] Stored state loaded:", {
            userId:             saved.user?.inviteCode ?? null,
            isPaired:           !!saved.partner,
            onboardingComplete: !!saved.onboardingComplete,
            pairingComplete:    !!saved.pairingComplete,
            onboardingProgress: saved.onboardingProgress ?? "none (fresh user)",
          });
        } else {
          console.log("[Boot] No stored state — fresh user, starting Welcome screen");
        }
      } catch (e) {
        console.warn("[Boot] Failed to parse stored state:", e);
      }
      setIsLoaded(true);
    }).catch((e) => {
      console.warn("[Boot] AsyncStorage read error:", e);
      setIsLoaded(true);
    });
  }, []);

  // ── Once we have a user, register in Firestore and start listening ────────────
  useEffect(() => {
    if (!user?.inviteCode) return;

    console.log("[InviteCode] User has invite code — registering in Firestore:", user.inviteCode);
    registerUser(user.inviteCode, user.name).catch((err) => {
      console.error("[InviteCode] registerUser failed for", user.inviteCode, err);
    });

    try {
      unsubRef.current?.();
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

            console.log("[Pairing] INCOMING partner detected:", {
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
  }, [user?.inviteCode]);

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
  }, [user?.inviteCode, partner?.inviteCode]);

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

  const finishOnboarding = (u: UserProfile) => {
    // Defensively mark all pre-pairing steps complete regardless of how user got here
    const fullProgress: OnboardingProgress = { ...PROGRESS_PRE_PAIRING_COMPLETE };
    setOnboardingProgress(fullProgress);
    progressRef.current = fullProgress;
    setUser(u);
    setOnboardingComplete(true);
    setPairingComplete(false);
    save(u, partner, true, false);
    console.log("[finishOnboarding] Pre-pairing steps complete — routing to PairingScreen. userId:", u.inviteCode);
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
    save(user, partner, true, pairingCompleteRef.current);
  };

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
  const dismissPairingPrompt = () => setPromptDismissed(true);

  const showPairingPrompt = onboardingComplete && pairingComplete
    && !partner
    && user?.joinMethod === "solo"
    && !promptDismissed;

  const resetApp = () => {
    unsubRef.current?.();
    partnersUnsubRef.current?.();
    incomingCelebHandledRef.current = null;
    setUser(null);
    setPartner(null);
    setIncomingPartnerCelebration(null);
    setOnboardingComplete(false);
    setPairingComplete(false);
    setOnboardingProgress(PROGRESS_DEFAULT);
    progressRef.current = PROGRESS_DEFAULT;
    setPhotoListenerActive(false);
    setPartnerRecords([]);
    AsyncStorage.removeItem(KEY).catch(() => {});
    AsyncStorage.removeItem("usplus_user_v3").catch(() => {});
    AsyncStorage.removeItem("usplus_user_v2").catch(() => {});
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

  // ── Dev-only Test Couple (no-ops in production/TestFlight) ──────────────────
  // Seeds a fake "Test Partner" attached to the current authenticated user's
  // couple, then routes into the app via the SAME completePairing() the real
  // flow uses — so coupleId/partner/pairingComplete land in the identical
  // state + AsyncStorage the app reads, and survive a relaunch.
  const devEnterAsTestCouple = async (): Promise<{ ok: boolean; error?: string }> => {
    if (!IS_DEV_BUILD) return { ok: false, error: "Development builds only." };
    const me = userRef.current ?? user;
    if (!me?.inviteCode) return { ok: false, error: "Finish onboarding first." };
    // Requirement: confirm a Firebase user is authenticated.
    await ensureAnonymousAuth().catch(() => {});
    const uid = auth.currentUser?.uid ?? null;
    if (!uid) return { ok: false, error: "Not authenticated (anonymous sign-in failed)." };
    try {
      const { partner: testPartner } = await seedTestCouple(me.inviteCode, me.name, uid);
      await completePairing(
        { name: testPartner.name, inviteCode: testPartner.inviteCode, connectedSince: testPartner.connectedSince },
        [],
        "enteredCode",
      );
      return { ok: true };
    } catch (e: any) {
      return { ok: false, error: e?.message ?? "Failed to seed test couple." };
    }
  };

  // Removes only the dev test data and returns to the pairing screen (clears
  // partner + pairingComplete so AppShell routes back to PairingScreen).
  const devResetTestCouple = async (): Promise<void> => {
    if (!IS_DEV_BUILD) return;
    const me = userRef.current ?? user;
    if (me?.inviteCode) await clearTestCouple(me.inviteCode).catch(() => {});
    partnerRef.current = null;
    setPartner(null);
    setPairingComplete(false);
    const reverted: OnboardingProgress = { ...progressRef.current, pairingComplete: false };
    setOnboardingProgress(reverted);
    progressRef.current = reverted;
    save(me ?? null, null, onboardingCompleteRef.current, false);
  };

  const coupleId = user?.inviteCode && partner?.inviteCode
    ? makeCoupleId(user.inviteCode, partner.inviteCode)
    : null;

  return (
    <Ctx.Provider value={{
      user, partner, coupleId,
      mode: partner ? "paired" : "solo",
      onboardingComplete, pairingComplete,
      pairing, partnerUnpairedUs, partnerWhoUnpairedName, showPairingPrompt,
      photoListenerActive, partnerRecords,
      incomingPartnerCelebration, clearIncomingPartnerCelebration,
      updateUser, pairWithPartner, unpair,
      clearPartnerUnpairedNotice, dismissPairingPrompt,
      finishOnboarding, goBackToOnboarding, completePairing, resetApp,
      healPartnerPhoto, repairPairingState,
      devEnterAsTestCouple, devResetTestCouple,
      pairingStartChoice, setPairingStartChoice,
      isLoaded,
      onboardingProgress, updateOnboardingProgress,
      resetOnboardingOnly, replayOnboardingFromStart, setReplayOnboardingFromStart,
      markOnboardingComplete,
    }}>
      {children}
    </Ctx.Provider>
  );
}

export function useUser() {
  return useContext(Ctx);
}
