import { ThemeColors } from "./Themes";

// ─── Semantic token layer ─────────────────────────────────────────────────────
//
// Derived from ThemeColors + isDark. These tokens cover every pattern that was
// previously written as `darkMode ? hardcoded : hardcoded` inside JSX. Adding
// a new token here makes it available everywhere with no per-screen changes.
//
// Usage: colors.brandTint, colors.cardGradient, etc. (via FullThemeColors)

export type SemanticTokens = {
  // ── Subtle fills — icon bgs, chip bgs, card surface tints ────────────────
  brandTint:     string; // primary at ~10% — light: primary+"18", dark: surface
  purpleTint:    string; // purple at ~10% — light: purple+"18",  dark: surface
  goldTint:      string; // gold at ~10%   — light: gold+"18",    dark: surface

  // ── Subtle borders ────────────────────────────────────────────────────────
  brandBorder:   string; // light: primary+"30", dark: border
  purpleBorder:  string; // light: purple+"30",  dark: border

  // ── Shadow colors — shadows are suppressed in dark mode ──────────────────
  brandShadow:   string; // light: primary, dark: "#000"
  purpleShadow:  string; // light: purple,  dark: "#000"

  // ── Gradient arrays ───────────────────────────────────────────────────────
  // 2-stop overlay or card-fill gradient (replaces {!darkMode && <LinearGradient>})
  cardGradient:    readonly [string, string]; // light: [primary+"18", accent+"18"], dark: [card, card]
  // Fully-opaque brand gradient (e.g. Compete wizard card background)
  filledGradient:  readonly [string, string]; // light: [primary, accent], dark: [card, card]
  // Fully-opaque purple gradient (e.g. Grow Together wizard card background)
  purpleGradient:  readonly [string, string]; // light: [purple, secondary], dark: [card, card]
};

export function deriveSemanticTokens(c: ThemeColors, isDark: boolean): SemanticTokens {
  if (isDark) {
    return {
      brandTint:      c.surface,
      purpleTint:     c.surface,
      goldTint:       c.surface,
      brandBorder:    c.border,
      purpleBorder:   c.border,
      brandShadow:    "#000000",
      purpleShadow:   "#000000",
      cardGradient:   [c.card, c.card],
      filledGradient: [c.card, c.card],
      purpleGradient: [c.card, c.card],
    };
  }
  return {
    brandTint:      c.primary + "18",
    purpleTint:     c.purple  + "18",
    goldTint:       c.gold    + "18",
    brandBorder:    c.primary + "30",
    purpleBorder:   c.purple  + "30",
    brandShadow:    c.primary,
    purpleShadow:   c.purple,
    cardGradient:   [c.primary + "18", c.accent + "18"],
    filledGradient: [c.primary, c.accent],
    purpleGradient: [c.purple, c.secondary],
  };
}
