// ═══════════════════════════════════════════════════════════════════════════════
// US+ DESIGN TOKEN SYSTEM
// Version: 4.0 — Single Official Theme
//
// Before+ has exactly ONE official color theme — "Before+ Classic" — with a Light and a
// Dark variant. There are no alternate color themes anymore (Midnight, Ocean
// Blue, Modern Neutral, etc. were removed). The brand colors below are PERMANENT.
// Do not generate colors dynamically. Only background / surface / border /
// muted-text / shadow / contrast values differ between Light and Dark; the
// coral→pink→purple brand accents stay the same in both.
//
// Official Us+ brand gradient: Coral (#FF5E7E) → Pink (#FF4FA3) → Purple (#8B5CF6)
// Official Us+ background:     Warm cream (#FFF9F6) / charcoal (#121316) in dark
// Official Us+ foreground:     Deep charcoal (#13232F) / near-white (#F2EFF8) in dark
// Official Us+ secondary text: Muted gray (#667085) / lavender-gray (#747289)
// ═══════════════════════════════════════════════════════════════════════════════

// Only one theme id remains. Kept as a (single-member) type so the shared
// `themes` record and any code that references the id still type-checks.
export type ThemeId = "usplus";

export type ThemeColors = {
  background:      string; // Page background
  foreground:      string; // Primary text
  card:            string; // Card surface
  surface:         string; // Secondary surface (inputs, tags)
  border:          string; // Dividers, outlines
  mutedForeground: string; // Secondary text, placeholders
  primary:         string; // Brand primary — CTA buttons, active states
  accent:          string; // Brand accent — gradient step 2
  secondary:       string; // Tertiary UI elements
  purple:          string; // Purple/violet accent
  gold:            string; // Achievement, premium moments
  progress:        string; // Progress bars, filled sliders — follows theme brand
  gradient:        [string, string, string]; // Official 3-stop brand gradient
};

export type Theme = {
  id:      ThemeId;
  name:    string;
  tagline: string;
  emoji:   string;
  icon:    string; // Ionicons name
  light:   ThemeColors;
  dark:    ThemeColors;
};

// ═══════════════════════════════════════════════════════════════════════════════
// US+ CLASSIC — the one official theme.
//
// This is the official Us+ brand identity. DO NOT CHANGE THESE VALUES.
// Coral → Pink → Purple gradient. Light = warm cream + charcoal text.
// Dark = deep charcoal + near-white text, SAME coral→pink→purple accents.
// (Dark is the dark version of Us+ Classic — NOT the old "Midnight" theme.)
// ═══════════════════════════════════════════════════════════════════════════════
const usplus: Theme = {
  id:      "usplus",
  name:    "Before+ Classic",
  tagline: "The original brand",
  emoji:   "❤️",
  icon:    "heart-outline",
  light: {
    background:      "#FFF9F6", // warm cream — inviting, never stark white
    foreground:      "#13232F", // deep charcoal — rich, legible
    card:            "#FFFFFF",
    surface:         "#FFF1EC", // warm blush surface
    border:          "#F0E4DC", // soft warm border
    mutedForeground: "#667085", // muted gray
    primary:         "#FF5E7E", // coral — brand signature, step 1
    accent:          "#FF4FA3", // pink — brand signature, step 2
    secondary:       "#8B5CF6", // purple — brand signature, step 3
    purple:          "#8B5CF6", // same as secondary — the Us+ violet
    gold:            "#FFD700",
    progress:        "#FF5E7E", // progress follows brand coral
    gradient:        ["#FF5E7E", "#FF4FA3", "#8B5CF6"],
  },
  dark: {
    background:      "#121316", // charcoal — premium depth, no purple tint
    foreground:      "#F2EFF8", // near-white with warmth, not pure white
    card:            "#1B1D22", // lifted charcoal surface
    surface:         "#252830", // inputs, tags, secondary surfaces
    border:          "#2D2F38", // subtle — visible but never harsh
    mutedForeground: "#747289", // muted lavender-gray
    primary:         "#FF5E7E", // coral — brand stays, naturally premium on dark
    accent:          "#FF4FA3", // pink brand
    secondary:       "#9370F0", // slightly softened purple
    purple:          "#9370F0",
    gold:            "#D4A540", // warm gold, not garish
    progress:        "#FF5E7E",
    gradient:        ["#FF5E7E", "#FF4FA3", "#9370F0"],
  },
};

// ─── Exports ──────────────────────────────────────────────────────────────────

// Single-theme record. Kept as a record (not a bare object) so existing
// references like `themes.usplus` and `themes[id]` continue to work unchanged.
export const themes: Record<ThemeId, Theme> = { usplus };

// The one official theme.
export const USPLUS_THEME: Theme = usplus;
