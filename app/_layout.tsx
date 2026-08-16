import React, { useState, useRef, useEffect } from "react";
import { Stack, useRouter, usePathname } from "expo-router";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { View, ActivityIndicator, Modal, Text, Pressable, StyleSheet, TextInput, Share, Animated, Image, useWindowDimensions, KeyboardAvoidingView, Platform } from "react-native";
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
import { UserProvider, useUser } from "../context/UserContext";
import { useLocalDateKey } from "../lib/dailyCycle";
import { FirstNamePrompt } from "../components/FirstNamePrompt";
import { isUsableFirstName } from "../constants/onboardingFlow";
import { ThemeProvider, useTheme } from "../context/ThemeContext";
import { ChallengesProvider } from "../context/ChallengesContext";
import { GoalsProvider, useGoals } from "../context/GoalsContext";
import { StreakProvider } from "../context/StreakContext";
import { NotificationsProvider, useNotifications } from "../context/NotificationsContext";
import { CheckInProvider } from "../context/CheckInContext";
import { NudgesProvider } from "../context/NudgesContext";
import { FitnessProvider } from "../context/FitnessContext";
import { DevotionalProvider } from "../context/DevotionalContext";
import { LivingFaithProvider } from "../context/LivingFaithContext";
import { FaithJourneyProvider } from "../context/FaithJourneyContext";
import { SpeakLifeProvider } from "../context/SpeakLifeContext";
import { WisdomProvider } from "../context/WisdomContext";
import { MyThreeProvider } from "../context/MyThreeContext";
import { GrowthWheelProvider } from "../context/GrowthWheelContext";
import { SingleSeasonProvider } from "../context/SingleSeasonContext";
import { DatingToolkitProvider } from "../context/DatingToolkitContext";
import { TodayProvider, useToday } from "../context/TodayContext";
import { RecalibrateProvider } from "../context/RecalibrateContext";
import { JourneyProvider } from "../context/JourneyContext";
import { ConnectProvider } from "../context/ConnectContext";
import { InspirationProvider } from "../context/InspirationContext";
import { SelfChallengeProvider } from "../context/SelfChallengeContext";
import { Notifications } from "../lib/notificationService";
import { savePushToken } from "../lib/accountService";
import { Ionicons } from "@expo/vector-icons";
import Onboarding from "./onboarding";
import { startupDestination, dailyLaunchDestination } from "../lib/startupRouting";
import { useReflectionReminder } from "../lib/useReflectionReminder";
import FirstJourney from "./first-journey";
import { generateNudges } from "../lib/accountabilityEngine";
import { signalProvidersUnmounted } from "../lib/deletionState";
import { claimLaunch, launchClaimed } from "../lib/launchIntent";
import { resolveStartup } from "../lib/dailyStartup";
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
      // This launch has a destination of its own, so the daily rule stands
      // down for it — someone who tapped a notification asked for somewhere.
      claimLaunch();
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
      // The evening nudge. Opens straight into today's Reflection — the same
      // door Home's Reflect Tonight card uses, so there is one way in.
      if (data.type === "reflection_reminder") {
        router.push({ pathname: "/today", params: { reflect: "1" } } as any);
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

/**
 * What a launch shows before it knows where to go.
 *
 * Named, branded and always something. Every hold-here branch in AppShell
 * renders THIS rather than its own bare spinner, so "still initialising" can
 * never look like the blank screen this whole fix was about.
 */
function StartupScreen({ failed, onRetry }: { failed?: boolean; onRetry?: () => void }) {
  // Theme-aware. It was pinned to the light background, so in dark mode every
  // hold-here branch was itself a pale flash — the thing it exists to prevent.
  const { colors } = useTheme();
  return (
    <View style={{
      flex: 1, backgroundColor: colors.background,
      alignItems: "center", justifyContent: "center", paddingHorizontal: 32,
    }}>
      <Text style={{
        fontSize: 11, fontWeight: "800", color: colors.mutedForeground,
        letterSpacing: 2.4, marginBottom: 22,
      }}>
        BECOMING+
      </Text>
      {failed ? (
        <>
          <Text style={{
            fontSize: 18, lineHeight: 27, fontWeight: "700",
            color: colors.foreground, textAlign: "center",
          }}>
            We couldn't load Becoming+.
          </Text>
          <Pressable
            onPress={onRetry}
            accessibilityRole="button"
            accessibilityLabel="Try again"
            style={{
              marginTop: 22, paddingVertical: 14, paddingHorizontal: 30,
              borderRadius: 16, backgroundColor: colors.primary,
            }}
          >
            <Text style={{ fontSize: 13, fontWeight: "800", color: "#111820", letterSpacing: 1.1 }}>
              TRY AGAIN
            </Text>
          </Pressable>
        </>
      ) : (
        <>
          <ActivityIndicator color={colors.primary} />
          <Text style={{ fontSize: 15, color: colors.mutedForeground, marginTop: 16 }}>Loading today…</Text>
        </>
      )}
    </View>
  );
}

// ── Startup routing ─────────────────────────────────────────────────────────
//
// Becoming+ opens on the TODAY TAB and stops there.
//
// It used to push `/today` — the daily flow — on every launch, which is what
// produced the reported blank screen: a pushed route (hence the back arrow)
// showing a step that had nothing to render. That was the Becoming+ descendant
// of the Us+ "open the check-in on launch" behaviour, and it is gone rather
// than conditioned.
//
// The rule is now simply: authenticated and onboarded → the tabs, which default
// to Today. The user decides when to enter their Foundation; Today shows the
// RECEIVE card until they do. The ONLY intentional jump into RECEIVE is the
// final onboarding button, which is first-run behaviour and not a launch rule.

/**
 * The first open of a new day opens today's Foundation.
 *
 * Becoming+ is one decision a day, and everything the app shows is built from
 * it — so on a day with no finished Foundation, the app opens the flow over
 * Carry rather than showing Carry with nothing to carry. Once the day is set
 * up, every later open lands on Carry and this does nothing.
 *
 * ── The reset is the local calendar day ──────────────────────────────────────
 *
 * Not a timer. `useToday` hydrates through `lib/todayFlow`, which returns a
 * FRESH record the moment the stored one's date is not today's local date key.
 * Yesterday's identity cannot count as today's because yesterday's record is
 * not today's record — so the first open after midnight finds an unfinished
 * day and opens the flow at BECOME.
 *
 * ── A half-finished day is not a finished one ────────────────────────────────
 *
 * `/today` with NO step parameter, so `resumeAt` decides where inside the flow
 * the user lands. Quitting midway and reopening returns them to the step they
 * reached — never back to choosing an identity they already chose, and never
 * past one they never answered.
 *
 * The rule itself lives in lib/startupRouting, where it can be read and tested
 * without mounting anything. This component only decides WHEN to ask: once, on
 * the first render after today's record has loaded.
 */
function DailyFlowLauncher() {
  const router   = useRouter();
  const pathname = usePathname();
  const { today, loading } = useToday();
  // The project's own local-calendar-day key. It re-renders this component at
  // local midnight, which is what lets a resident app notice the new day.
  const dateKey  = useLocalDateKey();
  // ── The day this launch decision was made FOR ────────────────────────────
  //
  // This used to be a plain boolean: "asked and answered, for the life of this
  // session." That is wrong, because a SESSION CAN OUTLIVE A CALENDAR DAY.
  // Phones keep apps resident for days, so after the first morning the flag
  // stayed true for every following day and the Foundation never opened again
  // — yesterday's answer simply stood. Force-quitting hid the bug, which is
  // why it looked intermittent.
  //
  // Keyed by the local date instead, the decision is made once PER DAY.
  const decidedFor = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (loading) return;
    const { destination } = dailyLaunchDestination({
      dayLoaded:     true,
      setUpToday:    !!today.livedAt,
      alreadyRouted: decidedFor.current === dateKey,
      launchClaimed: launchClaimed(),
      // Onboarding hands off straight into the flow. Pushing a second copy of
      // it on top of the first would leave a screen behind the one they finish.
      onFlow:        pathname.startsWith("/today"),
    });
    // Asked and answered for THIS day, whatever the answer was. Tomorrow's
    // date key is a different value, so tomorrow gets its own decision.
    decidedFor.current = dateKey;
    // A push, so Carry stays mounted underneath and the Foundation is a sheet
    // the user can dismiss straight back to it.
    if (destination === "foundation") router.push("/today" as never);
    // Carry is holding the painted background until this lands, so that it
    // never draws "Nothing to carry yet." in the frames before the Foundation
    // arrives. Released here, and only here — after the push is issued.
    resolveStartup();
    // `dateKey` is a dependency on purpose: crossing local midnight with the
    // app open must re-run this, not be remembered from yesterday.
  }, [loading, today.livedAt, dateKey]);   // eslint-disable-line react-hooks/exhaustive-deps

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
  const { width, height } = useWindowDimensions();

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

  // The artwork is square and already carries its own internal padding, so it's
  // sized against the SHORTER screen dimension. That keeps generous whitespace
  // on every device — including landscape and small phones — and guarantees the
  // wordmark, the blue +, and the tagline are never cropped.
  const side = Math.min(width, height) * 0.62;

  return (
    <View style={{ flex: 1, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" }}>
      <Animated.Image
        source={require("../assets/becoming-splash.png")}
        style={{ width: side, height: side, opacity }}
        resizeMode="contain"
        accessibilityRole="image"
        accessibilityLabel="Becoming+"
      />
    </View>
  );
}

function AppShell() {
  const {
    onboardingComplete, isLoaded,
    user, accountId, updateUser,
    isDeletingAccount, firstJourneyComplete, firstJourneyStarted,
  } = useUser();
  const { colors } = useTheme();

  // The evening nudge to close the day, kept in step with the time the user
  // chose. Scheduling lives here because this is where the profile is, and it
  // only rewrites the notification when the time or the preference changes.
  useReflectionReminder({
    reflectionTime: user?.reflectionTime,
    enabled: user?.enablePushNotifications !== false && onboardingComplete,
  });

  const [splashDone, setSplashDone] = useState(false);
  const contentFade = useRef(new Animated.Value(0)).current;

  // ── The launch decision ──────────────────────────────────────────────────
  //
  // Computed BEFORE any early return, so the cross-fade effect below is an
  // unconditional hook. See the gate further down for the rule itself.
  // Today's record, for the splash gate below. The daily identity is part of
  // "has this launch finished loading", not something to discover afterwards.
  //
  // `localLoaded`, NOT `loading`: the local copy is the one startup needs, and
  // it arrives without the network. See the note on the splash gate.
  const { localLoaded: dayReady } = useToday();

  const { destination, reason } = startupDestination({
    isLoaded,
    onboardingComplete,
    profileOnboardingCompleted: user?.onboardingCompleted === true,
    hasFirstName: isUsableFirstName(user?.firstName ?? user?.name),
  });

  // ── Cross-fade between destinations ──────────────────────────────────────
  //
  // Onboarding and the tab shell are two different trees, so moving between
  // them is a swap rather than a navigation — without this it is a hard cut.
  // Fading the CONTENT (opacity only, native driver) over a background that is
  // already painted means the ground never changes: the dark stays put and the
  // new screen resolves onto it.
  //
  // This is why the wrapper below carries an explicit backgroundColor. An
  // Animated.View at opacity < 1 is translucent, so an unpainted one would show
  // whatever is behind it mid-fade — which is exactly how a white frame gets in.
  useEffect(() => {
    if (!splashDone) return;
    contentFade.setValue(0);
    Animated.timing(contentFade, {
      toValue: 1, duration: 200, useNativeDriver: true,
    }).start();
  }, [destination, splashDone]);

  // The splash waits for local state, and for today's LOCAL record.
  //
  // The day is not extra state to fetch once the app is up: the whole first
  // screen depends on whether an identity has been chosen today, so drawing
  // anything before that is known means drawing something that may be wrong.
  // Waiting is the difference between
  //
  //   splash → Foundation                     (what this is)
  //   splash → empty Carry → Foundation       (the flash this fixes)
  //
  // ── Still nothing but local state ────────────────────────────────────────
  //
  // `localLoaded` is one AsyncStorage read and resolves on success, on empty
  // and on failure. It is deliberately NOT `loading`, which also waits on the
  // Firestore listener — gating the splash on that would let a bad connection
  // hold the launch, which is the one thing this gate must never do.
  const splashReady = isLoaded && dayReady;

  // Splash plays first and waits internally for `isLoaded` before fading out, so
  // there is no separate blank/white gate after it — the moment splash hands
  // off, real data is already loaded and Home fades in.
  if (!splashDone) {
    return <SplashScreen ready={splashReady} onDone={() => setSplashDone(true)} />;
  }

  // ── Account-deletion teardown gate ───────────────────────────────────────────
  // While a deletion is tearing down listeners and swapping the auth session,
  // hold a full-screen loader so neither Home (with null user) nor onboarding
  // (before the replacement anonymous session is ready) can render.
  if (isDeletingAccount) return <StartupScreen />;

  // ── Onboarding gate ──────────────────────────────────────────────────────
  //
  // The ONLY gate. Onboarded → the tabs (which default to Today); otherwise →
  // onboarding. The rule itself lives in lib/startupRouting so it can be tested
  // and printed by the Development Menu without mounting the app; calling it
  // here rather than restating it is what keeps the two from drifting.
  //
  // ── What used to be here ─────────────────────────────────────────────────
  //
  // A Firebase-session gate sat above this one: with no live session it
  // rendered the Us+ Sign In Options screen ("Welcome back", "Sign in to
  // continue to Before+") for anyone who had onboarded before. Once account
  // creation was removed from startup there usually WAS no session, so that
  // branch caught ordinary launches — and Reset Becoming+ hit it too, landing
  // "start over" on a login screen instead of onboarding.
  //
  // Becoming+ has no account and no sign-in, so the gate is gone rather than
  // conditioned, and the screen it routed to is gone with it. A launch is now
  // decided by local state alone and cannot depend on the network.
  //
  // Two onboarding flags are required, both as before:
  //   • onboardingComplete — the local/session flag.
  //   • user.onboardingCompleted — set only by the Becoming+ onboarding.
  // The second migrates users from the old build: someone who finished the Us+
  // wizard has the first but not the second, so they receive the Becoming+
  // onboarding exactly once.
  //
  // (`destination` is computed at the top of the component — see the hook there.)
  console.log("[AppShell] Routing →", destination, { accountId, reason });

  let mainContent: React.ReactNode;

  if (destination === "onboarding" || destination === "loading") {
    mainContent = <Onboarding />;
  } else if (destination === "name") {
    // ── The one-time first-name gate ────────────────────────────────────────
    //
    // Only reachable for someone who onboarded on a build that never asked.
    // Onboarding asks now, so a new user can never see this. It writes through
    // updateUser, which persists locally the same way every other profile edit
    // does, and the destination flips to "today" on the next render — there is
    // no flag to set and nothing to remember to clear.
    mainContent = (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <KeyboardAvoidingView
          style={{ flex: 1, justifyContent: "center", paddingHorizontal: 28 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <FirstNamePrompt
            initial={user?.firstName ?? user?.name}
            onSubmit={(n) => updateUser({ firstName: n, name: n })}
          />
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  } else {
    // ── First Journey: RETIRED (Becoming+) ────────────────────────────────
    //
    // The one-time "Welcome to Before+ / Your First Journey" overlay is no
    // longer part of the experience. It was couple-era Before+ ("Strong
    // relationships are not built in one big moment", "your first steps
    // together") and it put a Day 1 checklist — a required gratitude entry and
    // a full devotional — between onboarding and the actual product.
    //
    // Becoming+ opens straight into the loop and teaches itself:
    //   finish onboarding → Today → RECEIVE.
    //
    // Hard-disabled rather than deleted. `app/first-journey.tsx`, the
    // `firstJourneyComplete` / `firstJourneyStarted` flags, and every user's
    // stored value are all left exactly as they are, so this is one constant
    // away from being reversible and the old code can be swept safely later.
    const FIRST_JOURNEY_ENABLED = false;
    const showFirstJourney =
      FIRST_JOURNEY_ENABLED && !firstJourneyComplete && !firstJourneyStarted;

    // Stack at root means sub-screens pushed from tabs (memories, plans, calendar, etc.)
    // become real stack screens above the tabs — router.back() returns to the originating tab.
    //
    // `contentStyle` is the fix for the white flash between the closing
    // onboarding screen and the first Foundation step. A native-stack screen
    // gets its card background from the navigation theme, and Expo Router's
    // default theme is the LIGHT one — so every screen this navigator mounted
    // painted near-white for the frames before the screen itself drew, no
    // matter how dark the screen was. Setting it explicitly means the card is
    // the app background from the very first frame, and a mounting screen has
    // nothing to flash.
    mainContent = (
      <>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          {/* Today's Foundation is a SHEET over Carry.
              `transparentModal` is what lets the screen underneath show
              through as the user drags this one down — with an opaque card,
              a dismiss gesture would reveal the navigator's background rather
              than the Carry card they were on. The screen itself still paints
              its own opaque background, so at rest it looks exactly as it did.

              `slide_from_bottom` keeps the way it arrives matching the way it
              leaves. The gesture itself lives in app/today.tsx. */}
          <Stack.Screen
            name="today"
            options={{ presentation: "transparentModal", animation: "slide_from_bottom" }}
          />
        </Stack>
        <DailyFlowLauncher />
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

  // Painted, not transparent — see the cross-fade hook above. This is the ground
  // the whole app sits on during a swap between trees.
  return (
    <Animated.View style={{ flex: 1, backgroundColor: colors.background, opacity: contentFade }}>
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
    <SpeakLifeProvider>
    <WisdomProvider>
    <MyThreeProvider>
    <GrowthWheelProvider>
    <SingleSeasonProvider>
    <DatingToolkitProvider>
    <TodayProvider>
    <RecalibrateProvider>
    <JourneyProvider>
    <ConnectProvider>
    <InspirationProvider>
    <SelfChallengeProvider>
        <StatusBar style="auto" />
        <AppShell />
        <PushTokenRegistrar />
        <ProvidersUnmountSignal />
    </SelfChallengeProvider>
    </InspirationProvider>
    </ConnectProvider>
    </JourneyProvider>
    </RecalibrateProvider>
    </TodayProvider>
    </DatingToolkitProvider>
    </SingleSeasonProvider>
    </GrowthWheelProvider>
    </MyThreeProvider>
    </WisdomProvider>
    </SpeakLifeProvider>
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
  // Theme-aware for the same reason as StartupScreen: a hardcoded white here
  // was a full-screen white frame in dark mode.
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background, alignItems: "center", justifyContent: "center" }}>
      <ActivityIndicator color={colors.primary} size="large" />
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

/**
 * The ground the entire app is painted on.
 *
 * The outermost view that knows the theme, and the backstop for every one of
 * the transitions above: whenever a layer is mid-fade (translucent), or a
 * navigator is between screens, or a tree is being swapped for another, THIS is
 * what shows through. Unpainted, that gap is the window's own background —
 * white — which is the white frame this whole fix is about.
 *
 * Its ancestors (GestureHandlerRootView, SafeAreaProvider) are deliberately
 * left alone: they sit ABOVE ThemeProvider and so cannot know the user's theme,
 * and they are never visible because this view is committed in the same render
 * pass and fills them completely.
 */
function ThemedRoot({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  return <View style={{ flex: 1, backgroundColor: colors.background }}>{children}</View>;
}

/** Held while the typefaces load. Inside ThemedRoot, so it paints dark too. */
function FontGate() {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
      <ActivityIndicator color={colors.primary} size="large" />
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  // The font gate is INSIDE the providers rather than returning early above
  // them. It used to short-circuit the whole tree, which meant the very first
  // thing a launch drew was a hardcoded near-white screen that no theme could
  // reach. Rendering it as a child of ThemedRoot instead puts every loading
  // state on the same painted ground — and mounting the providers a little
  // earlier only starts the local state load sooner.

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
                <ThemedRoot>
                  {fontsLoaded ? <DeletionGate /> : <FontGate />}
                </ThemedRoot>
              </DevToolsProvider>
            </UserProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
