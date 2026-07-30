import React from "react";
import { View, ViewStyle, StyleSheet } from "react-native";
import Svg, { Path, Circle, Rect, Ellipse, Defs, RadialGradient, Stop, G } from "react-native-svg";

// ─────────────────────────────────────────────────────────────────────────────
// Us+ Illustration System — the app's shared visual identity.
//
// ONE consistent family of vector illustrations used everywhere (Home,
// Challenges, Play Together, Date Night, Devotionals, Shared Workload, Solo &
// Friend mode). The style — between Apple Fitness, Headspace, Finch and Calm:
//
//   • Rounded — every stroke uses round caps + round joins; shapes are soft.
//   • Soft gradients — a single diffuse radial glow sits behind each motif.
//   • Accent-only — each illustration is drawn purely in one Us+ accent color at
//     layered opacities (no hard black, no white highlights), so it reads on any
//     surface (charcoal, cream, tinted) and always feels on-brand.
//   • Friendly but mature & premium — simple, confident geometry; never
//     cartoonish, never a stock clip-art look, no faces.
//
// Each motif is composed in a 100×100 box and the component fills its container
// (cover), so the SAME asset scales from a tiny card corner to a full-bleed
// background. Purely presentational (pointerEvents="none") — it changes no
// behavior. To brand a new surface: drop in <UsIllustration name=… accent=… />.
//
// Add a motif = add one SCENES entry (accent + layered opacity, rounded). That's
// the whole contract — the glow, sizing, and theming are shared here.
// ─────────────────────────────────────────────────────────────────────────────

// The Us+ accent palette — brand colors used to tint illustrations.
export const US_ACCENT = {
  purple: "#8B5CF6",
  pink:   "#F0427A",
  gold:   "#E8A93C",
  amber:  "#F59E0B",
  teal:   "#0891B2",
  green:  "#22C55E",
  indigo: "#6366F1",
  violet: "#A78BFA",
  coral:  "#FB923C",
  sun:    "#FCD34D",
  sand:   "#C9A876",
} as const;

export type UsIllustrationName =
  // Faith / Devotional
  | "sunrise" | "cross" | "prayer" | "open_book" | "lighthouse"
  // Relationship
  | "heart" | "rings" | "two_trees" | "home" | "quote_lines"
  // Date Night
  | "coffee" | "wine" | "film"
  // Play Together
  | "dice" | "cards"
  // Challenges
  | "trophy" | "flag" | "mountains"
  // Shared Workload
  | "checklist" | "blueprint"
  // Fitness / habits
  | "dumbbell" | "walk" | "compass"
  // People (Solo / Friend mode)
  | "person" | "friends"
  // Ambient / conversation / abstract
  | "moon_water" | "wildflowers" | "orbit" | "doodles" | "bubbles" | "sparkles"
  // Misc journeys
  | "gift" | "wallet" | "library";

type Scene = (c: string) => React.ReactNode;

// A single wildflower: stem + leaf + 5-petal bloom (accent only).
const flower = (c: string, x: number, topY: number, key: string) => {
  const petals = [0, 72, 144, 216, 288].map((deg, i) => {
    const rad = (deg * Math.PI) / 180;
    return <Circle key={i} cx={x + Math.cos(rad) * 5} cy={topY + Math.sin(rad) * 5} r={3} fill={c} opacity={0.14} />;
  });
  return (
    <G key={key}>
      <Path d={`M${x},100 V${topY + 5}`} stroke={c} strokeWidth={1.4} opacity={0.28} strokeLinecap="round" />
      <Path d={`M${x},${(100 + topY) / 2} q-9,-3 -11,-10 q9,0 11,7 Z`} fill={c} opacity={0.12} />
      {petals}
      <Circle cx={x} cy={topY} r={2.4} fill={c} opacity={0.32} />
    </G>
  );
};
const star = (c: string, x: number, y: number, r: number, key: string, op = 0.4) => (
  <Circle key={key} cx={x} cy={y} r={r} fill={c} opacity={op} />
);

