// ─────────────────────────────────────────────────────────────────────────────
// The Becoming+ brand ramp — the ONE place non-neutral color is defined.
//
//   Becoming+ = blue + black + white + gray. Nothing else.
//
// Every categorical color in the app (area tints, Growth Wheel segments, legacy
// journey accents) resolves through this file. Adding a new "category color"
// anywhere else is the thing that made the app drift into a rainbow the first
// time, so there is exactly one scale and everything indexes into it.
//
// ── Two different jobs, two different sets ───────────────────────────────────
//
// AREA_TINTS carry icons, borders and small fills, and must read against BOTH
// the light page (#FCFBF9) and a dark card (#1B1D22). That is a genuinely
// narrow band — light and dark pull in opposite directions — so these are a
// close family of steel-blues rather than widely separated hues. Areas are told
// apart by their ICON and LABEL; the tint is atmosphere, not identification.
// Every one measures >= 4.5:1 on light and >= 3.0:1 on dark.
//
// WHEEL_SHADES fill Growth Wheel segments, where nothing sits on top, so the
// full ramp is available — very light blue through navy through near-black.
// They are ORDERED so neighbouring segments never sit adjacent in luminance;
// the worst neighbouring pair measures 2.73:1, well past the ~1.6:1 needed to
// read as separate shapes.
//
// ── Text is never a ramp value ───────────────────────────────────────────────
//
// Anything rendered AS TEXT uses the theme's `primaryText` / `foreground` /
// `mutedForeground`, never a ramp entry. That is what keeps readability
// independent of which category something happens to belong to.
// ─────────────────────────────────────────────────────────────────────────────

/** The core brand blue, mirrored from the theme for use in pure-data files. */
export const BECOMING_BLUE = "#55AEE3";

/**
 * The full monochromatic scale, light → dark.
 * Named rungs so callers can express intent instead of picking a hex.
 */
export const RAMP = {
  blue05:  "#EDF5FA", // barely-there wash
  blue10:  "#BFD9EB", // very light blue — deepened so it still reads at the wheel rim
  blue20:  "#A8D5EF", // light blue
  blue40:  BECOMING_BLUE,
  blue60:  "#2673A8", // medium blue
  blue70:  "#1B5E8C", // deep blue
  blue85:  "#1B3A4E", // navy
  slate40: "#8FA3B0", // medium blue-gray
  slate50: "#7FA8C0", // blue-gray
  gray30:  "#C3CED6", // light gray
  gray70:  "#3C4A55", // charcoal
  ink:     "#14202B", // near-black
  inkDeep: "#0F1A22", // deepest
} as const;

/**
 * Category tints, in `BECOMING_AREA_IDS` order.
 *
 * A close family by necessity (see the header) — every value verified at
 * >= 4.5:1 on the light page and >= 3.0:1 on a dark card, so one value works in
 * both themes without the caller knowing which theme it is in.
 */
export const AREA_TINTS: string[] = [
  "#567276", // faith
  "#5D6798", // character
  "#597791", // family
  "#517585", // friendship
  "#3F67AB", // health
  "#67718E", // discipline
  "#4A6E96", // work
  "#4E757E", // learning
  "#55778B", // finances
  "#217283", // relationships
  "#566F76", // future_marriage
  "#566E76", // purpose
];

/**
 * Growth Wheel segment fills — LIGHT theme.
 *
 * Deliberately interleaved light/dark so no two neighbouring wedges sit close
 * in luminance. Verified: worst neighbouring pair 2.73:1.
 */
export const WHEEL_SHADES_LIGHT: string[] = [
  RAMP.blue40, RAMP.blue85, RAMP.blue20, RAMP.blue60,
  RAMP.blue10, RAMP.ink,    RAMP.slate50, RAMP.blue70,
  RAMP.gray30, RAMP.gray70, RAMP.slate40, RAMP.inkDeep,
];

/**
 * Growth Wheel segment fills — DARK theme.
 *
 * The near-blacks are dropped: on a #121316 page they read as holes in the
 * wheel rather than segments. The scale shifts up into mid and light values
 * while keeping the same interleaving.
 */
export const WHEEL_SHADES_DARK: string[] = [
  RAMP.blue40,  RAMP.blue70, RAMP.blue20,  RAMP.gray70,
  RAMP.blue10,  RAMP.blue85, RAMP.slate50, RAMP.blue60,
  RAMP.gray30,  "#2A3742",   RAMP.slate40, "#233241",
];

export function wheelShades(isDark: boolean): string[] {
  return isDark ? WHEEL_SHADES_DARK : WHEEL_SHADES_LIGHT;
}

/** Pick a ramp value by index, wrapping. For lists of unknown length. */
export function tintAt(index: number, palette: string[] = AREA_TINTS): string {
  return palette[((index % palette.length) + palette.length) % palette.length];
}

// ─────────────────────────────────────────────────────────────────────────────
// Inspiration card surfaces.
//
// Four looks so a row of cards has rhythm, all of them blue/black/white/gray.
// Three carry FIXED colours, which means their text cannot be taken from the
// theme: `colors.foreground` is near-white in dark mode and would vanish on a
// pale blue card. So each fixed surface ships its own foreground, muted and
// bookmark colour, all verified against it. Only the first surface follows the
// theme, because only it uses the theme's own card colour.
// ─────────────────────────────────────────────────────────────────────────────

export type InspirationSurface = {
  bg: string; border: string;
  /** Card content. */      fg: string;
  /** Eyebrow, reference. */ muted: string;
  /** Bookmark, when saved. */ mark: string;
};

/** `null` = follow the active theme. */
export const INSPIRATION_SURFACES: (InspirationSurface | null)[] = [
  null,
  { bg: RAMP.blue05, border: RAMP.blue20,  fg: RAMP.ink,   muted: RAMP.gray70, mark: RAMP.blue70 },
  { bg: RAMP.gray30, border: RAMP.slate40, fg: RAMP.ink,   muted: RAMP.gray70, mark: RAMP.blue70 },
  { bg: RAMP.ink,    border: RAMP.ink,     fg: "#FFFFFF",  muted: "#8C949B",   mark: "#FFFFFF"   },
];

/** Resolve one surface, falling back to the theme's own card colours. */
export function inspirationSurface(index: number, theme: InspirationSurface): InspirationSurface {
  const n = INSPIRATION_SURFACES.length;
  const s = INSPIRATION_SURFACES[((index % n) + n) % n];
  return s ?? theme;
}
