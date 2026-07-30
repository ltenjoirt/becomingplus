import React, { useEffect, useRef, useState } from "react";
import { Animated, PanResponder, Pressable, StyleSheet, Keyboard, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";

// ─────────────────────────────────────────────────────────────────────────────
// Draggable, semi-transparent, dev-only floating button (Phase 1).
//
// Rendered once by DevToolsProvider (which is itself __DEV__-gated), so there is
// no per-screen code and nothing ships to production. Absolute-positioned above
// all navigators; its position is held in a ref so it is remembered across route
// changes for the whole development session. Hidden while the keyboard is open.
// ─────────────────────────────────────────────────────────────────────────────

const SIZE = 48;              // small
const MARGIN = 16;            // keep off the very edges
const BOTTOM_NAV_CLEARANCE = 78; // sit above the bottom tab navigation
const DRAG_THRESHOLD = 5;     // px of movement before a gesture counts as a drag

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

export function DevFloatingButton({ onPress }: { onPress: () => void }) {
  // Extra safety: this component only exists in dev, but guard anyway.
  if (!__DEV__) return null;
  return <DevFloatingButtonImpl onPress={onPress} />;
}

function DevFloatingButtonImpl({ onPress }: { onPress: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();

  // On-screen bounds, refreshed every render so rotation / inset changes are
  // reflected the next time the button is released.
  const minX = MARGIN;
  const maxX = Math.max(MARGIN, W - SIZE - MARGIN);
  const minY = insets.top + MARGIN;
  const maxY = Math.max(minY, H - SIZE - insets.bottom - BOTTOM_NAV_CLEARANCE);
  const boundsRef = useRef({ minX, maxX, minY, maxY });
  boundsRef.current = { minX, maxX, minY, maxY };

  // Remembered position for the session (default: lower-right corner).
  const posRef = useRef<{ x: number; y: number } | null>(null);
  if (posRef.current === null) posRef.current = { x: maxX, y: maxY };
  const pan = useRef(new Animated.ValueXY(posRef.current)).current;

  const [active, setActive]                 = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => setKeyboardVisible(true));
    const hide = Keyboard.addListener("keyboardDidHide", () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  const responder = useRef(
    PanResponder.create({
      // Taps fall through to the Pressable; only a real drag captures the gesture.
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > DRAG_THRESHOLD || Math.abs(g.dy) > DRAG_THRESHOLD,
      onPanResponderGrant: () => {
        setActive(true);
        const p = posRef.current!;
        pan.setOffset({ x: p.x, y: p.y });
        pan.setValue({ x: 0, y: 0 });
      },
      onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
      onPanResponderRelease: (_e, g) => {
        pan.flattenOffset();
        const { minX, maxX, minY, maxY } = boundsRef.current;
        const p = posRef.current!;
        const nx = clamp(p.x + g.dx, minX, maxX);
        const ny = clamp(p.y + g.dy, minY, maxY);
        posRef.current = { x: nx, y: ny };
        Animated.spring(pan, { toValue: { x: nx, y: ny }, useNativeDriver: false, bounciness: 6, speed: 20 }).start();
        setActive(false);
      },
      onPanResponderTerminate: () => {
        pan.flattenOffset();
        setActive(false);
      },
    }),
  ).current;

  // Temporarily hidden while typing. Component stays mounted, so posRef persists.
  if (keyboardVisible) return null;

  return (
    <Animated.View
      {...responder.panHandlers}
      style={[
        styles.container,
        {
          width: SIZE,
          height: SIZE,
          borderRadius: SIZE / 2,
          backgroundColor: colors.card,
          borderColor: colors.border,
          opacity: active ? 0.96 : 0.5,
          transform: pan.getTranslateTransform(),
        },
      ]}
    >
      <Pressable
        onPress={onPress}
        style={styles.press}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel="Open development menu"
      >
        <Ionicons name="construct-outline" size={22} color={colors.foreground} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: StyleSheet.hairlineWidth,
    // Above every navigator/screen; native <Modal>s still render above this.
    zIndex: 9999,
    elevation: 12,
  },
  press: { width: "100%", height: "100%", alignItems: "center", justifyContent: "center" },
});
