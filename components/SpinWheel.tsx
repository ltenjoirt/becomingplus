import React, { useImperativeHandle, useRef, forwardRef } from "react";
import { View, StyleSheet, Animated, Easing, Vibration, Platform } from "react-native";
import Svg, { Circle, Path, Defs, RadialGradient, Stop, Line } from "react-native-svg";
import { Ionicons } from "@expo/vector-icons";

// ─────────────────────────────────────────────────────────────────────────────
// SpinWheel — the wheel itself, and nothing else.
//
// Lifted out of the Us+ Date Night Wheel (app/date-wheel.tsx, removed in Phase
// 2), which had the geometry, the multi-phase spin easing, and the hub pulse
// buried inside 2,000 lines of couple logic. Extracted here as a dumb component
// so the physics survive without any of the pairing that surrounded them.
//
// It knows nothing about activities, filters, or Before+ content. The caller
// decides WHERE it lands and passes the segment index in; the wheel's only job
// is to make getting there feel good and to land visually where it claims to.
// ─────────────────────────────────────────────────────────────────────────────

export type WheelSegment = {
  id:    string;
  color: string;
  icon:  string;   // Ionicons name — shown on the hub when this one lands
};

export type SpinWheelHandle = {
  /**
   * Spin to `targetIndex` and resolve once the wheel has physically stopped
   * there. The caller has already decided the outcome; this only animates to
   * it, so the pointer never disagrees with the result that gets shown.
   */
  spinTo: (targetIndex: number) => Promise<void>;
};

type Props = {
  segments:  WheelSegment[];
  size:      number;
  darkMode:  boolean;
  /** Hub tint — the app's brand color. */
  primary:   string;
  spinning:  boolean;
  /** Icon shown in the hub when idle and nothing has landed yet. */
  idleIcon?: string;
  /** Icon of the landed segment, if any. */
  landedIcon?: string | null;
};

/** Full turns before settling. Enough to lose track of where it started. */
const FULL_TURNS = 7;
const SPIN_MS = 2600;

