import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View, Text, Pressable, StyleSheet, Animated, Easing, LayoutChangeEvent } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { Ionicons } from "@expo/vector-icons";

import type { FullThemeColors } from "../context/ThemeContext";
import { haptic } from "../lib/haptics";
import {
  monthGrid, weekRow, fromKey, addMonths, monthLabel, isFuture,
  WEEKDAY_SHORT, WEEKDAY_LETTER, WEEKS_SHOWN, DAYS_IN_WEEK,
  type CalendarCell,
} from "../lib/calendarGrid";

// ─────────────────────────────────────────────────────────────────────────────
// ExpandableCalendar — a week strip that pulls down into a month.
//
// ── How the push works ───────────────────────────────────────────────────────
//
// The drawer is laid out ONCE, at its full expanded size, pinned behind the
// page. The page is an opaque sibling painted on top of it and translated down
// by `y`. So the drawer is not resized as it opens — the page slides off it and
// reveals what was always there:
//
//     y = collapsed                    y = expanded
//     ┌──────────────┐                 ┌──────────────┐
//     │ Today        │ header          │ Today        │
//     │ S M T W T F S│ week strip      │  ‹ August ›  │
//     ├──────────────┤ ← page top      │ Sun ... Sat  │
//     │ formation…   │                 │  month grid  │
//     │              │                 │      ▂▂      │ grab handle
//     │  (drawer is  │                 ├──────────────┤ ← page top
//     │   under here)│                 │ formation…   │
//
// That matters because it makes the whole interaction expressible as `opacity`
// and `translateY` — the two things React Native's animation driver can run on
// the native side. Nothing here animates `height`, which would force a Yoga
// layout pass per frame on the JS thread. Sixty frames a second is a property
// of that choice, not of tuning.
//
// The one honest limit: without Reanimated (not a dependency here) the gesture
// callbacks are JS-thread, so the finger-tracking updates hop the bridge each
// frame. The snap animations are fully native. Adding Reanimated would move
// tracking to the UI thread too, at the cost of a native rebuild.
//
// ── Why the page is a child ──────────────────────────────────────────────────
//
// The caller nests its screen inside this component rather than the other way
// round, because the drawer has to own the page's transform to push it. That
// also settles the gesture-conflict question structurally: the drawer sits
// BEHIND the page, so the only part of it that can be touched is the strip
// showing above the page's top edge. A drag starting on the scroll view can
// never reach the pan handler, and the pan handler never has to negotiate with
// the scroll view. There is no `simultaneousHandlers` anywhere.
// ─────────────────────────────────────────────────────────────────────────────

// Collapsed metrics — these reproduce the existing week strip exactly.
const WEEKDAY_LABEL_H = 13;
const CELL            = 34;
const CELL_GAP        = 8;
const WEEK_STRIP_H    = WEEKDAY_LABEL_H + CELL_GAP + CELL;   // 55
const WEEK_STRIP_MB   = 30;
const COLLAPSED_BLOCK = WEEK_STRIP_H + WEEK_STRIP_MB;

// Expanded metrics.
const NAV_H      = 46;
const LABEL_ROW_H = 28;
const ROW_H      = 44;
const GRID_TOP   = 4;
const HANDLE_H   = 30;
const EXPANDED_BLOCK = NAV_H + LABEL_ROW_H + GRID_TOP + ROW_H * WEEKS_SHOWN + HANDLE_H;

// ── The grabber ──────────────────────────────────────────────────────────────
// Two short lines, sized like a sheet indicator. The visible marks are 9pt tall
// altogether, so the touch box is far larger than they are and the finger never
// has to find them exactly.

const HANDLE_TOUCH   = 44;    // invisible grab height
const HANDLE_WIDTH   = 120;   // invisible grab width
const HANDLE_LINE_W  = 24;
const HANDLE_LINE_H  = 3;
const HANDLE_LINE_GAP = 3;
/** Distance from the bottom of the slot to the centre of the two lines. */
const HANDLE_INSET   = 11;

