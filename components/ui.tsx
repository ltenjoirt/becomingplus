import React, { useRef, useCallback, useState, useEffect } from "react";
import { View, Text, Pressable, ViewStyle, StyleSheet, Animated } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../context/ThemeContext";
import { useNotifications } from "../context/NotificationsContext";
import { StatusVariant, STATUS_COLORS } from "../constants/Design";

// ── Gradient Button ────────────────────────────────────────────────────────────
interface GradientButtonProps {
  label: string;
  onPress?: () => void;
  colors?: [string, string, ...string[]];
  style?: ViewStyle;
  suffix?: React.ReactNode;
}
export function GradientButton({ label, onPress, colors: customColors, style, suffix }: GradientButtonProps) {
  const { colors } = useTheme();
  const gradColors = customColors ?? [colors.primary, colors.accent, colors.purple];
  return (
    <Pressable onPress={onPress} style={style}>
      <LinearGradient
        colors={gradColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[S.gradBtn, { shadowColor: colors.primary }]}
      >
        <Text style={S.gradBtnText}>{label}</Text>
        {suffix}
      </LinearGradient>
    </Pressable>
  );
}

// ── Progress Bar ───────────────────────────────────────────────────────────────
interface ProgressBarProps {
  progress: number;
  colors?: [string, string];
  height?: number;
  style?: ViewStyle;
}
export function ProgressBar({ progress, colors: customColors, height = 10, style }: ProgressBarProps) {
  const { colors } = useTheme();
  // Use colors.progress so bars are consistent across all themes
  const barColors = customColors ?? [colors.progress, colors.progress + "C0"] as [string, string];
  return (
    <View style={[{ height, backgroundColor: colors.surface, borderRadius: 99, overflow: "hidden" }, style]}>
      <LinearGradient
        colors={barColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{ height, width: `${Math.min(progress, 100)}%`, borderRadius: 99 }}
      />
    </View>
  );
}

// ── Card ───────────────────────────────────────────────────────────────────────
interface CardProps { children: React.ReactNode; style?: ViewStyle; onPress?: () => void; }
export function Card({ children, style, onPress }: CardProps) {
  const { colors } = useTheme();
  const inner = (
    <View style={[S.card, { backgroundColor: colors.card }, style]}>{children}</View>
  );
  return onPress ? <Pressable onPress={onPress}>{inner}</Pressable> : inner;
}

// ── Section Header ─────────────────────────────────────────────────────────────
export function SectionHeader({ title, actionLabel, onAction }: { title: string; actionLabel?: string; onAction?: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={S.sectionRow}>
      <Text style={[S.sectionTitle, { color: colors.foreground }]}>{title}</Text>
      {actionLabel && (
        <Pressable onPress={onAction}>
          <Text style={[S.sectionAction, { color: colors.primary }]}>{actionLabel}</Text>
        </Pressable>
      )}
    </View>
  );
}

