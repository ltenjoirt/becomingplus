import React, { useCallback, useMemo, useRef, useState, useEffect } from "react";
import { View, Text, Pressable, StyleSheet, Animated, LayoutChangeEvent } from "react-native";
import { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { useTheme } from "../context/ThemeContext";
import { useChallenges } from "../context/ChallengesContext";
import { useCheckIn, todayStr } from "../context/CheckInContext";
import { NotificationBadge } from "./ui";
import { NAV_HEIGHT, NAV_BOTTOM_GAP, SCREEN_HORIZONTAL_MARGIN } from "../constants/navigation";

let Haptics: { impactAsync?: (s: any) => void; ImpactFeedbackStyle?: Record<string, string> } = {};
try { Haptics = require("expo-haptics"); } catch {}

// ─────────────────────────────────────────────────────────────────────────────
// BottomTabBar — floating glass tab bar with a draggable selection indicator.
//
// Five equal slots hold the icons/labels; the selected frosted capsule is a
// single overlay that lives just under them. A horizontal Pan (react-native-
// gesture-handler) lets the user scrub across the bar — the capsule follows the
// finger in real time, the active tab updates as the finger crosses each zone
// (with hysteresis so it doesn't flicker at a boundary), and on release it
// springs to the nearest tab and navigates once. Plain taps still work (the pan
// only activates on horizontal movement) and animate the capsule to that tab.
//
// The bar itself is rendered once by the navigator, absolutely positioned from
// the safe-area inset — it never moves between screens.
// ─────────────────────────────────────────────────────────────────────────────

const BAR_HORIZONTAL_MARGIN = SCREEN_HORIZONTAL_MARGIN;
const BAR_HEIGHT            = NAV_HEIGHT;
const BAR_BOTTOM_GAP        = NAV_BOTTOM_GAP;
const BAR_RADIUS            = 34;
const ICON_FRAME_SIZE       = 26;
const LABEL_HEIGHT          = 14;
const ACTIVE_PILL_INSET     = 6;
const STACK_GAP             = 3;

const PILL_HEIGHT = BAR_HEIGHT - ACTIVE_PILL_INSET * 2;
const PILL_RADIUS = PILL_HEIGHT / 2;

// Hysteresis: from the committed tab, the finger must pass this far past the
// midpoint into the neighbour before the active tab flips (kills boundary flicker).
const HYST = 0.6;
// Subtle snap spring — settles cleanly, no bounce/overshoot. Native-driven: the
// pill transform AND the per-tab crossfade opacities all read this one value, so
// they update together on the UI thread every frame. (We crossfade opacity, not
// color — color can't animate natively, and animating an icon's color prop is
// what triggered `setNativeProps is not a function` on Ionicons.)
const SNAP_SPRING = { stiffness: 220, damping: 30, mass: 1, useNativeDriver: true } as const;

type TabMeta = {
  route: string; label: string; icon: keyof typeof Ionicons.glyphMap; iconSize: number; iconDY: number;
};
// THREE primary tabs. Becoming+ is deliberately small: one place for today, one
// for growing, one for yourself.
//
// Journey and Wisdom were removed from the bar, NOT from the app — both are
// still registered routes (see app/(tabs)/_layout.tsx, href: null) and both
// still work. Wisdom is reached from Me → Saved Wisdom; Journey from Me →
// Journey, a temporary doorway until the Grow rebuild decides where its
// content belongs. Challenges is likewise route-only.
//
// Every slot is flex: 1, so three across leaves each label plenty of room.
const TABS: TabMeta[] = [
  { route: "index",   label: "Today",   icon: "home",         iconSize: 21, iconDY: 0 },
  { route: "goals",   label: "Grow",    icon: "leaf",         iconSize: 22, iconDY: 0 },
  { route: "me",      label: "Me",      icon: "person",       iconSize: 20, iconDY: 0 },
];
const TAB_ROUTE_NAMES = new Set(TABS.map(t => t.route));

// DERIVED, never hardcoded. This drives slot width, pill width, the pill's X
// position, the gesture clamp and the icon crossfade — every one of them. It was
// literally `= 5` after the bar dropped to three tabs, so the geometry was
// computed in fifths while only three slots rendered: the pill came out too
// narrow and landed at 0% / 20% / 40% while the icons sat at 17% / 50% / 83%.
// That is the blank pill next to Grow, and Grow's pill still showing while Me
// was active. Keep this derived and the bar can never disagree with itself.
const TAB_COUNT = TABS.length;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// ── One shared slot content (icon + label). Colour is a CROSSFADE of two plain
// (non-animated) icons/labels — an inactive-gray copy underneath and a Us+ pink
// copy on top whose wrapper opacity is driven by the pill's position. This
// avoids animating an icon's colour prop (which called setNativeProps on the
// Ionicons function component and crashed). The two copies are identical and
// perfectly aligned, so the crossfade reads as a smooth colour transition. ──
function Slot({
  meta, selected, activeOpacity, inactiveColor, activeColor, badge, onPress,
}: {
  meta: TabMeta; selected: boolean; activeOpacity: any;
  inactiveColor: string; activeColor: string; badge: number; onPress: () => void;
}) {
  const dyStyle = meta.iconDY ? { transform: [{ translateY: meta.iconDY }] } : undefined;
  return (
    <Pressable
      onPress={onPress}
      style={S.slot}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={meta.label}
    >
      <View style={S.iconFrame}>
        <Ionicons name={meta.icon} size={meta.iconSize} color={inactiveColor} style={dyStyle} />
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFillObject, S.center, { opacity: activeOpacity }]}>
          <Ionicons name={meta.icon} size={meta.iconSize} color={activeColor} style={dyStyle} />
        </Animated.View>
        {badge > 0 && <NotificationBadge count={badge} size={16} offsetTop={-6} offsetRight={-8} />}
      </View>
      <View style={S.labelFrame}>
        <Text numberOfLines={1} style={[S.label, { color: inactiveColor }]}>{meta.label}</Text>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFillObject, S.center, { opacity: activeOpacity }]}>
          <Text numberOfLines={1} style={[S.label, { color: activeColor }]}>{meta.label}</Text>
        </Animated.View>
      </View>
    </Pressable>
  );
}

