// ═══════════════════════════════════════════════════════════════════════════════
// BECOMING+ DESIGN TOKEN SYSTEM
// Version: 5.0 — Becoming+ brand
//
// Becoming+ has exactly ONE official color theme — "Becoming+" — with a Light
// and a Dark variant. The brand is white, near-black, and the Becoming+ blue
// taken from the logo. The Us+ coral→pink→purple identity has been retired.
//
// ── The blue is a RAMP, not one value ───────────────────────────────────────
//
// #55AEE3 is the logo blue and the brand accent, but white text on it measures
// only 2.46:1 — well under the 4.5:1 WCAG AA needs. So the palette carries a
// ramp and the semantic layer picks the right rung:
//
//   primary   #55AEE3  fills and accents whose CONTENT IS DARK
//                      (selected day, completion circles, timeline dots)
//   accent    #2673A8  white content sits here — 5.12:1
//   secondary #1B5E8C  deepest rung — white 6.94:1
//
// `onPrimary` (near-black) is what sits on `primary`; `onBrand` (white) is what
// sits on `accent`/`secondary`. Components should never guess.
//
// ── `purple` is a legacy TOKEN NAME holding a blue ───────────────────────────
//
// It is the SCRIPTURE accent (Proverb cards, faith blocks) and now holds a deep
// rung of the brand blue. The name is kept because ~30 call sites and four
// semantic tokens reference it; renaming is a follow-up, not a color decision.
// Becoming+ contains no purple.
//
// Official Becoming+ blue:       #55AEE3 (logo) → #2673A8 → #1B5E8C
// Official Becoming+ background: Warm white #FCFBF9 / charcoal #121316 in dark
// Official Becoming+ foreground: Near-black #111820 / near-white #E9EEF3
// Official Becoming+ secondary:  Cool slate #64748B / #93A2B4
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
const becoming: Theme = {
  id:      "usplus",           // id kept: persisted prefs and `themes[id]` lookups reference it
  name:    "Becoming+",
  tagline: "White, black, and blue",
  emoji:   "\u2795",
  icon:    "add-outline",
  light: {
    background:      "#FCFBF9", // warm white — never stark
    foreground:      "#111820", // near-black charcoal
    card:            "#FFFFFF",
    surface:         "#F3F6F8", // cool, very subtle secondary surface
    border:          "#E7EBEF", // extremely subtle cool gray hairline
    mutedForeground: "#64748B", // cool slate — 4.6:1 on the page background
    primary:         "#55AEE3", // BECOMING+ BLUE — dark content sits on this
    accent:          "#2673A8", // deeper rung — white content sits on this
    secondary:       "#1B5E8C", // deepest rung
    purple:          "#1B5E8C", // Scripture accent — a DEEP rung of the brand blue,
                                // distinct from `primary` without leaving the family.
    gold:            "#7FA8C0", // retired: blue-gray, kept only so old readers resolve
    progress:        "#55AEE3",
    gradient:        ["#55AEE3", "#2673A8", "#1B5E8C"],
  },
  dark: {
    background:      "#121316",
    foreground:      "#E9EEF3", // near-white — 15.9:1 on the background
    card:            "#1B1D22",
    surface:         "#23262C",
    border:          "#2D3138",
    mutedForeground: "#93A2B4", // cool slate — 7.1:1 on the background
    primary:         "#55AEE3", // same brand blue — 7.6:1 on dark
    accent:          "#2673A8",
    secondary:       "#1B5E8C",
    purple:          "#7FA8C0", // Scripture accent, lifted for dark
    gold:            "#8FA3B0", // retired: blue-gray
    progress:        "#55AEE3",
    gradient:        ["#55AEE3", "#2673A8", "#1B5E8C"],
  },
};

// ─── Exports ──────────────────────────────────────────────────────────────────

// Single-theme record. Kept as a record (not a bare object) so existing
// references like `themes.usplus` and `themes[id]` continue to work unchanged.
export const themes: Record<ThemeId, Theme> = { usplus: becoming };

// The one official theme.
export const USPLUS_THEME: Theme = becoming;