// ── Notification Badge ─────────────────────────────────────────────────────────
// Native-iOS-style unread badge — System Red, white bold text, a perfect
// circle for a single digit / a rounded pill for 2+, a thin white ring, a
// soft shadow, and a slight overlap on the parent (like an app-icon badge).
// Fixed colors (never theme-reactive) so it always reads exactly like a
// native iOS badge regardless of app theme. Springs in (scale 0.8->1 +
// fade, ~180ms) with a light haptic every time `count` goes up — including
// from 0, and including while already visible (each new increment gets its
// own little pop) — and fades/scales back out the moment it's cleared to 0.
// `count` is optional: if omitted, falls back to the app's single global
// unread-notifications count (existing behavior, unchanged for callers that
// don't pass a per-section count explicitly).
export function NotificationBadge({
  count, size = 19, offsetTop = -6, offsetRight = -6,
}: { count?: number; size?: number; offsetTop?: number; offsetRight?: number } = {}) {
  const { unreadCount: globalUnread } = useNotifications();
  const resolvedCount = count ?? globalUnread;

  const [mounted, setMounted] = useState(resolvedCount > 0);
  const scale   = useRef(new Animated.Value(resolvedCount > 0 ? 1 : 0.8)).current;
  const opacity = useRef(new Animated.Value(resolvedCount > 0 ? 1 : 0)).current;
  const prevCountRef = useRef(resolvedCount);

  useEffect(() => {
    const prev = prevCountRef.current;
    if (resolvedCount > prev) {
      setMounted(true);
      if (prev === 0) { scale.setValue(0.8); opacity.setValue(0); }
      Animated.parallel([
        Animated.spring(scale, { toValue: 1, friction: 7, tension: 200, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
      ]).start();
      try {
        const Haptics = require("expo-haptics");
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      } catch {}
    } else if (resolvedCount === 0 && prev > 0) {
      Animated.parallel([
        Animated.timing(scale,   { toValue: 0.8, duration: 160, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0,   duration: 160, useNativeDriver: true }),
      ]).start(() => setMounted(false));
    }
    prevCountRef.current = resolvedCount;
  }, [resolvedCount]);

  if (!mounted) return null;

  const isMulti = resolvedCount > 9;
  const label   = resolvedCount > 99 ? "99+" : String(resolvedCount);

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute", top: offsetTop, right: offsetRight,
        minWidth: size, height: size, borderRadius: size / 2,
        paddingHorizontal: isMulti ? size * (4 / 19) : 0,
        backgroundColor: "#FF3B30",
        borderWidth: 1.5, borderColor: "#FFFFFF",
        alignItems: "center", justifyContent: "center",
        shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.25, shadowRadius: 3,
        elevation: 3,
        opacity,
        transform: [{ scale }],
      }}
    >
      <Text style={{ fontSize: size * (11 / 19), fontWeight: "700", color: "#FFFFFF", letterSpacing: -0.2 }}>{label}</Text>
    </Animated.View>
  );
}

// ── Status Badge ───────────────────────────────────────────────────────────────
interface StatusBadgeProps {
  variant: StatusVariant;
  label: string;
  /** Show a colored dot before the label (default true) */
  dot?: boolean;
  style?: ViewStyle;
}
export function StatusBadge({ variant, label, dot = true, style }: StatusBadgeProps) {
  const c = STATUS_COLORS[variant];
  return (
    <View style={[{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99, backgroundColor: c.bg }, style]}>
      {dot && <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c.dot }} />}
      <Text style={{ fontSize: 11, fontWeight: "700", color: c.text }}>{label}</Text>
    </View>
  );
}

// ── Animated Pressable (scale on press) ────────────────────────────────────────
interface AnimatedPressableProps {
  children: React.ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  style?: ViewStyle | ViewStyle[];
  /** Scale factor on press (default 0.96) */
  scale?: number;
  disabled?: boolean;
  hitSlop?: number;
}
export function AnimatedPressable({
  children, onPress, onLongPress, style, scale = 0.96, disabled, hitSlop,
}: AnimatedPressableProps) {
  const anim = useRef(new Animated.Value(1)).current;
  const pressIn  = useCallback(() => {
    Animated.spring(anim, { toValue: scale, useNativeDriver: true, friction: 8, tension: 200 }).start();
  }, [anim, scale]);
  const pressOut = useCallback(() => {
    Animated.spring(anim, { toValue: 1, useNativeDriver: true, friction: 6, tension: 200 }).start();
  }, [anim]);
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={pressIn}
      onPressOut={pressOut}
      disabled={disabled}
      hitSlop={hitSlop}
    >
      <Animated.View style={[{ transform: [{ scale: anim }] }, style as any]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

const S = StyleSheet.create({
  gradBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 16,
    gap: 8,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 8,
  },
  gradBtnText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  card: {
    borderRadius: 20,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 16,
    elevation: 3,
  },
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  sectionTitle: { fontSize: 20, fontWeight: "700", letterSpacing: -0.3 },
  sectionAction: { fontSize: 14, fontWeight: "600" },
});