// ── The one shared registry ──────────────────────────────────────────────────
const SCENES: Record<UsIllustrationName, Scene> = {
  // Sunrise over layered mountains
  sunrise: (c) => (
    <G>
      <G opacity={0.24} stroke={c} strokeWidth={1.1} strokeLinecap="round">
        <Path d="M68,38 V12" /><Path d="M68,38 L88,20" /><Path d="M68,38 L94,40" /><Path d="M68,38 L46,20" /><Path d="M68,38 L44,42" />
      </G>
      <Circle cx={68} cy={38} r={11} fill={c} opacity={0.2} />
      <Path d="M2,100 L34,56 L58,84 L86,46 L112,100 Z" fill={c} opacity={0.15} />
      <Path d="M-6,100 L24,74 L44,88 L66,66 L92,96" stroke={c} strokeWidth={1.3} fill="none" opacity={0.3} strokeLinejoin="round" strokeLinecap="round" />
    </G>
  ),
  mountains: (c) => (
    <G>
      <Path d="M0,100 L28,50 L48,78 L70,40 L100,100 Z" fill={c} opacity={0.14} />
      <Path d="M0,100 L28,50 L48,78 L70,40 L100,100" stroke={c} strokeWidth={1.3} fill="none" opacity={0.3} strokeLinejoin="round" strokeLinecap="round" />
      <Path d="M60,52 L70,40 L80,52 Z" fill={c} opacity={0.22} />
      <Circle cx={70} cy={24} r={8} fill={c} opacity={0.16} />
    </G>
  ),
  cross: (c) => (
    <G>
      <Circle cx={50} cy={46} r={22} fill={c} opacity={0.1} />
      <Path d="M50,24 V70 M36,40 H64" stroke={c} strokeWidth={5} opacity={0.24} strokeLinecap="round" />
      <Path d="M50,24 V70 M36,40 H64" stroke={c} strokeWidth={1.4} opacity={0.34} strokeLinecap="round" />
    </G>
  ),
  prayer: (c) => (
    <G>
      <Circle cx={56} cy={42} r={26} fill={c} opacity={0.09} />
      <Circle cx={56} cy={42} r={22} stroke={c} strokeWidth={0.9} fill="none" opacity={0.16} />
      <Path d="M56,22 A20,20 0 1 0 56,62 A15,15 0 1 1 56,22 Z" fill={c} opacity={0.22} />
      {star(c, 30, 34, 2, "p1")}{star(c, 40, 66, 1.6, "p2", 0.3)}{star(c, 82, 54, 1.6, "p3", 0.3)}
    </G>
  ),
  open_book: (c) => (
    <G>
      <Path d="M50,40 Q 36,33 22,37 L22,68 Q 36,63 50,70 Z" fill={c} opacity={0.16} />
      <Path d="M50,40 Q 64,33 78,37 L78,68 Q 64,63 50,70 Z" fill={c} opacity={0.1} />
      <Path d="M50,40 L50,70 M22,37 Q 36,33 50,40 M78,37 Q 64,33 50,40" stroke={c} strokeWidth={1.3} fill="none" opacity={0.3} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M50,26 L50,18 M42,28 L38,22 M58,28 L62,22" stroke={c} strokeWidth={1.4} opacity={0.28} strokeLinecap="round" />
    </G>
  ),
  lighthouse: (c) => (
    <G>
      <Circle cx={58} cy={30} r={18} fill={c} opacity={0.1} />
      <Path d="M78,44 L34,28 L34,40 Z" fill={c} opacity={0.12} />
      <Path d="M44,100 L47,52 H55 L58,100 Z" fill={c} opacity={0.16} />
      <Path d="M44,100 L47,52 M58,100 L55,52 M45.5,74 H56.5" stroke={c} strokeWidth={1} fill="none" opacity={0.28} strokeLinecap="round" />
      <Rect x={46} y={44} width={10} height={8} rx={1.5} fill={c} opacity={0.24} />
      <Path d="M44,44 L51,36 L58,44 Z" fill={c} opacity={0.22} />
    </G>
  ),
  heart: (c) => (
    <G>
      <Circle cx={50} cy={46} r={26} fill={c} opacity={0.08} />
      <Path d="M50,72 Q 24,54 24,38 Q 24,24 37,24 Q 46,24 50,34 Q 54,24 63,24 Q 76,24 76,38 Q 76,54 50,72 Z" fill={c} opacity={0.16} />
      <Path d="M50,72 Q 24,54 24,38 Q 24,24 37,24 Q 46,24 50,34 Q 54,24 63,24 Q 76,24 76,38 Q 76,54 50,72 Z" stroke={c} strokeWidth={1.4} fill="none" opacity={0.32} strokeLinejoin="round" />
    </G>
  ),
  rings: (c) => (
    <G>
      <Circle cx={54} cy={48} r={24} fill={c} opacity={0.08} />
      <Circle cx={44} cy={52} r={16} stroke={c} strokeWidth={2.2} fill="none" opacity={0.3} />
      <Circle cx={62} cy={52} r={16} stroke={c} strokeWidth={2.2} fill="none" opacity={0.22} />
      <Path d="M44,32 L40,26 L48,26 Z" fill={c} opacity={0.3} />
    </G>
  ),
  two_trees: (c) => (
    <G>
      <Path d="M2,100 Q60,88 116,100" stroke={c} strokeWidth={1.1} fill="none" opacity={0.2} strokeLinecap="round" />
      <Path d="M42,100 V60" stroke={c} strokeWidth={1.6} opacity={0.3} strokeLinecap="round" />
      <Circle cx={42} cy={50} r={13} fill={c} opacity={0.16} />
      <Circle cx={42} cy={50} r={13} stroke={c} strokeWidth={1} fill="none" opacity={0.26} />
      <Path d="M70,100 V50" stroke={c} strokeWidth={1.8} opacity={0.3} strokeLinecap="round" />
      <Circle cx={70} cy={38} r={16} fill={c} opacity={0.16} />
      <Circle cx={70} cy={38} r={16} stroke={c} strokeWidth={1} fill="none" opacity={0.26} />
    </G>
  ),
  home: (c) => (
    <G>
      <Circle cx={50} cy={44} r={24} fill={c} opacity={0.08} />
      <Path d="M28,58 L50,38 L72,58 V80 Q72,82 70,82 H30 Q28,82 28,80 Z" fill={c} opacity={0.14} />
      <Path d="M24,60 L50,36 L76,60 M40,82 V66 H60 V82" stroke={c} strokeWidth={1.5} fill="none" opacity={0.32} strokeLinecap="round" strokeLinejoin="round" />
    </G>
  ),
  quote_lines: (c) => (
    <G>
      <Circle cx={60} cy={44} r={26} fill={c} opacity={0.08} />
      <Path d="M30,98 C30,66 70,74 70,44 C70,20 92,28 92,4" stroke={c} strokeWidth={1.6} fill="none" opacity={0.3} strokeLinecap="round" />
      <Path d="M42,98 C42,70 80,78 80,50 C80,32 92,36 92,20" stroke={c} strokeWidth={1.3} fill="none" opacity={0.18} strokeLinecap="round" />
      <Circle cx={70} cy={44} r={2.6} fill={c} opacity={0.34} />
    </G>
  ),
  coffee: (c) => (
    <G>
      <Path d="M34,58 Q34,44 40,44 M40,44 V38 M46,44 V38" stroke={c} strokeWidth={1.4} fill="none" opacity={0.28} strokeLinecap="round" />
      <Path d="M30,54 H50 V66 Q50,72 44,72 H36 Q30,72 30,66 Z" fill={c} opacity={0.16} />
      <Path d="M50,56 Q58,56 58,62 Q58,68 50,68" stroke={c} strokeWidth={1.8} fill="none" opacity={0.28} strokeLinecap="round" />
      <Path d="M60,52 H80 V64 Q80,70 74,70 H66 Q60,70 60,64 Z" fill={c} opacity={0.1} />
      <Path d="M62,44 Q60,38 64,34 M72,44 Q70,38 74,34" stroke={c} strokeWidth={1.4} fill="none" opacity={0.22} strokeLinecap="round" />
    </G>
  ),
  wine: (c) => (
    <G>
      <Path d="M36,34 Q36,48 46,49 L46,64 M39,68 H53" stroke={c} strokeWidth={2} opacity={0.3} fill="none" strokeLinecap="round" />
      <Path d="M36,34 Q36,48 46,49 Z" fill={c} opacity={0.16} />
      <Path d="M64,34 Q64,48 54,49 L54,64 M47,68 H61" stroke={c} strokeWidth={2} opacity={0.22} fill="none" strokeLinecap="round" />
      <Path d="M64,34 Q64,48 54,49 Z" fill={c} opacity={0.1} />
    </G>
  ),
  film: (c) => (
    <G>
      <Circle cx={38} cy={40} r={10} stroke={c} strokeWidth={1.6} fill="none" opacity={0.28} />
      <Circle cx={38} cy={40} r={2.4} fill={c} opacity={0.3} />
      <Path d="M48,36 L70,30 V50 L48,44 Z" fill={c} opacity={0.16} />
      <Path d="M48,36 L70,30 V50 L48,44 Z" stroke={c} strokeWidth={1.3} fill="none" opacity={0.3} strokeLinejoin="round" />
      <Path d="M30,72 H74" stroke={c} strokeWidth={1.4} opacity={0.2} strokeLinecap="round" />
    </G>
  ),
  dice: (c) => (
    <G transform="rotate(-12 52 48)">
      <Rect x={36} y={32} width={32} height={32} rx={8} fill={c} opacity={0.14} />
      <Rect x={36} y={32} width={32} height={32} rx={8} stroke={c} strokeWidth={1.3} fill="none" opacity={0.3} />
      {[[46,42],[58,42],[52,48],[46,54],[58,54]].map(([x,y],i) => <Circle key={i} cx={x} cy={y} r={2.6} fill={c} opacity={0.34} />)}
    </G>
  ),
  cards: (c) => (
    <G>
      <Rect x={34} y={34} width={22} height={32} rx={5} transform="rotate(-12 45 50)" fill={c} opacity={0.1} />
      <Rect x={46} y={32} width={22} height={32} rx={5} transform="rotate(8 57 48)" fill={c} opacity={0.16} />
      <Rect x={46} y={32} width={22} height={32} rx={5} transform="rotate(8 57 48)" stroke={c} strokeWidth={1.2} fill="none" opacity={0.3} />
      <Path d="M57,44 Q53,40 56,38 Q59,40 57,44 Q55,40 58,38 Q61,40 57,44 Z" transform="rotate(8 57 48)" fill={c} opacity={0.3} />
    </G>
  ),
  trophy: (c) => (
    <G>
      <Circle cx={50} cy={42} r={22} fill={c} opacity={0.08} />
      <Path d="M40,30 H60 L59,42 Q59,50 50,50 Q41,50 41,42 Z" fill={c} opacity={0.18} />
      <Path d="M40,34 Q32,34 33,42 Q34,46 40,46 M60,34 Q68,34 67,42 Q66,46 60,46" stroke={c} strokeWidth={1.8} fill="none" opacity={0.3} strokeLinecap="round" />
      <Path d="M50,50 V60 M42,64 H58" stroke={c} strokeWidth={2.2} opacity={0.3} strokeLinecap="round" />
    </G>
  ),
  flag: (c) => (
    <G>
      <Path d="M40,84 V24" stroke={c} strokeWidth={2} opacity={0.3} strokeLinecap="round" />
      <Path d="M40,26 H68 V44 H40 Z" fill={c} opacity={0.14} />
      <Path d="M40,26 H68 V44 H40 Z" stroke={c} strokeWidth={1.2} fill="none" opacity={0.3} strokeLinejoin="round" />
      <Path d="M40,26 H54 V35 H68 V44 H54 V35 H40 Z" fill={c} opacity={0.16} />
    </G>
  ),
  checklist: (c) => (
    <G>
      <Rect x={30} y={36} width={13} height={13} rx={4} fill={c} opacity={0.16} />
      <Path d="M33,42 L36,45 L41,39" stroke={c} strokeWidth={1.8} fill="none" opacity={0.4} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M50,43 H72" stroke={c} strokeWidth={2} opacity={0.3} strokeLinecap="round" />
      <Rect x={30} y={55} width={13} height={13} rx={4} fill={c} opacity={0.1} />
      <Path d="M50,62 H72" stroke={c} strokeWidth={2} opacity={0.2} strokeLinecap="round" />
    </G>
  ),
  blueprint: (c) => (
    <G>
      <Rect x={32} y={28} width={34} height={44} rx={6} fill={c} opacity={0.12} />
      <Rect x={43} y={24} width={12} height={7} rx={3} fill={c} opacity={0.24} />
      <Path d="M39,42 H47 M39,50 H47 M39,58 H47" stroke={c} strokeWidth={1.6} opacity={0.28} strokeLinecap="round" />
      <Path d="M53,40 L56,44 L62,37" stroke={c} strokeWidth={2} fill="none" opacity={0.34} strokeLinecap="round" strokeLinejoin="round" />
    </G>
  ),
  dumbbell: (c) => (
    <G transform="rotate(-30 50 50)">
      <Rect x={40} y={47} width={20} height={6} rx={3} fill={c} opacity={0.3} />
      <Rect x={30} y={41} width={8} height={18} rx={3} fill={c} opacity={0.26} />
      <Rect x={62} y={41} width={8} height={18} rx={3} fill={c} opacity={0.2} />
      <Rect x={24} y={44} width={6} height={12} rx={3} fill={c} opacity={0.22} />
      <Rect x={70} y={44} width={6} height={12} rx={3} fill={c} opacity={0.16} />
    </G>
  ),
  walk: (c) => (
    <G>
      <Path d="M40,72 Q44,58 52,56 Q62,53 58,42 Q56,34 62,30" stroke={c} strokeWidth={2.4} opacity={0.28} fill="none" strokeLinecap="round" />
      <Ellipse cx={42} cy={66} rx={3} ry={4.5} fill={c} opacity={0.3} />
      <Ellipse cx={55} cy={54} rx={3} ry={4.5} fill={c} opacity={0.2} />
      <Ellipse cx={60} cy={38} rx={3} ry={4.5} fill={c} opacity={0.26} />
    </G>
  ),
  compass: (c) => (
    <G>
      <Circle cx={50} cy={48} r={22} fill={c} opacity={0.08} />
      <Circle cx={50} cy={48} r={19} stroke={c} strokeWidth={1.8} fill="none" opacity={0.3} />
      <Path d="M50,36 L56,48 L50,60 L44,48 Z" fill={c} opacity={0.24} />
      <Circle cx={50} cy={48} r={2.4} fill={c} opacity={0.34} />
    </G>
  ),
  person: (c) => (
    <G>
      <Circle cx={50} cy={40} r={11} fill={c} opacity={0.18} />
      <Path d="M32,76 Q32,54 50,54 Q68,54 68,76 Z" fill={c} opacity={0.14} />
      <Path d="M32,76 Q32,54 50,54 Q68,54 68,76" stroke={c} strokeWidth={1.3} fill="none" opacity={0.28} strokeLinecap="round" />
    </G>
  ),
  friends: (c) => (
    <G>
      <Circle cx={40} cy={40} r={9} fill={c} opacity={0.18} />
      <Path d="M27,74 Q27,54 40,54 Q53,54 53,74 Z" fill={c} opacity={0.14} />
      <Circle cx={62} cy={43} r={8} fill={c} opacity={0.12} />
      <Path d="M50,74 Q50,56 62,56 Q74,56 74,74 Z" fill={c} opacity={0.1} />
    </G>
  ),
  moon_water: (c) => (
    <G>
      <Circle cx={66} cy={30} r={20} fill={c} opacity={0.1} />
      <Circle cx={66} cy={30} r={11} fill={c} opacity={0.2} />
      {star(c, 38, 22, 1.6, "m1")}{star(c, 50, 14, 1.2, "m2", 0.3)}
      <Path d="M6,64 H116" stroke={c} strokeWidth={1.2} opacity={0.28} strokeLinecap="round" />
      <G stroke={c} strokeLinecap="round">
        <Path d="M60,72 H72" strokeWidth={1.4} opacity={0.3} /><Path d="M61,80 H71" strokeWidth={1.3} opacity={0.22} /><Path d="M62,88 H70" strokeWidth={1.2} opacity={0.16} />
      </G>
    </G>
  ),
  wildflowers: (c) => (
    <G>
      <Circle cx={62} cy={42} r={24} fill={c} opacity={0.08} />
      {flower(c, 50, 60, "wf1")}{flower(c, 68, 48, "wf2")}{flower(c, 82, 64, "wf3")}
    </G>
  ),
  orbit: (c) => (
    <G>
      <Circle cx={56} cy={46} r={22} stroke={c} strokeWidth={1.1} fill="none" opacity={0.22} />
      <Circle cx={72} cy={38} r={15} stroke={c} strokeWidth={1.2} fill="none" opacity={0.26} />
      <Path d="M42,60 L86,30" stroke={c} strokeWidth={1} opacity={0.16} strokeLinecap="round" />
      <Circle cx={56} cy={46} r={3} fill={c} opacity={0.3} /><Circle cx={72} cy={38} r={2.4} fill={c} opacity={0.26} />
    </G>
  ),
  doodles: (c) => (
    <G>
      <Circle cx={56} cy={42} r={24} fill={c} opacity={0.08} />
      <Circle cx={50} cy={38} r={9} fill={c} opacity={0.12} />
      <Circle cx={76} cy={30} r={5.5} fill={c} opacity={0.12} />
      <Circle cx={70} cy={56} r={3.6} fill={c} opacity={0.16} />
      <Path d="M46,66 Q62,82 80,64" stroke={c} strokeWidth={1.5} fill="none" opacity={0.26} strokeLinecap="round" />
    </G>
  ),
  bubbles: (c) => (
    <G>
      <Path d="M28,38 Q28,32 34,32 L54,32 Q60,32 60,38 L60,48 Q60,54 54,54 L40,54 L33,60 L34,54 Q28,53 28,48 Z" fill={c} opacity={0.14} />
      <Path d="M28,38 Q28,32 34,32 L54,32 Q60,32 60,38 L60,48 Q60,54 54,54 L40,54 L33,60 L34,54 Q28,53 28,48 Z" stroke={c} strokeWidth={1.2} fill="none" opacity={0.28} strokeLinejoin="round" />
      <Path d="M54,52 Q54,48 59,48 L70,48 Q75,48 75,53 L75,60 Q75,65 70,65 L66,65 L69,70 L62,65 Q54,64 54,60 Z" fill={c} opacity={0.1} />
    </G>
  ),
  sparkles: (c) => (
    <G>
      <Path d="M56,32 L59,46 L73,49 L59,52 L56,66 L53,52 L39,49 L53,46 Z" fill={c} opacity={0.2} />
      <Path d="M38,58 L40,66 L48,68 L40,70 L38,78 L36,70 L28,68 L36,66 Z" fill={c} opacity={0.14} />
    </G>
  ),
  gift: (c) => (
    <G>
      <Rect x={32} y={46} width={34} height={24} rx={4} fill={c} opacity={0.14} />
      <Rect x={32} y={42} width={34} height={9} rx={3} fill={c} opacity={0.22} />
      <Path d="M49,42 V70" stroke={c} strokeWidth={1.6} opacity={0.28} />
      <Path d="M49,42 Q41,30 37,38 Q43,42 49,42 Q55,30 61,38 Q55,42 49,42 Z" fill={c} opacity={0.16} />
    </G>
  ),
  wallet: (c) => (
    <G>
      <Ellipse cx={50} cy={62} rx={17} ry={6} fill={c} opacity={0.24} />
      <Ellipse cx={50} cy={52} rx={17} ry={6} fill={c} opacity={0.14} />
      <Ellipse cx={50} cy={42} rx={17} ry={6} fill={c} opacity={0.2} />
    </G>
  ),
  library: (c) => (
    <G>
      <Rect x={30} y={58} width={40} height={9} rx={3} fill={c} opacity={0.2} />
      <Rect x={33} y={47} width={36} height={9} rx={3} fill={c} opacity={0.12} />
      <Rect x={30} y={36} width={40} height={9} rx={3} fill={c} opacity={0.18} />
    </G>
  ),
};

