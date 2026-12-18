import React, { useMemo, useState, useEffect, useRef } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, TextInput,
  KeyboardAvoidingView, Platform, Animated, useWindowDimensions, ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useRouter, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

import { EveningReflection } from "../components/EveningReflection";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useUser, userDisplayName } from "../context/UserContext";
import { useToday } from "../context/TodayContext";
import { useRecalibrate } from "../context/RecalibrateContext";
import { useStreak } from "../context/StreakContext";

import { devNow } from "../lib/devClock";
import { useLocalDateKey } from "../lib/dailyCycle";
import { haptic } from "../lib/haptics";
import { scriptureForDisplay } from "../lib/proverbOfTheDay";
import { useFoundationToday } from "../lib/foundationScripture";
import { faithEnabled } from "../constants/onboardingContent";
// Devotional, tip and action are fetched as ONE bundle, keyed by the identity
// and the passage actually on screen. Rotating the verse rotates the whole
// lesson, and a tip from one lesson cannot appear beside a devotional from
// another — there is no key by which it could.
import { devotionalTakeaway } from "../constants/identityBundles";
import { resolveDailyContent } from "../lib/dailyContent";
import { needsReminderChoice, withReminderChoice, reminderChoiceReason } from "../lib/reminderChoice";
import { scheduleIdentityReminders, identityPermissionState } from "../lib/identityReminderService";
import CarryItWithYou from "../components/CarryItWithYou";
import {
  advance, withScripture, withAction, withLived, withCarryTruth, withIdentity,
  isActionDone, actionFitsIdentity, carryFitsIdentity,
  inMorningFlow, startReflection, toReflectionQuestions,
  backToReview, enterReflection, withEveningReflection, type EveningAnswers,
  stepIndex, STEP_ORDER, TOTAL_STEPS, resumeAt, type TodayStep,
  withFoundationSlide, resumeFoundationSlide,
  type TodayState,
} from "../lib/todayFlow";
import {
  TODAY_COPY, IDENTITY_WORDS, IDENTITY_MAX, becomeCta,
} from "../constants/todayContent";
import { IdentityList } from "../components/IdentityList";
import { IdentityLibrary } from "../components/IdentityLibrary";
import { FoundationFeed, foundationSlides } from "../components/FoundationFeed";
import { ShareCardImage, type ShareCardHandle } from "../components/ShareCardImage";
import { shareCardImage } from "../lib/shareImage";
import { statementCard } from "../lib/shareCard";
import { useSavedCarry } from "../lib/carrySaved";
import { FOUNDATION_FEED } from "../constants/foundationFeedFlag";
import { carryFeedFor, carryPieceId, carryShareText } from "../lib/carryFeed";
import { actionById } from "../lib/becomingActions";
import { migrateGrowthAreas, type BecomingAreaId } from "../constants/becomingAreas";
import { currentFocus } from "../lib/recalibration";

// ─────────────────────────────────────────────────────────────────────────────
// Today — the morning loop.
//
//   BECOME → RECEIVE → CARRY → LIVE → (the day) → REFLECT
//
// A guided flow, not a dashboard. ONE step and ONE primary action are visible at
// a time; nothing else on the screen competes with the CTA.
//
// Everything here reads from systems that already existed — the Proverbs of the
// Day engine, My 3, and the Becoming Action library. This screen sequences them;
// it owns no content of its own.
//
// ── After GO LIVE IT ─────────────────────────────────────────────────────────
//
// The flow ENDS. `onLive` saves, records the streak and leaves — the user is
// handed back to their day rather than to another screen to get through. The
// quiet state they can return to shows the identity, the Scripture it rests on,
// what they carried and what they said they would do.
//
// It ENDS on TODAY'S ACTION. Carry is not offered here at all — it is its own
// experience, reached from the four-square button on it. The two answer
// different questions: this page is what I am becoming and how I will practice
// it today; Carry is the short reminders I come back to while doing so.
//
// Nothing here congratulates, scores, or offers a different feature. The weekly
// Growth Wheel lives on Goals, where zooming out belongs; the daily flow stays
// on the one word the user chose this morning.
// ─────────────────────────────────────────────────────────────────────────────

function greetingForHour(h: number): string {
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

/** The one primary action for a step. Hoisted so it isn't remounted per keystroke. */
function PrimaryCTA({ label, onPress, disabled, colors, S }: {
  label: string; onPress: () => void; disabled?: boolean;
  colors: FullThemeColors; S: ReturnType<typeof makeStyles>;
}) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }} style={{ marginTop: 30 }}>
      <LinearGradient
        colors={disabled ? [colors.border, colors.border] : colors.ctaGradient}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
        style={S.cta}
      >
        <Text style={[S.ctaText, disabled && { color: colors.mutedForeground }]}>{label}</Text>
      </LinearGradient>
    </Pressable>
  );
}

/** One label/value pair in LIVE's compact recap. */
function RecapLine({ label, value, S }: {
  label: string; value?: string; S: ReturnType<typeof makeStyles>;
}) {
  if (!value) return null;
  return (
    <View style={S.recapLine}>
      <Text style={S.recapLabel}>{label}</Text>
      <Text style={S.recapValue}>{value}</Text>
    </View>
  );
}

/**
 * One line of the Today summary.
 *
 * Read-only until `onToggle` is supplied, which only happens in the quiet state
 * after GO LIVE IT. No count, no percentage, no reward — a line either has a
 * mark against it or it doesn't.
 */
function SummaryRow({ text, done, onToggle, colors, S }: {
  text: string; done?: boolean; onToggle?: () => void;
  colors: FullThemeColors; S: ReturnType<typeof makeStyles>;
}) {
  if (!text) return null;
  if (!onToggle) return <Text style={S.summaryValue}>{text}</Text>;
  return (
    <Pressable
      onPress={onToggle}
      style={S.summaryRow}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: !!done }}
      accessibilityLabel={text}
      hitSlop={6}
    >
      <Ionicons
        name={done ? "checkmark-circle" : "ellipse-outline"}
        size={21}
        color={done ? colors.purple : colors.border}
      />
      <Text style={[S.summaryValue, { flex: 1, marginBottom: 0 },
                    done && { color: colors.mutedForeground, textDecorationLine: "line-through" }]}>
        {text}
      </Text>
    </Pressable>
  );
}

/**
 * One page of the formation pager.
 *
 * Each step scrolls independently, so a long RECEIVE does not drag CARRY's
 * scroll position with it, and returning to a step finds it where it was left.
 */
