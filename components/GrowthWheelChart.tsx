import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, { Circle, Path, G, Text as SvgText } from "react-native-svg";

import { becomingArea, type BecomingAreaId } from "../constants/becomingAreas";
import { wheelShades } from "../constants/brandRamp";
import { BAND_FILL, type AreaAttention } from "../lib/growthAttention";
import type { FullThemeColors } from "../context/ThemeContext";

// ─────────────────────────────────────────────────────────────────────────────
// The Growth Wheel.
//
// A picture of where attention has been — NOT a spinner, and NOT a chart with
// numbers on it. The old `components/SpinWheel.tsx` is untouched and still used
// by the original /growth-wheel screen; this is a different instrument that
// happens to share a circle.
//
// Each area gets a wedge. The wedge is drawn from the centre outward to a radius
// set by its attention BAND, so a quiet area reads as a short wedge and a steady
// one reaches the rim. There is no axis, no gridline count, no tick, and no
// label carrying a value — nothing on this drawing can be read as a measurement.
//
// A faint full-radius ring sits behind every wedge so an empty area still shows
// its place on the wheel. A quiet area should look quiet, not missing.
// ─────────────────────────────────────────────────────────────────────────────

type Props = {
  areas: AreaAttention[];
  colors: FullThemeColors;
  /** Wedge fills come from the dark ramp on a dark page. */
  isDark?: boolean;
  size?: number;
  /** Highlighted while choosing, in Step 2. */
  selected?: BecomingAreaId | null;
};

function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

/** A wedge from the centre out to `r`, spanning [a0, a1] degrees. */
function wedgePath(cx: number, cy: number, r: number, a0: number, a1: number): string {
  const p0 = polar(cx, cy, r, a0);
  const p1 = polar(cx, cy, r, a1);
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${p0.x} ${p0.y} A ${r} ${r} 0 ${large} 1 ${p1.x} ${p1.y} Z`;
}

export function GrowthWheelChart({ areas, colors, size = 300, selected, isDark }: Props) {
  // Segment fills come from the ORDERED brand ramp, not from each area's tint:
  // the ramp is interleaved so neighbouring wedges never sit close in
  // luminance, which per-area tints cannot guarantee. Nothing sits on top of a
  // wedge, so the full light-to-near-black scale is available here.
  const shades = wheelShades(!!isDark);
  const S = useMemo(() => makeStyles(colors), [colors]);

  const n = areas.length;
  if (n === 0) return null;

  const pad     = 34;                       // room for the labels outside the rim
  const cx      = size / 2;
  const cy      = size / 2;
  const rim     = size / 2 - pad;
  const segment = 360 / n;
  const gap     = 1.6;                      // hairline between wedges

  return (
    <View style={S.wrap}>
      <Svg width={size} height={size}>
        {/* Faint full-radius backing, so a quiet area still has its place. */}
        {areas.map((a, i) => {
          const a0 = i * segment + gap / 2;
          const a1 = (i + 1) * segment - gap / 2;
          return (
            <Path key={`bg-${a.area}`} d={wedgePath(cx, cy, rim, a0, a1)}
              fill={colors.border} opacity={0.22} />
          );
        })}

        {/* The attention itself. */}
        {areas.map((a, i) => {
          const meta = becomingArea(a.area);
          const a0   = i * segment + gap / 2;
          const a1   = (i + 1) * segment - gap / 2;
          const r    = rim * BAND_FILL[a.band];
          const on   = selected === a.area;
          return (
            <G key={a.area}>
              <Path
                d={wedgePath(cx, cy, r, a0, a1)}
                fill={shades[i % shades.length]}
                opacity={on ? 1 : a.band === "none" ? 0.3 : 0.82}
              />
              {on && (
                <Path d={wedgePath(cx, cy, rim, a0, a1)}
                  fill="none" stroke={colors.primary} strokeWidth={2} />
              )}
            </G>
          );
        })}

        {/* Rim, and a small hub so the centre reads as deliberate. */}
        <Circle cx={cx} cy={cy} r={rim} fill="none" stroke={colors.border} strokeWidth={1} />
        <Circle cx={cx} cy={cy} r={9} fill={colors.background} />
        <Circle cx={cx} cy={cy} r={9} fill="none" stroke={colors.border} strokeWidth={1} />

        {/* Area names, outside the rim. No values anywhere on the drawing. */}
        {areas.map((a, i) => {
          const meta = becomingArea(a.area);
          const mid  = i * segment + segment / 2;
          const p    = polar(cx, cy, rim + 15, mid);
          const anchor = mid > 5 && mid < 175 ? "start" : mid > 185 && mid < 355 ? "end" : "middle";
          return (
            <SvgText
              key={`t-${a.area}`}
              x={p.x} y={p.y + 3.5}
              fontSize={9.5}
              fontWeight={selected === a.area ? "800" : "600"}
              fill={selected === a.area ? colors.primaryText : colors.mutedForeground}
              textAnchor={anchor as any}
            >
              {meta?.title ?? a.area}
            </SvgText>
          );
        })}
      </Svg>
    </View>
  );
}

const makeStyles = (_c: FullThemeColors) => StyleSheet.create({
  wrap: { alignItems: "center", justifyContent: "center", marginTop: 8 },
});
