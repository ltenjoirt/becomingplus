import React, { useState, useRef, useEffect } from "react";
import { Stack, useRouter } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { View, ActivityIndicator, Modal, Text, Pressable, StyleSheet, TextInput, Share, Animated, Image } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from "@expo-google-fonts/plus-jakarta-sans";
import { Colors } from "../constants/Colors";
import { UserProvider, useUser } from "../context/UserContext";
import { ThemeProvider, useTheme } from "../context/ThemeContext";
import { WeeklyRulesProvider } from "../context/WeeklyRulesContext";
import { CalendarProvider } from "../context/CalendarContext";
import { ChallengesProvider, useChallenges } from "../context/ChallengesContext";
import { gratitudeDayKey } from "../lib/gratitudeDay";
import { WorkloadProvider } from "../context/WorkloadContext";
import { GoalsProvider, useGoals } from "../context/GoalsContext";
import { SavedMealsProvider } from "../context/SavedMealsContext";
import { SavedDatesProvider } from "../context/SavedDatesContext";
import { StreakProvider } from "../context/StreakContext";
import { NotificationsProvider, useNotifications } from "../context/NotificationsContext";
import { CheckInProvider, useCheckIn } from "../context/CheckInContext";
import { PartnerNotesProvider } from "../context/PartnerNotesContext";
import { NudgesProvider } from "../context/NudgesContext";
import { RelationshipSnapshotProvider } from "../context/RelationshipSnapshotContext";
import { FitnessProvider } from "../context/FitnessContext";
import { ConnectionProvider } from "../context/ConnectionContext";
import { DevotionalProvider } from "../context/DevotionalContext";
import { LivingFaithProvider } from "../context/LivingFaithContext";
import { WeeklyConnectionProvider } from "../context/WeeklyConnectionContext";
import { InspirationProvider } from "../context/InspirationContext";
import { SavedInspirationsProvider } from "../context/SavedInspirationsContext";
import { UsScoreProvider } from "../context/UsScoreContext";
import { PlannedDatesProvider } from "../context/PlannedDatesContext";
import { DatePreferencesProvider } from "../context/DatePreferencesContext";
import { FaithJourneyProvider } from "../context/FaithJourneyContext";
import { FamilyNightProvider } from "../context/FamilyNightContext";
import { GameSessionProvider } from "../context/GameSessionContext";
import { CheatSheetProvider } from "../context/CheatSheetContext";
import { Notifications } from "../lib/notificationService";
import { savePushToken } from "../lib/pairingService";
import { resolveGameDeepLink } from "../lib/gameDeepLink";
import { Ionicons } from "@expo/vector-icons";
import Onboarding from "./onboarding";
import SignInOptions from "./sign-in-options";
import PairingScreen from "./pairing-screen";
import FirstJourney from "./first-journey";
import { generateNudges } from "../lib/accountabilityEngine";
import { signalProvidersUnmounted } from "../lib/deletionState";
import { DevToolsProvider } from "../providers/DevToolsProvider";

const ACCT_KEY = "usplus_accountability_v1";

// Registers the device push token with Firebase so the partner can send cross-device notifications
function PushTokenRegistrar() {
  const { user, updateUser } = useUser();

  React.useEffect(() => {
    if (!user?.inviteCode) return;
    (async () => {
      try {
        const { status } = await Notifications.getPermissionsAsync() as any;
        if (status !== "granted") return;
        const result = await Notifications.getExpoPushTokenAsync().catch(() => null);
        if (!result?.data) return;
        const token = result.data as string;
        if (user.expoPushToken === token) return;
        updateUser({ expoPushToken: token });
        await savePushToken(user.inviteCode, token).catch(() => {});
      } catch {}
    })();
  }, [user?.inviteCode]);

  return null;
}

