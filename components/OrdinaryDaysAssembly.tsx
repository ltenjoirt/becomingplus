import React, { useEffect, useMemo, useRef } from "react";
import { View, StyleSheet, Animated, Easing, Platform } from "react-native";

import type { FullThemeColors } from "../context/ThemeContext";

// ─────────────────────────────────────────────────────────────────────────────
// Ordinary days, assembling.
//
// Eleven small blocks drift in from where they were scattered and settle into a
// Becoming+ "+". Each one turns from grey to blue as it lands.
//
//        ░           ▓
//     ░     ░        ▓
//   ░   ░      →   ▓▓▓▓▓
//     ░    ░        ▓
//        ░          ▓
//
// small choices  →  repeated actions  →  identity
//
// ── Why it is built this way ─────────────────────────────────────────────────
//
// Every piece is the SAME size and shape. None is the important one; the "+"
// only exists because all of them arrived. That is the argument the screen is
// making, so the graphic had to be able to make it too — which a single image
// could not.
//
// Colour cannot run on the native driver, so each piece is two stacked blocks:
// a grey one that is always there, and a blue one above it whose OPACITY is
// animated. Fading the blue in reads as the piece changing colour, and brings
// its glow with it, while staying entirely off the JS thread.
// ─────────────────────────────────────────────────────────────────────────────

const COLS = 5;
const ROWS = 7;
const BW = 22;          // block width — wider than tall, so they read as pieces
const BH = 12;
const GAP = 8;

const W = COLS * BW + (COLS - 1) * GAP;   // 142
const H = ROWS * BH + (ROWS - 1) * GAP;   // 132

const MID_COL = Math.floor(COLS / 2);
const MID_ROW = Math.floor(ROWS / 2);

/** The eleven cells that make a "+": the middle column and the middle row. */
const CELLS = (() => {
  const out: { col: number; row: number }[] = [];
  for (let row = 0; row < ROWS; row++) out.push({ col: MID_COL, row });
  for (let col = 0; col < COLS; col++) if (col !== MID_COL) out.push({ col, row: MID_ROW });
  return out;
})();

/**
 * Where a piece starts, before it belongs anywhere.
 *
 * Deterministic — pushed outward from the centre by a fixed per-index amount
 * rather than a random one, so the animation is identical every run and can be
 * reasoned about instead of watched.
 */
function scatterOf(i: number, col: number, row: number) {
  // Deliberately SHORT travel. A wide scatter looked livelier in isolation but
  // threw pieces above the field and into the progress bar for the first
  // second — and a piece drifting a little is calmer than one flying in, which
  // is what the screen is asking for.
  const dx = (col - MID_COL) * 8 + ((i * 37) % 13) - 6;
  const dy = (row - MID_ROW) * 5 + ((i * 53) % 13) - 6;
  return { dx, dy };
}

const PIECE_MS = 720;
const STAGGER_MS = 130;
const START_DELAY_MS = 220;
/** A couple of pieces start faintly lit, so the blue is a promise, not a shock. */
const PRELIT = new Set([0, 6]);

export function OrdinaryDaysAssembly({ active, colors }: {
  active: boolean;
  colors: FullThemeColors;
}) {
  const S = useMemo(() => makeStyles(colors), [colors]);

  // One value per piece: 0 = scattered and grey, 1 = in place and blue.
  const progress = useRef(CELLS.map(() => new Animated.Value(0))).current;
  const played = useRef(false);

  useEffect(() => {
    if (!active || played.current) return;
    played.current = true;

    const run = Animated.sequence([
      Animated.delay(START_DELAY_MS),
      Animated.stagger(
        STAGGER_MS,
        progress.map(v => Animated.timing(v, {
          toValue: 1,
          duration: PIECE_MS,
          // Decelerating only — pieces arrive and stop. No overshoot, because a
          // bounce would make them feel dropped rather than placed.
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        })),
      ),
    ]);
    run.start();
    return () => run.stop();
  }, [active, progress]);

  return (
    <View
      style={S.wrap}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={S.field}>
        {CELLS.map((cell, i) => {
          const { dx, dy } = scatterOf(i, cell.col, cell.row);
          const p = progress[i];
          return (
            <Animated.View
              key={`${cell.col}-${cell.row}`}
              style={[
                S.piece,
                {
                  left: cell.col * (BW + GAP),
                  top: cell.row * (BH + GAP),
                  transform: [
                    { translateX: p.interpolate({ inputRange: [0, 1], outputRange: [dx, 0] }) },
                    { translateY: p.interpolate({ inputRange: [0, 1], outputRange: [dy, 0] }) },
                  ],
                },
              ]}
            >
              {/* Always present, barely there — the piece before it means anything. */}
              <View style={S.grey} />
              {/* Fades in as the piece lands, carrying the glow with it. */}
              <Animated.View
                style={[
                  S.blue,
                  {
                    opacity: p.interpolate({
                      inputRange: [0, 1],
                      outputRange: [PRELIT.has(i) ? 0.22 : 0, 1],
                    }),
                  },
                ]}
              />
            </Animated.View>
          );
        })}
      </View>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  wrap:  { alignItems: "center", alignSelf: "stretch" },
  field: { width: W, height: H },

  piece: { position: "absolute", width: BW, height: BH },

  grey: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 2,
    backgroundColor: c.mutedForeground,
    opacity: 0.22,
  },
  blue: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 2,
    backgroundColor: c.primary,
    shadowColor: c.primary,
    shadowOpacity: 0.75,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 0 },
    ...(Platform.OS === "android" ? { elevation: 4 } : null),
  },
});
