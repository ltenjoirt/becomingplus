import React from "react";
import { Circle, Ellipse, G, Line, Path } from "react-native-svg";

// ─────────────────────────────────────────────────────────────────────────────
// cardScenes — the Us+ premium illustration library for Mission / Devotional /
// Growth card artwork.
//
// One cohesive collection: every scene is composed from the SAME primitives
// (layered Bézier hills with soft gold rim-light, a radial sun/light glow, warm
// atmospheric haze), so the whole set reads as one professionally illustrated
// system — minimal, warm, softly lit, slightly abstract, no harsh outlines.
//
// Coordinate system: viewBox "0 0 200 70" (wide + short to match a card's bottom
// band). Everything is anchored to the BOTTOM (y = 70) and stretches edge-to-
// edge (x = 0 … 200) so hills/paths/foreground never crop at the sides. The top
// is intentionally empty (transparent "sky") — the card background shows through
// and CardScene fades the crest into it, so nothing ever looks clipped.
//
// The two radial gradients (`ids.glow`, `ids.haze`) are provided by CardScene's
// <Defs>; scenes only reference them by id. Warm-gold palette adapts to theme.
// ─────────────────────────────────────────────────────────────────────────────

export type SceneTones = {
  glowCore: string; glow: string; glowEdge: string; haze: string;
  hillBack: string; hillMid: string; hillFront: string;
  rim: string; detail: string; path: string; star: string; water: string;
};
export type SceneIds = { glow: string; haze: string };

export function sceneTones(dark: boolean): SceneTones {
  return dark
    ? {
        glowCore: "#FFE7B8", glow: "#F2BE6C", glowEdge: "#DE8F3E", haze: "#B06E30",
        hillBack: "#2E2622", hillMid: "#221B18", hillFront: "#15100E",
        rim: "#F7CE88", detail: "#0D0A09", path: "#FFE7B8", star: "#FFF4DA", water: "#241C17",
      }
    : {
        glowCore: "#FFE7AE", glow: "#F3B457", glowEdge: "#E18933", haze: "#EEBB6E",
        hillBack: "#EAB65E", hillMid: "#D4923E", hillFront: "#B4712B",
        rim: "#FFF1CE", detail: "#8A571F", path: "#FFF7E2", star: "#C98A3A", water: "#E7B564",
      };
}

// ── Shared primitives ─────────────────────────────────────────────────────────
const glowOrb = (ids: SceneIds, cx: number, cy: number, r: number) => (
  <G key={`g${cx}${cy}`}>
    <Circle cx={cx} cy={cy} r={r * 1.9} fill={`url(#${ids.glow})`} opacity={0.5} />
    <Circle cx={cx} cy={cy} r={r} fill={`url(#${ids.glow})`} />
  </G>
);
const sun = (t: SceneTones, ids: SceneIds, cx: number, cy: number, core = 5) => (
  <G key={`s${cx}`}>{glowOrb(ids, cx, cy, 22)}<Circle cx={cx} cy={cy} r={core} fill={t.glowCore} opacity={0.9} /></G>
);
const haze = (ids: SceneIds, cy = 53) => (
  <Ellipse key="hz" cx={100} cy={cy} rx={132} ry={10} fill={`url(#${ids.haze})`} />
);
// Layered hills with a soft gold rim-light on the mid crest — the collection's DNA.
const hills = (t: SceneTones, o: { back?: boolean; mid?: boolean; front?: boolean } = {}) => {
  const { back = true, mid = true, front = true } = o;
  return (
    <G key="hills">
      {back && <Path d="M0 46 Q 52 38 104 44 T 200 41 L200 70 L0 70 Z" fill={t.hillBack} opacity={0.92} />}
      {mid && (<>
        <Path d="M0 55 Q 60 47 112 53 T 200 50 L200 70 L0 70 Z" fill={t.hillMid} />
        <Path d="M0 55 Q 60 47 112 53 T 200 50" stroke={t.rim} strokeWidth={0.6} fill="none" opacity={0.3} strokeLinecap="round" />
      </>)}
      {front && <Path d="M0 63 Q 72 57 132 62 T 200 60 L200 70 L0 70 Z" fill={t.hillFront} />}
    </G>
  );
};
const trail = (t: SceneTones, d: string) => (
  <Path key="tr" d={d} stroke={t.path} strokeWidth={1.1} fill="none" opacity={0.5} strokeLinecap="round" />
);
const star = (t: SceneTones, x: number, y: number, r = 0.7) => (
  <Circle key={`st${x}${y}`} cx={x} cy={y} r={r} fill={t.star} opacity={0.9} />
);
const pine = (t: SceneTones, x: number, base = 63, s = 1) => (
  <Path key={`p${x}`} d={`M${x} ${base - 9 * s} L${x + 3 * s} ${base} L${x - 3 * s} ${base} Z`} fill={t.detail} opacity={0.9} />
);