// Handles tapping a push notification — the only "acceptance" gesture for a
// Play Together game invite (type: "game_invite"). Deep-links straight into
// the shared game session; no in-app accept/decline screen anywhere.
function NotificationResponseHandler() {
  const router = useRouter();

  useEffect(() => {
    const handle = (data: Record<string, any> | undefined) => {
      if (!data) return;
      // Sketch & Guess has its own collection + route.
      if (data.type === "sketchGuessTurn" && data.matchId) {
        if (__DEV__) console.log("[DeepLink] opening sketch-guess match", data.matchId);
        router.push({ pathname: "/sketch-guess", params: { matchId: data.matchId } } as any);
        return;
      }
      // One centralized resolver for every multiplayer game notification (turn,
      // answer, creative, two-truths, legacy invite). The universal session
      // route resolves active-vs-results and handles missing/non-member.
      const game = resolveGameDeepLink(data);
      if (game) {
        if (__DEV__) console.log("[DeepLink] opening game session", game.sessionId, data.type ?? data.eventType);
        router.push({ pathname: "/play-game-session", params: { sessionId: game.sessionId } } as any);
        return;
      }
      if (data.type === "gratitude" && data.challengeId) {
        router.push({ pathname: "/gratitude-journey", params: { challengeId: data.challengeId } } as any);
        return;
      }
      // Verse Duel finished — deep-link to that completed match's results. This
      // fires only on an intentional notification tap (never on a plain relaunch),
      // so it satisfies "tap to see the result" without auto-launching results on
      // a normal cold start.
      if (data.type === "verse_result" && data.challengeId) {
        router.push({ pathname: "/(tabs)/challenges", params: { openVerseResult: data.challengeId } } as any);
        return;
      }
      // Generic challenge update (finished / progress). Only ever fires on an
      // intentional tap — open the Challenges tab (where the card shows the right
      // contextual action). Deliberately does NOT auto-open a specific result
      // modal, so a relaunch can't launch a stale result.
      if (data.type === "challenge_update") {
        router.push({ pathname: "/(tabs)/challenges" } as any);
        return;
      }
    };

    // Cold start — app was closed and opened via the notification tap.
    Notifications.getLastNotificationResponseAsync?.().then((res: any) => {
      if (res?.notification?.request?.content?.data) handle(res.notification.request.content.data);
    }).catch(() => {});

    // Warm — app already running (foreground or background) when tapped.
    const sub = Notifications.addNotificationResponseReceivedListener((res: any) => {
      handle(res?.notification?.request?.content?.data);
    });
    return () => sub.remove();
  }, [router]);

  return null;
}

// Creates the in-app notification-center entry when the PARTNER submits today's
// gratitude. It is data-driven off the shared `challenges` doc that this device
// already listens to (ChallengesContext), NOT off an incoming push — so the
// entry lands in the center regardless of whether the app was foregrounded when
// the partner submitted (the foreground-only push received-listener can't do
// that). Reuses the existing NotificationsContext (no second architecture):
//   • Only the non-submitting partner fires it (the submitter has `mine` set).
//   • Exactly one entry per (challenge, day) — deduped via a persisted marker,
//     so listener re-emits, remounts, relaunches, and write retries never
//     duplicate it.
//   • Never carries the gratitude text (privacy). Tapping it deep-links to today.
const GRATITUDE_NOTIF_KEY = "usplus_gratitude_notified_v1";
function GratitudeSyncNotifier() {
  const { activeChallenges } = useChallenges();
  const { user, partner }    = useUser();
  const { addNotification }  = useNotifications();
  const notified = React.useRef<Record<string, string>>({});   // challengeId → day already notified
  const hydrated = React.useRef(false);

  React.useEffect(() => {
    AsyncStorage.getItem(GRATITUDE_NOTIF_KEY)
      .then(raw => { if (raw) { try { notified.current = JSON.parse(raw); } catch {} } })
      .finally(() => { hydrated.current = true; });
  }, []);

  React.useEffect(() => {
    if (!hydrated.current || !user?.inviteCode || !partner) return;
    const today = gratitudeDayKey();
    for (const c of activeChallenges) {
      if (c.growActivity !== "gratitude") continue;
      const isP1   = user.inviteCode === c.createdBy;
      const entry  = c.gratitudeEntries?.[today];
      const mine   = isP1 ? entry?.p1 : entry?.p2;
      const theirs = isP1 ? entry?.p2 : entry?.p1;
      // Partner submitted today, I have not, and I haven't been notified yet.
      if (theirs && !mine && notified.current[c.id] !== today) {
        notified.current[c.id] = today;
        AsyncStorage.setItem(GRATITUDE_NOTIF_KEY, JSON.stringify(notified.current)).catch(() => {});
        addNotification({
          type:  "gratitude",
          title: `${partner.name ?? "Your partner"} completed today's gratitude`,
          body:  "Your turn to add what you're grateful for.",
          data:  { challengeId: c.id, day: today },
        });
      }
    }
  }, [activeChallenges, user?.inviteCode, partner, addNotification]);

  return null;
}

