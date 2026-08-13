import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet,
  type NativeScrollEvent, type NativeSyntheticEvent,
} from "react-native";

import type { FullThemeColors } from "../context/ThemeContext";
import { haptic } from "../lib/haptics";

// ─────────────────────────────────────────────────────────────────────────────
// The BECOME wheel.
//
// Forty qualities on a vertical picker rather than ten on a grid. The grid was
// the reason there were only ten: a wheel has no such ceiling, and the range of
// who a person might need to be today is wider than a screenful of cards.
//
// ── Choosing, not spinning ───────────────────────────────────────────────────
//
// It does not wrap, it does not fling, and there is no momentum carnival. The
// list is finite and snaps hard to one row, so settling on a word takes a
// deliberate movement — which is the right weight for the one decision the
// user makes all morning.
//
// ── The word is the whole interface ──────────────────────────────────────────
//
// No icons, no colour beyond the brand blue on the centre row, no emoji. What
// is being chosen is a word, so the words carry the screen: the centre one is
// larger and blue, its neighbours are smaller and dimmer, and the rows beyond
// them fade further. Distance from the centre is the only visual language here.
// ─────────────────────────────────────────────────────────────────────────────

/** Row height. Five rows fit the window, so the centre has two either side. */
export const ROW_HEIGHT = 52;
/** Rows visible at once — the centre, plus two above and two below. */
export const VISIBLE_ROWS = 5;
export const WHEEL_HEIGHT = ROW_HEIGHT * VISIBLE_ROWS;

/** How far from the centre a row is, and therefore how present it looks. */
function rowStyleFor(distance: number): { opacity: number; scale: number; weight: "800" | "700" | "600" } {
  if (distance === 0) return { opacity: 1,    scale: 1,    weight: "800" };
  if (distance === 1) return { opacity: 0.55, scale: 0.88, weight: "700" };
  return { opacity: 0.24, scale: 0.8, weight: "600" };
}

export type IdentityWheelProps = {
  options: readonly string[];
  /** The word currently in the centre. */
  value: string;
  onChange: (word: string) => void;
  colors: FullThemeColors;
};

export function IdentityWheel({ options, value, onChange, colors }: IdentityWheelProps) {
  const S = useMemo(() => makeStyles(colors), [colors]);
  const ref = useRef<ScrollView>(null);

  const initial = Math.max(0, options.indexOf(value));
  const [centre, setCentre] = useState(initial);
  /** What the haptic last fired for, so one snap is one tap of feedback. */
  const lastHaptic = useRef(initial);

  // Open on whatever is already chosen rather than at the top — returning to
  // BECOME should find the answer where it was left.
  useEffect(() => {
    const i = options.indexOf(value);
    if (i < 0 || i === centre) return;
    setCentre(i);
    lastHaptic.current = i;
    ref.current?.scrollTo({ y: i * ROW_HEIGHT, animated: false });
  }, [value]);   // eslint-disable-line react-hooks/exhaustive-deps

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.y / ROW_HEIGHT);
    const next = Math.max(0, Math.min(i, options.length - 1));
    if (next === centre) return;
    setCentre(next);
    // One light tick per word crossed — the feel of a dial, not a rattle.
    if (lastHaptic.current !== next) {
      lastHaptic.current = next;
      haptic("light");
    }
  }, [centre, options.length]);

  /** Commit on settle, so the Foundation records a decision, not a scroll. */
  const onSettle = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.y / ROW_HEIGHT);
    const next = options[Math.max(0, Math.min(i, options.length - 1))];
    if (next && next !== value) onChange(next);
  }, [onChange, options, value]);

  const tapRow = (i: number) => {
    ref.current?.scrollTo({ y: i * ROW_HEIGHT, animated: true });
    onChange(options[i]);
  };

  return (
    <View style={S.wrap}>
      {/* The selection band. Two hairlines rather than a filled box: the word
          should be what stands out, not the furniture around it. */}
      <View style={S.band} pointerEvents="none" />

      <ScrollView
        ref={ref}
        style={{ height: WHEEL_HEIGHT }}
        contentContainerStyle={{ paddingVertical: ROW_HEIGHT * 2 }}
        showsVerticalScrollIndicator={false}
        // Hard snap: exactly one word settles in the centre, every time.
        snapToInterval={ROW_HEIGHT}
        snapToAlignment="start"
        decelerationRate="fast"
        // The page around this scrolls vertically too; without this the inner
        // list would fight it on Android and feel stuck.
        nestedScrollEnabled
        scrollEventThrottle={16}
        onScroll={onScroll}
        onMomentumScrollEnd={onSettle}
        onScrollEndDrag={onSettle}
        contentOffset={{ x: 0, y: initial * ROW_HEIGHT }}
        accessibilityRole="adjustable"
        accessibilityLabel="Who do you need to be today"
        accessibilityValue={{ text: options[centre] }}
      >
        {options.map((word, i) => {
          const distance = Math.abs(i - centre);
          const { opacity, scale, weight } = rowStyleFor(distance);
          const selected = distance === 0;
          return (
            <Pressable
              key={word}
              onPress={() => tapRow(i)}
              style={S.row}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={word}
            >
              <Text
                numberOfLines={1}
                style={[
                  S.word,
                  {
                    opacity,
                    fontWeight: weight,
                    transform: [{ scale }],
                    color: selected ? colors.primaryText : colors.foreground,
                  },
                ]}
              >
                {word}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  wrap: { height: WHEEL_HEIGHT, marginTop: 22, justifyContent: "center" },

  band: {
    position: "absolute",
    top: ROW_HEIGHT * 2,
    height: ROW_HEIGHT,
    left: -4, right: -4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: c.border,
    backgroundColor: c.primarySoft,
    borderRadius: 12,
  },

  row:  { height: ROW_HEIGHT, justifyContent: "center" },
  word: { fontSize: 26, letterSpacing: -0.4, textAlign: "center" },
});
