import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View, Text, Animated, Pressable, StyleSheet, ScrollView,
  type NativeScrollEvent, type NativeSyntheticEvent,
} from "react-native";

import type { FullThemeColors } from "../context/ThemeContext";
import { haptic } from "../lib/haptics";

// ─────────────────────────────────────────────────────────────────────────────
// The BECOME wheel.
//
// An iPhone-style picker: five words in view, one fixed selection band, and the
// identities moving through it. Not a list with a highlighted row — the band
// never moves, which is what makes it read as a picker.
//
// ── One source of truth for position ─────────────────────────────────────────
//
// The scroll offset. Nothing else. Every visual that depends on position — the
// fade, the scale, which word is blue — is an INTERPOLATION of that one
// `Animated.Value`, driven natively. There is no React state tracking the
// scroll, so during a drag this component renders zero times and cannot fight
// the finger. The parent is told only once the wheel has settled.
//
// ── One word, one Text ───────────────────────────────────────────────────────
//
// This was a two-layer picker: the whole column drawn plain, and drawn again in
// blue inside a clipped band window. Both layers were opaque at the centre, so
// the selected word rendered TWICE, stacked — which read as doubled and blurry.
//
// There is now exactly one `Text` per identity and its style switches on
// `selected`. The cost is one state update per word crossed, which re-renders
// two memoised rows — the fade and scale stay native interpolations, and the
// parent is still told nothing until the wheel rests.
//
// ── Snapping ─────────────────────────────────────────────────────────────────
//
// `snapToInterval` + `decelerationRate="fast"` is the native picker pairing. It
// applies only once the finger is gone: a drag is 1:1, a flick coasts, and the
// nearest word settles into the band.
// ─────────────────────────────────────────────────────────────────────────────

/** Row height, and the unit the selection maths works in. */
export const ROW_HEIGHT = 52;
/** Words in view: the centre, plus two above and two below. */
export const VISIBLE_ROWS = 5;
/** The wheel's own height. Fixed — it is a picker, not a page-filling list. */
export const WHEEL_HEIGHT = ROW_HEIGHT * VISIBLE_ROWS;
/** Empty space above the first word so it can reach the band. Two rows. */
const PAD = (WHEEL_HEIGHT - ROW_HEIGHT) / 2;

/** Which word is in the band at this scroll offset. */
export function indexAtOffset(y: number, count: number): number {
  return Math.max(0, Math.min(Math.round(y / ROW_HEIGHT), count - 1));
}

/**
 * How present a word is, by distance from the band.
 *
 * Centre full, the neighbours a little dimmer, the pair beyond them
 * significantly faded, and nothing past that.
 */
function fadeFor(scrollY: Animated.Value, i: number) {
  const at = (n: number) => (i + n) * ROW_HEIGHT;
  return {
    opacity: scrollY.interpolate({
      inputRange:  [at(-3), at(-2), at(-1), at(0), at(1), at(2), at(3)],
      outputRange: [0, 0.16, 0.5, 1, 0.5, 0.16, 0],
      extrapolate: "clamp",
    }),
    transform: [{
      scale: scrollY.interpolate({
        inputRange:  [at(-2), at(-1), at(0), at(1), at(2)],
        outputRange: [0.84, 0.92, 1, 0.92, 0.84],
        extrapolate: "clamp",
      }),
    }],
  };
}

export type IdentityListProps = {
  options: readonly string[];
  /** The settled choice. Read on open; written back when the wheel rests. */
  value: string;
  onChange: (word: string) => void;
  colors: FullThemeColors;
  /**
   * Handed up so the horizontal pager's pan can be declared SIMULTANEOUS with
   * this scroll rather than competing with it — otherwise the pager holds the
   * touch while it decides, and the wheel lags at the start of every drag.
   */
  scrollRef?: React.Ref<ScrollView>;
};

/**
 * One word. ONE `Text`, whose style switches on `selected`.
 *
 * Memoised, so a word crossing the band re-renders the two rows whose
 * `selected` actually changed rather than all fifty-four.
 */
const Word = memo(function Word({ word, selected, plain, chosen, onPress }: {
  word: string; selected: boolean;
  plain: TextStyleProp; chosen: TextStyleProp;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={S_ROW}
      accessibilityRole="radio" accessibilityState={{ selected }} accessibilityLabel={word}>
      <Text numberOfLines={1} style={selected ? chosen : plain}>{word}</Text>
    </Pressable>
  );
});
type TextStyleProp = React.ComponentProps<typeof Text>["style"];
const S_ROW = { height: ROW_HEIGHT, justifyContent: "center" } as const;

