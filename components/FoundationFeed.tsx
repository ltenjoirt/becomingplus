import React, { useMemo, useRef, useState } from "react";
import {
  View, Text, Pressable, StyleSheet, ScrollView, Animated, Easing,
  useWindowDimensions,
  type NativeScrollEvent, type NativeSyntheticEvent,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import type { FullThemeColors } from "../context/ThemeContext";
import type { DisplayScripture } from "../lib/proverbOfTheDay";
import { haptic } from "../lib/haptics";
import { SWIPE_CUE } from "../constants/onboardingFlow";
import { FOUNDATION_STEP_LABELS, type FoundationSlideKey } from "../lib/todayFlow";

// ─────────────────────────────────────────────────────────────────────────────
// TODAY'S FOUNDATION, as a feed.
//
//   ┌───────────────────────────┐
//   │         RELIABLE ˅        │
//   │         · · · ·           │
//   │                           │
//   │         SCRIPTURE         │
//   │                           │
//   │   "Whoever is faithful    │
//   │    in little is also      │
//   │    faithful in much."     │
//   │                           │
//   │        Luke 16:10         │
//   │                           │
//   │        Swipe up ⌃         │
//   └───────────────────────────┘
//
// Four screens — SCRIPTURE, THOUGHT, TIP, PRACTICE — and one button, on the
// last one. Everything else is a swipe.
//
// ── This is presentation only ────────────────────────────────────────────────
//
// This component owns NO state that outlives it and writes nothing. The
// identity, the passage, the devotional, the tip and the action are all handed in
// by app/today.tsx, which still selects them exactly as it always has. The
// single button calls `onPractice` and that is the caller's existing completion
// path — so the test cannot drift from the real flow's data or its rules.
//
// ── Why a paging ScrollView ──────────────────────────────────────────────────
//
// Same choice, and the same reason, as the Carry feed in app/(tabs)/index.tsx:
// vertical paging is what it does natively, including the rubber-band at both
// ends and the momentum that makes a flick feel like a flick. A pan gesture
// would have to re-implement all of that to arrive back where this starts.
//
// ── The whole screen is the card ─────────────────────────────────────────────
//
// No surface, no border, no radius. The page is the background with the words
// centred on it — a card drawn inside a screen would read as a thing being
// presented, and the point of this layout is that there is nothing between the
// reader and the sentence. The margins are the design: a shorter line is read
// more slowly.
// ─────────────────────────────────────────────────────────────────────────────

/** A long line steps down a size rather than running past the fold. */
const LONG_TEXT = 88;
/** Longer still — a full verse rather than a sentence. */
const VERY_LONG_TEXT = 200;

export type FoundationSlide = {
  key: FoundationSlideKey;
  /** The small uppercase heading above the words. */
  label: string;
  text: string;
  /** Scripture only: the citation under the passage. */
  reference?: string | null;
  /** Scripture only: the translation's required credit line. */
  credit?: string | null;
};

export type FoundationFeedProps = {
  /**
   * The word the whole flow is currently answering — committed, or the one
   * being previewed. Displayed at the top and reported back by `onIdentityTap`;
   * this component never decides it.
   */
  identity: string;
  /** Open the identity selector. Nothing is saved until PRACTICE. */
  onIdentityTap: () => void;
  /** Exactly what RECEIVE renders — the same `scriptureForDisplay` result. */
  scripture: DisplayScripture | null;
  tip: string;
  practice: string;
  /**
   * SPEAK LIFE — the affirmation for the identity this Foundation is for.
   *
   * Selected by the caller from the same identity-anchored content the rest of
   * the flow uses, so it is the chosen word's affirmation and never a general
   * one. Empty simply drops the slide, exactly as an empty tip does.
   */
  speakLife?: string;
  /** Whether the affirmation is already bookmarked. Drawn filled if so. */
  speakLifeSaved?: boolean;
  /** Save/unsave the affirmation. Absent hides the button. */
  onSaveSpeakLife?: () => void;
  /** Share the affirmation as its PNG card. Absent hides the button. */
  onShareSpeakLife?: () => void;
  /**
   * Which slide to open on — an index into the slides this day actually has.
   *
   * The Foundation is resumable: closing the app on SPEAK LIFE and reopening it
   * must come back to SPEAK LIFE. The caller resolves the stored marker (see
   * `resumeFoundationSlide`); this component only obeys it, once, on mount.
   */
  initialSlide?: number;
  /** The one action: the caller's existing "this day is complete" path. */
  onPractice: () => void;
  /**
   * The day's whole lesson, loaded as one object.
   *
   * Three separate props invited three separate lookups, which is how the
   * devotional, the tip and the action came to be about different things on the
   * same morning. Taking the bundle whole makes that impossible here.
   */
  bundle?: { devotional: string; tip: string; action: string } | null;
  ctaLabel: string;
  /**
   * Which slide is on screen, reported as it changes.
   *
   * ONBOARDING uses it to open that stage's explanation. RECEIVE, CARRY and
   * LIVE are slides of this one component rather than screens of their own, so
   * there is no navigation event for a caller to hang a guide on. Optional, and
   * the daily flow passes nothing.
   */
  onSlideChange?: (key: FoundationSlide["key"], index: number) => void;
  /**
   * ONBOARDING ONLY — the loud version of the swipe cue.
   *
   * The daily flow keeps the quiet "Swipe up", because by then the gesture has
   * been learned. A first-time user has not learned it, and it is the one
   * gesture this whole flow depends on, so during the tutorial the cue says
   * what to do in full and animates in the direction it means.
   */
  guidedCue?: boolean;
  /**
   * False while an explanation is open, so the content cannot be swiped out
   * from under it.
   */
  scrollEnabled?: boolean;
  colors: FullThemeColors;
  topInset: number;
  bottomInset: number;
};

/**
 * The slides, in order, skipping any the day genuinely has no content for.
 *
 * Every identity in the library ships well over the minimum of each kind, so in
 * practice this is always four. It filters anyway: a missing piece should cost
 * the user that one slide, not leave them swiping onto a blank screen.
 */
export function foundationSlides(o: {
  scripture: FoundationFeedProps["scripture"];
  devotional?: string;
  speakLife?: string;
  tip: string; practice: string;
}): FoundationSlide[] {
  const out: FoundationSlide[] = [];

  // ── SCRIPTURE first, then the DEVOTIONAL that explains it ────────────────
  //
  // These were one screen for a while, with the passage set as supporting text
  // beneath the explanation. Reading it back, that asked the reader to take in
  // an interpretation of a verse they had not read yet.
  //
  // So they are two screens again, in the order the reader needs: the passage
  // on its own, then a swipe to what it means. Each gets a full page, which
  // also means neither has to be shrunk to fit beside the other.
  //
  // A passage with a citation but no licensed text still earns its slide — the
  // reference alone is a real answer, and it is what the flow already falls
  // back to when a translation cannot be embedded.
  const verse = o.scripture?.text?.trim();
  const ref   = o.scripture?.reference?.trim();
  if (verse || ref) {
    out.push({
      key: "scripture", label: "SCRIPTURE",
      text: verse || `This passage is at ${ref}.`,
      reference: verse && ref ? `${ref} (${o.scripture?.abbreviation})` : ref || null,
      credit: verse ? o.scripture?.attribution ?? null : null,
    });
  }

  if (o.devotional?.trim()) {
    out.push({ key: "devotional", label: "DEVOTIONAL", text: o.devotional.trim() });
  }

  // ── SPEAK LIFE, between the teaching and the takeaway ────────────────────
  //
  // It was on the main screen, in a rotation with a thought and a tip, which
  // put an affirmation for the identity somewhere the identity was not the
  // subject. Here it follows the devotional that just explained the verse and
  // precedes the practical CARRY — read what it means, say it, then carry it.
  //
  // Same slide as the others: no card, no surface, the words on the page. What
  // it adds is Save and Share, because an affirmation is the one piece of this
  // flow a person wants to keep or send.
  if (o.speakLife?.trim()) {
    out.push({ key: "speak_life", label: "SPEAK LIFE", text: o.speakLife.trim() });
  }

  // `key` stays "tip" — it is the data key the day record and the panel
  // ordering are built on. Only the displayed label changed, to match the
  // flow the app names everywhere else: RECEIVE → CARRY → ACTION → REFLECT.
  if (o.tip.trim())      out.push({ key: "tip",      label: "CARRY",  text: o.tip.trim() });
  // `key` stays "practice" — it is the data key the day record and the panel
  // ordering are built on. Only the displayed label changed.
  if (o.practice.trim()) out.push({ key: "practice", label: "ACTION", text: o.practice.trim() });
  return out;
}

export function FoundationFeed({
  identity, onIdentityTap, scripture, bundle, tip, practice, onPractice, ctaLabel,
  speakLife, speakLifeSaved, onSaveSpeakLife, onShareSpeakLife, initialSlide = 0,
  onSlideChange, guidedCue, scrollEnabled = true, colors, topInset, bottomInset,
}: FoundationFeedProps) {
  const S = useMemo(() => makeStyles(colors), [colors]);
  const slides = useMemo(
    () => foundationSlides({
      scripture,
      devotional: bundle?.devotional,
      speakLife,
      tip: bundle?.tip ?? tip,
      practice: bundle?.action ?? practice,
    }),
    [scripture, bundle, speakLife, tip, practice],
  );

  const { height: WINDOW_H } = useWindowDimensions();
  const pager = useRef<ScrollView>(null);
  // Opened where the day was left. Clamped, because the slides available today
  // are not necessarily the ones available when the marker was written.
  const opensAt = Math.min(Math.max(0, initialSlide), Math.max(0, slides.length - 1));
  const [index, setIndex] = useState(opensAt);

  // Measured rather than computed, for the same reason the Carry feed measures
  // it: subtracting a header and two safe-area insets by hand is how paging ends
  // up a few points out on one device and correct on another.
  const [viewportH, setViewportH] = useState(0);

  // ── The devotional page scrolls; every other page does not ────────────────
  //
  // Devotionals are written long enough to tell a story, which is more than one
  // page holds. Only that page gets an inner ScrollView, and only when its text
  // genuinely overflows — a short devotional still sits centred and static, so
  // nothing changes for the pages that already fit.
  //
  // `devoOverflows` arms the inner scroll. `devoDragging` locks the PAGER while
  // that inner scroll is being dragged, because two vertical scrolls competing
  // for one gesture is how a swipe meant to read the next paragraph turns into
  // a swipe to the next slide. It releases the moment the drag ends, so paging
  // is never blocked for longer than a single gesture.
  const [devoOverflows, setDevoOverflows] = useState(false);
  const [devoDragging,  setDevoDragging]  = useState(false);
  const [devoViewportH, setDevoViewportH] = useState(0);
  const pageH = Math.max(1, viewportH || WINDOW_H - topInset - bottomInset);

  // ── The swipe cue ─────────────────────────────────────────────────────────
  //
  // Hidden the moment a drag begins — a cue telling someone to do the thing
  // they are already doing is noise — and brought back a beat later if they
  // stopped without going anywhere, which is exactly the moment they need it.
  const [cueHidden, setCueHidden] = useState(false);
  const cueTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hideCue = () => {
    setCueHidden(true);
    if (cueTimer.current) clearTimeout(cueTimer.current);
  };
  const restoreCue = () => {
    if (cueTimer.current) clearTimeout(cueTimer.current);
    cueTimer.current = setTimeout(() => setCueHidden(false), 1200);
  };
  React.useEffect(() => () => {
    if (cueTimer.current) clearTimeout(cueTimer.current);
  }, []);

  const onPaged = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(e.nativeEvent.contentOffset.y / pageH);
    restoreCue();
    if (next === index) return;
    haptic("light");          // the same light tap every other pager here uses
    setIndex(next);
  };

  // ── Landing on the slide the day was left on ──────────────────────────────
  //
  // `index` alone only moves the dots — the ScrollView has to be told. It can
  // only be told once the page height is MEASURED, because scrolling to
  // slide × height with a height of zero scrolls nowhere.
  //
  // Once, and never again: this is a resume, not a position the component is
  // allowed to keep re-asserting while the user swipes.
  const resumed = useRef(false);
  React.useEffect(() => {
    if (resumed.current || viewportH === 0) return;
    resumed.current = true;
    if (opensAt > 0) pager.current?.scrollTo({ y: opensAt * pageH, animated: false });
  }, [viewportH, opensAt, pageH]);

  // ── A new identity starts the day again ───────────────────────────────────
  //
  // Every slide is an answer to the word at the top, so changing the word
  // invalidates all four. Both the counter and the scroll offset are reset:
  // resetting only one would leave the dots reading 1 / 4 with the third slide
  // on screen. Not animated — this is a different day's answer arriving, not
  // the user moving through the one they were reading.
  //
  // Skipped on the FIRST run. Mounting is not a change of identity, and without
  // this the effect would fire once on mount and drag a resumed Foundation back
  // to its first slide — the exact thing the resume exists to prevent.
  const knownIdentity = useRef(identity);
  React.useEffect(() => {
    if (knownIdentity.current === identity) return;
    knownIdentity.current = identity;
    setIndex(0);
    pager.current?.scrollTo({ y: 0, animated: false });
  }, [identity]);

  const last = Math.min(index, Math.max(0, slides.length - 1));

  // Reported after render rather than from the scroll handler, so the caller
  // hears about the FIRST slide too — a guide for RECEIVE has to open when the
  // feed opens, not only once something has been swiped.
  const showing = slides[last]?.key;
  React.useEffect(() => {
    if (showing) onSlideChange?.(showing, last);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showing, last]);

  // ── Arriving ──────────────────────────────────────────────────────────────
  //
  // A short fade, and nothing else. The identity selector is replaced in place
  // — there is no push, no slide and no second screen — so without this the
  // swap is a hard cut. 160ms is enough to read as intentional and too short to
  // feel like an animation.
  //
  // It runs on the root that already exists rather than adding a wrapper: an
  // extra full-screen layer over this flow is exactly what caused the earlier
  // freeze, and one is not needed for an opacity.
  const enter = useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    Animated.timing(enter, {
      toValue: 1, duration: 160, useNativeDriver: true,
    }).start();
  }, [enter]);

  return (
    <Animated.View style={[S.screen, { paddingTop: topInset, opacity: enter }]}>
      {/* ── The identity, and the progress ──────────────────────────────────
          Above every slide and never moving: the content travels, the reason
          it is being shown stays put. Same size, weight, colour and tracking as
          the Carry header, so moving between the two does not restyle the word.

          The chevron is decorative here. Carry's opens the identity library;
          this opens the selector so the word can still be changed while the
          flow is being read — nothing is written until PRACTICE.

          The word looks exactly as it does on Carry — same size, weight, colour
          and tracking. It simply became tappable. It is not a button, and is
          deliberately not styled as one. */}
      <View style={S.header}>
        <Pressable
          onPress={() => { haptic("light"); onIdentityTap(); }}
          hitSlop={12}
          style={({ pressed }) => [S.headerTap, pressed && { opacity: 0.55 }]}
          accessibilityRole="button"
          accessibilityLabel={`${identity}. Choose a different identity.`}
        >
          <Text style={S.headerIdentity}>{identity.toUpperCase()}</Text>
          <Ionicons name="chevron-down" size={11} color={colors.mutedForeground} />
        </Pressable>
      </View>

      {/* ── Six dots, because the Foundation has six steps ──────────────────
          Five of them are the slides below. The sixth is REFLECT, which happens
          tonight rather than now, so it is drawn at half opacity: the depth of
          the whole flow is visible from the first screen without implying there
          is another page to swipe to.

          Same shape and size as before — only the count changed. */}
      <View style={S.dots}>
        {slides.map((s, i) => (
          <View key={s.key} style={[
            S.dot,
            i === last && { backgroundColor: colors.primary, width: 18 },
          ]} />
        ))}
        <View
          style={[S.dot, S.dotLater]}
          accessible
          accessibilityLabel={`${FOUNDATION_STEP_LABELS.reflect}. Tonight.`}
        />
      </View>

      <ScrollView
        ref={pager}
        pagingEnabled
        showsVerticalScrollIndicator={false}
        decelerationRate="fast"
        onLayout={e => setViewportH(e.nativeEvent.layout.height)}
        onMomentumScrollEnd={onPaged}
        onScrollBeginDrag={hideCue}
        onScrollEndDrag={restoreCue}
        scrollEnabled={scrollEnabled && !devoDragging}
        scrollEventThrottle={16}
        style={{ flex: 1 }}
      >
        {slides.map(slide => {
          const scrolls = slide.key === "devotional";
          const Body = (
            <>
            <Text style={[S.kind, { color: colors.purple }]}>{slide.label}</Text>

            <Text style={[
              S.prompt,
              slide.text.length > LONG_TEXT && S.promptLong,
              slide.text.length > VERY_LONG_TEXT && S.promptVeryLong,
            ]}>
              {slide.text}
            </Text>

            {/* The citation and the licence credit, directly under the
                passage they belong to. The verse itself is the headline now,
                so these are the only supporting lines on the screen. */}
            {!!slide.reference && <Text style={S.verseRef}>{slide.reference}</Text>}
            {!!slide.credit    && <Text style={S.credit}>{slide.credit}</Text>}

            {/* ── SPEAK LIFE's two controls ────────────────────────────
                The only slide with anything to press before the last one, and
                they act on the words rather than on the flow: neither advances
                anything, and swiping on is how the step is completed.

                Centred under the affirmation, share then bookmark — the same
                pair, the same order and the same sizes the app uses wherever
                something can be kept or sent. */}
            {slide.key === "speak_life" && (!!onShareSpeakLife || !!onSaveSpeakLife) && (
              <View style={S.slideActions}>
                {!!onShareSpeakLife && (
                  <Pressable
                    onPress={onShareSpeakLife}
                    hitSlop={14}
                    style={({ pressed }) => [S.slideAction, pressed && { opacity: 0.55 }]}
                    accessibilityRole="button"
                    accessibilityLabel="Share this affirmation"
                  >
                    <Ionicons name="share-outline" size={21} color={colors.mutedForeground} />
                  </Pressable>
                )}
                {!!onSaveSpeakLife && (
                  <Pressable
                    onPress={onSaveSpeakLife}
                    hitSlop={14}
                    style={({ pressed }) => [S.slideAction, pressed && { opacity: 0.55 }]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: !!speakLifeSaved }}
                    accessibilityLabel={
                      speakLifeSaved ? "Saved. Tap to remove." : "Save this affirmation"
                    }
                  >
                    <Ionicons
                      name={speakLifeSaved ? "bookmark" : "bookmark-outline"}
                      size={21}
                      color={speakLifeSaved ? colors.primary : colors.mutedForeground}
                    />
                  </Pressable>
                )}
              </View>
            )}

            {/* The only button in the flow, and only on the last screen.
                Deliberately quiet — a filled CTA here would undo the point of
                a screen with nothing on it but the sentence. */}
            {slide.key === "practice" && (
              <Pressable
                onPress={onPractice}
                style={({ pressed }) => [S.cta, pressed && { opacity: 0.55 }]}
                accessibilityRole="button"
                accessibilityLabel={ctaLabel}
              >
                <Text style={[S.ctaText, { color: colors.purple }]}>{ctaLabel}</Text>
              </Pressable>
            )}
            </>
          );

          return (
            <View
              key={slide.key}
              style={[S.page, { height: pageH }]}
              accessible
              accessibilityLabel={`${slide.label}. ${slide.text}${slide.reference ? `. ${slide.reference}` : ""}`}
            >
              {scrolls ? (
                <ScrollView
                  style={S.devoScroll}
                  contentContainerStyle={S.devoScrollBody}
                  showsVerticalScrollIndicator={false}
                  nestedScrollEnabled
                  // Armed only by real overflow, measured rather than guessed —
                  // so a devotional that fits cannot lock the pager at all.
                  scrollEnabled={devoOverflows}
                  onLayout={e => setDevoViewportH(e.nativeEvent.layout.height)}
                  onContentSizeChange={(_w, h) =>
                    setDevoOverflows(devoViewportH > 0 && h > devoViewportH + 1)}
                  onScrollBeginDrag={() => setDevoDragging(true)}
                  onScrollEndDrag={() => setDevoDragging(false)}
                  onMomentumScrollEnd={() => setDevoDragging(false)}
                >
                  {Body}
                </ScrollView>
              ) : Body}
            </View>
          );
        })}
      </ScrollView>

      {/* ── The cue, on its own row, centred ────────────────────────────────
          It used to share a flexDirection: "row" bar with whatever else the
          caller put down here, which laid the two out SIDE BY SIDE and pushed
          the cue into the corner where it clipped. It is a column now, and it
          is the only thing in it: the dots live at the top of the screen, and
          nothing else is allowed into this space.

          `pointerEvents="none"` so a cue sitting over the bottom of a slide
          never eats a touch meant for the content behind it. */}
      <View style={[S.bar, { paddingBottom: bottomInset + 14 }]} pointerEvents="none">
        {!cueHidden && (
          last === 0 ? (
            <SwipeCue guided={!!guidedCue} colors={colors} S={S} />
          ) : last < slides.length - 1 ? (
            <Text style={S.hintText}>{last + 1} / {slides.length}</Text>
          ) : null
        )}
      </View>
    </Animated.View>
  );
}

