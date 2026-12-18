import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, Animated, Easing,
  KeyboardAvoidingView, Platform, useWindowDimensions, Alert, ActivityIndicator, Image,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { haptic } from "../lib/haptics";
import { getInstallationId, adoptInstallationId } from "../lib/installationId";
import {
  DEFAULT_REFLECTION_TIME, formatReflectionTime, reflectionTimeOrDefault, toReflectionTime,
} from "../lib/reflectionTime";
import DateTimePicker from "@react-native-community/datetimepicker";
import { FoundationStaircase } from "../components/FoundationStaircase";
import { OrdinaryDaysAssembly } from "../components/OrdinaryDaysAssembly";
import {
  ONBOARDING_STEPS, onboardingStepsFor, NAME_COPY,
  cleanFirstName, type OnboardingStepId,
  EXAMPLE_IDENTITIES, type DemoIdentity,
  REFLECT_PREVIEW,
  areasForFocus, faithPreferenceFor,
  REFLECTION_TIME_COPY,
  INTRO_COPY, CHOOSE_COPY, REMINDERS_COPY, KEEP_BECOMING_COPY, ACCOUNT_COPY,
  STAGE_GUIDES, SLIDE_STAGES, type TutorialStageId, type SlideStageKey,
} from "../constants/onboardingFlow";
import { IdentityList } from "../components/IdentityList";
import { FoundationFeed } from "../components/FoundationFeed";
import { TUTORIAL_IDENTITY, tutorialFoundation } from "../lib/tutorialState";
import { TutorialGuide } from "../components/TutorialGuide";

// ─────────────────────────────────────────────────────────────────────────────
// Becoming+ onboarding.
//
// Twelve pages in ONE pager — not twelve routes. `idx` is the only navigation
// state; the swipe, the back arrow, the buttons and the progress bar all read
// and write it, so nothing can disagree and nothing unmounts between screens
// (which is what lets the personalize selections survive going backward).
//
// It is not a feature tour. It argues one thing — your days are shaping who you
// become — then teaches the loop by example, one stage per page. Copy lives in
// constants/onboardingFlow so the whole argument can be read in one place.
//
// The last button does not go Home. It goes straight into RECEIVE, because the
// first thing a new user should do is the thing the app is for.
// ─────────────────────────────────────────────────────────────────────────────

const TURN_FRACTION = 0.26;
const FLICK_VELOCITY = 520;
const SPRING = {
  useNativeDriver: true,
  damping: 26, stiffness: 250, mass: 0.9,
  overshootClamping: true,
  restDisplacementThreshold: 0.4, restSpeedThreshold: 0.4,
};

/**
 * Where a step sits in the flow.
 *
 * The pages used to carry hard-coded indices — `goTo(4)`, `idx === 7` — so
 * inserting a step silently pointed every button after it at the wrong page.
 * Looking the position up by id makes ONBOARDING_STEPS the single source of
 * order, and a step can be added or moved without touching one CTA.
 */
import { FirstNamePrompt } from "../components/FirstNamePrompt";

/**
 * Where a step sits IN THIS RUN.
 *
 * A replay leaves two steps out (see REPLAY_SKIPPED), so positions are no
 * longer a property of the module — they belong to the run. -1 means "not in
 * this run", which is exactly what the `active=` checks want: a page that is
 * not being shown can never be the active one.
 */