// ── The scenes ────────────────────────────────────────────────────────────────
export const SCENE_NAMES = [
  "sunrise", "mountain", "forest", "shoreline", "field", "night",
  "desert", "bridge", "lighthouse", "olive", "valley", "cross",
] as const;
export type SceneName = typeof SCENE_NAMES[number];

export const CARD_SCENES: Record<SceneName, (t: SceneTones, ids: SceneIds) => React.ReactNode> = {
  // Sunrise over rolling hills with a glowing path — new beginnings.
  sunrise: (t, ids) => <G>{sun(t, ids, 100, 33)}{haze(ids)}{hills(t)}{trail(t, "M100 70 L100 46")}</G>,

  // Mountain peak — perseverance.
  mountain: (t, ids) => (
    <G>
      {glowOrb(ids, 120, 30, 20)}{haze(ids, 50)}
      {hills(t, { front: false })}
      <Path d="M0 70 L72 30 L138 70 Z" fill={t.hillFront} />
      <Path d="M72 30 L82 42 L62 42 Z" fill={t.rim} opacity={0.2} />
      <Path d="M0 70 L72 30 L96 44" stroke={t.rim} strokeWidth={0.7} fill="none" opacity={0.4} strokeLinecap="round" />
    </G>
  ),

  // Forest trail — growth.
  forest: (t, ids) => (
    <G>
      {sun(t, ids, 152, 34)}{haze(ids)}{hills(t)}
      {trail(t, "M64 70 C 82 60 92 56 110 48")}
      {pine(t, 38, 63, 1.2)}{pine(t, 50, 63, 1.5)}{pine(t, 150, 63, 1)}{pine(t, 166, 63, 1.3)}
    </G>
  ),

  // Calm shoreline — peace.
  shoreline: (t, ids) => (
    <G>
      {sun(t, ids, 100, 32)}
      <Path d="M0 50 Q 44 46 78 49 L78 55 L0 55 Z" fill={t.hillMid} opacity={0.8} />
      <Path d="M0 55 L200 55 L200 70 L0 70 Z" fill={t.water} opacity={0.9} />
      <Ellipse cx={100} cy={58} rx={5} ry={7} fill={t.glowCore} opacity={0.2} />
      <Path d="M18 61 h26 M120 63 h30 M60 66 h34" stroke={t.rim} strokeWidth={0.5} opacity={0.25} strokeLinecap="round" />
    </G>
  ),

  // Open field — gratitude.
  field: (t, ids) => (
    <G>
      {glowOrb(ids, 100, 31, 24)}{haze(ids, 49)}
      <Path d="M0 52 Q 100 43 200 52 L200 70 L0 70 Z" fill={t.hillMid} />
      <Path d="M0 52 Q 100 43 200 52" stroke={t.rim} strokeWidth={0.6} fill="none" opacity={0.3} strokeLinecap="round" />
      <Path d="M0 61 Q 100 55 200 61 L200 70 L0 70 Z" fill={t.hillFront} />
      {star(t, 44, 44, 0.5)}{star(t, 150, 42, 0.5)}
    </G>
  ),

  // Night sky with stars — prayer.
  night: (t, ids) => (
    <G>
      {glowOrb(ids, 142, 22, 13)}<Circle cx={142} cy={22} r={6} fill={t.glowCore} opacity={0.85} />
      {[[30, 18], [52, 12], [70, 24], [96, 15], [118, 10], [168, 20], [186, 30], [44, 30], [110, 28]].map(([x, y]) => star(t, x, y, 0.8))}
      {hills(t)}
    </G>
  ),

  // Desert with a distant light — faith through trials.
  desert: (t, ids) => (
    <G>
      {glowOrb(ids, 100, 36, 15)}<Circle cx={100} cy={36} r={3.5} fill={t.glowCore} opacity={0.85} />{haze(ids, 50)}
      <Path d="M0 56 C 50 49 70 60 110 56 C 150 52 172 61 200 56 L200 70 L0 70 Z" fill={t.hillMid} />
      <Path d="M0 64 C 60 59 90 66 130 62 C 162 59 182 65 200 63 L200 70 L0 70 Z" fill={t.hillFront} />
    </G>
  ),

  // Small bridge crossing a stream — connection.
  bridge: (t, ids) => (
    <G>
      {sun(t, ids, 100, 32)}{hills(t, { front: false })}
      <Path d="M0 59 L200 59 L200 70 L0 70 Z" fill={t.water} opacity={0.85} />
      <Path d="M96 70 L100 60 L104 70 Z" fill={t.glowCore} opacity={0.18} />
      <Path d="M78 60 Q 100 49 122 60" stroke={t.hillFront} strokeWidth={3} fill="none" strokeLinecap="round" />
      <Path d="M78 60 Q 100 52 122 60" stroke={t.rim} strokeWidth={0.7} fill="none" opacity={0.4} />
    </G>
  ),

  // Lighthouse — guidance.
  lighthouse: (t, ids) => (
    <G>
      {glowOrb(ids, 60, 22, 11)}
      <Path d="M0 55 L200 55 L200 70 L0 70 Z" fill={t.water} opacity={0.85} />
      <Path d="M0 51 Q 48 47 88 51 L88 55 L0 55 Z" fill={t.hillMid} opacity={0.85} />
      <Path d="M58 22 L62 52 L54 52 Z" fill={t.hillFront} />
      <Circle cx={58} cy={22} r={3} fill={t.glowCore} />
      <Path d="M58 22 L124 12 L124 24 Z" fill={t.glowCore} opacity={0.13} />
    </G>
  ),

  // Olive tree — wisdom.
  olive: (t, ids) => (
    <G>
      {glowOrb(ids, 144, 32, 18)}{hills(t, { front: false })}
      <Path d="M62 63 L64 48" stroke={t.detail} strokeWidth={2.4} strokeLinecap="round" />
      <Ellipse cx={64} cy={45} rx={13} ry={9} fill={t.hillFront} />
      <Ellipse cx={64} cy={43} rx={13} ry={9} fill={t.rim} opacity={0.12} />
      <Path d="M0 63 Q 72 57 132 62 T 200 60 L200 70 L0 70 Z" fill={t.hillFront} />
    </G>
  ),

  // Valley with morning fog — hope.
  valley: (t, ids) => (
    <G>
      {sun(t, ids, 100, 30)}{hills(t)}
      <Ellipse cx={66} cy={54} rx={70} ry={3.4} fill={t.glowCore} opacity={0.12} />
      <Ellipse cx={140} cy={59} rx={80} ry={3.4} fill={t.glowCore} opacity={0.1} />
    </G>
  ),

  // Cross silhouette on a distant hill — faith-focused content.
  cross: (t, ids) => (
    <G>
      {glowOrb(ids, 100, 32, 18)}<Circle cx={100} cy={32} r={4} fill={t.glowCore} opacity={0.85} />{hills(t)}
      <G stroke={t.hillFront} strokeWidth={2} strokeLinecap="round">
        <Line x1={100} y1={45} x2={100} y2={61} /><Line x1={93} y1={50} x2={107} y2={50} />
      </G>
      <Line x1={100} y1={45} x2={100} y2={61} stroke={t.rim} strokeWidth={0.6} opacity={0.4} strokeLinecap="round" />
    </G>
  ),
};

// Deterministic scene choice from a seed (a card id, a verse reference, a date…)
// so a given card always shows the same scene, but different cards/days rotate
// through the collection.
export function pickScene(seed: string | number | null | undefined): SceneName {
  const s = String(seed ?? "");
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return SCENE_NAMES[Math.abs(h) % SCENE_NAMES.length];
}