/**
 * "Swipe up to continue", with a chevron that keeps travelling upward.
 *
 * The animation is the instruction: a first-time user reading two words about a
 * gesture they have never made is being asked to imagine it, and a chevron that
 * repeatedly moves the way their thumb should is not. It runs on the native
 * driver — opacity and translate only — so a loop at the bottom of a paging
 * ScrollView costs nothing on the JS thread the scroll is using.
 */
function SwipeCue({ guided, colors, S }: {
  guided: boolean; colors: FullThemeColors; S: ReturnType<typeof makeStyles>;
}) {
  const rise = useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(rise, {
          toValue: 1, duration: 900, easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(rise, {
          toValue: 0, duration: 0, useNativeDriver: true,
        }),
        Animated.delay(260),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [rise]);

  return (
    <View style={S.cue}>
      <Animated.View style={{
        opacity: rise.interpolate({ inputRange: [0, 0.15, 0.75, 1], outputRange: [0, 1, 1, 0] }),
        transform: [{
          translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [6, -10] }),
        }],
      }}>
        <Ionicons
          name="chevron-up"
          size={guided ? 22 : 15}
          color={guided ? colors.primary : colors.mutedForeground}
        />
      </Animated.View>
      <Text style={[S.cueText, guided && S.cueTextGuided]}>
        {guided ? SWIPE_CUE : "Swipe up"}
      </Text>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.background },

  /* The onboarding-only line. Muted, centred and narrow so it reads as a note
     about the screen rather than as more of the screen's own content. */
  note: {
    fontSize: 13, lineHeight: 19, color: c.mutedForeground,
    textAlign: "center", paddingHorizontal: 32, marginBottom: 14,
  },

  /* SPEAK LIFE's save/share pair. Sits under the affirmation with the same
     44pt targets and the same 24pt gap the main screen uses, so the two
     screens' controls are the same controls. */
  slideActions: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 24, marginTop: 34,
  },
  slideAction: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },

  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    paddingHorizontal: 16, height: 52,
  },
  headerTap: { flexDirection: "row", alignItems: "center", gap: 6 },
  headerIdentity: {
    fontSize: 12, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 2.4, textAlign: "center",
  },

  dots: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 6, height: 20,
  },
  /* REFLECT — a step of the Foundation that is not a slide of this feed. */
  dotLater: { opacity: 0.4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: c.border },

  // ── A slide ───────────────────────────────────────────────────────────────
  // Centred both ways, with generous side margins, and no surface of its own.
  page: {
    justifyContent: "center", alignItems: "center",
    paddingHorizontal: 38, paddingBottom: 56,
  },

  // The devotional's inner scroll. flexGrow keeps a SHORT devotional centred
  // exactly as it was before this existed; a long one starts at the top and
  // scrolls, which is the only way a story-length devotional is readable on
  // one page.
  devoScroll:     { width: "100%" },
  devoScrollBody: { flexGrow: 1, justifyContent: "center", alignItems: "center" },

  // Above the words, so the gap belongs underneath it. Small enough that it
  // introduces the sentence rather than competing with it.
  kind: { fontSize: 10, fontWeight: "800", letterSpacing: 2, marginBottom: 28 },

  prompt: {
    fontSize: 27, lineHeight: 39, fontWeight: "700", color: c.foreground,
    letterSpacing: -0.5, textAlign: "center",
  },
  promptLong:     { fontSize: 23, lineHeight: 34 },
  promptVeryLong: { fontSize: 20, lineHeight: 30 },

  // The supporting passage on the DEVOTIONAL screen. Same family as `prompt`
  // — same colour, alignment and weight relationship — one step quieter, so
  // the verse still reads as Scripture rather than as a caption.
  verse: {
    fontSize: 17, lineHeight: 27, fontWeight: "600", color: c.foreground,
    letterSpacing: -0.2, textAlign: "center", opacity: 0.92,
    // Was the gap under the verse when it sat on top; it is the gap above it
    // now, so the spacing between the two blocks is unchanged.
    marginTop: 26,
  },
  verseRef: {
    fontSize: 12, fontWeight: "700", color: c.mutedForeground,
    letterSpacing: 0.4, textAlign: "center", marginTop: 12,
  },

  credit: {
    fontSize: 10.5, lineHeight: 15, color: c.mutedForeground,
    textAlign: "center", marginTop: 10, opacity: 0.8,
  },

  cta:     { paddingVertical: 14, paddingHorizontal: 18, marginTop: 44 },
  ctaText: { fontSize: 13, fontWeight: "800", letterSpacing: 1.1 },

  /* A COLUMN, and the only thing in this space. See the note at the call site:
     as a row it laid the cue out beside whatever else was here and pushed it
     off the edge. Centred, full width, and inside the bottom safe area, which
     the caller's inset supplies. */
  bar: {
    position: "absolute", left: 0, right: 0, bottom: 0,
    flexDirection: "column", alignItems: "center", justifyContent: "flex-end",
    paddingHorizontal: 26, paddingTop: 10, minHeight: 62,
  },
  /* The chevron sits ABOVE the words, in the direction it is asking for. */
  cue: { alignItems: "center", justifyContent: "flex-end", gap: 3 },
  cueText: {
    fontSize: 11, fontWeight: "700", color: c.mutedForeground,
    letterSpacing: 1.2, textAlign: "center",
  },
  cueTextGuided: { fontSize: 12.5, color: c.foreground, letterSpacing: 1 },
  hintText: {
    fontSize: 11, fontWeight: "700", color: c.mutedForeground,
    letterSpacing: 1.2, textAlign: "center",
  },
});