const FALLBACK: UsIllustrationName = "sparkles";

export function getIllustrationScene(name: UsIllustrationName): Scene {
  return SCENES[name] ?? SCENES[FALLBACK];
}

// ── Normalization frames ──────────────────────────────────────────────────────
// [visualCenterX, visualCenterY, halfExtent] of each motif's drawn content in
// the 100×100 box. When a caller renders with `frame`, the motif is scaled and
// translated so EVERY illustration shares the same visual center and the same
// footprint — so a compact object (dumbbell) and a full scene (sunrise) read at
// one consistent scale. This is what makes a row of different cards feel like one
// system. New motifs default to a centered frame, so future cards inherit it too.
const MOTIF_FRAME: Record<UsIllustrationName, readonly [number, number, number]> = {
  sunrise: [49, 56, 47], mountains: [50, 58, 50], cross: [50, 47, 26], prayer: [56, 44, 26],
  open_book: [50, 44, 28], lighthouse: [56, 56, 44], heart: [50, 48, 26], rings: [53, 47, 25],
  two_trees: [57, 61, 39], home: [50, 59, 26], quote_lines: [61, 51, 47], coffee: [55, 53, 25],
  wine: [50, 51, 17], film: [52, 51, 22], dice: [52, 48, 20], cards: [51, 49, 19],
  trophy: [50, 47, 18], flag: [54, 54, 30], checklist: [51, 52, 21], blueprint: [49, 48, 24],
  dumbbell: [50, 50, 28], walk: [52, 51, 21], compass: [50, 48, 22], person: [50, 52, 24],
  friends: [50, 52, 24], moon_water: [53, 52, 46], wildflowers: [62, 57, 43], orbit: [60, 46, 26],
  doodles: [56, 44, 26], bubbles: [51, 51, 24], sparkles: [50, 55, 23], gift: [49, 50, 20],
  wallet: [50, 52, 17], library: [50, 51, 20],
};
const FRAME_TARGET_R = 32; // normalized half-extent — content spans ~50±32 of the box