/** One small nudge downward, the first few visits, until the user opens it. */
const HINT_TRAVEL      = 6;
const HINT_MAX_VISITS  = 3;
const HINT_DELAY_MS    = 700;

/** Fraction of the travel past which a release snaps open rather than back. */
const SNAP_THRESHOLD = 0.4;
/** A flick decides direction on its own, regardless of distance covered. */
const FLICK_VELOCITY = 550;

const SPRING = {
  useNativeDriver: true,
  damping: 24,
  stiffness: 280,
  mass: 0.85,
  // A calendar edge that bounces past the content reads as a glitch, not polish.
  overshootClamping: true,
  restDisplacementThreshold: 0.4,
  restSpeedThreshold: 0.4,
};

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

export type ExpandableCalendarProps = {
  /** Currently shown day, `YYYY-MM-DD`. */
  selected: string;
  /** The real today, `YYYY-MM-DD` — ringed when it isn't the selection. */
  today: string;
  onSelectDate: (key: string) => void;
  /** Days with recorded activity, softly filled. */
  activeDates?: string[];
  /** The screen's own title row, kept visible in both states. */
  header?: React.ReactNode;
  colors: FullThemeColors;
  /** Safe-area top, applied inside the drawer above the header. */
  topInset: number;
  /**
   * Where the one-off "you can pull this" hint records its state.
   *
   * A prop rather than a constant so two calendars in one app cannot share — and
   * silently cancel — each other's hint.
   */
  hintKey?: string;
  /** The page. Translated down as the drawer opens. */
  children: React.ReactNode;
};