function polarToXY(cx: number, cy: number, angleDeg: number, r: number) {
  const rad = (angleDeg - 90) * (Math.PI / 180);
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function pieSegmentPath(cx: number, cy: number, R: number, i: number, N: number): string {
  const deg   = 360 / N;
  const start = polarToXY(cx, cy, i * deg, R);
  const end   = polarToXY(cx, cy, (i + 1) * deg, R);
  const large = deg > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${R} ${R} 0 ${large} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)} Z`;
}

export const SpinWheel = forwardRef<SpinWheelHandle, Props>(function SpinWheel(
  { segments, size, darkMode, primary, spinning, idleIcon = "compass", landedIcon },
  ref,
) {
  const CX = size / 2;
  const CY = size / 2;
  const R  = size / 2 - 8;
  const HUB_R = Math.round(R * 0.2);
  const N = Math.max(segments.length, 1);

  const spinValue = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const totalDeg  = useRef(0);

  useImperativeHandle(ref, () => ({
    spinTo(targetIndex: number) {
      return new Promise<void>(resolve => {
        if (Platform.OS !== "web") Vibration.vibrate(30);

        // Land somewhere inside the target wedge rather than dead-center, so
        // consecutive spins to the same segment don't stop at an identical
        // angle and read as a broken animation.
        const segAngle = 360 / N;
        const jitter   = segAngle * (0.2 + 0.6 * ((targetIndex * 37 + totalDeg.current) % 100) / 100);
        // Where that point sits on the UNROTATED wheel (0° = top, clockwise).
        const localAngle = targetIndex * segAngle + jitter;
        // Rotating the wheel clockwise by θ moves content from `a` to `a + θ`,
        // so to bring `localAngle` under the fixed top pointer we need θ = -a.
        // Getting this backwards is invisible without a pointer — which is why
        // it went unnoticed in the wheel this was lifted from.
        const desiredDeg = ((360 - localAngle) % 360 + 360) % 360;
        const baseDeg    = ((totalDeg.current % 360) + 360) % 360;
        const deltaDeg   = ((desiredDeg - baseDeg) % 360 + 360) % 360;
        const newTotal   = totalDeg.current + FULL_TURNS * 360 + deltaDeg;

        // Fast → slow → gentle settle. The spring at the end is what makes it
        // feel like a physical wheel rather than a CSS transition.
        Animated.sequence([
          Animated.timing(spinValue, {
            toValue: newTotal - 20,
            duration: SPIN_MS,
            easing: Easing.bezier(0.17, 0.89, 0.41, 1),
            useNativeDriver: true,
          }),
          Animated.spring(spinValue, {
            toValue: newTotal,
            friction: 6,
            tension: 100,
            useNativeDriver: true,
          }),
        ]).start(() => {
          totalDeg.current = newTotal;
          if (Platform.OS !== "web") Vibration.vibrate(18);
          Animated.sequence([
            Animated.timing(pulseAnim, { toValue: 1.18, duration: 120, useNativeDriver: true }),
            Animated.spring(pulseAnim, { toValue: 1, friction: 4, useNativeDriver: true }),
          ]).start();
          resolve();
        });
      });
    },
  }), [N]);

  const rotate = spinValue.interpolate({
    inputRange:  [0, 360],
    outputRange: ["0deg", "360deg"],
  });

  const hubIcon = spinning ? "sync-outline" : (landedIcon ?? idleIcon);

  return (
    <View style={[S.canvas, { width: size, height: size }]}>
      {/* Pointer — fixed at the top, does not rotate. */}
      <View style={S.pointerWrap} pointerEvents="none">
        <View style={[S.pointer, { borderTopColor: primary }]} />
      </View>

      <Animated.View style={{ transform: [{ rotate }] }}>
        <Svg width={size} height={size}>
          <Defs>
            <RadialGradient id="gwGloss" cx="50%" cy="50%" r="50%">
              <Stop offset="0%"   stopColor="#ffffff" stopOpacity={0.22} />
              <Stop offset="60%"  stopColor="#ffffff" stopOpacity={0.04} />
              <Stop offset="100%" stopColor="#000000" stopOpacity={0.12} />
            </RadialGradient>
          </Defs>

          {/* Outer rings */}
          <Circle cx={CX} cy={CY} r={R + 10} fill={darkMode ? "#121316" : "#EDF5FA"} />
          <Circle cx={CX} cy={CY} r={R + 4}  fill={darkMode ? "#1B1D22" : "#D9E6EF"} />

          {/* Pie segments */}
          {segments.map((seg, i) => (
            <Path key={seg.id} d={pieSegmentPath(CX, CY, R, i, N)} fill={seg.color} />
          ))}

          {/* Divider lines */}
          {segments.map((seg, i) => {
            const pt = polarToXY(CX, CY, i * (360 / N), R);
            return (
              <Line
                key={`d_${seg.id}`}
                x1={CX} y1={CY} x2={pt.x.toFixed(2)} y2={pt.y.toFixed(2)}
                stroke={darkMode ? "#121316" : "#F5FAFD"} strokeWidth={2}
              />
            );
          })}

          <Circle cx={CX} cy={CY} r={R} fill="url(#gwGloss)" />
          <Circle cx={CX} cy={CY} r={R + 4} fill="none" stroke={darkMode ? "#121316" : "#EDF5FA"} strokeWidth={8} />

          {/* Hub glow */}
          <Circle cx={CX} cy={CY} r={HUB_R + 12} fill={primary + "22"} />
          <Circle cx={CX} cy={CY} r={HUB_R + 6}  fill={primary + "14"} />
        </Svg>
      </Animated.View>

      {/* Non-rotating hub */}
      <Animated.View
        style={[S.hub, {
          width: HUB_R * 2, height: HUB_R * 2, borderRadius: HUB_R,
          backgroundColor: primary,
          transform: [{ scale: pulseAnim }],
        }]}
        pointerEvents="none"
      >
        <Ionicons name={hubIcon as any} size={Math.round(HUB_R * 0.8)} color="#fff" />
      </Animated.View>
    </View>
  );
});

const S = StyleSheet.create({
  canvas: {
    alignItems: "center", justifyContent: "center", alignSelf: "center",
    shadowColor: "#000", shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16, shadowRadius: 22, elevation: 10,
  },
  hub: { position: "absolute", alignItems: "center", justifyContent: "center" },
  pointerWrap: { position: "absolute", top: -6, zIndex: 5, alignItems: "center" },
  pointer: {
    width: 0, height: 0,
    borderLeftWidth: 11, borderRightWidth: 11, borderTopWidth: 20,
    borderLeftColor: "transparent", borderRightColor: "transparent",
  },
});