const indexIn = (steps: OnboardingStepId[], id: OnboardingStepId) => steps.indexOf(id);

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, darkMode } = useTheme();
  const { user, finishOnboarding } = useUser();
  const S = useMemo(() => makeStyles(colors), [colors]);
  const { width: W } = useWindowDimensions();

  // ── Replay ────────────────────────────────────────────────────────────────
  //
  // Settings → "Replay how Becoming+ works" pushes this same screen with
  // ?replay=1. It is the SAME tutorial, on the same isolated state; what
  // changes is that it saves nothing and closes instead of finishing. There is
  // no second copy of the flow to keep in step with this one.
  const { replay } = useLocalSearchParams<{ replay?: string }>();
  const isReplay = replay === "1";

  const steps = useMemo(() => onboardingStepsFor(isReplay), [isReplay]);
  const total = steps.length;
  const at = (id: OnboardingStepId) => indexIn(steps, id);

  const [idx, setIdx] = useState(0);
  // Whatever this user already answered, back when onboarding asked "What are
  // you trying to become better at?". That screen is gone — the daily "Who do
  // you need to be today?" asks it better, and per day — but the ANSWER is
  // still written back below, so re-running onboarding cannot wipe it. New
  // users simply have none, which every consumer already handles: growthAreas
  // becomes [] (today.tsx returns a null focus area) and faithPreferenceFor([])
  // is "sometimes", the documented default that keeps faith content on.
  const focus = user?.becomingFocus ?? [];
  const [reflectTime, setReflectTime] = useState(user?.reflectionTime ?? DEFAULT_REFLECTION_TIME);
  const [finishing, setFinishing] = useState(false);
  /** Held across the write, so a second tap cannot start a second one. */
  const inFlight = useRef(false);

  // ── The guided explanations ───────────────────────────────────────────────
  //
  // One overlay at a time, and each stage explained ONCE per run of the
  // tutorial. `seen` is ordinary state on this screen: it survives the app
  // going to the background and coming back, and it is gone when the screen
  // unmounts — which is what makes a replay from Settings show all of them
  // again without a flag to reset.
  //
  // Going backwards cannot stack overlays or re-open one, because there is a
  // single `guide` and a stage is only ever shown while it is unseen.
  const [seen, setSeen] = useState<TutorialStageId[]>([]);
  const [guide, setGuide] = useState<TutorialStageId | null>(null);
  /** Which slide of the real feed is showing, so its stage can be explained. */
  const [feedSlide, setFeedSlide] = useState<SlideStageKey>("scripture");
  // The answer to "What should we call you?". Held here, like every other
  // onboarding answer, and written once by finishOnboarding below. Seeded from
  // the profile so re-running onboarding does not blank a name already stored.
  const [firstName, setFirstName] = useState(user?.firstName?.trim() ?? "");

  /**
   * The tutorial's identity, and the Foundation built around it.
   *
   * LOCAL ONLY. It is never saved, never written to today's Foundation and has
   * nothing to do with the growth areas the user picks later — see
   * lib/tutorialState, which reaches no writer and so cannot start a day. The
   * word resets to the sample on every mount, which is what keeps a replay of
   * the tutorial from leaving Patient sitting in a real selector.
   */
  const [demoIdentity, setDemoIdentity] = useState<DemoIdentity>(TUTORIAL_IDENTITY);
  const demo = useMemo(() => tutorialFoundation(demoIdentity), [demoIdentity]);

  /**
   * Handed to the wheel so the horizontal pager's pan is declared SIMULTANEOUS
   * with its scroll rather than competing with it — the same arrangement
   * app/today.tsx uses for the same component, and without it the wheel lags at
   * the start of every drag.
   */
  const wheelScroll = useRef<React.ComponentType<{}>>(undefined as never);

  const x = useRef(new Animated.Value(0)).current;
  const dragFrom = useRef(0);
  const restingX = (i: number) => -i * W;

  const goTo = (i: number) => {
    const target = Math.max(0, Math.min(i, total - 1));
    if (target !== idx) haptic("light");
    setIdx(target);
    Animated.spring(x, { ...SPRING, toValue: restingX(target) }).start();
  };

  /**
   * Move on from `id` — to it if this run shows it, otherwise to the next step
   * it does show.
   *
   * CTAs name the step they hand on to, which is what keeps the flow readable
   * and lets a test assert the order. A replay skips two of those steps, and
   * without this the CTA before a skipped one would navigate to -1. Deliberately
   * NOT memoised: it calls `goTo`, and a cached copy would keep calling an
   * older one.
   */
  const to = (id: OnboardingStepId) => {
    const from = ONBOARDING_STEPS.indexOf(id);
    for (let n = from; n < ONBOARDING_STEPS.length; n++) {
      const i = steps.indexOf(ONBOARDING_STEPS[n]);
      if (i >= 0) { goTo(i); return; }
    }
    goTo(total - 1);
  };

  /**
   * The stage this position belongs to, or null where there is nothing to
   * explain (the welcome, the name, the calendar).
   *
   * RECEIVE and LIVE are slides rather than steps, so on the Foundation step
   * the stage comes from the slide on screen.
   *
   * Every step except the Foundation feed returns null. Identity selection,
   * CARRY, Reminders, Reflect and Keep Becoming all say what they are — a
   * labelled panel, a titled screen with its own explanation — so a popup in
   * front of them repeated the page rather than adding to it. They open
   * straight into the content, with no dim and nothing to dismiss.
   */
  const stageAt = (position: number, slide: typeof feedSlide): TutorialStageId | null => {
    if (position === at("foundation")) return SLIDE_STAGES[slide];
    return null;
  };

  // Opens the explanation for wherever the user now is, if they have not had
  // it yet. Runs on arrival — including the feed's first slide, which the feed
  // reports on mount — so the guide is always BEFORE the demonstration.
  useEffect(() => {
    const stage = stageAt(idx, feedSlide);
    if (!stage || seen.includes(stage)) return;
    setGuide(stage);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, feedSlide, seen]);

  const dismissGuide = () => {
    setSeen(prev => (guide && !prev.includes(guide) ? [...prev, guide] : prev));
    setGuide(null);
  };

  const pan = Gesture.Pan()
    // Nothing moves while an explanation is open. A first-time user who swipes
    // past the explanation has been taught nothing — and the swipe is the very
    // gesture the next screen is about to teach them.
    .enabled(!guide)
    .activeOffsetX([-20, 20])
    .failOffsetY([-14, 14])
    .simultaneousWithExternalGesture(wheelScroll)
    .onBegin(() => { dragFrom.current = restingX(idx); })
    .onUpdate(e => {
      const raw = dragFrom.current + e.translationX;
      x.setValue(Math.max(restingX(total - 1), Math.min(raw, 0)));
    })
    .onEnd(e => {
      const far   = Math.abs(e.translationX) > W * TURN_FRACTION;
      const flick = Math.abs(e.velocityX) > FLICK_VELOCITY;
      goTo(far || flick ? (e.translationX < 0 ? idx + 1 : idx - 1) : idx);
    });

  /**
   * Finish, then go straight to RECEIVE.
   *
   * `finishOnboarding` is the existing writer — it sets both completion flags
   * and persists the answers, so returning users are never shown this again.
   * Nothing about that contract changed; the answers it carries did.
   */
  /**
   * The last button.
   *
   * A replay has nothing to save — the profile already records that onboarding
   * was completed, and re-running `finishOnboarding` would rewrite a
   * completion timestamp for a day the user merely re-read the explanation. So
   * it closes, and returns to wherever it was opened from.
   */
  const close = () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setDemoIdentity(TUTORIAL_IDENTITY);
    haptic("light");
    if (router.canGoBack()) router.back();
    else router.replace("/settings" as never);
  };

  /**
   * Finish onboarding, then go wherever the chosen account option leads.
   *
   * The write happens FIRST, always, and that ordering is forced rather than
   * stylistic: while onboarding is on screen, AppShell renders it directly and
   * there is no <Stack> mounted, so /create-account and /sign-in are not
   * reachable yet. Completing onboarding is what swaps in the navigator that
   * can reach them — and it is also what guarantees that backing out of
   * account creation lands in the app rather than at the start of onboarding
   * again.
   */
  const finish = async (destination = "/today?step=become") => {
    // ── The guard is a ref, not the `finishing` state ──────────────────────
    //
    // State is not readable until React re-renders, so three fast taps all see
    // `finishing === false` and all three run — which is three profile writes
    // and three navigations. A ref is set on the same tick, so the second tap
    // returns immediately. `finishing` stays, because it is what draws the
    // spinner; it is no longer what decides.
    if (inFlight.current) return;
    inFlight.current = true;
    setFinishing(true);
    try {
      // A local id, generated on the device. No account, no sign-in, no network
      // probe — the call this replaced could throw when Firestore was
      // unreachable, which is what crashed a first launch.
      //
      // An existing id always wins, and is adopted so the local store agrees
      // with it: switching identifiers must never orphan someone's history.
      let id = user?.accountId;
      if (id) await adoptInstallationId(id);
      else id = await getInstallationId();
      // The name the user just typed wins. `name` is kept in sync with
      // firstName because ~30 existing call sites still read user.name.
      const first = cleanFirstName(firstName) || cleanFirstName(user?.firstName) ||
                    cleanFirstName(user?.name);
      const name = first;
      const res = await finishOnboarding({
        ...(user ?? {}),
        name,
        firstName: first,
        accountId: id,
        focusAreas: [],
        appearanceTheme: "beforeplus",
        appearanceMode: "light",
        enableDailyCheckIn: true,
        enablePushNotifications: true,
        profilePicture: user?.profilePicture,
        // Becoming+ never asks about a relationship, but a lot of legacy content
        // selection still reads this. "solo" is the accurate answer for a
        // single-person app, and it is what an existing value would already be.
        relationshipType: user?.relationshipType ?? "solo",

        // ── The answers this onboarding actually asks for ──────────────────
        becomingFocus: focus,
        // Skipping keeps the sensible default rather than turning it off — the
        // card is the second half of the loop, not an opt-in extra.
        reflectionTime: reflectTime,
        // What content steers by. Three focus options have no area of their
        // own and point at the nearest — see constants/onboardingFlow.
        growthAreas: areasForFocus(focus),
        priorities: areasForFocus(focus),
        // Scripture leads the loop for everyone; choosing Faith promotes it.
        faithPreference: faithPreferenceFor(focus),
        onboardingCompleted: true,
        onboardingCompletedAt: new Date().toISOString(),
      });

      if (!res.ok) {
        // Releasing the guard is the point of doing it here rather than in
        // `finally`: the write failed, so the user must be able to try again.
        inFlight.current = false;
        Alert.alert(
          "Almost there",
          res.error ?? "We couldn't save your answers. Please check your connection and try again.",
        );
        return;
      }
      haptic("success");
      // Drop the tutorial's sample before leaving. The screen unmounts on a
      // first run so this is belt and braces there — but a REPLAY returns to
      // where it was launched from with this screen still mounted, and Patient
      // must not be sitting in it the next time it opens.
      setDemoIdentity(TUTORIAL_IDENTITY);
      // Straight into the first Foundation, not Home — and into BECOME, which
      // is where the real flow now starts.
      router.replace(destination as never);
    } finally {
      setFinishing(false);
    }
  };

  const last = total - 1;

  return (
    <View style={[S.root, { paddingTop: insets.top }]}>
      {/* ── Progress ─────────────────────────────────────────────────────────
          A filling hairline rather than "3 of 12" — it shows movement without
          telling the user how much is left. */}
      <View style={S.topBar}>
        <View style={S.backSlot}>
          {idx > 0 && (
            <Pressable onPress={() => goTo(idx - 1)} hitSlop={14}
              accessibilityRole="button" accessibilityLabel="Back">
              <Ionicons name="chevron-back" size={24} color={colors.foreground} />
            </Pressable>
          )}
        </View>
        <View style={S.track}>
          <View style={[S.trackFill, {
            width: `${((idx + 1) / total) * 100}%`,
            backgroundColor: colors.primary,
          }]} />
        </View>
        {/* A replay is something the user chose to open, so it must be
            something they can close — from any step, not only the last one.
            The slot is already in the layout for symmetry; on a first run it
            stays empty, because there is nowhere to go back to. */}
        <View style={S.backSlot}>
          {isReplay && (
            <Pressable onPress={close} hitSlop={14}
              accessibilityRole="button" accessibilityLabel="Close">
              <Ionicons name="close" size={24} color={colors.foreground} />
            </Pressable>
          )}
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={insets.top + 40}
      >
        <GestureDetector gesture={pan}>
          <Animated.View style={[S.row, {
            width: W * total, transform: [{ translateX: x }],
          }]}>
            {/* ── 1 · Welcome ──────────────────────────────────────────── */}
            <Page width={W} bottom={insets.bottom} active={idx === at("welcome")} S={S}>
              {/* The official wordmark, cropped to BECOMING+ only — the asset
                  ships with the retired "BECOME YOUR IDEAL SELF" line beneath
                  it, and that is not the brand line any more. Two variants so
                  the lettering is legible either way; `resizeMode="contain"`
                  with only a width set means it can never be distorted. */}
              <Image
                source={darkMode
                  ? require("../assets/becoming-wordmark-light.png")
                  : require("../assets/becoming-wordmark-dark.png")}
                style={S.wordmark}
                resizeMode="contain"
                accessibilityRole="image"
                accessibilityLabel="Becoming+"
              />
              <Text style={S.hero}>You are becoming someone.</Text>
              <Text style={S.lead}>Your days are shaping you.</Text>
              <CTA label="BEGIN" onPress={() => to("name")} S={S} />
            </Page>

            {/* ── 2 · What should we call you? ─────────────────────────── */}
            {/* The only thing onboarding asks the user to TYPE. Held in local
                state like every other answer here and written once at the end
                by finishOnboarding — the flow has no per-step saves. The field,
                the copy and the "must enter something" rule live in
                components/FirstNamePrompt, which the one-time gate for existing
                users renders too, so the two cannot drift. */}
            {at("name") >= 0 && (
            <Page width={W} bottom={insets.bottom} active={idx === at("name")} S={S}>
              <FirstNamePrompt
                initial={firstName || user?.firstName}
                autoFocus={idx === at("name")}
                onSubmit={(n) => { setFirstName(n); to("idea"); }}
              />
            </Page>
            )}

            {/* ── 2 · The idea ─────────────────────────────────────────── */}
            <Page width={W} bottom={insets.bottom} active={idx === at("idea")} S={S}>
              {/* Eleven ordinary pieces settling into one "+". Same argument as
                  the copy below it: no single piece is the one that mattered. */}
              <View style={S.assembly}>
                <OrdinaryDaysAssembly active={idx === at("idea")} colors={colors} />
              </View>

              <Text style={S.title}>Most change doesn't happen all at once.</Text>
              <Text style={S.lead}>It happens in ordinary days.</Text>
              <View style={S.stack}>
                {["What you believe.", "What you choose.",
                  "How you respond.", "What you repeatedly do."].map(t => (
                  <Text key={t} style={S.stackLine}>{t}</Text>
                ))}
              </View>
              {/* Screen 1 already says "Your days are shaping you." — repeating
                  it here spent the page's last line on something the user just
                  read. This closes on the point the list above it is making. */}
              <Text style={S.closing}>Change isn't usually one decision. It's what you practice.</Text>
              <CTA label="CONTINUE" onPress={() => to("system")} S={S} />
            </Page>

            {/* ── 3 · The system ───────────────────────────────────────── */}
            <Page width={W} bottom={insets.bottom} active={idx === at("system")} S={S}>
              {/* Fills the space above the headline. Each step lights bottom to
                  top in four stages — BECOME, RECEIVE, CARRY, LIVE — so the
                  graphic says the same thing the list below it says. */}
              <View style={S.staircase}>
                <FoundationStaircase active={idx === at("system")} colors={colors} />
              </View>

              <Text style={S.title}>{INTRO_COPY.title}</Text>
              <Text style={S.heroStrong}>{INTRO_COPY.highlight}</Text>
              <Text style={S.lead}>{INTRO_COPY.description}</Text>
              <CTA label={INTRO_COPY.cta} onPress={() => to("become")} S={S} />
            </Page>

            {/* ── 4 · BECOME — the real selector, on isolated state ────── */}
            <Page width={W} bottom={insets.bottom} active={idx === at("become")} S={S}>
              <Text style={S.step}>01 — BECOME</Text>
              <Text style={S.title}>{CHOOSE_COPY.title}</Text>
              <Text style={S.lead}>{CHOOSE_COPY.lead}</Text>
              <Text style={S.leadStrong}>{CHOOSE_COPY.leadStrong}</Text>

              {/* THE REAL WHEEL — components/IdentityList, the same component
                  app/today.tsx mounts, with the same props. It is fully
                  controlled and reads no context, so pointing it at tutorial
                  state is the whole of what makes this sample data: nothing it
                  reports goes anywhere but `setDemoIdentity`.

                  Six words rather than the full library, because the tutorial
                  teaches the choice rather than offering it — and every one has
                  a real Foundation behind it, which a test holds. */}
              <View style={S.wheel}>
                <IdentityList
                  options={EXAMPLE_IDENTITIES}
                  value={demoIdentity}
                  onChange={w => setDemoIdentity(w as DemoIdentity)}
                  colors={colors}
                  scrollRef={wheelScroll as never}
                />
              </View>

              {/* The explanation of this step lives in STAGE_GUIDES.choose and
                  is shown as the overlay immediately before this screen. It is
                  deliberately not repeated on the page: restating the sentence
                  the user has just dismissed reads as a bug. */}
              <CTA label={CHOOSE_COPY.cta} onPress={() => to("foundation")} S={S} />
            </Page>

            {/* ── 5 · RECEIVE, CARRY and LIVE — the real feed ───────────
                One page, because in the app they are one screen: a vertical
                pager the reader swipes up through. The previous onboarding drew
                them as three separate horizontal cards, which taught a flow the
                user would then not find.

                Rendered full-bleed rather than inside `Page`: this component
                lays out its own header, dots, pages and bottom bar against the
                screen, and Page's padding and centring would fight all four.
                It is handed the whole bundle, so the devotional, the tip and the
                action on screen are one lesson about one verse.

                `notes` is the only onboarding-specific thing about it, and it
                is data rather than a mode — see components/FoundationFeed. */}
            <View style={{ width: W }}>
              <FoundationFeed
                identity={demo.identity}
                onIdentityTap={() => to("become")}
                scripture={demo.scripture}
                bundle={demo.bundle}
                speakLife={demo.speakLife}
                tip={demo.bundle?.tip ?? ""}
                practice={demo.bundle?.action ?? ""}
                onPractice={() => to("reminders")}
                ctaLabel="THAT'S TODAY'S FOUNDATION"
                onSlideChange={key => { if (key !== "reflect") setFeedSlide(key); }}
                guidedCue
                scrollEnabled={!guide}
                colors={colors}
                topInset={0}
                bottomInset={insets.bottom}
              />
            </View>

            {/* ── 6 · Reminders — described, never scheduled ────────────
                Nothing here asks for permission and nothing here schedules: the
                real request happens when the user chooses "Remind me today"
                after their FIRST real Foundation. This page imports no
                notification code at all, which is why it cannot drift into
                doing so. */}
            <Page width={W} bottom={insets.bottom} active={idx === at("reminders")} S={S}>
              <Text style={S.title}>{REMINDERS_COPY.title}</Text>

              {/* Drawn as the notification it would be, rather than described.
                  The one surface in the flow with a border, because it is
                  standing in for something that arrives from outside the app. */}
              <View style={S.notification}>
                <View style={S.notificationHead}>
                  <View style={[S.notificationIcon, { backgroundColor: colors.primary }]} />
                  <Text style={S.notificationApp}>{REMINDERS_COPY.preview.title}</Text>
                </View>
                <Text style={S.notificationBody}>{REMINDERS_COPY.preview.body}</Text>
              </View>

              <Text style={S.note}>{REMINDERS_COPY.note}</Text>
              <CTA label={REMINDERS_COPY.cta} onPress={() => to("reflect")} S={S} />
            </Page>

            {/* ── 8 · Reflect ──────────────────────────────────────────── */}
            <Page width={W} bottom={insets.bottom} active={idx === at("reflect")} S={S}>
              <Text style={S.step}>AT THE END OF THE DAY</Text>
              <Text style={S.title}>Come back tonight.</Text>
              <Text style={S.lead}>
                At the end of the day, reflect on how you lived out your identity
                and what you want to carry into tomorrow.
              </Text>
              <View style={S.stack}>
                {REFLECT_PREVIEW.map(q => (
                  <View key={q} style={S.question}>
                    <Text style={S.questionText}>{q}</Text>
                  </View>
                ))}
              </View>
              <Text style={S.closing}>No perfect days required.</Text>
              <Text style={S.closingStrong}>Just honest ones.</Text>
              <CTA label="NEXT" onPress={() => to("calendar")} S={S} />
            </Page>

            {/* ── 9 · The calendar ─────────────────────────────────────── */}
            <Page width={W} bottom={insets.bottom} active={idx === at("calendar")} S={S}>
              <Text style={S.title}>Watch the days add up.</Text>
              <Text style={S.lead}>
                Every completed Foundation becomes part of your Becoming+ history.
              </Text>
              <MiniCalendar colors={colors} S={S} />
              <View style={S.horizons}>
                {["30 days.", "90 days.", "365 days."].map(t => (
                  <Text key={t} style={S.horizon}>{t}</Text>
                ))}
              </View>
              <Text style={S.closing}>Not a streak for the sake of a streak.</Text>
              <Text style={S.closingStrong}>A record of who you've been becoming.</Text>
              <CTA label="NEXT" onPress={() => to("reflectionTime")} S={S} />
            </Page>

            {/* ── 10 · Reflection time ─────────────────────────────────── */}
            {at("reflectionTime") >= 0 && (
            <Page width={W} bottom={insets.bottom} active={idx === at("reflectionTime")} S={S}>
              <Text style={S.title}>{REFLECTION_TIME_COPY.title}</Text>
              <Text style={S.lead}>{REFLECTION_TIME_COPY.lead}</Text>

              <View style={S.timeWrap}>
                <Text style={S.timeValue}>{formatReflectionTime(reflectTime)}</Text>
                <DateTimePicker
                  value={(() => {
                    const { hour, minute } = reflectionTimeOrDefault(reflectTime);
                    const d = new Date(); d.setHours(hour, minute, 0, 0); return d;
                  })()}
                  mode="time"
                  display={Platform.OS === "ios" ? "spinner" : "default"}
                  onChange={(_e, date) => {
                    if (date) setReflectTime(toReflectionTime(date.getHours(), date.getMinutes()));
                  }}
                  themeVariant={darkMode ? "dark" : "light"}
                  style={{ alignSelf: "stretch" }}
                />
              </View>

              <Text style={S.lead}>{REFLECTION_TIME_COPY.note}</Text>
              <CTA label={REFLECTION_TIME_COPY.cta} onPress={() => to("ready")} S={S} />
              <Pressable onPress={() => to("ready")} style={S.skip}
                accessibilityRole="button" accessibilityLabel={REFLECTION_TIME_COPY.skip}>
                <Text style={S.skipText}>{REFLECTION_TIME_COPY.skip}</Text>
              </Pressable>
            </Page>
            )}

            {/* ── 12 · Ready ───────────────────────────────────────────── */}
            <Page width={W} bottom={insets.bottom} active={idx === at("ready")} S={S}>
              <BrandLogo active={idx === at("ready")} width={W * 0.6} dark={darkMode} style={S.finalLogo} />
              <Text style={S.title}>{KEEP_BECOMING_COPY.title}</Text>

              {/* The two corner buttons, shown rather than described — they are
                  the app's only navigation, and a user who has not met them
                  can open the flow and not know how to leave it. Drawn at the
                  real size, with the real icons; this is a picture of them, not
                  a navigation bar, and none of it is tappable. */}
              <View style={S.corners}>
                {KEEP_BECOMING_COPY.buttons.map(b => (
                  <View key={b.label} style={S.corner}>
                    <View style={S.cornerButton}>
                      {/* The REAL icons, at the real size — app/(tabs)/index
                          draws "grid-outline" and "flame" at 19. A picture of a
                          button that is not the button is worse than no
                          picture, because the user goes looking for it. */}
                      <Ionicons
                        name={b.icon === "flame" ? "flame" : "grid-outline"}
                        size={19}
                        color={b.icon === "flame" ? colors.primary : colors.foreground}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={S.cornerLabel}>{b.label}</Text>
                      <Text style={S.cornerLine}>{b.line}</Text>
                    </View>
                  </View>
                ))}
              </View>

              <Text style={S.closing}>{KEEP_BECOMING_COPY.closing}</Text>

              <View style={S.finalActions}>
                {finishing ? (
                  <View style={S.finishing}>
                    <ActivityIndicator color={colors.primary} />
                  </View>
                ) : (
                  <CTA
                    label={isReplay ? KEEP_BECOMING_COPY.replayCta : KEEP_BECOMING_COPY.cta}
                    onPress={isReplay ? close : () => to("account")}
                    S={S}
                  />
                )}
              </View>
            </Page>

            {/* ── 13 · Save your journey ────────────────────────────────
                The last screen before the first real identity, and the only
                one that asks for anything. All three routes call the same
                finish() — the account choice decides where it lands, never
                whether onboarding counted. */}
            {at("account") >= 0 && (
            <Page width={W} bottom={insets.bottom} active={idx === at("account")} S={S}>
              <Text style={S.title}>{ACCOUNT_COPY.title}</Text>
              <Text style={S.lead}>{ACCOUNT_COPY.description}</Text>

              <View style={S.accountActions}>
                {finishing ? (
                  <View style={S.finishing}>
                    <ActivityIndicator color={colors.primary} />
                  </View>
                ) : (
                  <>
                    <CTA
                      label={ACCOUNT_COPY.create}
                      onPress={() => finish("/create-account?next=today")}
                      S={S}
                    />

                    {/* Secondary, not lesser: an existing user needs this as
                        much as a new one needs the button above it. */}
                    <Pressable
                      onPress={() => finish("/sign-in?next=app")}
                      style={({ pressed }) => [S.accountSecondary, pressed && { opacity: 0.6 }]}
                      accessibilityRole="button"
                      accessibilityLabel={ACCOUNT_COPY.signIn}
                    >
                      <Text style={S.accountSecondaryText}>{ACCOUNT_COPY.signIn}</Text>
                    </Pressable>

                    {/* A real button, at full contrast and a real tap target.
                        The app works completely without an account, and small
                        grey print here would say otherwise. */}
                    <Pressable
                      onPress={() => finish()}
                      style={({ pressed }) => [S.accountGuest, pressed && { opacity: 0.6 }]}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel={ACCOUNT_COPY.guest}
                    >
                      <Text style={S.accountGuestText}>{ACCOUNT_COPY.guest}</Text>
                    </Pressable>
                    <Text style={S.accountNote}>{ACCOUNT_COPY.guestNote}</Text>
                  </>
                )}
              </View>
            </Page>
            )}
          </Animated.View>
        </GestureDetector>
      </KeyboardAvoidingView>

      {/* Last child of the root, so it covers the pager, the progress bar and
          the back button — and is a SIBLING of the GestureDetector rather than
          a descendant, so a touch on it can never reach the pan. */}
      {!!guide && (
        <TutorialGuide
          guide={STAGE_GUIDES[guide]}
          onDismiss={dismissGuide}
          colors={colors}
          topInset={insets.top}
          bottomInset={insets.bottom}
        />
      )}
    </View>
  );
}