export function UsIllustration({
  name, accent = US_ACCENT.purple, style, opacity = 1, cover = true, frame = false,
}: {
  name:     UsIllustrationName;
  accent?:  string;
  style?:   ViewStyle;
  opacity?: number;
  cover?:   boolean;
  // When true, normalize the motif to one shared visual center + scale so a row
  // of different illustrations reads as one system (used by the Home cards).
  frame?:   boolean;
}) {
  const scene = getIllustrationScene(name);
  const [fcx, fcy, fr] = MOTIF_FRAME[name] ?? [50, 50, 28];
  const k  = FRAME_TARGET_R / fr;
  const frameTransform = `translate(${(50 - k * fcx).toFixed(2)} ${(50 - k * fcy).toFixed(2)}) scale(${k.toFixed(3)})`;
  // Unique per rendered instance so many illustrations on one screen never
  // collide on gradient ids.
  const base = React.useId().replace(/[^a-zA-Z0-9]/g, "");
  const halo = `usHalo${base}`;
  const core = `usCore${base}`;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity }, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio={cover ? "xMidYMid slice" : "xMidYMid meet"}>
        <Defs>
          {/* Two-layer ambient glow. A WIDE, very soft halo (larger radius, extra
              stops) melts fully into the card at the edge; a GENTLE inner core
              adds depth. Peaks are kept low and layered rather than one bright
              bloom — ambient, not saturated. Accent color unchanged. */}
          <RadialGradient id={halo} cx="52%" cy="42%" r="74%">
            <Stop offset="0"    stopColor={accent} stopOpacity={0.075} />
            <Stop offset="0.45" stopColor={accent} stopOpacity={0.032} />
            <Stop offset="0.78" stopColor={accent} stopOpacity={0.009} />
            <Stop offset="1"    stopColor={accent} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={core} cx="52%" cy="40%" r="44%">
            <Stop offset="0"    stopColor={accent} stopOpacity={0.07} />
            <Stop offset="0.55" stopColor={accent} stopOpacity={0.022} />
            <Stop offset="1"    stopColor={accent} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill={`url(#${halo})`} />
        <Rect x="0" y="0" width="100" height="100" fill={`url(#${core})`} />
        <G transform={frame ? frameTransform : undefined}>{scene(accent)}</G>
      </Svg>
    </View>
  );
}

