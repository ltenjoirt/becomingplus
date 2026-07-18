import React, { useRef, useEffect, useState, useCallback } from "react";
import {
  View, Text, Pressable, StyleSheet, Animated, LayoutChangeEvent, PanResponder,
} from "react-native";
import { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import { useTheme } from "../context/ThemeContext";
import { useChallenges } from "../context/ChallengesContext";
import { useIntimacyCheckIn } from "../context/IntimacyCheckInContext";
import { useCheckIn, todayStr } from "../context/CheckInContext";
import { NotificationBadge } from "./ui";

// Safe haptics — does nothing if expo-haptics is absent
let Haptics: { impactAsync?: (s: any) => void; ImpactFeedbackStyle?: Record<string, string> } = {};
try { Haptics = require("expo-haptics"); } catch {}

const TABS: {
  route:      string;
  label:      string;
  icon:       keyof typeof Ionicons.glyphMap;
  iconActive: keyof typeof Ionicons.glyphMap;
}[] = [
  { route: "index",      label: "Home",           icon: "home-outline",   iconActive: "home"    },
  { route: "goals",      label: "Grow",           icon: "leaf-outline",   iconActive: "leaf"    },
  { route: "challenges", label: "Challenges",     icon: "trophy-outline", iconActive: "trophy"  },
  { route: "workload",   label: "Tasks",      icon: "list-outline",   iconActive: "list"    },
  { route: "us",         label: "Us",         icon: "heart-outline",  iconActive: "heart"   },
];

const TAB_ROUTE_NAMES = new Set(TABS.map(t => t.route));
const TAB_COUNT       = TABS.length;

// ── Dimensions ────────────────────────────────────────────────────────────────
// PILL_W_INSET: pill is inset by this amount on each side within its tab slot,
// so the pill center always aligns with the icon center regardless of bar width.
const PILL_H       = 34;    // base icon-zone height (inactive tabs; also the active icon's own slot inside the capsule)
const PILL_W_INSET = 8;     // pill inset within its tab slot — narrower pill, more breathing room around the icon
const BAR_PAD_H    = 14;    // horizontal breathing room within the bar (bar itself is now narrower — see OUTER_MARGIN)
const PILL_PAD_V   = 8;     // bar top-to-pill gap
const LABEL_MT     = 4;     // gap between pill and label (inactive tabs, below the base icon zone)
const BAR_PAD_BOT  = 8;     // bar bottom breathing room
const BAR_RADIUS   = 31;    // 30-32pt requested

// Icon+label optically shifted up by this much for better visual balance —
// applied to the base icon zone AND to the capsule/glow/badge (which are
// absolutely positioned and don't automatically follow it).
const OPTICAL_SHIFT = -3;

// Outer horizontal margin — the bar reads as ~92-94% of screen width once
// this is subtracted from both sides (was 20pt, felt attached to the edges
// rather than floating independently within the screen).
const OUTER_MARGIN = 14;
// Extra lift above the safe-area inset so the bar visibly floats clear of
// the bottom edge rather than sitting flush against it.
const EXTRA_LIFT = 9;

// ── Active capsule ────────────────────────────────────────────────────────────
// Apple Music's selected tab is one rounded capsule containing BOTH the icon
// and the label, stacked and centered as a single unit — not a pill that
// only wraps the icon with the label left outside/below it.
const PILL_CAPSULE_ICON_SIZE = 20;   // slightly smaller than the base 22px so both fit comfortably
const PILL_CAPSULE_LABEL_SIZE = 10.5;
const PILL_CAPSULE_GAP        = 3;   // space between icon and label inside the capsule
const PILL_CAPSULE_VPAD       = 9;   // internal top/bottom padding around the icon+label group
const PILL_CAPSULE_H          = PILL_CAPSULE_VPAD * 2 + PILL_CAPSULE_ICON_SIZE + PILL_CAPSULE_GAP + 13;
const PILL_CAPSULE_RADIUS     = 20;  // rounder now that it's a taller capsule, not a short icon-only chip

// ── Animation config ──────────────────────────────────────────────────────────
const PILL_SPRING = { damping: 18, stiffness: 200, mass: 0.8, useNativeDriver: true } as const;
const ICON_SPRING = { damping: 20, stiffness: 240, mass: 0.7, useNativeDriver: true } as const;
const FADE_TIMING = { duration: 160,                          useNativeDriver: true } as const;
// Inactive icons sit at this opacity — high enough to stay clearly, crisply
// visible against the lighter glass bar rather than reading as washed out.
const ICON_INACTIVE_OPACITY = 0.88;
// Crisp medium gray for inactive icons — Apple system-gray equivalents,
// deliberately NOT the theme's own (darker/heavier) mutedForeground token,
// which was exactly what made inactive icons read as "nearly black."
const INACTIVE_ICON_DARK  = "#98989F";
const INACTIVE_ICON_LIGHT = "#8E8E93";

// Gradient used as the active pill — resolved from theme at render time

export function CustomTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { colors, darkMode } = useTheme();
  const { pendingChallenges, confirmingChallenges } = useChallenges();
  const { needsBadge: intimacyBadge }               = useIntimacyCheckIn();
  const { myCheckIn, partnerCheckIn, reflectionViewed } = useCheckIn();

  // Real, per-section unread counts only — sections with no unread-state of
  // their own yet (Grow, Tasks) show no badge rather than a fabricated one.
  const today = todayStr();
  const bothCheckedInToday = myCheckIn?.date === today && partnerCheckIn?.date === today;
  const homeBadgeCount       = bothCheckedInToday && !reflectionViewed ? 1 : 0;
  const challengesBadgeCount = pendingChallenges.length + confirmingChallenges.length;
  const usBadgeCount         = intimacyBadge ? 1 : 0;

  const tabBadgeCount = (name: string): number => {
    if (name === "index")      return homeBadgeCount;
    if (name === "challenges") return challengesBadgeCount;
    if (name === "us")         return usBadgeCount;
    return 0;
  };

  // innerWidth = bar layout width − BAR_PAD_H×2 (the flex content area)
  const [innerWidth, setInnerWidth] = useState(0);
  const tabWidth = innerWidth > 0 ? innerWidth / TAB_COUNT : 0;

  const visibleRoutes = state.routes.filter(r => TAB_ROUTE_NAMES.has(r.name));
  const activeIdx     = visibleRoutes.findIndex(r => state.routes.indexOf(r) === state.index);

  const pillX          = useRef(new Animated.Value(0)).current;
  const scales         = useRef(TABS.map((_, i) => new Animated.Value(i === 0 ? 1.1 : 0.9))).current;
  const opacities      = useRef(TABS.map((_, i) => new Animated.Value(i === 0 ? 1.0 : ICON_INACTIVE_OPACITY))).current;
  // Crisp icon rendered INSIDE the pill's own (blur-free) box, crossfading
  // per-tab as the pill moves — this is what's actually visible for the
  // active tab; the muted icon in the base tab layer sits underneath it and
  // is fully covered once this reaches opacity 1. Kept as a fully separate,
  // never-blurred layer so the active icon can never be washed out by the
  // bar's background glass, no matter what that glass is doing.
  const pillIconOps    = useRef(TABS.map((_, i) => new Animated.Value(i === 0 ? 1.0 : 0.0))).current;

  // Refs for PanResponder — avoids stale closures since PanResponder is created once
  const tabWidthRef   = useRef(0);
  const activeIdxRef  = useRef(0);
  const pillXTarget   = useRef(0);  // last spring target (tracks pill position during drag)
  const dragBaseX     = useRef(0);  // pillXTarget captured at drag start
  const navigationRef = useRef(navigation);

  useEffect(() => { tabWidthRef.current   = tabWidth;   }, [tabWidth]);
  useEffect(() => { activeIdxRef.current  = activeIdx;  }, [activeIdx]);
  useEffect(() => { navigationRef.current = navigation; }, [navigation]);

  // Animate on normal tab-change (tap / external navigate)
  useEffect(() => {
    if (tabWidth === 0) return;
    const target = activeIdx * tabWidth;
    pillXTarget.current = target;
    Animated.spring(pillX, { toValue: target, ...PILL_SPRING }).start();
    TABS.forEach((_, i) => {
      const active = i === activeIdx;
      Animated.spring(scales[i],    { toValue: active ? 1.1 : 0.9,  ...ICON_SPRING }).start();
      Animated.timing(opacities[i], { toValue: active ? 1.0 : ICON_INACTIVE_OPACITY, ...FADE_TIMING }).start();
      Animated.timing(pillIconOps[i], { toValue: active ? 1.0 : 0.0, duration: 140, useNativeDriver: true }).start();
    });
  }, [activeIdx, tabWidth]);

  // ── Shared drag logic ───────────────────────────────────────────────────────
  const applyDragMove = useRef((dx: number) => {
    const tw = tabWidthRef.current;
    if (!tw) return;
    const newX = Math.max(0, Math.min((TAB_COUNT - 1) * tw, dragBaseX.current + dx));
    pillX.setValue(newX);
    const fi = newX / tw;
    TABS.forEach((_, i) => {
      const d = Math.min(Math.abs(i - fi), 1);
      scales[i].setValue(1.1 - d * 0.2);
      opacities[i].setValue(1.0 - d * (1.0 - ICON_INACTIVE_OPACITY));
      pillIconOps[i].setValue(Math.max(0, 1 - Math.abs(i - fi)));
    });
  }).current;

  const applyDragRelease = useRef((dx: number, vx: number) => {
    const tw = tabWidthRef.current;
    if (!tw) return;
    const biased  = dragBaseX.current + dx + vx * 80;
    const nearest = Math.round(Math.max(0, Math.min(TAB_COUNT - 1, biased / tw)));
    const target  = nearest * tw;
    pillXTarget.current = target;
    try { Haptics.impactAsync?.(Haptics.ImpactFeedbackStyle?.Light as any); } catch {}
    Animated.spring(pillX, { toValue: target, ...PILL_SPRING }).start();
    TABS.forEach((_, i) => {
      const active = i === nearest;
      Animated.spring(scales[i],    { toValue: active ? 1.1 : 0.9,  ...ICON_SPRING }).start();
      Animated.timing(opacities[i], { toValue: active ? 1.0 : ICON_INACTIVE_OPACITY, ...FADE_TIMING }).start();
      Animated.timing(pillIconOps[i], { toValue: active ? 1.0 : 0.0, duration: 140, useNativeDriver: true }).start();
    });
    if (nearest !== activeIdxRef.current) {
      navigationRef.current.navigate(TABS[nearest].route as never);
    }
  }).current;

  const applyDragTerminate = useRef(() => {
    const tw  = tabWidthRef.current;
    const idx = activeIdxRef.current;
    const target = idx * tw;
    pillXTarget.current = target;
    Animated.spring(pillX, { toValue: target, ...PILL_SPRING }).start();
    TABS.forEach((_, i) => {
      const active = i === idx;
      Animated.spring(scales[i],    { toValue: active ? 1.1 : 0.9,  ...ICON_SPRING }).start();
      Animated.timing(opacities[i], { toValue: active ? 1.0 : ICON_INACTIVE_OPACITY, ...FADE_TIMING }).start();
      Animated.timing(pillIconOps[i], { toValue: active ? 1.0 : 0.0, duration: 140, useNativeDriver: true }).start();
    });
  }).current;

  // Bar PanResponder — activates only on clear horizontal drag
  const barPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder:  (_, { dx, dy }) =>
        Math.abs(dx) > 3 && Math.abs(dx) > Math.abs(dy),
      onPanResponderGrant: (_, { dx }) => {
        pillX.stopAnimation();
        dragBaseX.current = pillXTarget.current - dx;
      },
      onPanResponderMove:      (_, { dx })     => applyDragMove(dx),
      onPanResponderRelease:   (_, { dx, vx }) => applyDragRelease(dx, vx),
      onPanResponderTerminate: ()              => applyDragTerminate(),
    })
  ).current;

  const handlePress = useCallback((routeName: string) => {
    try { Haptics.impactAsync?.(Haptics.ImpactFeedbackStyle?.Light as any); } catch {}
    navigation.navigate(routeName as never);
  }, [navigation]);

  const onBarLayout = useCallback((e: LayoutChangeEvent) => {
    setInnerWidth(e.nativeEvent.layout.width - BAR_PAD_H * 2);
  }, []);

  const pillLeft  = BAR_PAD_H + PILL_W_INSET;
  const pillWidth = tabWidth > 0 ? tabWidth - PILL_W_INSET * 2 : 0;

  return (
    <View style={[S.outer, { paddingBottom: Math.max(insets.bottom, 8) + EXTRA_LIFT }]}>
      <View
        style={[
          S.bar,
          {
            backgroundColor: "transparent", // real tint now lives in the clipped blur layer below
            // Almost invisible now — the bar reads as glass because of the
            // blur/tint/shadow, not because of a visible outline around it.
            borderColor: darkMode ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.05)",
            shadowColor: colors.purpleShadow,
          },
        ]}
        onLayout={onBarLayout}
        {...barPan.panHandlers}
      >
        {/* Frosted glass backdrop — real blur (BlurView) clipped to the
            bar's rounded corners, with a translucent tint on top so content
            scrolling underneath stays faintly visible through it rather
            than being hidden behind a solid fill. Isolated in its own
            clipped wrapper (rather than setting overflow:"hidden" on S.bar
            itself) so the pill/glow/badges below — some of which sit
            slightly outside their own local boxes by design — are never
            at risk of being clipped by this. Stays this way regardless of
            scroll position; nothing here ever swaps it for an opaque fill. */}
        <View pointerEvents="none" style={[StyleSheet.absoluteFillObject, S.blurClip]}>
          <BlurView intensity={50} tint={darkMode ? "dark" : "light"} style={StyleSheet.absoluteFill} />
          {/* Richer, darker glass material now that inactive icons carry
              their own dedicated crisp color/opacity (see INACTIVE_ICON_*
              below) rather than depending on a light background for
              contrast — free to go darker/richer without washing anything
              out again. */}
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: darkMode ? "rgba(28,28,32,0.6)" : "rgba(255,255,255,0.55)" },
            ]}
          />
          {/* Thin glass highlight — a hairline catch-light along the very
              top edge, the way real frosted glass reads a touch brighter
              where it meets the light. Purely decorative, part of the
              background stack (below everything else). */}
          <View
            pointerEvents="none"
            style={{
              position: "absolute", top: 0, left: 0, right: 0, height: 1,
              backgroundColor: darkMode ? "rgba(255,255,255,0.14)" : "rgba(255,255,255,0.5)",
            }}
          />
        </View>

        {/* Tab buttons — rendered first (below pill) so Pressable.onPress handles taps */}
        {visibleRoutes.map((route, idx) => {
          const tab    = TABS.find(t => t.route === route.name) ?? TABS[0];
          const active = idx === activeIdx;

          return (
            <Pressable
              key={route.key}
              onPress={() => handlePress(route.name)}
              style={S.tab}
              // Generous hitSlop: invisible tap area extends well beyond the visible icon,
              // meeting Apple's 44×44pt minimum for all reachable touch targets.
              hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
            >
              {/* Icon zone — exact same height as pill so icon sits centered within it */}
              <Animated.View
                style={[
                  S.iconZone,
                  {
                    height:    PILL_H,
                    opacity:   opacities[idx],
                    transform: [{ scale: scales[idx] }],
                  },
                ]}
              >
                {/* Single icon per tab — glyph swaps outline/filled and
                    color swaps muted/vibrant-accent on `active`, matching
                    real Apple glass tab bars (one recoloring icon over a
                    frosted segment, not two icons crossfading). The badge
                    itself is rendered separately, in a layer above the
                    glass pill (see "Badge overlay" below) so it's never
                    dimmed by the translucent backdrop. */}
                <View style={{ width: 22, height: 22 }}>
                  <Ionicons
                    name={active ? tab.iconActive : tab.icon}
                    size={22}
                    color={active ? colors.primary : (darkMode ? INACTIVE_ICON_DARK : INACTIVE_ICON_LIGHT)}
                  />
                </View>
              </Animated.View>

              <Text
                style={[
                  S.label,
                  {
                    color:      active ? colors.primary : (darkMode ? INACTIVE_ICON_DARK : INACTIVE_ICON_LIGHT) + "E0",
                    fontWeight: active ? "600" : "400",
                    marginTop:  LABEL_MT,
                    zIndex:     active ? 3 : 0,
                  },
                ]}
                numberOfLines={1}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}

        {/* Soft glow halo — rendered above tab buttons. Sized down and
            softened further so the active tab reads as "gently lit from
            within" rather than a second glowing button stacked behind the
            capsule. */}
        {tabWidth > 0 && (
          <Animated.View
            pointerEvents="none"
            style={{
              position:        "absolute",
              left:            pillLeft - 3,
              top:             PILL_PAD_V - 3 + OPTICAL_SHIFT,
              width:           pillWidth + 6,
              height:          PILL_CAPSULE_H + 6,
              borderRadius:    22,
              backgroundColor: colors.primary,
              opacity:         0.045,
              transform:       [{ translateX: pillX }],
            }}
          />
        )}

        {/* Active capsule — floats ABOVE the glass, not embedded inside it:
            no blur anywhere on this layer (blur exists only once, as the
            bar's own background, several layers below). Softened from the
            previous pass: the border is nearly gone (was reading as "a
            button inside a button"), replaced by a gentle colored glow via
            the shadow instead, and the gradient fill is a true translucent
            wash rather than a near-solid block, so it integrates into the
            bar instead of sitting on top of it. Tall enough to contain BOTH
            the icon and the label as one centered unit, matching Apple
            Music's selected-tab treatment. Explicit zIndex/elevation so it
            always renders above the base tab-buttons layer regardless of
            platform stacking quirks. */}
        {tabWidth > 0 && (
          <Animated.View
            pointerEvents="none"
            style={{
              position:      "absolute",
              left:          pillLeft,
              top:           PILL_PAD_V + OPTICAL_SHIFT,
              width:         pillWidth,
              height:        PILL_CAPSULE_H,
              borderRadius:  PILL_CAPSULE_RADIUS,
              overflow:      "hidden",
              borderWidth:   1,
              borderColor:   "rgba(255,255,255,0.14)",
              transform:     [{ translateX: pillX }],
              // Gentle elevation + colored glow instead of a harsh outline —
              // the soft shadow itself is what separates the capsule from
              // the glass behind it.
              shadowColor:   colors.primary,
              shadowOffset:  { width: 0, height: 2 },
              shadowOpacity: 0.22,
              shadowRadius:  10,
              zIndex:        5,
              elevation:     8,
            }}
          >
            {/* Light base lift — brightens the chip before the color tint,
                so it reads as "glass floating above the bar" rather than
                just a dark patch with a hint of color. */}
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(255,255,255,0.14)" }]} />
            <LinearGradient
              colors={colors.gradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[StyleSheet.absoluteFill, { opacity: 0.42 }]}
            />
            {/* Crisp active icon + label — fully opaque, never-blurred,
                crossfading per-tab as the capsule moves. This is what's
                actually visible for the selected tab; it fully covers the
                muted icon (and label) sitting underneath in the base layer.
                Icon and label are grouped as one vertically-centered unit
                with consistent internal spacing, not two separate pieces. */}
            {TABS.map((tab, i) => (
              <Animated.View
                key={tab.route}
                pointerEvents="none"
                style={{
                  ...StyleSheet.absoluteFillObject,
                  alignItems:     "center",
                  justifyContent: "center",
                  gap:            PILL_CAPSULE_GAP,
                  opacity:        pillIconOps[i],
                }}
              >
                <Ionicons name={tab.iconActive} size={PILL_CAPSULE_ICON_SIZE} color="#FFFFFF" />
                <Text style={S.capsuleLabel} numberOfLines={1}>{tab.label}</Text>
              </Animated.View>
            ))}
          </Animated.View>
        )}

        {/* Badge overlay — one per tab, rendered last (above the glass
            pill) so an unread badge on the selected tab — or one the pill
            is mid-drag over — is never dimmed or hidden by the translucent
            backdrop. Tabs themselves don't move (only the pill does), so
            each badge sits at a fixed slot matching the real icon
            underneath, rather than tracking pillX. */}
        {visibleRoutes.map((route, idx) => {
          const badgeCount = tabBadgeCount(route.name);
          return (
            <View
              key={`badge-${route.key}`}
              pointerEvents="none"
              style={{
                position:       "absolute",
                left:           BAR_PAD_H + idx * tabWidth,
                top:            PILL_PAD_V + OPTICAL_SHIFT,
                width:          tabWidth,
                height:         PILL_H,
                alignItems:     "center",
                justifyContent: "center",
                zIndex:         9999,
                elevation:      30,
              }}
            >
              <View style={{ width: 22, height: 22 }}>
                {/* Slightly smaller (~10%) and pulled in tighter to the
                    icon's corner than the app-wide default, so it reads as
                    attached to the icon rather than floating above it. */}
                <NotificationBadge count={badgeCount} size={17} offsetTop={-7} offsetRight={-7} />
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const S = StyleSheet.create({
  outer: {
    position:          "absolute",
    bottom:            0,
    left:              0,
    right:             0,
    backgroundColor:   "transparent",
    paddingHorizontal: OUTER_MARGIN,
    paddingTop:        6,
  },
  bar: {
    flexDirection:     "row",
    alignItems:        "flex-start",
    columnGap:         2,          // subtle inter-item breathing room
    borderRadius:      BAR_RADIUS,
    paddingHorizontal: BAR_PAD_H,
    paddingTop:        PILL_PAD_V,
    paddingBottom:     BAR_PAD_BOT,
    borderWidth:       1,
    // Soft, diffused shadow (large radius, low opacity, gentle offset)
    // rather than a hard-edged one — reads as floating independently above
    // the content, not just outlined against it.
    shadowOffset:      { width: 0, height: 10 },
    shadowOpacity:     0.10,
    shadowRadius:      30,
    elevation:         14,
    // Left "visible" deliberately — only the dedicated blurClip layer below
    // clips to the rounded corners. The pill/glow/badges sit in this same
    // container and some intentionally extend slightly past their own local
    // boxes; overflow:"hidden" here would risk clipping those.
    overflow:          "visible",
  },
  // Wraps just the BlurView + tint layer so the frosted backdrop is clipped
  // to the bar's rounded corners without affecting anything else in S.bar.
  blurClip: {
    borderRadius: BAR_RADIUS,
    overflow:     "hidden",
  },
  tab: {
    flex:           1,
    alignItems:     "center",
    justifyContent: "center",
  },
  iconZone: {
    width:          "100%",
    alignItems:     "center",
    justifyContent: "center",
    marginTop:      OPTICAL_SHIFT,
  },
  label: {
    fontSize:      10,
    letterSpacing: 0.1,
  },
  // Label rendered INSIDE the active capsule, stacked under its icon —
  // always crisp white, never themed/muted, since this is only ever shown
  // for whichever tab is currently active (crossfaded in via pillIconOps).
  capsuleLabel: {
    fontSize:      PILL_CAPSULE_LABEL_SIZE,
    fontWeight:    "700",
    letterSpacing: 0.1,
    color:         "#FFFFFF",
  },
});
