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
import { ChallengesProvider } from "../context/ChallengesContext";
import { GoalsProvider, useGoals } from "../context/GoalsContext";
import { StreakProvider } from "../context/StreakContext";
import { NotificationsProvider, useNotifications } from "../context/NotificationsContext";
import { CheckInProvider, useCheckIn } from "../context/CheckInContext";
import { NudgesProvider } from "../context/NudgesContext";
import { FitnessProvider } from "../context/FitnessContext";
import { DevotionalProvider } from "../context/DevotionalContext";
import { LivingFaithProvider } from "../context/LivingFaithContext";
import { InspirationProvider } from "../context/InspirationContext";
import { SavedInspirationsProvider } from "../context/SavedInspirationsContext";
import { FaithJourneyProvider } from "../context/FaithJourneyContext";
import { CheatSheetProvider } from "../context/CheatSheetContext";
import { Notifications } from "../lib/notificationService";
import { savePushToken } from "../lib/accountService";
import { Ionicons } from "@expo/vector-icons";
import Onboarding from "./onboarding";
import SignInOptions from "./sign-in-options";
import FirstJourney from "./first-journey";
import { generateNudges } from "../lib/accountabilityEngine";
import { signalProvidersUnmounted } from "../lib/deletionState";
import { DevToolsProvider } from "../providers/DevToolsProvider";

const ACCT_KEY = "usplus_accountability_v1";

// Registers the device push token with Firebase so the app can deliver this user's own reminders
function PushTokenRegistrar() {
  const { user, updateUser } = useUser();

  React.useEffect(() => {
    if (!user?.accountId) return;
    (async () => {
      try {
        const { status } = await Notifications.getPermissionsAsync() as any;
        if (status !== "granted") return;
        const result = await Notifications.getExpoPushTokenAsync().catch(() => null);
        if (!result?.data) return;
        const token = result.data as string;
        if (user.expoPushToken === token) return;
        updateUser({ expoPushToken: token });
        await savePushToken(user.accountId, token).catch(() => {});
      } catch {}
    })();
  }, [user?.accountId]);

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
      // Multiplayer game deep links are gone with the games (Phase 2). A stale
      // notification from an old install simply does nothing.
      if (data.type === "sketchGuessTurn" || data.sessionId) return;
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
    onboardingComplete, isLoaded,
    onboardingProgress, user, accountId, sessionActive, everOnboarded,
    isDeletingAccount, resolvingAccount, firstJourneyComplete, firstJourneyStarted,
  } = useUser();

  const [splashDone, setSplashDone] = useState(false);
  const contentFade = useRef(new Animated.Value(0)).current;

  const { dailyStatusLoaded } = useCheckIn();

  // Home-bound users ALSO wait for today's Daily Check-In status to load, so Home
  // never renders (or flashes) before the launch check-in decision. Onboarding /
  // sign-in and users who disabled the check-in are unaffected. (The
  // CheckInProvider arms a timeout fallback, so this can never hang the splash.)
  const willRouteHome = sessionActive && onboardingComplete;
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
    hasSeenWelcome, themeComplete, faithComplete,
    profileIntroComplete, nameComplete, profilePhotoComplete,
    relationshipStatusComplete, growthAreasComplete,
  } = onboardingProgress;

  // NOTE: allOnboardingStepsDone (derived from the granular per-step flags) is kept
  // only for diagnostic logging below. It must NOT gate routing: the last flag
  // flips true one step before the wizard reaches the screen where the account id
  // is generated and finishOnboarding() actually runs. Gating on it would swap
  // AppShell away before the user (and their account id) existed in context.
  const allOnboardingStepsDone =
    hasSeenWelcome &&
    themeComplete &&
    faithComplete &&
    profileIntroComplete &&
    nameComplete &&
    profilePhotoComplete &&
    relationshipStatusComplete &&
    growthAreasComplete;

  const destination = !sessionActive ? (everOnboarded ? "SignInOptions (returning)" : "Onboarding (new)")
    : !onboardingComplete ? "Onboarding"
    : "Home";

  console.log("[AppShell] Routing →", destination, {
    accountId,
    sessionActive,
    everOnboarded,
    onboardingComplete,
    allOnboardingStepsDone,
    completedSteps: {
      hasSeenWelcome, themeComplete, faithComplete,
      profileIntroComplete, nameComplete, profilePhotoComplete,
      relationshipStatusComplete, growthAreasComplete,
    },
  });

  // 1. Onboarding wizard not yet finished (finishOnboarding() not yet called) → wizard
  // 2. Complete → main app
  //
  // Before+ is solo, so there is NO pairing step between the two: finishing
  // onboarding is the only gate, and nothing can leave the user waiting on
  // another account.
  let mainContent: React.ReactNode;

  if (!sessionActive) {
    // ── Firebase auth is the source of truth ─────────────────────────────────
    // With no live Firebase session (auth.currentUser === null — e.g. right
    // after Sign Out, which deliberately does not recreate an anonymous user),
    // the authenticated app shell (bottom tabs) must NEVER render,
    // regardless of any leftover local profile, onboardingComplete,
    // accountId, or cached state. The splash above already holds until isLoaded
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
  } else {
    // First Journey: a brand-new user sees the one-time welcome exactly once,
    // right after onboarding. It's rendered as a full-screen OVERLAY above the
    // (mounted) Stack rather than instead of it — so the router stays available
    // and "Begin Day 1" can navigate straight into today's Gratitude with no
    // timing hacks. Returning users have firstJourneyComplete === true (set on
    // completion) and never see it. Once Begin Day 1 flips the flag, this
    // unmounts, revealing the app underneath. firstJourneyStarted (transient)
    // hides it during the gratitude → devotional flow; firstJourneyComplete
    // (persisted) hides it forever after completion.
    const showFirstJourney = !firstJourneyComplete && !firstJourneyStarted;

    // Stack at root means sub-screens pushed from tabs (memories, plans, calendar, etc.)
    // become real stack screens above the tabs — router.back() returns to the originating tab.
    mainContent = (
      <>
        <Stack screenOptions={{ headerShown: false }} />
        <AccountabilityChecker />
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
    <GoalsProvider>
    <ChallengesProvider>
    <StreakProvider>
      <NotificationsProvider>
        <CheckInProvider>
        <NudgesProvider>
    <FitnessProvider>
    <DevotionalProvider>
    <FaithJourneyProvider>
    <LivingFaithProvider>
    <InspirationProvider>
    <SavedInspirationsProvider>
    <CheatSheetProvider>
        <StatusBar style="auto" />
        <AppShell />
        <PushTokenRegistrar />
        <ProvidersUnmountSignal />
    </CheatSheetProvider>
    </SavedInspirationsProvider>
    </InspirationProvider>
    </LivingFaithProvider>
    </FaithJourneyProvider>
    </DevotionalProvider>
    </FitnessProvider>
        </NudgesProvider>
        </CheckInProvider>
      </NotificationsProvider>
    </StreakProvider>
    </ChallengesProvider>
    </GoalsProvider>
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
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