function FormationPage({ width, bottomInset, children }: {
  width: number; bottomInset: number; children: React.ReactNode;
}) {
  return (
    <ScrollView
      // flexShrink: 0 alongside the width — a pager page is exactly one
      // viewport and must never be squeezed by a sibling's flex.
      style={{ width, flexShrink: 0 }}
      contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: bottomInset + 48 }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

export default function TodayScreen() {
  const insets   = useSafeAreaInsets();
  const router   = useRouter();
  const { colors } = useTheme();
  const { user }   = useUser();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const dateKey = useLocalDateKey();       // re-renders at local midnight
  const now     = devNow();

  const { today: stored, loading, localLoaded, save, recentActionIds, rememberAction } = useToday();
  const { history: recalHistory } = useRecalibrate();
  const { recordActivity } = useStreak();

  const state = stored;


  // ── Two-way paging: FURTHEST vs VISIBLE ───────────────────────────────────
  //
  // These are deliberately different things, and conflating them is what makes
  // reverse paging impossible:
  //
  //   furthestStep — how far forward the user has legitimately unlocked. Owned
  //                  by TodayState. Only a CTA moves it, and it never goes down.
  //   visibleStep  — which already-reached step is on screen right now. Local
  //                  to this visit. Swiping changes ONLY this.
  //
  // Swiping backward therefore cannot touch completion, answers, or progress —
  // there is no code path from a swipe to `save()`.
  const { step: requestedStep, reflect } = useLocalSearchParams<{ step?: string; reflect?: string }>();
  // Arriving from Today's Reflect Tonight card. Applied once — the user can
  // still back out, and re-entering is their choice rather than a loop.
  const enteredReflection = useRef(false);
  useEffect(() => {
    if (reflect !== "1" || enteredReflection.current) return;
    enteredReflection.current = true;
    const next = enterReflection(state);
    if (next.step !== state.step) save(next);
  }, [reflect]);   // eslint-disable-line react-hooks/exhaustive-deps

  const furthestStep = state.step;
  const furthestIdx  = stepIndex(furthestStep);
  const paging       = inMorningFlow(state);   // no pager in living / reflect

  const { width: PAGE_W, height: WINDOW_H } = useWindowDimensions();

  // ── Dismissing the sheet ──────────────────────────────────────────────────
  //
  // Today's Foundation is presented over Carry (see the Stack.Screen options in
  // app/_layout), so it can be dragged down and let go the way an iOS sheet is.
  //
  // The whole difficulty is telling a DISMISS from a SCROLL, and the rule is
  // the one every sheet uses: the drag only becomes a dismissal when the
  // content is already at the top. `atTop` is tracked from the ScrollView's own
  // offset rather than guessed, so pulling down mid-page scrolls as normal and
  // pulling down at the top picks the sheet up — with no dead zone between them.
  const sheetY  = useRef(new Animated.Value(0)).current;
  const atTop   = useRef(true);
  const dismissing = useRef(false);
  // The page's own scroll view, so the two gestures can run together rather
  // than competing — see `simultaneousWithExternalGesture` below.
  // Typed as the component ref RNGH expects for an external native gesture.
  const pageScroll = useRef<React.ComponentType<{}>>(undefined as never);
  // The BECOME step's identity list. Same purpose as `pageScroll` above, for
  // the pager's pan rather than the sheet's: see `pageGesture`.
  const identityScroll = useRef<React.ComponentType<{}>>(undefined as never);

  /** Past this, releasing completes the dismissal. About a fifth of the screen. */
  const DISMISS_DISTANCE = Math.max(90, WINDOW_H * 0.2);
  /** Or a flick: fast enough downward, and distance stops mattering. */
  const DISMISS_VELOCITY = 900;

  /**
   * Leaving must happen EXACTLY once, and must not depend on the animation.
   *
   * `start(cb)` is the only thing that used to pop this route, and its callback
   * is not guaranteed: completing the flow saves `livedAt`, which flips
   * `inMorningFlow` and swaps this screen's entire subtree in the same frames
   * the animation is running in. When that callback is dropped, `leave()` never
   * runs, the route stays mounted, and the sheet is left translated off-screen
   * — invisible, and (before `box-none` above) covering Carry.
   *
   * So the animation is now only the nicer of two ways out. `leaveOnce` also
   * fires from a timer set slightly past the animation's own duration, and
   * whichever arrives first wins.
   */
  const leftRef  = useRef(false);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const leaveOnce = () => {
    if (leftRef.current) return;
    leftRef.current = true;
    if (leaveTimer.current) { clearTimeout(leaveTimer.current); leaveTimer.current = null; }
    if (__DEV__) console.log("[Foundation] close: leaving route");
    leave();
  };
  // A pending timer must not outlive the screen.
  useEffect(() => () => {
    if (leaveTimer.current) clearTimeout(leaveTimer.current);
    if (__DEV__) console.log("[Foundation] unmount");
  }, []);

  const closeSheet = () => {
    if (dismissing.current) return;
    dismissing.current = true;
    if (__DEV__) console.log("[Foundation] close: begin");
    // Carry on down and off, so the screen leaves the way it was being pushed
    // rather than snapping away from under the finger.
    Animated.timing(sheetY, {
      toValue: WINDOW_H, duration: 200, useNativeDriver: true,
    }).start(() => leaveOnce());
    // The safety net described above. Comfortably past the 200ms animation, so
    // it never pre-empts the normal path — it only covers the dropped callback.
    leaveTimer.current = setTimeout(leaveOnce, 450);
  };

  const settleSheet = () => {
    Animated.spring(sheetY, {
      toValue: 0, useNativeDriver: true,
      damping: 26, stiffness: 260, mass: 0.9, overshootClamping: true,
      restDisplacementThreshold: 0.4, restSpeedThreshold: 0.4,
    }).start();
  };

  /**
   * Drag down to dismiss.
   *
   * Only ever downward: `translationY` below zero is ignored, so an upward
   * drag at the top of the page does nothing rather than lifting the sheet
   * past its own header. `activeOffsetY([-9999, 12])` means the gesture cannot
   * claim an upward movement at all, which is what leaves ordinary scrolling
   * completely untouched.
   */
  const dismissGesture = Gesture.Pan()
    .activeOffsetY([-9999, 12])
    // Both at once. Without this, a downward pull anywhere in the page would
    // activate the pan and CANCEL the scroll — so someone reading the bottom of
    // the Foundation could not scroll back up. Running simultaneously lets the
    // scroll do its job while the pan sits gated behind `atTop`.
    .simultaneousWithExternalGesture(pageScroll)
    .onUpdate(e => {
      if (dismissing.current) return;
      if (!atTop.current || e.translationY <= 0) return;
      sheetY.setValue(e.translationY);
    })
    .onEnd(e => {
      if (dismissing.current) return;
      const dragged = e.translationY;
      if (!atTop.current || dragged <= 0) return settleSheet();
      const farEnough  = dragged > DISMISS_DISTANCE;
      const fastEnough = e.velocityY > DISMISS_VELOCITY && dragged > 24;
      if (farEnough || fastEnough) return closeSheet();
      // Only a little: back where it was, and nothing happened.
      settleSheet();
    });

  // THE source of truth for where the pager is. The back arrow, the CTAs, the
  // swipe and the dots all read and write this one number — nothing keeps a
  // navigation position of its own.
  const initialIdx = useRef(stepIndex(resumeAt(state, requestedStep))).current;
  const [visibleIdx, setVisibleIdx] = useState(initialIdx);

  const step: TodayStep = paging
    ? (STEP_ORDER[Math.min(visibleIdx, furthestIdx)] ?? furthestStep)
    : furthestStep;

  // ── The pager ─────────────────────────────────────────────────────────────
  // All four steps are laid out side by side and the row is translated. That is
  // what lets the next page follow the finger: there is nothing to mount or
  // swap mid-gesture, only a transform to move.
  const pagerX  = useRef(new Animated.Value(-initialIdx * PAGE_W)).current;
  const dragRef = useRef(0);                 // where the row sat when the drag began

  const restingX = (i: number) => -i * PAGE_W;

  const settle = (i: number) => {
    Animated.spring(pagerX, {
      toValue: restingX(i), useNativeDriver: true,
      damping: 26, stiffness: 260, mass: 0.9, overshootClamping: true,
      restDisplacementThreshold: 0.4, restSpeedThreshold: 0.4,
    }).start();
  };

  /**
   * Move the pager. The single entry point — every control goes through it.
   *
   * `ceiling` is how far forward movement is allowed. It is a parameter rather
   * than always `furthestIdx` because a CTA unlocks the next step and moves to
   * it in the same action: the ceiling it needs is the one it is creating, not
   * the one still rendered.
   */
  const moveTo = (i: number, ceiling: number) => {
    const target = Math.max(0, Math.min(i, ceiling));
    if (target !== visibleIdx) haptic("light");
    setVisibleIdx(target);
    settle(target);
  };
  const goTo = (i: number) => moveTo(i, furthestIdx);

  // Re-seat on rotation only. Anything else would snap the row mid-spring.
  useEffect(() => { pagerX.setValue(restingX(visibleIdx)); },
    [PAGE_W]);   // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * Horizontal pan → page, tracking the finger.
   *
   * `activeOffsetX` means a gesture only becomes a page turn after real
   * horizontal travel, and `failOffsetY` hands it to the vertical ScrollView the
   * moment it looks like a scroll — so reading a long step never turns a page.
   *
   * Travel is clamped to what has actually been unlocked: swiping cannot carry
   * the user past a step they have not completed, and the row refuses to move
   * rather than snapping back from somewhere it was never allowed to be.
   */
  const pageGesture = Gesture.Pan()
    .activeOffsetX([-20, 20])
    .failOffsetY([-14, 14])
    // ── Why this is here ────────────────────────────────────────────────────
    //
    // `failOffsetY` only tells this gesture when to GIVE UP. Until it does, the
    // touch is still contested, and iOS defers the inner scroll view until the
    // arbitration resolves — so the identity list sat still for the first few
    // pixels of every drag and then caught up. That lag is the "detached" feel.
    //
    // Declaring the two simultaneous removes the contest entirely: the list
    // scrolls natively and immediately, 1:1 with the finger and with its own
    // momentum, while this pan still only ACTIVATES past 20px of horizontal
    // movement. The same fix, for the same reason, as `dismissGesture` above.
    .simultaneousWithExternalGesture(identityScroll)
    .onBegin(() => { dragRef.current = restingX(Math.min(visibleIdx, furthestIdx)); })
    .onUpdate(e => {
      const raw = dragRef.current + e.translationX;
      pagerX.setValue(Math.max(restingX(furthestIdx), Math.min(raw, 0)));
    })
    .onEnd(e => {
      const travelled = e.translationX;
      const flick     = Math.abs(e.velocityX) > 520;
      const far       = Math.abs(travelled) > PAGE_W * 0.28;
      let target = visibleIdx;
      if (flick || far) target = travelled < 0 ? visibleIdx + 1 : visibleIdx - 1;
      goTo(target);
    });

  /**
   * Save a step's answer, then move on by exactly one page.
   *
   * `advance` walks the STORED pointer forward and only ever from the live
   * edge — so re-confirming an earlier step while reviewing saves the change
   * without skipping every step in between. The pager still moves one step,
   * which is what the button says it will do.
   */
  const commitStep = (next: TodayState) => {
    const atLiveEdge = step === furthestStep;
    const saved = atLiveEdge ? advance(next, now) : next;
    save(saved);
    // Exactly one page forward, against the ceiling this save just created.
    // Computing it here rather than waiting for the store to round-trip means
    // there is no window where the clamp still sees the old ceiling.
    moveTo(stepIndex(step) + 1, stepIndex(saved.step));
  };

  // ── RECEIVE content ───────────────────────────────────────────────────────
  //
  // Today's Scripture, and nothing else — personalised by the areas chosen at
  // onboarding, weighted rather than filtered, and fixed for the local day.
  //
  // Once RECEIVE has been completed the SAVED passage wins over anything the
  // draw would produce, which is what makes CARRY certain it is drawing from
  // the verse the user actually received.
  // ── TEST: the previewed identity ──────────────────────────────────────────
  //
  // Tapping the feed's header opens the selector, and choosing a word re-answers
  // the WHOLE flow for it. It lives here and nowhere else: never written to the
  // day record, never persisted, and gone if the user backs out — so a browse
  // cannot outlive the visit or leak into anything that reads the day.
  //
  // It is committed at PRACTICE, and only there. The same two-identity split
  // the Carry screen uses (`committed` vs `browsing`), for the same reason.
  //
  // Declared above the Foundation hook because it is an INPUT to it.
  const [previewIdentity, setPreviewIdentity] = useState<string | null>(null);
  const [feedPickerOpen, setFeedPickerOpen] = useState(false);
  /** True for the duration of one completion, so a double tap cannot run two. */
  const completing = useRef(false);

  // ── SPEAK LIFE's two controls, hoisted ────────────────────────────────────
  //
  // Declared with the other hooks rather than beside the handlers that use
  // them, several hundred lines below. That is not tidiness: this screen has
  // conditional returns further down, and a hook declared after one runs on
  // some renders and not others — the exact shape that crashed the Carry
  // screen with "Rendered more hooks than during the previous render".
  const { saved: savedCarry, toggle: toggleSaved } = useSavedCarry();
  const speakLifeCardRef  = useRef<ShareCardHandle>(null);
  const sharingSpeakLife  = useRef(false);
  const feedIdentity = (previewIdentity ?? state.identity ?? "").trim();

  // A new day, or a changed committed word, drops any preview from this visit.
  useEffect(() => { setPreviewIdentity(null); }, [state.identity, dateKey]);

  const {
    passage: proverb, ready: scriptureReady, carry, action: drawnAction,
  } = useFoundationToday(previewIdentity ?? undefined);
  // NLT when the licence allows it, the shipped public-domain text otherwise,
  // always credited to whichever it really is.
  const scripture = proverb ? scriptureForDisplay(proverb) : null;

  // ── BECOME content ────────────────────────────────────────────────────────
  // The user's chosen growth areas become the focus until RECALIBRATE exists.
  // Rotated by day so a multi-area user isn't handed the same area every day.
  const faithOn = faithEnabled(user?.faithPreference);
  const focusArea: BecomingAreaId | null = useMemo(() => {
    // The weekly Growth Wheel choice wins. It only WEIGHTS the draw (see
    // FOCUS_WEIGHT) — variety survives, the focus just comes up more often.
    const weekly = currentFocus(recalHistory, now);
    if (weekly) return weekly;
    // Before the first recalibration, fall back to the areas chosen at
    // onboarding, rotated by day so a multi-area user isn't handed one area.
    const areas = migrateGrowthAreas(user?.growthAreas as string[] | undefined);
    if (areas.length === 0) return null;
    const dayNo = Math.floor(now.getTime() / 86_400_000);
    return areas[dayNo % areas.length];
  }, [recalHistory, user?.growthAreas, dateKey]);   // eslint-disable-line react-hooks/exhaustive-deps

  // ── LIVE content ──────────────────────────────────────────────────────────
  //
  // The action practices the identity BECOME recorded — `state.identity` is the
  // authoritative value, and nothing here picks a category of its own.
  //
  // It is drawn ONCE, the moment LIVE is first shown, and persisted immediately.
  // Picking during render would hand out a different action on every re-render;
  // picking on the CTA would let someone reroll by leaving and coming back. The
  // only thing that draws again is the identity itself changing, which is a
  // different answer rather than another roll of the same one.
  const identityDrawnFor = state.identity?.trim() || undefined;
  const drawnFor = useRef<string | undefined>(undefined);
  // A saved id that no longer resolves — content removed, or a record written
  // before LIVE drew from the identity library — counts as no action at all, so
  // the day repairs itself rather than showing an empty step forever.
  const savedAction = state.actionId ? actionById(state.actionId) ?? null : null;

  useEffect(() => {
    if (step !== "live") return;
    if (actionFitsIdentity(state) && savedAction) return;
    if (drawnFor.current === identityDrawnFor && savedAction) return;
    const picked = drawnAction;
    if (!picked) return;
    drawnFor.current = identityDrawnFor;
    rememberAction(picked.id);
    save(withAction(state, picked.id, picked.area, identityDrawnFor));
  }, [step, state.actionId, state.actionIdentity, identityDrawnFor, drawnAction?.id, savedAction?.id]);   // eslint-disable-line react-hooks/exhaustive-deps

  // What LIVE renders: the recorded action, or — for the moment before the save
  // lands — the one just drawn for it. Never nothing while a draw exists.
  const action = savedAction ?? drawnAction;

  // ── CARRY / BECOME inputs ─────────────────────────────────────────────────
  // Hydrated from what was already stored, so stepping back never loses a
  // choice the user already made.
  const [identity, setIdentity] = useState(state.identity ?? "");
  const [writingIdentity, setWritingIdentity] = useState(false);

  // What the wheel should be sitting on. A typed identity is not on the wheel,
  // so it opens where the user last left it rather than jumping to the top.
  /** The wheel's words: every identity, then "Something else" as the last one. */
  const IDENTITY_OPTIONS_WITH_OWN = useMemo(
    () => [...IDENTITY_WORDS, TODAY_COPY.become.writeOwn] as const,
    []);

  const wheelWord = IDENTITY_WORDS.includes(identity as never)
    ? identity
    : IDENTITY_WORDS[0];

  // ── CARRY content ─────────────────────────────────────────────────────────
  //
  // GIVEN, not chosen. Drawn from what the identity and the verse agree on, so
  // it says the same thing RECEIVE just said. A SAVED truth wins — a day
  // already underway keeps the words the user accepted — unless it was drawn
  // for an identity they have since changed.
  // A saved truth belongs to the committed word. While the feed is previewing a
  // different one it cannot be reused, or CARRY would carry the old identity's
  // sentence under the new one. `previewIdentity` is null everywhere except the
  // feed, so the original flow reads exactly as it did.
  const truth = ((!previewIdentity && carryFitsIdentity(state)) ? state.truth : carry?.text) ?? "";

  // The reference exactly as RECEIVE saved it. Only the citation is shown —
  // repeating the passage here would make CARRY a second reading screen.
  const carryRef = state.scriptureRef ?? proverb?.reference ?? null;

  // The recap must describe the day that was COMPLETED, so it keys on the
  // scripture saved on the day record rather than on whatever the feed would
  // draw now — those differ the moment the clock passes midnight.
  // Resolved rather than looked up directly: bundleFor() covers only the
  // identities whose verse-paired lessons are written, and returned null for
  // the rest — which drew three headings with nothing under them. The resolver
  // always returns a complete set or nothing at all.
  // "Still loading" is not the same as "nothing to show". Until the day record
  // has hydrated there is no identity to resolve from, and a spinner is the
  // honest answer; empty headings are not.
  const summaryLoading = loading || !localLoaded;
  const summaryBundle = resolveDailyContent({
    identity:    state.identity,
    scriptureId: state.scriptureId ?? proverb?.id,
    dateKey:     state.date,
    actionId:    state.actionId,
  });

  // ── Advancing ─────────────────────────────────────────────────────────────
  const onReceive = () => {
    haptic("light");
    let next = state;
    // Recorded WITH the identity it was chosen for, so a later change to
    // BECOME can be detected rather than leaving a verse for a person the user
    // no longer said they needed to be.
    if (proverb) next = withScripture(next, proverb.id, proverb.reference, state.identity);
    commitStep(next);
  };

  const onCarry = () => {
    if (!truth.trim()) return;
    haptic("light");
    // Recorded with the identity it was drawn for, so changing BECOME before
    // the day is finished invalidates it alongside the Scripture.
    commitStep(withCarryTruth(state, truth, state.identity));
  };

  const onBecome = () => {
    if (!identity.trim()) return;
    haptic("light");
    const next = withIdentity(state, identity);

    // ── Do not animate a page the user will never see ────────────────────────
    //
    // `commitStep` saves AND slides the horizontal pager forward one page. With
    // the feed on, that page is the LEGACY Scripture card — and saving the
    // identity is exactly what makes the feed take over the whole screen. So
    // both happened at once: the pager slid the old "Good evening / TODAY'S
    // SCRIPTURE" card in from the right while the selector slid out to the
    // left, and the feed replaced the pair a frame later. That is the flicker
    // of two screens side by side.
    //
    // Here the identity is saved and the pager is left exactly where it is.
    // `advance` still walks the stored step forward, so the day's record is
    // identical either way and turning FOUNDATION_FEED off resumes correctly.
    if (FOUNDATION_FEED) {
      if (__DEV__) console.log("[Foundation] identity committed → feed:", identity.trim());
      save(step === furthestStep ? advance(next, now) : next);
      return;
    }

    commitStep(next);
  };

  const onLive = () => {
    haptic("success");
    save(withLived(state, now));
    // The final commitment. Everything before this is editable; this is the
    // point the formation is done — so the flow CLOSES and the day begins.
    //
    // Straight into CARRY, because that is what the setup was for: the user
    // has just decided who they are becoming, and Carry is that decision in
    // their pocket for the rest of the day.
    //
    // Out the same way the X and the drag go: the Foundation is a sheet over
    // Carry, so finishing it slides the sheet away and reveals the Carry
    // underneath — already mounted, on the card they were on. Replacing the
    // route instead would build a second Carry and lose that.
    closeSheet();
    // Completing the loop is what "active today" means in Becoming+. Without
    // this nothing wrote streak.history any more, so Home's week strip could
    // never highlight a past day. Uses the existing store — no new system.
    recordActivity().catch(() => {});
  };

  // ── TEST: Today's Foundation as a feed ────────────────────────────────────
  //
  // A presentation layer over everything above — see constants/foundationFeedFlag.
  // It reads the values this screen has already selected and selects nothing of
  // its own: the passage is the same `useFoundationToday()` draw, and the
  // thought and tip come from `carryFeedFor`, which is the same call the Carry
  // screen makes, so the feed cannot show a line Carry would not.
  //
  // Excludes today's passage for the same reason Carry does — Scripture is its
  // own slide here, and repeating it as a "thought" would waste one of four.
  const feedCards = useMemo(
    () => (FOUNDATION_FEED && feedIdentity
      ? carryFeedFor({
          identity: feedIdentity,
          dateKey,
          // Only the COMMITTED day's verse is excluded. While previewing, the
          // day holds no verse for this word yet, so there is nothing to skip.
          excludePassageId: previewIdentity ? undefined : state.scriptureId,
        })
      : []),
    [feedIdentity, previewIdentity, state.scriptureId, dateKey],
  );
  const feedTip     = feedCards.find(c => c.kind === "tip")?.text ?? "";
  /**
   * SPEAK LIFE — the affirmation for the identity this Foundation is for.
   *
   * The same `carryFeedFor` draw the tip comes from, so it is anchored to the
   * chosen word exactly as everything else on these slides is. It used to be
   * one of three kinds rotating on the main screen; it is a step of the flow
   * now, and this is the only place it is selected.
   */
  const feedSpeakLife = feedCards.find(c => c.kind === "speak_life")?.text ?? "";

  /** The affirmation as something saveable — content-addressed, like Carry. */
  const speakLifeCard = useMemo(
    () => (feedSpeakLife
      ? {
          id: carryPieceId("speak_life", feedSpeakLife),
          kind: "speak_life" as const,
          label: "SPEAK LIFE",
          text: feedSpeakLife,
        }
      : null),
    [feedSpeakLife],
  );
  const speakLifeSaved = !!(speakLifeCard && savedCarry[speakLifeCard.id]);

  const onSaveSpeakLife = () => {
    if (!speakLifeCard) return;
    haptic(speakLifeSaved ? "light" : "success");
    toggleSaved(speakLifeCard, feedIdentity);
  };

  const onShareSpeakLife = async () => {
    // A ref, not state: the share sheet takes a moment to appear and a second
    // tap in that window would write and open a second one.
    if (!speakLifeCard || sharingSpeakLife.current) return;
    sharingSpeakLife.current = true;
    haptic("light");
    try {
      await shareCardImage({
        toPng: async () => (await speakLifeCardRef.current?.toPng()) ?? null,
        spec: statementCard("speak_life", speakLifeCard.text),
        // Only if the image cannot be produced at all.
        fallbackText: carryShareText(speakLifeCard as never, feedIdentity),
      });
    } finally {
      sharingSpeakLife.current = false;
    }
  };

  // ── Where the Foundation reopens ──────────────────────────────────────────
  //
  // The slides the day actually has, resolved against the marker on the record.
  // Computed from the same `foundationSlides` the feed itself builds from, so
  // the index can never point at a slide the feed did not render.
  //
  // A record written before the Foundation tracked this — every day begun
  // before SPEAK LIFE existed — has no marker and opens at the beginning.
  const feedBundle = useMemo(
    () => resolveDailyContent({
      identity:    feedIdentity,
      scriptureId: proverb?.id,
      dateKey:     state.date,
      actionId:    state.actionId,
    }),
    [feedIdentity, proverb?.id, state.date, state.actionId],
  );
  const feedSlideKeys = useMemo(
    () => foundationSlides({
      scripture,
      devotional: feedBundle?.devotional,
      speakLife:  feedSpeakLife,
      tip:        feedBundle?.tip ?? feedTip,
      practice:   feedBundle?.action ?? action?.action ?? "",
    }).map(sl => sl.key),
    [scripture, feedBundle, feedSpeakLife, feedTip, action?.action],
  );
  /**
   * Resolved ONCE, and not before there is anything to resolve against.
   *
   * The obvious version — `useRef(resumeFoundationSlide(...)).current` — reads
   * the record on the component's FIRST render, which happens while the day is
   * still loading and before the slides are known. It would capture a resume of
   * 0 every time and the feature would silently do nothing.
   *
   * So the answer is latched the first time the feed genuinely has both: a
   * loaded record and a list of slides. After that it is fixed, because a
   * resume that could recompute would yank the feed back under a reader who is
   * already swiping.
   */
  const resumeRef = useRef<number | null>(null);
  if (resumeRef.current === null && !loading && localLoaded && feedSlideKeys.length > 0) {
    resumeRef.current = resumeFoundationSlide(state, feedSlideKeys);
  }
  const resumeSlide = resumeRef.current ?? 0;

  /**
   * Remember how far through the Foundation they got.
   *
   * Written only when it MOVES FORWARD (`withFoundationSlide` is a high-water
   * mark), so swiping back to re-read the verse costs nothing and the whole
   * morning is at most one write per slide.
   */
  const onFeedSlide = (key: string) => {
    const next = withFoundationSlide(state, key);
    if (next !== state) save(next);
  };

  /**
   * The feed's single button.
   *
   * The four-step flow commits one thing per step; the feed has one button, so
   * it applies the SAME transitions together, in the same order, using the same
   * helpers. Nothing new is written and nothing is skipped — `withScripture`,
   * `withCarryTruth` and `withAction` are each no-ops when the day already holds
   * that value for this identity, which is what makes finishing here identical
   * to finishing the long way round.
   *
   * Then it ends exactly as `onLive` does: close the sheet onto Carry, and
   * record the activity that makes the day count.
   *
   * This is also where a previewed identity is COMMITTED — the one place it
   * ever is. `withIdentity` runs first so everything recorded after it is
   * stamped with the word the user actually finished on, rather than the one
   * they opened the flow with.
   */
  const onPractice = () => {
    // ── One completion, whatever the user's thumb does ──────────────────────
    //
    // A second press used to run the whole handler again: another save, another
    // rememberAction, another recordActivity. `closeSheet` was already guarded,
    // so the duplicate work happened silently underneath a screen on its way
    // out. A ref rather than state, because it has to be true for the REST of
    // this tick — a state update would not land until the next render, which is
    // exactly the window a double tap lands in.
    if (completing.current || !feedIdentity) return;
    completing.current = true;
    if (__DEV__) console.log("[Foundation] practice pressed —", feedIdentity);
    try {
      haptic("success");
      let next = withIdentity(state, feedIdentity);
      if (proverb) next = withScripture(next, proverb.id, proverb.reference, feedIdentity);
      if (truth.trim()) next = withCarryTruth(next, truth, feedIdentity);
      if (action) {
      // The LIVE step's effect normally writes this when the step is first
      // shown. The feed can reach completion without that step ever mounting,
      // so the no-repeat history is written here instead — otherwise today's
      // action could come back around sooner than it should.
        rememberAction(action.id);
        next = withAction(next, action.id, action.area, feedIdentity);
      }

      // Deliberately NOT awaited. `save` writes locally and updates the widget
      // synchronously before it ever reaches Firestore, so the day is already
      // recorded by the time this returns — awaiting the network round trip
      // would hold the flow open on a slow connection for no benefit, and a
      // failed write is kept locally rather than lost.
      if (__DEV__) console.log("[Foundation] save: begin");
      save(withLived(next, now))
        .then(ok => { if (__DEV__) console.log("[Foundation] save: end, persisted =", ok); })
        .catch(() => { if (__DEV__) console.log("[Foundation] save: end, failed (kept locally)"); });
      recordActivity().catch(() => {});
    } finally {
      // ── The screen must never be left locked ────────────────────────────
      //
      // In `finally`, so a throw anywhere above still closes the sheet and
      // still releases the guard. The previous handler had no protection here:
      // if any line above threw, `closeSheet()` would never have run and the
      // flow would have sat open with a dead button.
      completing.current = false;
      if (__DEV__) console.log("[Foundation] close: requested");
      closeSheet();
    }
  };

  const onToQuestions   = () => { haptic("light"); save(toReflectionQuestions(state)); };
  /** CLOSE THE DAY — writes onto today's own record and closes it. */
  const onFinishReflection = (answers: EveningAnswers) => {
    // ── Save the day, then ask about reminders ────────────────────────────
    //
    // This used to call leave() on the same tick as the save, which left no
    // moment for the last step of the Foundation to be shown. The completion
    // is written first and unconditionally, so closing the app here loses
    // nothing — the day is finished whether or not the question is answered.
    //
    // leave() is deferred rather than removed: it fires once the reminder
    // choice resolves, from exactly one place (finishAndLeave below).
    const completed = withEveningReflection(state, answers, now);
    save(completed);
    if (!needsReminderChoice(completed, dateKey)) leaveOnce();
  };

  // ── The one exit ───────────────────────────────────────────────────────────
  // Records the answer, then exits through the screen's existing single-exit
  // guard. leaveOnce() already no-ops on a second call, so a double tap or a
  // choice made while the schedule is still resolving cannot navigate twice.
  // Development only: says which of the four conditions decided it, so "the
  // prompt is missing" can be answered from a log rather than by inspection.
  useEffect(() => {
    if (!__DEV__) return;
    if (step !== "complete") return;
    console.log(
      "[Carry] reminder prompt:", reminderChoiceReason(state, dateKey),
      "| record date:", state.date, "| today:", dateKey,
      "| step:", state.step, "| choice:", state.reminderChoice ?? "(unanswered)",
      "| identity:", state.identity ?? "(none)",
    );
  }, [step, state.date, state.step, state.reminderChoice, state.identity, dateKey]);

  const finishAndLeave = (choice: "reminded" | "declined") => {
    save(withReminderChoice(state, choice));
    leaveOnce();
  };

  /** Schedules today's reminders. Returns what happened; never navigates. */
  const onRemindToday = async () => {
    const identity = state.identity?.trim();
    if (!identity) return "failed" as const;

    const permission = await identityPermissionState();
    // Already refused at the system level: asking again shows nothing, so the
    // section offers device settings instead.
    if (permission === "denied") return "denied" as const;

    const out = await scheduleIdentityReminders({ identity, dateKey });
    if (out.ok) return "scheduled" as const;
    return out.reason === "too-late" ? "too-late" as const
         : out.reason === "denied"   ? "denied" as const
         : "failed" as const;
  };

  // ── Marking things done, only after the day has been lived ────────────────
  // The pre-LIVE summary stays read-only: it says what matters today, and a
  // checkbox there would turn it into a task list before the day has happened.
  /**
   * Leaving this screen.
   *
   * `router.back()` on its own throws "The action 'GO_BACK' was not handled by
   * any navigator" whenever there is no history — opening /today directly, or
   * reloading while on it. The arrow must always land somewhere, so when there
   * is nothing behind us we replace with Home rather than calling a navigation
   * that cannot succeed.
   */
  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/" as never);
  };

  // ── Header ────────────────────────────────────────────────────────────────
  const idx = stepIndex(step);
  const Header = (
    <View style={[S.header, { paddingTop: insets.top + 6 }]}>
      {/* Inside the reflection questions, Back means "let me look again" rather
          than "leave" — the review is one tap away and losing typed answers to a
          mis-tap would be the worst moment for it. */}
      <Pressable
        onPress={() => {
          if (step === "reflect_write") return save(backToReview(state));
          // Inside the pager, Back is previous-step navigation. It only leaves
          // the flow from RECEIVE, where there is no previous step.
          if (paging && visibleIdx > 0) return goTo(visibleIdx - 1);
          // Closing Today's Foundation goes out the same way the drag does, so
          // the two dismissals are one motion rather than two behaviours.
          if (!paging) return closeSheet();
          leave();
        }}
        hitSlop={14} style={S.backBtn}
        accessibilityRole="button"
        accessibilityLabel={
          step === "reflect_write" ? "Back to today's review"
          : paging && visibleIdx > 0 ? `Back to ${STEP_ORDER[visibleIdx - 1]}`
          : "Close Today's Foundation"
        }>
        {/* Inside the pager this steps BACK one step, so it is an arrow. On
            Today's Foundation there is no previous step — it closes the sheet,
            so it is a close. */}
        <Ionicons
          name={paging && visibleIdx > 0 ? "chevron-back" : "close"}
          size={24}
          color={colors.foreground}
        />
      </Pressable>

      {/* Position, not progress. The elongated dot is simply where the pager
          is; the others stay subtle whether or not they have been completed,
          because swiping past a step is not the same as finishing it. */}
      {paging ? (
        <View style={S.dots} accessibilityRole="progressbar"
          accessibilityLabel={`Step ${idx + 1} of ${TOTAL_STEPS}`}>
          {STEP_ORDER.map((s, i) => (
            <View key={s} style={[
              S.dot,
              i === idx && { backgroundColor: colors.primary, width: 18 },
            ]} />
          ))}
        </View>
      ) : <View style={S.dots} />}

      <View style={S.backBtn} />
    </View>
  );

  return (
    // Transparent: the sheet below paints the background, so as it is dragged
    // down the Carry screen behind this route shows through.
    //
    // ── `box-none` is load-bearing ──────────────────────────────────────────
    //
    // This view is invisible and full-screen, and by default a plain View still
    // CAPTURES touches. So for as long as this route is mounted it is a tap
    // shield over Carry — and because the sheet inside it is translated fully
    // off-screen once dismissed, the app looks completely normal underneath
    // while swallowing every tap and swipe. That is the interaction freeze.
    //
    // `box-none` makes this view itself untouchable while its children keep
    // receiving touches exactly as before, so the sheet behaves identically
    // when it is on screen, and a route that lingers a few frames — or fails to
    // pop at all — can no longer block the screen behind it.
    <View style={{ flex: 1 }} pointerEvents="box-none">
      {/* ── The evening reflection ──────────────────────────────────────────
          The step that used to render nothing at all. It is a branch, not a
          route — adding a route would have left the dead one behind. It brings
          its own header and keyboard handling, so it replaces the screen rather
          than nesting inside it. */}
      <Animated.View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          transform: [{ translateY: sheetY }],
        }}
      >
      {/* ── TEST: the feed ─────────────────────────────────────────────────
          Only for the morning flow, and only once an identity has been chosen
          — BECOME is where that choice is made, and this test does not touch
          identity selection. Without a committed identity, or in the evening
          steps, the original flow below runs exactly as before.

          It sits INSIDE the sheet transform, so drag-down-to-dismiss and the
          four-square button that opened it behave identically. */}
      {FOUNDATION_FEED && !loading && inMorningFlow(state) && !!feedIdentity ? (
        <>
          <FoundationFeed
            identity={feedIdentity}
            onIdentityTap={() => setFeedPickerOpen(true)}
            scripture={scripture}
            bundle={feedBundle}
            tip={feedTip}
            practice={action?.action ?? ""}
            speakLife={feedSpeakLife}
            speakLifeSaved={speakLifeSaved}
            onSaveSpeakLife={speakLifeCard ? onSaveSpeakLife : undefined}
            onShareSpeakLife={speakLifeCard ? onShareSpeakLife : undefined}
            initialSlide={resumeSlide}
            onSlideChange={onFeedSlide}
            onPractice={onPractice}
            ctaLabel="I'll take action today"
            colors={colors}
            topInset={insets.top}
            bottomInset={insets.bottom}
          />
          {/* Drawn off-screen purely so SPEAK LIFE's Share has something to
              export. Never visible, never part of the layout — the slide the
              user reads is unchanged. */}
          {!!speakLifeCard && (
            <ShareCardImage
              ref={speakLifeCardRef}
              spec={statementCard("speak_life", speakLifeCard.text)}
            />
          )}

          {/* Preview only. `setPreviewIdentity` re-answers the flow and moves
              nothing else — the day record is untouched until PRACTICE. */}
          <IdentityLibrary
            visible={feedPickerOpen}
            current={feedIdentity}
            onSelect={word => { setPreviewIdentity(word); setFeedPickerOpen(false); }}
            onClose={() => setFeedPickerOpen(false)}
          />
        </>
      ) : step === "reflect_write" ? (
          loading ? (
            <View style={S.fallback}>
              <ActivityIndicator color={colors.primary} />
              <Text style={S.fallbackText}>Loading your reflection…</Text>
            </View>
          ) : !state.date ? (
            // Reached only if the day record genuinely failed to resolve. The
            // screen says so and offers a way out rather than showing nothing.
            <View style={S.fallback}>
              <Text style={S.fallbackTitle}>We couldn't load today's reflection.</Text>
              <Pressable onPress={() => save(startReflection(stored))} style={S.fallbackCta}
                accessibilityRole="button" accessibilityLabel="Try again">
                <Text style={S.fallbackCtaText}>TRY AGAIN</Text>
              </Pressable>
              <Pressable onPress={leave} style={S.fallbackLink}
                accessibilityRole="button" accessibilityLabel="Back to Today">
                <Text style={S.fallbackLinkText}>BACK TO TODAY</Text>
              </Pressable>
            </View>
          ) : (
            <EveningReflection
              state={state}
              onFinish={onFinishReflection}
              onExit={() => save(backToReview(state))}
              colors={colors}
              topInset={insets.top}
              bottomInset={insets.bottom}
            />
          )
      ) : (
        <>
        {Header}
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          keyboardVerticalOffset={insets.top + 50}
        >
        {/* ── The four-step pager ───────────────────────────────────────────
            One row, four pages, translated. Every control writes `visibleIdx`
            and the row follows — there is no second navigation state to drift
            out of sync with the dots. The quiet post-Live state and the
            reflection are not pages; they replace the pager entirely. */}
        {paging ? (
        <GestureDetector gesture={pageGesture}>
          <Animated.View
            style={[S.pagerRow, {
              width: PAGE_W * TOTAL_STEPS,
              transform: [{ translateX: pagerX }],
            }]}
          >
            {/* ── STEP 1 · BECOME — who you need to be today ─ */}
            {/* A COLUMN, not a scroll page. The other three steps scroll as a
                whole; this one gives the list every pixel the heading and the
                pinned CTA do not need, which is what lets ~7 words show at
                once instead of the wheel's five. The CTA sits outside the
                scrolling area, so the list can never end up underneath it. */}
            <View style={[S.becomePage, { width: PAGE_W, paddingBottom: insets.bottom + 16 }]}>
                  <Text style={S.title}>{TODAY_COPY.become.title}</Text>
                  <Text style={S.subtitle}>{TODAY_COPY.become.subtitle}</Text>

                  {/* ── The wheel ────────────────────────────────────────
                      A picker, not a list: five words in view, a fixed band in
                      the middle, identities moving through it. Wrapped in a
                      flex:1 centring view so the band sits in the middle of the
                      space between the subtitle and the CTA — not down near it.

                      "Something else" is the last word ON the wheel rather than
                      a button beneath it, so every option is chosen the same
                      way. Landing on it swaps the wheel for the text field. */}
                  {!writingIdentity && (
                    <View style={S.wheelCentre}>
                      <IdentityList
                        options={IDENTITY_OPTIONS_WITH_OWN}
                        value={wheelWord}
                        onChange={w => {
                          if (w === TODAY_COPY.become.writeOwn) { setIdentity(""); setWritingIdentity(true); return; }
                          setIdentity(w);
                        }}
                        colors={colors}
                        scrollRef={identityScroll as never}
                      />
                    </View>
                  )}

                  {writingIdentity && (
                    <View style={S.wheelCentre}>
                      <TextInput
                        value={identity}
                        onChangeText={setIdentity}
                        placeholder={TODAY_COPY.become.writePlaceholder}
                        placeholderTextColor={colors.mutedForeground + "88"}
                        maxLength={IDENTITY_MAX}
                        style={S.input}
                        autoFocus
                        accessibilityLabel={TODAY_COPY.become.writePlaceholder}
                      />
                      <Pressable
                        onPress={() => setWritingIdentity(false)}
                        style={S.writeOwnBtn}
                        accessibilityRole="button"
                      >
                        <Text style={[S.writeOwnText, { color: colors.purple }]}>
                          Back to the list
                        </Text>
                      </Pressable>
                    </View>
                  )}

                  {/* Names the choice back: "I'll Become Patient". Pinned to
                      the bottom of the column rather than sitting after the
                      list, so it is always reachable. */}
                  <PrimaryCTA label={becomeCta(identity)} onPress={onBecome}
                    disabled={!identity.trim()} colors={colors} S={S} />
            </View>

            {/* ── STEP 2 · RECEIVE — the Scripture for that ─ */}
            <FormationPage width={PAGE_W} bottomInset={insets.bottom}>
                  <Text style={S.greeting}>
                    {greetingForHour(now.getHours())}, {userDisplayName(user)}
                  </Text>
                  <Text style={S.stepLabel}>TODAY'S SCRIPTURE</Text>

                  {/* Scripture ONLY. The takeaway and the practical action are
                      Becoming+'s words, not God's, and they are what CARRY and
                      LIVE are for — putting them here answered both steps before
                      the user had read the verse. They still live on /proverb.

                      Nothing is drawn until the day history has loaded: picking
                      early and re-picking a moment later would change the verse
                      under the user, which is the one thing it may never do. */}
                  {!scriptureReady ? (
                    <View style={S.scriptureLoading}>
                      <ActivityIndicator color={colors.primary} />
                    </View>
                  ) : !proverb || !scripture ? (
                    <Text style={S.body}>No passage is available right now.</Text>
                  ) : (
                    <View style={[S.scriptureCard, { borderColor: colors.purple + "35" }]}>
                      {scripture.text
                        ? <Text style={S.verse}>{scripture.text}</Text>
                        : <Text style={S.body}>This passage is at {scripture.reference}.</Text>}
                      <Text style={[S.reference, { color: colors.purple }]}>
                        {scripture.reference}
                        {!!scripture.text && ` (${scripture.abbreviation})`}
                      </Text>
                      {!!scripture.text && <Text style={S.credit}>{scripture.attribution}</Text>}
                    </View>
                  )}

                  <PrimaryCTA label="Receive this" onPress={onReceive}
                    disabled={!scriptureReady || !proverb} colors={colors} S={S} />
              
            </FormationPage>

            {/* ── STEP 3 · CARRY — one truth from it, held all day ─ */}
            <FormationPage width={PAGE_W} bottomInset={insets.bottom}>
                  <Text style={S.title}>{TODAY_COPY.carry.title}</Text>
                  <Text style={S.subtitle}>{TODAY_COPY.carry.subtitle}</Text>

                  {/* The thread back to RECEIVE. The citation only — the verse
                      itself was the whole of the previous step, and reprinting
                      it here would turn CARRY into a second reading screen. */}
                  {!!carryRef && (
                    <Text style={S.miniLabel}>
                      {TODAY_COPY.carry.from} {carryRef.toUpperCase()}
                    </Text>
                  )}

                  {/* GIVEN, not chosen. One statement, drawn from what the
                      identity and the verse agree on. Rendered plainly — no
                      quotation marks and no reference — because this is
                      Becoming+'s takeaway from the Scripture, not Scripture. */}
                  {!truth ? (
                    <Text style={S.body}>No truth is available right now.</Text>
                  ) : (
                    <View style={S.carryCard}>
                      <Text style={S.carryText}>{truth}</Text>
                    </View>
                  )}

                  <PrimaryCTA label={TODAY_COPY.carry.cta} onPress={onCarry}
                    disabled={!truth.trim()} colors={colors} S={S} />
              
            </FormationPage>

            {/* ── STEP 4 · LIVE — one concrete action ─ */}
            <FormationPage width={PAGE_W} bottomInset={insets.bottom}>
                  <Text style={S.title}>{TODAY_COPY.live.title}</Text>
                  <Text style={S.subtitle}>{TODAY_COPY.live.subtitle}</Text>

                  {!action ? (
                    <Text style={S.body}>No action is available right now.</Text>
                  ) : (
                    <>
                      {/* The user's OWN word, exactly as they chose or typed it
                          — never the action's area, which is internal filing
                          and would answer BECOME with a category they never
                          picked. */}
                      <Text style={[S.areaLabel, { color: colors.primaryText }]}>
                        {(state.identity ?? "").toUpperCase()}
                      </Text>
                      <Text style={S.actionText}>{action.action}</Text>
                      <Text style={S.why}>{action.why}</Text>
                    </>
                  )}

                  {/* Compact recap, so GO LIVE IT is pressed with the whole day in
                      view rather than just the last screen. */}
                  <View style={S.recapBlock}>
                    <Text style={S.summaryLabel}>{TODAY_COPY.live.recap}</Text>
                    {/* The Foundation in the order it was built: who first,
                        then what Scripture said about it, then the truth held
                        from it. The action is the screen above this. */}
                    <RecapLine label="You're becoming" value={state.identity ?? identity} S={S} />
                    <RecapLine label="Scripture"       value={state.scriptureRef ?? proverb?.reference ?? ""} S={S} />
                    <RecapLine label="Carrying"        value={state.truth ?? truth} S={S} />
                  </View>

                  <Text style={S.closer}>{TODAY_COPY.live.closer}</Text>
                  <PrimaryCTA label={TODAY_COPY.live.cta} onPress={onLive}
                    disabled={!action} colors={colors} S={S} />
              
            </FormationPage>
          </Animated.View>
        </GestureDetector>
        ) : (
        /* Today's Foundation. The drag lives here and not on the pager: the
           morning flow is a sequence being worked through, and a stray
           downward swipe must not throw someone out of it half-finished. */
        <GestureDetector gesture={dismissGesture}>
        <ScrollView
          ref={pageScroll as never}
          // The sheet already rubber-bands under the finger; leaving the
          // scroll's own bounce on top of it makes one drag look like two
          // things moving.
          bounces={false}
          // A little more than the pager's 48: with the Carry card gone,
          // TODAY'S ACTION is the last thing on the page, and a final line
          // sitting close to the home indicator reads as cut off.
          contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: insets.bottom + 64 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          // What tells a dismiss from a scroll. Read from the scroll position
          // itself, so the handover happens exactly at the top of the content
          // and nowhere else.
          scrollEventThrottle={16}
          onScroll={e => { atTop.current = e.nativeEvent.contentOffset.y <= 0; }}
        >
            {/* ── The quiet state, the review, and the finished day ────────────
                `complete` is included deliberately: it is a real step the flow
                reaches once a reflection is saved, and it previously matched no
                branch at all — the screen drew its header and nothing else. Any
                step that exists must render something. */}
            {(step === "living" || step === "reflect_review" || step === "complete") && (
              <>
                {/* The evening review still announces itself. The day itself
                    does not: it opens on the word the user chose, with no
                    "TODAY" eyebrow above it explaining which day it is. */}
                {step === "reflect_review" && <Text style={S.title}>How did today go?</Text>}

                {/* ── The anchor ───────────────────────────────────────────
                    The identity is the largest thing on the screen, and it is
                    first, because everything under it was chosen for it. This
                    is not a line in a summary — it is the heading the whole
                    day sits beneath. */}
                <Text style={S.summaryLabel}>YOU'RE BECOMING</Text>
                <Text style={S.identityHero}>{state.identity ?? ""}</Text>

                {/* ── One bundle, four sections ─────────────────────────────
                    Devotional, tip and action are read from the SAME
                    (identity, verse) bundle the user just completed, and the
                    verse is the one that bundle was written for.

                    The old screen assembled this from three unrelated places:
                    TODAY'S FOUNDATION from the scripture hook, CARRYING from
                    the carry-truth engine, and TODAY'S ACTION from the
                    theme-matched action library. Three systems meant the recap
                    could summarise a day the user did not actually have. */}
                {/* ── The three sections, or a loader ───────────────────────
                    Rendered from the resolved bundle as a unit. A heading is
                    drawn only when there is content to put under it, so the
                    three-empty-headings state this replaced cannot recur — and
                    while the day record is still loading the screen holds a
                    spinner rather than briefly showing nothing. */}
                {summaryBundle ? (
                  <>
                    <Text style={S.summaryLabel}>TODAY'S DEVOTIONAL</Text>
                    <Text style={S.summaryValue}>
                      {devotionalTakeaway(summaryBundle.devotional)}
                    </Text>

                    <Text style={S.summaryLabel}>TODAY'S TIP</Text>
                    <Text style={S.summaryValue}>{summaryBundle.tip}</Text>

                    <Text style={S.summaryLabel}>TODAY'S ACTION</Text>
                    <SummaryRow
                      text={summaryBundle.action}
                      done={isActionDone(state)}
                      colors={colors} S={S}
                    />
                  </>
                ) : summaryLoading ? (
                  <View style={{ paddingVertical: 28, alignItems: "center" }}>
                    <ActivityIndicator color={colors.mutedForeground} />
                  </View>
                ) : null}

                {/* ── The verse, last ──────────────────────────────────────
                    Bottom of the page, matching the Devotional screen, where
                    the passage sits under the teaching it grounds rather than
                    above it. Text, citation and the translation's required
                    credit travel together — a citation with no text asks the
                    user to remember Scripture instead of reading it. */}
                <Text style={S.summaryLabel}>TODAY'S VERSE</Text>
                {!!scripture?.text && <Text style={S.foundationVerse}>{scripture.text}</Text>}
                <Text style={[S.foundationRef, { color: colors.purple }]}>
                  {state.scriptureRef ?? scripture?.reference ?? ""}
                  {scripture?.abbreviation ? ` (${scripture.abbreviation})` : ""}
                </Text>
                {!!scripture?.attribution && (
                  <Text style={S.credit}>{scripture.attribution}</Text>
                )}

                {/* ── The last step of the Foundation ────────────────────
                    Shown only while the question is genuinely owed: today's
                    record, complete, and not yet answered. Once answered it
                    never reappears, because the answer lives on the day record
                    rather than in screen state — so closing the app between
                    finishing and answering keeps the completed day and simply
                    offers the question again. */}
                {needsReminderChoice(state, dateKey) ? (
                  <CarryItWithYou
                    identity={state.identity ?? ""}
                    onRemind={onRemindToday}
                    onDecline={() => finishAndLeave("declined")}
                    onScheduled={() => finishAndLeave("reminded")}
                  />
                ) : step === "complete" ? (
                  <Text style={S.quiet}>
                    Today is done. Come back tomorrow.
                  </Text>
                ) : step === "reflect_review" ? (
                  <PrimaryCTA label="Reflect on today" onPress={onToQuestions}
                    colors={colors} S={S} />
                ) : null}
                {/* TODAY'S ACTION is the end of this screen.
                    Nothing follows it, deliberately: no reflection prompt (it
                    is offered at the hour the user chose, not here), and no
                    Carry card. Carry is its own experience, reached from the
                    four-square button on it — a door to it at the bottom of
                    this page made the two read as one thing. */}
              </>
            )}

        </ScrollView>
        </GestureDetector>
        )}
        </KeyboardAvoidingView>
        </>
      )}
      </Animated.View>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header:  { paddingHorizontal: 16, paddingBottom: 10, flexDirection: "row", alignItems: "center" },
  backBtn: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },
  // The pager row. Pages carry their own width; this only lays them in a line.
  pagerRow: { flex: 1, flexDirection: "row" },
  // STEP 1 only. A column so the identity list can flex into the space the
  // heading and the pinned CTA leave, rather than being a fixed-height block
  // inside a scroll page.
  //
  // ── NO `flex` HERE. This is load-bearing. ────────────────────────────────
  //
  // `pagerRow` is flexDirection: "row", and in Yoga `flex: 1` expands to
  // flexBasis: 0 — which OVERRIDES the explicit `width: PAGE_W` on the main
  // axis. This page then sized itself from flex distribution instead of one
  // viewport, so it rendered narrow AND pushed every later page out of
  // alignment: translateX moves by -PAGE_W per step, but the pages were no
  // longer PAGE_W apart. Two neighbours showed at once and everything clipped.
  //
  // Width comes from the `width` prop; height comes from the row's default
  // alignItems: "stretch". A View is a column by default, so the identity
  // list's own `flex: 1` still fills the space the heading and CTA leave.
  becomePage: { flexShrink: 0, paddingHorizontal: 24 },
  // Centres the wheel in whatever is left between the subtitle and the CTA,
  // so the selection band lands mid-screen rather than down by the button.
  wheelCentre: { flex: 1, justifyContent: "center" },

  dots:    { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, height: 40 },
  dot:     { width: 6, height: 6, borderRadius: 3, backgroundColor: c.border },

  greeting: { fontSize: 26, fontWeight: "800", color: c.foreground, letterSpacing: -0.6, marginTop: 12 },
  title:    { fontSize: 30, fontWeight: "800", color: c.foreground, letterSpacing: -0.7, marginTop: 12, lineHeight: 37 },
  subtitle: { fontSize: 15.5, lineHeight: 23, color: c.mutedForeground, marginTop: 12 },

  stepLabel: {
    fontSize: 10.5, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 1.4, marginTop: 14, marginBottom: 20,
  },

  // RECEIVE
  scriptureLoading: { paddingVertical: 48, alignItems: "center" },
  scriptureCard: {
    backgroundColor: c.card, borderRadius: 20, padding: 22, borderWidth: 1,
    shadowColor: "#000", shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04, shadowRadius: 10, elevation: 2,
  },
  verse:     { fontSize: 19, lineHeight: 30, fontWeight: "600", fontStyle: "italic", color: c.foreground },
  reference: { fontSize: 13, fontWeight: "700", marginTop: 14 },
  credit:    { fontSize: 11, color: c.mutedForeground, marginTop: 6 },
  body:      { fontSize: 15.5, lineHeight: 25, color: c.foreground, marginTop: 22 },
  miniLabel: {
    fontSize: 10.5, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 1.4, marginTop: 30, marginBottom: 10,
  },

  // CARRY — one given statement, not a list of choices.
  carryCard: {
    marginTop: 18, backgroundColor: c.card, borderRadius: 18,
    borderWidth: 1, borderColor: c.border, padding: 22,
  },
  carryText: {
    fontSize: 20, lineHeight: 30, fontWeight: "700",
    color: c.foreground, letterSpacing: -0.2,
  },

  // CARRY
  inputRow: {
    flexDirection: "row", alignItems: "center", gap: 14,
    borderBottomWidth: 1, borderBottomColor: c.border, paddingBottom: 12, marginBottom: 22,
  },
  inputNum: { fontSize: 15, fontWeight: "800", width: 14 },
  input:    { flex: 1, fontSize: 16.5, color: c.foreground, paddingVertical: 4 },

  // BECOME
  areaLabel:  { fontSize: 11, fontWeight: "800", letterSpacing: 1.5, marginTop: 26, marginBottom: 14 },
  actionText: { fontSize: 23, lineHeight: 33, fontWeight: "700", color: c.foreground, letterSpacing: -0.3 },
  why:        { fontSize: 15, lineHeight: 24, color: c.mutedForeground, marginTop: 18 },

  // LIVE
  summaryLabel: {
    fontSize: 10.5, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 1.4, marginTop: 26, marginBottom: 10,
  },
  summaryValue: { fontSize: 16.5, lineHeight: 26, color: c.foreground, marginBottom: 4 },
  summaryRow: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingVertical: 7 },
  closer: {
    fontSize: 20, lineHeight: 29, fontWeight: "700", color: c.foreground,
    marginTop: 40, textAlign: "center", letterSpacing: -0.3,
  },
  quiet: {
    fontSize: 15, lineHeight: 24, color: c.mutedForeground,
    marginTop: 40, textAlign: "center",
  },

  // ── The day's anchor ──────────────────────────────────────────────────────
  // The chosen word, at the size of a decision rather than of a summary line.
  identityHero: {
    fontSize: 38, lineHeight: 44, fontWeight: "800",
    color: c.foreground, letterSpacing: -1, marginBottom: 4,
  },

  // ── TODAY'S FOUNDATION ────────────────────────────────────────────────────
  // The citation leads in blue, the verse follows in the same italic the
  // RECEIVE card uses — one Scripture treatment across the app, no second one.
  foundationRef:   { fontSize: 13.5, fontWeight: "800", letterSpacing: 0.3 },
  foundationVerse: {
    fontSize: 18, lineHeight: 29, fontWeight: "600", fontStyle: "italic",
    color: c.foreground, marginTop: 10,
  },


  option: {
    borderWidth: 1, borderColor: c.border, borderRadius: 15,
    paddingVertical: 15, paddingHorizontal: 16, marginBottom: 9,
  },
  optionText:  { fontSize: 15.5, lineHeight: 23, color: c.foreground },
  writeOwnBtn: { alignItems: "center", paddingVertical: 14, marginTop: 4 },
  writeOwnText:{ fontSize: 14.5, fontWeight: "700" },

  // BECOME
  identityCell: {
    width: "48%", borderWidth: 1, borderColor: c.border, borderRadius: 15,
    paddingVertical: 14, paddingHorizontal: 13,
  },
  identityWord:    { fontSize: 16, fontWeight: "800", color: c.foreground, letterSpacing: -0.2 },
  identityMeaning: { fontSize: 12.5, lineHeight: 17, color: c.mutedForeground, marginTop: 4 },

  // LIVE recap
  recapBlock: {
    marginTop: 34, paddingTop: 22,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border,
  },
  recapLine:  { marginTop: 12 },
  recapLabel: { fontSize: 11, fontWeight: "700", color: c.mutedForeground, letterSpacing: 0.6 },
  recapValue: { fontSize: 15, lineHeight: 22, color: c.foreground, marginTop: 3 },

  // REFLECT
  question: { fontSize: 16, fontWeight: "700", color: c.foreground, marginBottom: 10, lineHeight: 23 },
  answer: {
    fontSize: 16, lineHeight: 24, color: c.foreground, minHeight: 52,
    borderBottomWidth: 1, borderBottomColor: c.border, paddingBottom: 10,
    textAlignVertical: "top",
  },
  completeLabel: {
    fontSize: 11, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 1.6, textAlign: "center", marginBottom: 22,
  },
  completeBody: {
    fontSize: 21, lineHeight: 32, fontWeight: "700", color: c.foreground,
    textAlign: "center", letterSpacing: -0.3,
  },
  completeRef: { fontSize: 14, color: c.mutedForeground, textAlign: "center", marginTop: 26 },

  cta:     { alignItems: "center", justifyContent: "center", paddingVertical: 18, borderRadius: 16 },
  // ── Fallbacks ─────────────────────────────────────────────────────────────
  // So a step can never present an empty screen again.
  fallback: {
    flex: 1, alignItems: "center", justifyContent: "center",
    paddingHorizontal: 32, gap: 14,
  },
  fallbackText:  { fontSize: 15, color: c.mutedForeground, marginTop: 4 },
  fallbackTitle: {
    fontSize: 20, lineHeight: 29, fontWeight: "800", color: c.foreground,
    textAlign: "center", letterSpacing: -0.4,
  },
  fallbackCta: {
    marginTop: 10, paddingVertical: 15, paddingHorizontal: 34,
    borderRadius: 18, backgroundColor: c.primary,
  },
  fallbackCtaText: { fontSize: 13, fontWeight: "800", color: c.onPrimary, letterSpacing: 1.1 },
  fallbackLink:     { paddingVertical: 10 },
  fallbackLinkText: { fontSize: 12.5, fontWeight: "800", color: c.mutedForeground, letterSpacing: 1.1 },

  ctaText: { fontSize: 15.5, fontWeight: "700", color: "#fff", letterSpacing: 0.2 },
});