/**
 * The full Becoming+ lockup on the closing screen.
 *
 * The SAME asset family the first screen uses, so branding stays consistent —
 * this variant simply keeps the tagline the opening crop removes. Width is a
 * share of the screen with `resizeMode="contain"`, so it scales across devices
 * and can never be stretched.
 *
 * Fades and lifts from 0.96 once, then rests. No glow, no card, no border.
 */
function BrandLogo({ active, width, dark, style }: {
  active: boolean; width: number; dark: boolean; style?: object;
}) {
  const enter = useRef(new Animated.Value(0)).current;
  const played = useRef(false);

  useEffect(() => {
    if (!active || played.current) return;
    played.current = true;
    Animated.timing(enter, {
      toValue: 1, duration: 620, delay: 120,
      easing: Easing.out(Easing.cubic), useNativeDriver: true,
    }).start();
  }, [active, enter]);

  return (
    <Animated.Image
      source={dark
        ? require("../assets/becoming-logo-light.png")
        : require("../assets/becoming-logo-dark.png")}
      resizeMode="contain"
      accessibilityRole="image"
      accessibilityLabel="Becoming+"
      style={[
        { width, height: width / 5.5, alignSelf: "center" },
        style,
        {
          opacity: enter,
          transform: [{ scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }],
        },
      ]}
    />
  );
}