export function IdentityList({ options, value, onChange, colors, scrollRef }: IdentityListProps) {
  const S = useMemo(() => makeStyles(colors), [colors]);
  const own = useRef<ScrollView>(null);
  const ref = (scrollRef as React.RefObject<ScrollView>) ?? own;

  /** THE source of truth. Everything positional interpolates from this. */
  const scrollY = useRef(new Animated.Value(0)).current;

  /** True from touch-down until the wheel finally rests. */
  const dragging = useRef(false);
  /** The last word handed upward, so this component ignores its own echo. */
  const emitted  = useRef<string | null>(null);
  /**
   * Which word is in the band.
   *
   * A ref for the scroll listener to compare against without re-closing, and
   * state so the row can paint itself blue. Set only when the index actually
   * changes — once per word crossed, never per frame.
   */
  const atBand = useRef(Math.max(0, options.indexOf(value)));
  const [active, setActive] = useState(atBand.current);

  const onScroll = useMemo(() => Animated.event(
    [{ nativeEvent: { contentOffset: { y: scrollY } } }],
    {
      useNativeDriver: true,
      // A tick per word as it passes the band. This is the ONLY JS that runs
      // during a drag, and it touches no state.
      listener: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        const i = indexAtOffset(e.nativeEvent.contentOffset.y, options.length);
        if (i === atBand.current) return;
        atBand.current = i;
        haptic("light");
        setActive(i);
      },
    },
  ), [options.length, scrollY]);

  const scrollToIndex = useCallback((i: number, animated: boolean) => {
    ref.current?.scrollTo({ y: i * ROW_HEIGHT, animated });
  }, [ref]);

  // Only for a change from OUTSIDE, and never mid-gesture.
  useEffect(() => {
    if (dragging.current || value === emitted.current) return;
    const i = Math.max(0, options.indexOf(value));
    atBand.current = i;
    setActive(i);
    scrollToIndex(i, false);
  }, [value]);   // eslint-disable-line react-hooks/exhaustive-deps

  const onBegin = useCallback(() => { dragging.current = true; }, []);

  /** Hand the settled word upward. Both end events, so a slow release and a
   *  flick are both covered; committing the same word twice is a no-op. */
  const commit = useCallback(() => {
    dragging.current = false;
    const word = options[atBand.current];
    if (!word || word === value) return;
    emitted.current = word;
    onChange(word);
  }, [onChange, options, value]);

  const pick = useCallback((i: number) => {
    atBand.current = i;
    setActive(i);
    scrollToIndex(i, true);
    const word = options[i];
    if (word !== value) { emitted.current = word; haptic("light"); onChange(word); }
  }, [onChange, options, value, scrollToIndex]);

  return (
    <View style={S.wheel} accessibilityRole="radiogroup"
      accessibilityLabel="Who do you need to be today">

      {/* The band. Fixed, narrower than the wheel, and never moves. */}
      <View style={S.band} pointerEvents="none" />

      <Animated.ScrollView
        ref={ref as never}
        style={StyleSheet.absoluteFill}
        contentContainerStyle={S.content}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
        onScrollBeginDrag={onBegin}
        onScrollEndDrag={commit}
        onMomentumScrollEnd={commit}
        // The native picker pairing. Applies only after the finger lifts.
        snapToInterval={ROW_HEIGHT}
        snapToAlignment="start"
        decelerationRate="fast"
        nestedScrollEnabled
      >
        {options.map((word, i) => (
          <Animated.View key={word} style={fadeFor(scrollY, i)}>
            <Word
              word={word}
              selected={i === active}
              plain={S.word}
              chosen={S.wordSelected}
              onPress={() => pick(i)}
            />
          </Animated.View>
        ))}
      </Animated.ScrollView>

    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  wheel: { height: WHEEL_HEIGHT, alignSelf: "stretch" },

  content: { paddingVertical: PAD },

  // Compact rather than a full-width banner.
  band: {
    position: "absolute", top: PAD, height: ROW_HEIGHT,
    left: 44, right: 44,
    borderRadius: 14,
    backgroundColor: c.primarySoft,
  },


  word: {
    fontSize: 21, letterSpacing: -0.3, textAlign: "center",
    color: c.foreground, fontWeight: "600",
  },
  wordSelected: {
    fontSize: 21, letterSpacing: -0.3, textAlign: "center",
    color: c.primaryText, fontWeight: "800",
  },
});