function AccountabilityChecker() {
  const { goals }           = useGoals();
  const { user }            = useUser();
  const { addNotification } = useNotifications();
  const hasChecked          = React.useRef(false);

  React.useEffect(() => {
    if (!user || goals.length === 0 || hasChecked.current) return;
    hasChecked.current = true;

    (async () => {
      let sent: Record<string, string> = {};
      try {
        const raw = await AsyncStorage.getItem(ACCT_KEY);
        if (raw) sent = JSON.parse(raw);
      } catch {}

      const nudges  = generateNudges(goals);
      const now     = Date.now();
      let changed   = false;

      for (const nudge of nudges) {
        const last = sent[nudge.goalId];
        if (last && now - new Date(last).getTime() < 86_400_000) continue; // once per 24 h
        addNotification({ type: nudge.type, title: nudge.title, body: nudge.body });
        sent[nudge.goalId] = new Date().toISOString();
        changed = true;
      }

      if (changed) AsyncStorage.setItem(ACCT_KEY, JSON.stringify(sent)).catch(() => {});
    })();
  }, [user, goals]);

  return null;
}

function PartnerUnpairedBanner() {
  const { partnerUnpairedUs, partnerWhoUnpairedName, clearPartnerUnpairedNotice } = useUser();
  const { colors } = useTheme();
  const router = useRouter();

  const partnerName = partnerWhoUnpairedName ?? "Your partner";

  const handlePairNew = () => {
    clearPartnerUnpairedNotice();
    router.push("/pairing-screen" as any);
  };

  return (
    <Modal visible={partnerUnpairedUs} transparent animationType="fade">
      <View style={bannerStyles.overlay}>
        <View style={[bannerStyles.sheet, { backgroundColor: colors.card }]}>
          <Text style={{ fontSize: 44, textAlign: "center" }}>💔</Text>
          <Text style={[bannerStyles.title, { color: colors.foreground }]}>
            {partnerName} ended the connection.
          </Text>
          <Text style={[bannerStyles.body, { color: colors.mutedForeground }]}>
            You've been switched to solo mode. You can pair with someone new anytime.
          </Text>
          <Pressable style={bannerStyles.btn} onPress={clearPartnerUnpairedNotice}>
            <Text style={bannerStyles.btnText}>Continue</Text>
          </Pressable>
          <Pressable style={[bannerStyles.secondaryBtn, { borderColor: colors.border + "60" }]} onPress={handlePairNew}>
            <Text style={[bannerStyles.secondaryBtnText, { color: colors.primary }]}>Pair with someone else</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const bannerStyles = StyleSheet.create({
  overlay:         { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "rgba(0,0,0,0.6)" },
  sheet:           { borderRadius: 28, padding: 28, marginHorizontal: 28, gap: 12, alignItems: "center", width: "90%" as any },
  title:           { fontSize: 20, fontWeight: "800", textAlign: "center", letterSpacing: -0.3 },
  body:            { fontSize: 14, textAlign: "center", lineHeight: 22 },
  btn:             { backgroundColor: "#F0427A", borderRadius: 14, paddingVertical: 15, paddingHorizontal: 40, width: "100%", alignItems: "center", marginTop: 4 },
  btnText:         { color: "#fff", fontSize: 15, fontWeight: "700" },
  secondaryBtn:    { borderRadius: 14, paddingVertical: 15, paddingHorizontal: 40, width: "100%", alignItems: "center", borderWidth: 1 },
  secondaryBtnText:{ fontSize: 14, fontWeight: "600" },
});

// ── Splash screen ─────────────────────────────────────────────────────────────
// Brief logo flash (300-500ms), not a hold screen: fades in over 150ms, then
// waits only for whichever is longer of a 300ms floor (so it never reads as
// a flicker) or real app-data readiness (`ready`, typically already true
// well before the floor elapses), then fades out over 150ms and hands off.
// No artificial delay beyond that floor — this is the one and only gate
// before Home; everything past it renders immediately with its own
// skeleton/fade-in states instead of a second "loading" screen.
function SplashScreen({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const [floorElapsed, setFloorElapsed] = useState(false);

  useEffect(() => {
    Animated.timing(opacity, { toValue: 1, duration: 150, useNativeDriver: true }).start();
    const t = setTimeout(() => setFloorElapsed(true), 300);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (floorElapsed && ready) {
      Animated.timing(opacity, { toValue: 0, duration: 150, useNativeDriver: true }).start(() => onDone());
    }
  }, [floorElapsed, ready]);

  return (
    <View style={{ flex: 1, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" }}>
      <Animated.Image
        source={require("../assets/logo.png")}
        style={{ width: 180, height: 180, opacity }}
        resizeMode="contain"
      />
    </View>
  );
}

function AppShell() {
  const {
    onboardingComplete, pairingComplete, mode: coupleMode, isLoaded,
    onboardingProgress, user, partner, coupleId, sessionActive, everOnboarded,
    incomingPartnerCelebration, isDeletingAccount, resolvingAccount, firstJourneyComplete, firstJourneyStarted,
  } = useUser();

  const [splashDone, setSplashDone] = useState(false);
  const contentFade = useRef(new Animated.Value(0)).current;

  const { dailyStatusLoaded } = useCheckIn();

  // Home-bound users ALSO wait for today's Daily Check-In status to load, so Home
  // never renders (or flashes) before the launch check-in decision. Onboarding /
  // pairing / sign-in and users who disabled the check-in are unaffected. (The
  // CheckInProvider arms a timeout fallback, so this can never hang the splash.)
  const willRouteHome = sessionActive && onboardingComplete && pairingComplete && !incomingPartnerCelebration;
  const checkInGate = willRouteHome && user?.enableDailyCheckIn !== false;
  const splashReady = isLoaded && (!checkInGate || dailyStatusLoaded);

  // Splash plays first and waits internally for `isLoaded` (and the check-in gate)
  // before fading out, so there is no separate blank/white gate after it — the
  // moment splash hands off, real data is already loaded and Home fades in.
  if (!splashDone) {
    return (
      <SplashScreen
        ready={splashReady}
        onDone={() => {
          setSplashDone(true);
          Animated.timing(contentFade, { toValue: 1, duration: 200, useNativeDriver: true }).start();
        }}
      />
    );
  }

  // ── Account-deletion teardown gate ───────────────────────────────────────────
  // While a deletion is tearing down listeners and swapping the auth session,
  // hold a full-screen loader so neither Home (with null user) nor onboarding
  // (before the replacement anonymous session is ready) can render.
  if (isDeletingAccount) {
    return (
      <View style={{ flex: 1, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={Colors.primary} size="large" />
      </View>
    );
  }

  // ── Post-sign-in profile-resolution gate ─────────────────────────────────────
  // Right after a returning Apple/email sign-in, hold a full-screen loader while
  // the account's Firestore profile loads, so neither onboarding nor Home renders
  // (or flashes) before the Firestore lookup decides the destination. Armed in the
  // SAME state batch as the auth change, so there is no one-frame onboarding flash.
  if (resolvingAccount) {
    return (
      <View style={{ flex: 1, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={Colors.primary} size="large" />
      </View>
    );
  }

  // ── Granular onboarding step gating ──────────────────────────────────────────
  const {
    hasSeenWelcome, relationshipModeComplete, themeComplete, faithComplete,
    profileIntroComplete, nameComplete, profilePhotoComplete,
    relationshipStatusComplete, relationshipStartDateComplete, growthAreasComplete,
  } = onboardingProgress;

  // NOTE: allOnboardingStepsDone (derived from the granular per-step flags) is kept
  // only for diagnostic logging below. It must NOT gate routing: growthAreasComplete
  // (step 10) flips true one step before the wizard reaches step 12, where the
  // invite code is generated and finishOnboarding() actually runs. Gating on it
  // caused AppShell to swap to PairingScreen before the user (and their invite
  // code) ever existed in context — the root cause of the invite-code bug.
  const allOnboardingStepsDone =
    hasSeenWelcome &&
    relationshipModeComplete &&
    themeComplete &&
    faithComplete &&
    profileIntroComplete &&
    nameComplete &&
    profilePhotoComplete &&
    relationshipStatusComplete &&
    relationshipStartDateComplete &&
    growthAreasComplete;

  const destination = !sessionActive ? (everOnboarded ? "SignInOptions (returning)" : "Onboarding (new)")
    : !onboardingComplete ? "Onboarding"
    : (!pairingComplete || !!incomingPartnerCelebration) ? "PairingScreen"
    : "Home";

  console.log("[AppShell] Routing →", destination, {
    userId:                     user?.inviteCode ?? null,
    isPaired:                   !!partner,
    coupleId,
    sessionActive,
    everOnboarded,
    onboardingComplete,
    pairingComplete,
    incomingPartnerCelebration: !!incomingPartnerCelebration,
    allOnboardingStepsDone,
    completedSteps: {
      hasSeenWelcome, relationshipModeComplete, themeComplete, faithComplete,
      profileIntroComplete, nameComplete, profilePhotoComplete,
      relationshipStatusComplete, relationshipStartDateComplete, growthAreasComplete,
    },
  });

  // 1. Onboarding wizard not yet finished (finishOnboarding() not yet called) → wizard
  // 2. Pairing incomplete, OR an incoming partner just paired with us from the other device
  //    (incomingPartnerCelebration is set by the Firestore listener in UserContext).
  //    Both cases show PairingScreen so "You're Connected!" plays on BOTH phones.
  // 3. Both complete → main app
  //
  let mainContent: React.ReactNode;

  if (!sessionActive) {
    // ── Firebase auth is the source of truth ─────────────────────────────────
    // With no live Firebase session (auth.currentUser === null — e.g. right
    // after Sign Out, which deliberately does not recreate an anonymous user),
    // the authenticated app shell (bottom tabs) and the pairing screen must
    // NEVER render, regardless of any leftover local profile, onboardingComplete,
    // inviteCode, or cached state. The splash above already holds until isLoaded
    // (which waits for auth to finish restoring), so a legitimately restored
    // session is never briefly treated as signed out here.
    //
    // Which unauthenticated screen depends on onboarding HISTORY (a persistent
    // flag, not profile/local state):
    //   • everOnboarded → Sign In Options ("Welcome back") — a RETURNING user
    //     who signed out never repeats onboarding.
    //   • otherwise      → onboarding carousel — a brand-new install, or a
    //     just-deleted account starting completely fresh.
    mainContent = everOnboarded ? <SignInOptions /> : <Onboarding />;
  } else if (!onboardingComplete) {
    mainContent = <Onboarding />;
  } else if (!pairingComplete || !!incomingPartnerCelebration) {
    mainContent = <PairingScreen />;
  } else {
    // First Journey: a brand-new couple sees the one-time welcome exactly once,
    // right after pairing. It's rendered as a full-screen OVERLAY above the
    // (mounted) Stack rather than instead of it — so the router stays available
    // and "Begin Day 1" can navigate straight into today's Gratitude with no
    // timing hacks. Returning/existing couples have firstJourneyComplete === true
    // (set on completion, or grandfathered at boot) and never see it. Once
    // Begin Day 1 flips the flag, this unmounts, revealing the app underneath.
    // Show the welcome overlay only BEFORE the couple taps "Begin Day 1".
    // firstJourneyStarted (transient) hides it during the gratitude → devotional
    // flow; firstJourneyComplete (persisted) hides it forever after completion.
    const showFirstJourney =
      coupleMode === "paired" && pairingComplete
      && !firstJourneyComplete && !firstJourneyStarted && !incomingPartnerCelebration;

    // Stack at root means sub-screens pushed from tabs (memories, plans, calendar, etc.)
    // become real stack screens above the tabs — router.back() returns to the originating tab.
    mainContent = (
      <>
        <Stack screenOptions={{ headerShown: false }} />
        <AccountabilityChecker />
        <GratitudeSyncNotifier />
        <PartnerUnpairedBanner />
        <NotificationResponseHandler />
        {showFirstJourney && (
          <View style={StyleSheet.absoluteFill}>
            <FirstJourney />
          </View>
        )}
      </>
    );
  }

  return (
    <Animated.View style={{ flex: 1, opacity: contentFade }}>
      {mainContent}
    </Animated.View>
  );
}

// Resolves the "providers unmounted" promise from its unmount cleanup — React
// runs this during the unmount commit, AFTER every provider effect cleanup
// (every Firestore unsubscribe) in the subtree above it.
function ProvidersUnmountSignal() {
  useEffect(() => () => { signalProvidersUnmounted(); }, []);
  return null;
}

// The full authenticated provider tree + shell. Extracted so DeletionGate can
// UNMOUNT it wholesale during account deletion — React then runs every
// provider's useEffect cleanup (every listener unsubscribe) before deleteUser()
// removes the session. UserProvider/Theme stay mounted (above the gate) so the
// deletion orchestration inside UserContext keeps running.
function AuthenticatedApp() {
  return (
    <CalendarProvider>
    <GoalsProvider>
    <SavedMealsProvider>
    <SavedDatesProvider>
    <WorkloadProvider>
    <ChallengesProvider>
    <StreakProvider>
      <NotificationsProvider>
        <CheckInProvider>
        <PartnerNotesProvider>
        <NudgesProvider>
        <RelationshipSnapshotProvider>
    <FitnessProvider>
    <ConnectionProvider>
    <DevotionalProvider>
    <FaithJourneyProvider>
    <LivingFaithProvider>
    <WeeklyConnectionProvider>
    <InspirationProvider>
    <SavedInspirationsProvider>
    <UsScoreProvider>
    <PlannedDatesProvider>
    <DatePreferencesProvider>
    <FamilyNightProvider>
    <GameSessionProvider>
    <CheatSheetProvider>
        <StatusBar style="auto" />
        <AppShell />
        <PushTokenRegistrar />
        <ProvidersUnmountSignal />
    </CheatSheetProvider>
    </GameSessionProvider>
    </FamilyNightProvider>
    </DatePreferencesProvider>
    </PlannedDatesProvider>
    </UsScoreProvider>
    </SavedInspirationsProvider>
    </InspirationProvider>
    </WeeklyConnectionProvider>
    </LivingFaithProvider>
    </FaithJourneyProvider>
    </DevotionalProvider>
    </ConnectionProvider>
    </FitnessProvider>
        </RelationshipSnapshotProvider>
        </NudgesProvider>
        </PartnerNotesProvider>
        </CheckInProvider>
      </NotificationsProvider>
    </StreakProvider>
    </ChallengesProvider>
    </WorkloadProvider>
    </SavedDatesProvider>
    </SavedMealsProvider>
    </GoalsProvider>
    </CalendarProvider>
  );
}

function DeletionLoadingScreen() {
  return (
    <View style={{ flex: 1, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" }}>
      <ActivityIndicator color={Colors.primary} size="large" />
    </View>
  );
}

// Reads the reactive isDeletingAccount from UserContext (mounted above). While
// true it renders ONLY the loader — so the ENTIRE authenticated provider tree,
// and every couple/user-scoped Firestore listener within it, is unmounted.
function DeletionGate() {
  const { isDeletingAccount } = useUser();
  return isDeletingAccount ? <DeletionLoadingScreen /> : <AuthenticatedApp />;
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.background, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={Colors.primary} size="large" />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <WeeklyRulesProvider>
            <UserProvider>
              {/* DevToolsProvider mounts the single global dev overlay (draggable
                  floating button + screen-picker menu) as a sibling ABOVE the app
                  shell, so it appears over every navigator/screen and survives
                  DeletionGate swaps. It sits INSIDE UserProvider so the picker can
                  read the live session (useUser) for auth-gating. Hard-gated on
                  __DEV__ — a pure passthrough in production/TestFlight. */}
              <DevToolsProvider>
                {/* UserProvider stays mounted so deleteAccount() can orchestrate;
                    DeletionGate unmounts the entire authenticated tree below it
                    the moment isDeletingAccount flips true. */}
                <DeletionGate />
              </DevToolsProvider>
            </UserProvider>
          </WeeklyRulesProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