export function BottomTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { colors, darkMode } = useTheme();

  const { pendingChallenges, confirmingChallenges }     = useChallenges();
  const { myCheckIn, partnerCheckIn, reflectionViewed } = useCheckIn();
  const today  = todayStr();
  // Before+ is solo — the check-in badge reflects the user's own entry.
  const bothIn = myCheckIn?.date === today;
  // Challenges is no longer a primary tab (Phase 4E), so its pending count now
  // rides on Grow — the tab those challenges actually live behind.
  const badgeFor = (route: string): number =>
    route === "index"   ? (bothIn && !reflectionViewed ? 1 : 0)
    : route === "goals" ? pendingChallenges.length + confirmingChallenges.length
    : 0;

  // Build the slots from TABS, in TABS order — NOT from `state.routes`. The
  // router derives route order from the filesystem, so reading it here would let
  // an unrelated filename decide whether the bar reads Today|Grow|Me. Mapping
  // through TABS also guarantees exactly TAB_COUNT slots: a route that no longer
  // exists is dropped, and a hidden route (journey / wisdom / challenges) can
  // never occupy a slot because it isn't in TABS.
  const visibleRoutes = TABS
    .map(t => state.routes.find(r => r.name === t.route))
    .filter((r): r is NonNullable<typeof r> => !!r);

  // Active slot derived from the CURRENT route key, never a retained index.
  const focusedKey   = state.routes[state.index]?.key;
  const navActiveIdx = Math.max(0, visibleRoutes.findIndex(r => r.key === focusedKey));

  // Displayed active tab (drives icon/label color); updated live during a drag.
  const [activeIdx, setActiveIdx] = useState(navActiveIdx);

  // Geometry (measured once the bar lays out).
  const [barW, setBarW] = useState(0);
  const slotW     = barW > 0 ? barW / TAB_COUNT : 0;
  const pillWidth = slotW > 0 ? slotW - ACTIVE_PILL_INSET * 2 : 0;

  // Pill horizontal offset (native-driven transform).
  const pillX = useRef(new Animated.Value(0)).current;

  // Refs used by the (once-created) gesture so it never reads stale values.
  const slotWRef      = useRef(0);
  const pRef          = useRef(navActiveIdx); // last fractional slot position during a drag
  const hoverRef      = useRef(navActiveIdx); // committed active index during a drag
  const inited        = useRef(false);
  const lastCommitted = useRef(navActiveIdx); // last index WE moved the pill to (tap/drag)
  const prevSlotW     = useRef(0);
  useEffect(() => { slotWRef.current = slotW; }, [slotW]);

  const inactiveTint = darkMode ? "#A6A6AE" : "#8A8A8F";

  // Continuous crossfade opacity for tab i, driven directly by the indicator's X
  // position: 1 when the pill is centered on the tab, fading to 0 a slot away —
  // so the pink icon/label glide in and out WITH the pill (native-driven).
  const activeOpacityForTab = (i: number): any => {
    if (slotW <= 0) return i === navActiveIdx ? 1 : 0;
    return pillX.interpolate({
      inputRange:  [(i - 1) * slotW, i * slotW, (i + 1) * slotW],
      outputRange: [0, 1, 0],
      extrapolate: "clamp",
    });
  };

  // Commit a selection: move the pill to `idx`, recolor, and navigate once.
  const selectRef = useRef<(idx: number, animate: boolean) => void>(() => {});
  selectRef.current = (idx: number, animate: boolean) => {
    const w = slotWRef.current;
    if (w <= 0) return;
    hoverRef.current = idx;
    pRef.current = idx;
    lastCommitted.current = idx; // WE positioned the pill → the sync effect won't re-spring
    setActiveIdx(idx);
    if (animate) Animated.spring(pillX, { toValue: idx * w, ...SNAP_SPRING }).start();
    else pillX.setValue(idx * w);

    const route = visibleRoutes[idx];
    if (!route) return;
    try { Haptics.impactAsync?.(Haptics.ImpactFeedbackStyle?.Light as any); } catch {}
    const focused = idx === navActiveIdx;
    const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
    if (!focused && !event.defaultPrevented) navigation.navigate(route.name as never);
  };

  // Keep the pill in sync with the ACTUAL route. Runs only when the route or the
  // bar width changes (never every frame). It springs ONLY for genuine external
  // navigation; our own tap/drag already positioned the pill (guarded via
  // lastCommitted), and a width change just snaps without animating — so there
  // are no redundant animations or loops.
  useEffect(() => {
    if (slotW <= 0) return;
    hoverRef.current = navActiveIdx;
    pRef.current = navActiveIdx;
    setActiveIdx(navActiveIdx);
    const target = navActiveIdx * slotW;
    const slotChanged = prevSlotW.current !== slotW;
    prevSlotW.current = slotW;

    if (!inited.current) {
      pillX.setValue(target);
      inited.current = true;
      lastCommitted.current = navActiveIdx;
    } else if (navActiveIdx !== lastCommitted.current) {
      // Genuine external navigation (deep link, tab-memory restore, etc.).
      lastCommitted.current = navActiveIdx;
      Animated.spring(pillX, { toValue: target, ...SNAP_SPRING }).start();
    } else if (slotChanged) {
      // Same tab, bar was re-measured (rotation/resize) → reposition instantly.
      pillX.setValue(target);
    }
    // else: our own commit already moved the pill — do nothing.
  }, [navActiveIdx, slotW]); // eslint-disable-line react-hooks/exhaustive-deps

  // Horizontal scrub. Created once; reads refs so it's always current.
  const pan = useMemo(() =>
    Gesture.Pan()
      .activeOffsetX([-8, 8])   // only claim the gesture on horizontal movement → taps pass through
      .failOffsetY([-14, 14])   // let a clear vertical gesture fail the pan
      .onUpdate((e) => {
        const w = slotWRef.current;
        if (w <= 0) return;
        const p = clamp(e.x / w - 0.5, 0, TAB_COUNT - 1); // centre the pill under the finger
        pRef.current = p;
        pillX.setValue(p * w); // follow the finger in real time, no delay
        // Discrete active tab with hysteresis (so colours don't flicker at a boundary).
        let ci = hoverRef.current;
        if (p > ci + HYST)      ci = Math.min(ci + 1, TAB_COUNT - 1);
        else if (p < ci - HYST) ci = Math.max(ci - 1, 0);
        if (ci !== hoverRef.current) { hoverRef.current = ci; setActiveIdx(ci); }
      })
      .onEnd(() => {
        const final = clamp(Math.round(pRef.current), 0, TAB_COUNT - 1);
        selectRef.current(final, true); // snap + navigate once
      }),
  []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View
      pointerEvents="box-none"
      style={[S.wrap, { left: BAR_HORIZONTAL_MARGIN, right: BAR_HORIZONTAL_MARGIN, bottom: Math.max(insets.bottom, 8) + BAR_BOTTOM_GAP }]}
    >
      <View style={[S.shadow, { shadowColor: darkMode ? "#000" : "#14202B" }]}>
        <View style={S.clip}>
          {/* Frosted iOS material — real blur + a translucent tint (never opaque). */}
          <BlurView tint={darkMode ? "dark" : "light"} intensity={darkMode ? 58 : 82} style={StyleSheet.absoluteFill} />
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: darkMode ? "rgba(28,28,30,0.48)" : "rgba(255,255,255,0.50)" }]} />

          <GestureDetector gesture={pan}>
            <View
              style={StyleSheet.absoluteFill}
              onLayout={(e: LayoutChangeEvent) => setBarW(e.nativeEvent.layout.width)}
            >
              {/* Selected capsule — one overlay, slides UNDER the icons/labels. */}
              {slotW > 0 && (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    S.pill,
                    { width: pillWidth, transform: [{ translateX: pillX }] },
                  ]}
                >
                  <View style={[StyleSheet.absoluteFill, { backgroundColor: darkMode ? "rgba(255,255,255,0.07)" : "rgba(255,255,255,0.34)" }]} />
                  <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.primarySoft }]} />
                  <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: PILL_RADIUS, borderWidth: 1, borderColor: darkMode ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.05)" }]} />
                </Animated.View>
              )}

              {/* Exactly TAB_COUNT equal slots (icons + labels) */}
              <View style={S.row}>
                {visibleRoutes.map((route, idx) => {
                  const meta   = TABS.find(t => t.route === route.name) ?? TABS[0];
                  const active = idx === activeIdx;
                  return (
                    <Slot
                      key={route.key}
                      meta={meta}
                      selected={active}
                      activeOpacity={activeOpacityForTab(idx)}
                      inactiveColor={inactiveTint}
                      activeColor={colors.primaryText}
                      badge={badgeFor(route.name)}
                      onPress={() => selectRef.current(idx, true)}
                    />
                  );
                })}
              </View>
            </View>
          </GestureDetector>
        </View>

        <View
          pointerEvents="none"
          style={[S.border, { borderColor: darkMode ? "rgba(255,255,255,0.12)" : "rgba(60,60,67,0.13)" }]}
        />
      </View>
    </View>
  );
}

const S = StyleSheet.create({
  wrap: { position: "absolute" },
  shadow: {
    borderRadius: BAR_RADIUS,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.10,
    shadowRadius: 20,
    elevation: 10,
  },
  clip: {
    height: BAR_HEIGHT,
    borderRadius: BAR_RADIUS,
    overflow: "hidden",
  },
  border: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: BAR_RADIUS,
    borderWidth: 1,
  },
  pill: {
    position: "absolute",
    left: ACTIVE_PILL_INSET,
    top: ACTIVE_PILL_INSET,
    height: PILL_HEIGHT,
    borderRadius: PILL_RADIUS,
    overflow: "hidden",
  },
  row: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: "row",
    alignItems: "stretch",
  },
  slot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  center: {
    alignItems: "center",
    justifyContent: "center",
  },
  iconFrame: {
    width: ICON_FRAME_SIZE,
    height: ICON_FRAME_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  labelFrame: {
    height: LABEL_HEIGHT,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    fontSize: 10.5,
    lineHeight: LABEL_HEIGHT,
    letterSpacing: 0.1,
    textAlign: "center",
    width: "100%",
  },
});