/**
 * One page.
 *
 * Content rises gently into place the first time its page becomes active — a
 * short fade and lift, never on the way out, so moving backward feels like
 * returning to something rather than replaying it.
 */
function Page({ width, bottom, active, S, children }: {
  width: number; bottom: number; active: boolean;
  S: ReturnType<typeof makeStyles>; children: React.ReactNode;
}) {
  const enter = useRef(new Animated.Value(0)).current;
  const shown = useRef(false);

  React.useEffect(() => {
    if (!active || shown.current) return;
    shown.current = true;
    Animated.timing(enter, {
      toValue: 1, duration: 460, delay: 60,
      easing: Easing.out(Easing.cubic), useNativeDriver: true,
    }).start();
  }, [active, enter]);

  return (
    <ScrollView
      style={{ width }}
      contentContainerStyle={[S.page, { paddingBottom: bottom + 40 }]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <Animated.View style={{
        opacity: enter,
        transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
      }}>
        {children}
      </Animated.View>
    </ScrollView>
  );
}

/** A month at a glance, with some days already established. */
function MiniCalendar({ colors, S }: { colors: FullThemeColors; S: ReturnType<typeof makeStyles> }) {
  // Fixed pattern — an illustration, not the user's real history.
  const filled = new Set([2, 3, 4, 6, 9, 10, 11, 12, 15, 16, 18, 19, 20, 23, 24, 25, 26]);
  return (
    <View style={S.calendar} accessibilityLabel="An example month with many days completed">
      {Array.from({ length: 28 }, (_, i) => (
        <View key={i} style={[
          S.calendarDay,
          filled.has(i) && { backgroundColor: colors.primary },
        ]} />
      ))}
    </View>
  );
}

function CTA({ label, onPress, S }: {
  label: string; onPress: () => void; S: ReturnType<typeof makeStyles>;
}) {
  return (
    <Pressable onPress={onPress} style={S.cta}
      accessibilityRole="button" accessibilityLabel={label}>
      <Text style={S.ctaText}>{label}</Text>
    </Pressable>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: c.background },

  topBar:   { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, height: 44 },
  backSlot: { width: 32, height: 44, justifyContent: "center" },
  track:    { flex: 1, height: 2, borderRadius: 1, backgroundColor: c.border, overflow: "hidden" },
  trackFill: { height: 2, borderRadius: 1 },

  row:  { flex: 1, flexDirection: "row" },
  page: { paddingHorizontal: 28, paddingTop: 24, flexGrow: 1, justifyContent: "center" },

  // Height is derived from the asset's own 7.6:1 ratio, so the proportions are
  // the logo's rather than something chosen here.
  wordmark: { width: 232, height: 232 / 7.6, alignSelf: "center", marginBottom: 40 },
  step:  { fontSize: 10, fontWeight: "800", color: c.mutedForeground, letterSpacing: 1.6, marginBottom: 16 },

  hero: {
    fontSize: 36, lineHeight: 44, fontWeight: "800",
    color: c.foreground, letterSpacing: -1,
  },
  heroStrong: {
    fontSize: 36, lineHeight: 44, fontWeight: "800",
    color: c.primaryText, letterSpacing: -1,
  },
  title: {
    fontSize: 30, lineHeight: 39, fontWeight: "800",
    color: c.foreground, letterSpacing: -0.8,
  },
  lead: {
    fontSize: 17, lineHeight: 26, color: c.mutedForeground, marginTop: 18,
  },
  leadStrong: {
    fontSize: 17, lineHeight: 26, fontWeight: "700", color: c.foreground, marginTop: 4,
  },

  stack:     { marginTop: 28, gap: 10 },
  stackLine: { fontSize: 19, lineHeight: 28, fontWeight: "700", color: c.foreground, letterSpacing: -0.3 },

  closing:       { fontSize: 16, lineHeight: 25, color: c.mutedForeground, marginTop: 28 },
  closingStrong: { fontSize: 16, lineHeight: 25, fontWeight: "700", color: c.foreground, marginTop: 2 },

  /* The old onboarding drew its own light Scripture / truth / action cards and
     its own identity chips. All of it is gone: those screens now render the
     real components against the real background, which is the point of the
     redesign — a card drawn here could not stay in step with the app's. */

  /* The real wheel, given room. Its own height is intrinsic (WHEEL_HEIGHT);
     this only spaces it from the words above and below it. */
  wheel: { marginTop: 26, marginBottom: 8 },

  /* The onboarding-only explanation. Muted and one step down from `lead`, so
     it reads as a note ABOUT the screen rather than as part of it — and it is
     rendered only by this file, so no daily screen can show one. */
  note: { fontSize: 14.5, lineHeight: 22, color: c.mutedForeground, marginTop: 22 },

  /* A reminder, drawn as the notification it would be. The one bordered
     surface left in the flow, because it stands for something arriving from
     outside the app rather than being part of the page. */
  notification: {
    marginTop: 30, borderRadius: 18, borderWidth: 1, borderColor: c.border,
    backgroundColor: c.card, paddingHorizontal: 16, paddingVertical: 14,
  },
  notificationHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  notificationIcon: { width: 16, height: 16, borderRadius: 4 },
  notificationApp: {
    fontSize: 11.5, fontWeight: "800", color: c.mutedForeground, letterSpacing: 0.6,
  },
  notificationBody: { fontSize: 15.5, lineHeight: 23, color: c.foreground, marginTop: 9 },

  /* ── Save your journey ───────────────────────────────────────────────────
     Three actions in descending weight, but none of them in small print. The
     guest option is a full-width tap target at foreground contrast, because
     the app genuinely works without an account and a faint link would be
     quietly arguing the opposite. */
  accountActions: { marginTop: 34, gap: 12 },
  accountSecondary: {
    height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: c.border, backgroundColor: c.card,
  },
  accountSecondaryText: {
    fontSize: 13, fontWeight: "800", letterSpacing: 1.4, color: c.foreground,
  },
  accountGuest: {
    height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center",
    marginTop: 2,
  },
  accountGuestText: {
    fontSize: 16, fontWeight: "700", color: c.primaryText, letterSpacing: -0.2,
  },
  accountNote: {
    fontSize: 13.5, lineHeight: 20, color: c.mutedForeground, textAlign: "center",
    paddingHorizontal: 8,
  },

  /* Step 7's two corner buttons, shown at the size they really are. */
  corners:      { marginTop: 30, gap: 18 },
  corner:       { flexDirection: "row", alignItems: "center", gap: 14 },
  cornerButton: {
    width: 44, height: 44, borderRadius: 22, alignItems: "center",
    justifyContent: "center", borderWidth: 1, borderColor: c.border,
    backgroundColor: c.card,
  },
  cornerLabel:  { fontSize: 15.5, fontWeight: "800", color: c.foreground, letterSpacing: -0.2 },
  cornerLine:   { fontSize: 14, lineHeight: 20, color: c.mutedForeground, marginTop: 2 },

  question:     { paddingVertical: 4 },
  questionText: { fontSize: 18, lineHeight: 27, fontWeight: "700", color: c.foreground, letterSpacing: -0.3 },

  // Centred as ONE block: `alignSelf` centres the grid's own box within the
  // page, and `justifyContent` centres the squares inside it — without the
  // second, the rows would sit against the left edge of a centred box and the
  // graphic would read as off-centre. Every row holds the same seven squares,
  // so the block stays a true rectangle.
  calendar: {
    flexDirection: "row", flexWrap: "wrap", gap: 7,
    marginTop: 30, maxWidth: 250, alignSelf: "center", justifyContent: "center",
  },
  calendarDay: { width: 26, height: 26, borderRadius: 8, backgroundColor: c.border },

  // Centred under the grid, so the two read as one unit. Spacing between the
  // three labels is unchanged.
  horizons: { flexDirection: "row", gap: 14, marginTop: 26, alignSelf: "center" },
  horizon:  { fontSize: 15, fontWeight: "800", color: c.foreground },


  cta: {
    marginTop: 34, paddingVertical: 17, borderRadius: 18,
    backgroundColor: c.primary, alignItems: "center",
  },
  ctaText: { fontSize: 13.5, fontWeight: "800", color: c.onPrimary, letterSpacing: 1.2 },

  // Compact on purpose: the four stages and SHOW ME still have to fit.
  staircase: { alignSelf: "stretch", marginBottom: 30 },
  assembly:  { alignSelf: "stretch", marginBottom: 30 },
  // Breathing room above and below, without pushing the copy down the page.
  finalLogo: { marginBottom: 44 },

  timeWrap:  { marginTop: 26, alignItems: "center" },
  timeValue: {
    fontSize: 40, fontWeight: "800", color: c.foreground,
    letterSpacing: -1, marginBottom: 6,
  },
  skip:      { marginTop: 16, alignItems: "center", paddingVertical: 8 },
  skipText:  { fontSize: 12, fontWeight: "800", color: c.mutedForeground, letterSpacing: 1.2 },
  // Replaces the space the removed subtitle used to occupy, so the CTA keeps
  // its distance from the headline instead of closing up against it.
  finalActions: { marginTop: 26 },
  // Matches the CTA's own top margin, so the spinner sits exactly where the
  // button was rather than shifting the block while finishing.
  finishing: { marginTop: 34, alignItems: "center" },
});
