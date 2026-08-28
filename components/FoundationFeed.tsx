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
  key: "devotional" | "tip" | "practice";
  /** The small uppercase heading above the words. */
  label: string;
  text: string;
  /**
   * Devotional only: the supporting passage, shown above the devotional.
   *
   * The verse and the explanation now share one screen, so the passage is set
   * as supporting text rather than as the headline — the devotional is what
   * this screen is for, and two competing headlines would fit on no phone.
   */
  scriptureText?: string | null;
  /** Devotional only: the citation under the passage. */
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
  tip: string; practice: string;
}): FoundationSlide[] {
  const out: FoundationSlide[] = [];

  // ── DEVOTIONAL — identity, scripture and explanation on one screen ────────
  //
  // Scripture used to be its own slide and THOUGHT another. The devotional now
  // does the work THOUGHT did — it says what the word means — so keeping both
  // asked the reader to swipe through two screens making the same point.
  //
  // The passage stays because the devotional is grounded in it; it is set as
  // supporting text above the explanation rather than as a headline of its own.
  // A passage with a reference but no licensed text still belongs here — the
  // citation alone is a real answer, and it is what the flow already falls back
  // to when a translation cannot be embedded.
  const verse = o.scripture?.text?.trim();
  const ref   = o.scripture?.reference?.trim();
  if (o.devotional?.trim()) {
    out.push({
      key: "devotional", label: "DEVOTIONAL",
      text: o.devotional.trim(),
      scriptureText: verse || (ref ? `This passage is at ${ref}.` : null),
      reference: verse && ref ? `${ref} (${o.scripture?.abbreviation})` : ref || null,
      credit: verse ? o.scripture?.attribution ?? null : null,
    });
  }

  if (o.tip.trim())      out.push({ key: "tip",      label: "TIP",    text: o.tip.trim() });
  // `key` stays "practice" — it is the data key the day record and the panel
  // ordering are built on. Only the displayed label changed.
  if (o.practice.trim()) out.push({ key: "practice", label: "ACTION", text: o.practice.trim() });
  return out;
}

export function FoundationFeed({
  identity, onIdentityTap, scripture, bundle, tip, practice, onPractice, ctaLabel,
  onSlideChange, guidedCue, scrollEnabled = true, colors, topInset, bottomInset,
}: FoundationFeedProps) {
  const S = useMemo(() => makeStyles(colors), [colors]);
  const slides = useMemo(
    () => foundationSlides({
      scripture,
      devotional: bundle?.devotional,
      tip: bundle?.tip ?? tip,
      practice: bundle?.action ?? practice,
    }),
    [scripture, bundle, tip, practice],
  );

  const { height: WINDOW_H } = useWindowDimensions();
  const pager = useRef<ScrollView>(null);
  const [index, setIndex] = useState(0);

  // Measured rather than computed, for the same reason the Carry feed measures
  // it: subtracting a header and two safe-area insets by hand is how paging ends
  // up a few points out on one device and correct on another.
  const [viewportH, setViewportH] = useState(0);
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

  // ── A new identity starts the day again ───────────────────────────────────
  //
  // Every slide is an answer to the word at the top, so changing the word
  // invalidates all four. Both the counter and the scroll offset are reset:
  // resetting only one would leave the dots reading 1 / 4 with the third slide
  // on screen. Not animated — this is a different day's answer arriving, not
  // the user moving through the one they were reading.
  React.useEffect(() => {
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

      {/* Four dots, so the depth of the flow is visible from the first screen.
          Same shape as the step dots the original flow uses. */}
      <View style={S.dots}>
        {slides.map((s, i) => (
          <View key={s.key} style={[
            S.dot,
            i === last && { backgroundColor: colors.primary, width: 18 },
          ]} />
        ))}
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
        scrollEnabled={scrollEnabled}
        scrollEventThrottle={16}
        style={{ flex: 1 }}
      >
        {slides.map(slide => (
          <View
            key={slide.key}
            style={[S.page, { height: pageH }]}
            accessible
            accessibilityLabel={`${slide.label}. ${slide.text}${slide.reference ? `. ${slide.reference}` : ""}`}
          >
            <Text style={[S.kind, { color: colors.purple }]}>{slide.label}</Text>

            <Text style={[
              S.prompt,
              slide.text.length > LONG_TEXT && S.promptLong,
              slide.text.length > VERY_LONG_TEXT && S.promptVeryLong,
              // A devotional sharing the screen with a passage gets the
              // smallest step regardless of its own length, so the pair fits a
              // single page on a small phone without the pager clipping.
              !!slide.scriptureText && S.promptVeryLong,
            ]}>
              {slide.text}
            </Text>

            {/* The passage sits UNDER the devotional it grounds, with its
                citation and credit directly beneath it — the reader meets the
                explanation first and the verse as its footing. Set in the
                supporting size so the two blocks read as explanation-then-verse
                rather than as two headlines competing for one screen. */}
            {!!slide.scriptureText && (
              <>
                <Text style={S.verse}>{slide.scriptureText}</Text>
                {!!slide.reference && <Text style={S.verseRef}>{slide.reference}</Text>}
                {!!slide.credit    && <Text style={S.credit}>{slide.credit}</Text>}
              </>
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
          </View>
        ))}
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
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: c.border },

  // ── A slide ───────────────────────────────────────────────────────────────
  // Centred both ways, with generous side margins, and no surface of its own.
  page: {
    justifyContent: "center", alignItems: "center",
    paddingHorizontal: 38, paddingBottom: 56,
  },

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