export function ExpandableCalendar({
  selected, today, onSelectDate, activeDates, header, colors, topInset, children,
  hintKey = "becomingplus_calendar_hint_v1",
}: ExpandableCalendarProps) {
  const S = useMemo(() => makeStyles(colors), [colors]);

  // The header is caller-supplied, so its height is measured rather than
  // assumed. Seeded with a close estimate so the first frame isn't wrong.
  const [headerH, setHeaderH] = useState(() => topInset + 10 + 27 + 22);
  const onHeaderLayout = useCallback((e: LayoutChangeEvent) => {
    const h = Math.round(e.nativeEvent.layout.height);
    setHeaderH(prev => (Math.abs(prev - h) > 0.5 ? h : prev));
  }, []);

  const collapsedY = headerH + COLLAPSED_BLOCK;
  const expandedY  = headerH + EXPANDED_BLOCK;

  const [isOpen, setOpen] = useState(false);
  const openRef = useRef(false);
  const y       = useRef(new Animated.Value(collapsedY)).current;
  // The value at the moment a drag began. Between gestures `y` always rests on
  // exactly one of the two snap points, so this needs no listener on `y` —
  // which is what keeps the animation off the bridge when nothing is moving.
  const baseRef = useRef(collapsedY);

  // Re-seat instantly if the measured header changes (rotation, font scale).
  useEffect(() => {
    y.setValue(openRef.current ? expandedY : collapsedY);
  }, [collapsedY, expandedY, y]);

  // The hint nudges the LINES only, never the touch box — so the grab target
  // never moves under a finger that is already reaching for it.
  const hintY = useRef(new Animated.Value(0)).current;
  const hintState = useRef({ seen: 0, discovered: false });

  const snapTo = useCallback((open: boolean) => {
    if (open !== openRef.current) haptic("light");
    openRef.current = open;
    setOpen(open);
    Animated.spring(y, { ...SPRING, toValue: open ? expandedY : collapsedY }).start();

    // Opening it once is the whole thing the hint exists to teach. Retire it.
    if (open && !hintState.current.discovered) {
      hintState.current = { ...hintState.current, discovered: true };
      AsyncStorage.setItem(hintKey, JSON.stringify(hintState.current)).catch(() => {});
      hintY.stopAnimation(() => hintY.setValue(0));
    }
  }, [collapsedY, expandedY, y, hintKey, hintY]);

  /** Tapping the grabber does exactly what dragging it past the threshold does. */
  const toggle = useCallback(() => snapTo(!openRef.current), [snapTo]);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    AsyncStorage.getItem(hintKey)
      .then(raw => {
        if (cancelled) return;
        if (raw) {
          try { hintState.current = { ...hintState.current, ...JSON.parse(raw) }; } catch {}
        }
        const { seen, discovered } = hintState.current;
        if (discovered || seen >= HINT_MAX_VISITS) return;

        hintState.current = { seen: seen + 1, discovered: false };
        AsyncStorage.setItem(hintKey, JSON.stringify(hintState.current)).catch(() => {});

        // One nudge, after the screen has settled. Not a loop — a repeating
        // affordance stops reading as a hint and starts reading as decoration.
        timer = setTimeout(() => {
          if (cancelled || openRef.current) return;
          Animated.sequence([
            Animated.timing(hintY, {
              toValue: HINT_TRAVEL, duration: 260,
              easing: Easing.out(Easing.quad), useNativeDriver: true,
            }),
            Animated.spring(hintY, {
              toValue: 0, useNativeDriver: true,
              damping: 13, stiffness: 210, mass: 0.7,
            }),
          ]).start();
        }, HINT_DELAY_MS);
      })
      .catch(() => {});

    return () => { cancelled = true; if (timer) clearTimeout(timer); };
  }, [hintKey, hintY]);

  const pan = useMemo(
    () => Gesture.Pan()
      // Vertical intent only: a horizontal swipe belongs to whatever else may
      // want it, and a tap on a date must not be stolen by the drawer.
      .activeOffsetY([-10, 10])
      .failOffsetX([-20, 20])
      .onBegin(() => { baseRef.current = openRef.current ? expandedY : collapsedY; })
      .onUpdate(e => {
        y.setValue(clamp(baseRef.current + e.translationY, collapsedY, expandedY));
      })
      .onEnd(e => {
        const at   = clamp(baseRef.current + e.translationY, collapsedY, expandedY);
        const span = expandedY - collapsedY;
        const progress = span > 0 ? (at - collapsedY) / span : 0;
        if (e.velocityY > FLICK_VELOCITY)       snapTo(true);
        else if (e.velocityY < -FLICK_VELOCITY) snapTo(false);
        else                                    snapTo(progress > SNAP_THRESHOLD);
      }),
    [collapsedY, expandedY, snapTo, y],
  );

  // 0 collapsed → 1 expanded. Computed natively from `y`; every cross-fade below
  // is driven from this one value.
  const progress = useMemo(
    () => y.interpolate({
      inputRange: [collapsedY, Math.max(expandedY, collapsedY + 1)],
      outputRange: [0, 1],
      extrapolate: "clamp",
    }),
    [y, collapsedY, expandedY],
  );

  // Memoised: an interpolation built during render is a new native animation
  // node every time, so recreating these on each render would churn the very
  // graph they exist to keep off the JS thread.
  const weekOpacity = useMemo(() => progress.interpolate({
    inputRange: [0, 0.28], outputRange: [1, 0], extrapolate: "clamp",
  }), [progress]);
  const monthOpacity = useMemo(() => progress.interpolate({
    inputRange: [0.12, 0.52], outputRange: [0, 1], extrapolate: "clamp",
  }), [progress]);
  const sheetOpacity = useMemo(() => progress.interpolate({
    inputRange: [0, 0.18], outputRange: [0, 1], extrapolate: "clamp",
  }), [progress]);
  const sheetShift = useMemo(
    () => Animated.subtract(y, expandedY), [y, expandedY],
  );

  // ── Month paging ───────────────────────────────────────────────────────────
  // The visible month follows the selection, until the user pages away from it.
  const [anchor, setAnchor] = useState(() => fromKey(selected));
  useEffect(() => { setAnchor(fromKey(selected)); }, [selected]);

  const grid = useMemo(() => monthGrid(anchor), [anchor]);
  const week = useMemo(() => weekRow(fromKey(selected)), [selected]);
  const active = useMemo(() => new Set(activeDates ?? []), [activeDates]);
  const todayYear = useMemo(() => fromKey(today).getFullYear(), [today]);

  const pageMonth = useCallback((delta: number) => {
    haptic("light");
    setAnchor(a => addMonths(a, delta));
  }, []);

  const handleSelect = useCallback((key: string) => {
    haptic("light");
    onSelectDate(key);
  }, [onSelectDate]);

  return (
    <View style={S.root}>
      {/* ── The drawer, laid out at full size behind the page ──────────────── */}
      <GestureDetector gesture={pan}>
        <View style={[S.drawer, { height: expandedY }]}>
          {/* Sheet surface. Its BOTTOM edge tracks the page's top edge, so the
              rounded corners follow the finger instead of appearing at the end.
              Translating an oversized surface keeps this on the native driver;
              animating its height would not. */}
          <Animated.View
            pointerEvents="none"
            style={[
              S.sheet,
              { height: expandedY, opacity: sheetOpacity,
                transform: [{ translateY: sheetShift }] },
            ]}
          />

          <View onLayout={onHeaderLayout} style={{ paddingTop: topInset + 10 }}>
            {header}
          </View>

          {/* Collapsed: the existing week strip, unchanged. */}
          <Animated.View
            style={[S.panel, S.weekPanel, { top: headerH, opacity: weekOpacity }]}
            pointerEvents={isOpen ? "none" : "auto"}
            accessibilityElementsHidden={isOpen}
            importantForAccessibility={isOpen ? "no-hide-descendants" : "auto"}
          >
            {/* Rendered BEFORE the dates on purpose. Its 44pt grab box reaches up
                behind the bottom of the date row, and whatever is drawn later wins
                a touch — so the dates keep every one of their own taps and the
                grabber quietly collects the space around them. */}
            <DragHandle onPress={toggle} expanded={false} hintY={hintY} colors={colors} S={S} />

            <View style={S.weekStrip}>
              {week.map(cell => (
                <View key={cell.key} style={S.weekCol}>
                  <Text style={[S.weekdayLetter, cell.key === today && S.weekdayToday]}>
                    {WEEKDAY_LETTER[fromKey(cell.key).getDay()]}
                  </Text>
                  <DayCell
                    cell={cell}
                    selected={cell.key === selected}
                    isToday={cell.key === today}
                    isActive={active.has(cell.key)}
                    future={isFuture(cell.key, today)}
                    dimOutOfMonth={false}
                    onPress={handleSelect}
                    colors={colors}
                    S={S}
                  />
                </View>
              ))}
            </View>
          </Animated.View>

          {/* Expanded: month navigation, weekday labels, grid, handle. */}
          <Animated.View
            style={[S.panel, { top: headerH, opacity: monthOpacity }]}
            pointerEvents={isOpen ? "auto" : "none"}
            accessibilityElementsHidden={!isOpen}
            importantForAccessibility={isOpen ? "auto" : "no-hide-descendants"}
          >
            <DragHandle onPress={toggle} expanded hintY={null} colors={colors} S={S} />

            <View style={S.monthNav}>
              <Pressable
                onPress={() => pageMonth(-1)} hitSlop={16} style={S.navBtn}
                accessibilityRole="button" accessibilityLabel="Previous month"
              >
                <Ionicons name="chevron-back" size={20} color={colors.foreground} />
              </Pressable>
              <Text style={S.monthTitle}>{monthLabel(anchor, todayYear)}</Text>
              <Pressable
                onPress={() => pageMonth(1)} hitSlop={16} style={S.navBtn}
                accessibilityRole="button" accessibilityLabel="Next month"
              >
                <Ionicons name="chevron-forward" size={20} color={colors.foreground} />
              </Pressable>
            </View>

            <View style={S.labelRow}>
              {WEEKDAY_SHORT.map((d, i) => (
                <Text key={`${d}-${i}`} style={S.weekdayLabel}>{d}</Text>
              ))}
            </View>

            <View style={S.grid}>
              {Array.from({ length: WEEKS_SHOWN }, (_, r) => (
                <View key={r} style={S.gridRow}>
                  {grid.slice(r * DAYS_IN_WEEK, (r + 1) * DAYS_IN_WEEK).map(cell => (
                    <View key={cell.key} style={S.gridCol}>
                      <DayCell
                        cell={cell}
                        selected={cell.key === selected}
                        isToday={cell.key === today}
                        isActive={active.has(cell.key)}
                        future={isFuture(cell.key, today)}
                        dimOutOfMonth
                        onPress={handleSelect}
                        colors={colors}
                        S={S}
                      />
                    </View>
                  ))}
                </View>
              ))}
            </View>

            {/* Reserves the space the absolutely-positioned grabber sits in, so
                the expanded height is exactly what it always was. */}
            <View style={S.handleWrap} />
          </Animated.View>
        </View>
      </GestureDetector>

      {/* ── The page ───────────────────────────────────────────────────────── */}
      {/* Opaque, so it hides the drawer it is sitting on. */}
      <Animated.View style={[S.page, { transform: [{ translateY: y }] }]}>
        {children}
      </Animated.View>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────

/**
 * The grabber.
 *
 * Two rounded lines, and an invisible 44pt box around them so the drag never
 * depends on landing on 9pt of pixels. It sits inside the drawer's pan region,
 * so a swipe from here behaves identically to a swipe from the header — the
 * pan handler does not know or care where the finger started.
 *
 * Absolutely positioned against the bottom of whichever panel holds it, which
 * is what lets it ride the drawer instead of floating over it.
 */
function DragHandle({ onPress, expanded, hintY, colors, S }: {
  onPress: () => void;
  expanded: boolean;
  /** The one-off nudge. Collapsed only — there is nothing to teach once open. */
  hintY: Animated.Value | null;
  colors: FullThemeColors;
  S: ReturnType<typeof makeStyles>;
}) {
  return (
    <View style={S.handleSlot} pointerEvents="box-none">
      <Pressable
        onPress={onPress}
        style={S.handleTouch}
        accessibilityRole="button"
        accessibilityLabel={expanded ? "Collapse calendar" : "Expand calendar"}
        accessibilityHint={expanded
          ? "Shows the week instead of the month"
          : "Shows the whole month"}
      >
        <Animated.View
          style={[S.handleLines, hintY ? { transform: [{ translateY: hintY }] } : null]}
        >
          <View style={S.handleLine} />
          <View style={S.handleLine} />
        </Animated.View>
      </Pressable>
    </View>
  );
}

type DayCellProps = {
  cell: CalendarCell;
  selected: boolean;
  isToday: boolean;
  isActive: boolean;
  future: boolean;
  /** Month grid only — the week strip never dims its neighbours. */
  dimOutOfMonth: boolean;
  onPress: (key: string) => void;
  colors: FullThemeColors;
  S: ReturnType<typeof makeStyles>;
};

/**
 * One date.
 *
 * Memoised because a month is 42 of these and only one or two change when the
 * selection moves — without this, every date re-renders on every tap.
 */
const DayCell = memo(function DayCell({
  cell, selected, isToday, isActive, future, dimOutOfMonth, onPress, colors, S,
}: DayCellProps) {
  const muted = dimOutOfMonth && !cell.inMonth;

  return (
    <Pressable
      onPress={() => onPress(cell.key)}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={cell.key}
      style={[
        S.cell,
        // Recorded activity, the same soft fill the strip has always used.
        isActive && !selected && { backgroundColor: colors.primarySoft },
        // Today, when the user is looking at another day.
        isToday && !selected && S.cellToday,
        selected && { backgroundColor: colors.primary },
      ]}
    >
      <Text
        style={[
          S.cellText,
          muted && S.cellTextMuted,
          // A day that hasn't happened is quiet, but still reachable.
          future && !selected && S.cellTextFuture,
          isActive && !selected && { color: colors.foreground },
          isToday && !selected && { color: colors.primaryText, fontWeight: "800" },
          selected && { color: colors.onPrimary, fontWeight: "800" },
        ]}
      >
        {cell.day}
      </Text>
    </Pressable>
  );
});

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: c.background },

  drawer: { position: "absolute", top: 0, left: 0, right: 0 },
  sheet: {
    position: "absolute", top: 0, left: 0, right: 0,
    backgroundColor: c.card,
    borderBottomLeftRadius: 28, borderBottomRightRadius: 28,
    borderBottomWidth: 1, borderColor: c.border,
    // Depth, so the page reads as resting on the sheet rather than beside it.
    shadowColor: "#000", shadowOpacity: 0.18,
    shadowRadius: 16, shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },

  // Both states occupy the same box, directly under the header, and cross-fade.
  panel: { position: "absolute", left: 0, right: 0 },
  // The week strip is 55pt inside an 85pt block; the remaining 30 was always
  // empty space below the dates. Naming the height changes nothing visually and
  // gives the grabber a bottom edge to sit on.
  weekPanel: { height: COLLAPSED_BLOCK },

  page: { flex: 1, backgroundColor: c.background },

  // ── Collapsed ──────────────────────────────────────────────────────────────
  weekStrip: { flexDirection: "row", paddingHorizontal: 14, height: WEEK_STRIP_H },
  weekCol:   { flex: 1, alignItems: "center", gap: CELL_GAP },
  weekdayLetter: {
    fontSize: 11, fontWeight: "700", color: c.mutedForeground,
    letterSpacing: 0.4, height: WEEKDAY_LABEL_H,
  },
  weekdayToday: { color: c.foreground, fontWeight: "800" },

  // ── Expanded ───────────────────────────────────────────────────────────────
  monthNav: {
    height: NAV_H, flexDirection: "row", alignItems: "center",
    justifyContent: "space-between", paddingHorizontal: 22,
  },
  navBtn: { width: 34, height: 34, alignItems: "center", justifyContent: "center" },
  monthTitle: {
    flex: 1, textAlign: "center", fontSize: 17, fontWeight: "800",
    color: c.foreground, letterSpacing: -0.3,
  },

  labelRow: {
    height: LABEL_ROW_H, flexDirection: "row",
    alignItems: "center", paddingHorizontal: 14,
  },
  weekdayLabel: {
    flex: 1, textAlign: "center", fontSize: 11, fontWeight: "700",
    color: c.mutedForeground, letterSpacing: 0.3,
  },

  grid:    { paddingHorizontal: 14, paddingTop: GRID_TOP },
  gridRow: { flexDirection: "row", height: ROW_H, alignItems: "center" },
  gridCol: { flex: 1, alignItems: "center" },

  // Spacer only — the grabber itself is positioned over it.
  handleWrap: { height: HANDLE_H },

  // ── The grabber ────────────────────────────────────────────────────────────
  // Anchored to the bottom of its panel: under the dates when collapsed, under
  // the month grid when expanded, in both cases riding the drawer as it moves.
  handleSlot: {
    position: "absolute", left: 0, right: 0, bottom: 0,
    height: HANDLE_TOUCH, alignItems: "center", justifyContent: "flex-end",
  },
  handleTouch: {
    width: HANDLE_WIDTH, height: HANDLE_TOUCH,
    alignItems: "center", justifyContent: "flex-end",
    paddingBottom: HANDLE_INSET,
  },
  handleLines: { alignItems: "center", gap: HANDLE_LINE_GAP },
  handleLine: {
    width: HANDLE_LINE_W, height: HANDLE_LINE_H,
    borderRadius: HANDLE_LINE_H / 2,
    // Grey, never the brand blue — this is an affordance, not an accent.
    backgroundColor: c.mutedForeground,
    opacity: 0.5,
  },

  // ── A date ─────────────────────────────────────────────────────────────────
  cell: {
    width: CELL, height: CELL, borderRadius: CELL / 2,
    alignItems: "center", justifyContent: "center",
  },
  cellToday: { borderWidth: 1.5, borderColor: c.primary },
  cellText:  { fontSize: 14, fontWeight: "600", color: c.mutedForeground },
  cellTextMuted:  { color: c.mutedForeground, opacity: 0.4 },
  cellTextFuture: { opacity: 0.55 },
});