// ── Brand map ─────────────────────────────────────────────────────────────────
// The OFFICIAL illustration + Us+ accent for each surface / feature. This is the
// system's public contract: every screen pulls its motif from here rather than
// choosing ad hoc, so the same feature always looks the same everywhere and the
// app reads as one brand. Adopt anywhere with:
//     <UsIllustration {...US_ILLUSTRATION.challenges} />
// Keep the interface unchanged — this is a lookup table, not a layout.
export const US_ILLUSTRATION = {
  // Top-level surfaces
  home:             { name: "sunrise",    accent: US_ACCENT.purple },
  challenges:       { name: "trophy",     accent: US_ACCENT.amber },
  play_together:    { name: "dice",       accent: US_ACCENT.teal },
  date_night:       { name: "wine",       accent: US_ACCENT.pink },
  devotionals:      { name: "sunrise",    accent: US_ACCENT.gold },
  shared_workload:  { name: "checklist",  accent: US_ACCENT.green },
  solo_mode:        { name: "person",     accent: US_ACCENT.indigo },
  friend_mode:      { name: "friends",    accent: US_ACCENT.coral },
  // Common features / journeys
  gratitude:        { name: "wildflowers", accent: US_ACCENT.gold },
  prayer:           { name: "prayer",     accent: US_ACCENT.violet },
  scripture:        { name: "open_book",  accent: US_ACCENT.gold },
  fitness:          { name: "dumbbell",   accent: US_ACCENT.green },
  marriage_journey: { name: "rings",      accent: US_ACCENT.pink },
  home_project:     { name: "blueprint",  accent: US_ACCENT.amber },
  save_together:    { name: "wallet",     accent: US_ACCENT.green },
  adventure:        { name: "compass",    accent: US_ACCENT.teal },
  conversation:     { name: "bubbles",    accent: US_ACCENT.teal },
  celebration:      { name: "sparkles",   accent: US_ACCENT.sun },
  encouragement:    { name: "lighthouse", accent: US_ACCENT.green },
  reflection:       { name: "mountains",  accent: US_ACCENT.indigo },
} satisfies Record<string, { name: UsIllustrationName; accent: string }>;

export type UsIllustrationSurface = keyof typeof US_ILLUSTRATION;

// Convenience: pull the official props for a surface (falls back to Home's).
export function illustrationFor(surface: UsIllustrationSurface) {
  return US_ILLUSTRATION[surface] ?? US_ILLUSTRATION.home;
}

export default UsIllustration;
