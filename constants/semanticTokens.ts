import { ThemeColors } from "./Themes";

// ─── Semantic token layer ─────────────────────────────────────────────────────
//
// Derived from ThemeColors + isDark. These tokens cover every pattern that was
// previously written as `darkMode ? hardcoded : hardcoded` inside JSX. Adding
// a new token here makes it available everywhere with no per-screen changes.
//
// Usage: colors.brandTint, colors.cardGradient, etc. (via FullThemeColors)

export type SemanticTokens = {
  // ── Becoming+ brand semantics ────────────────────────────────────────────
  // The brand blue is a RAMP (see constants/Themes.ts). These tokens pick the
  // correct rung so a component never has to reason about contrast itself.
  /** Brand blue safe as TEXT or an ICON. Deeper in light, lighter in dark. */
  primaryText:   string;
  /** Content color that sits ON a `primary` fill. Near-black, not white. */
  onPrimary:     string;
  /** ~10% brand tint — pale fills, active-tab background. */
  primarySoft:   string;
  /** ~25% brand — hairlines, connector rails, quiet outlines. */
  primaryMuted:  string;
  /** Deep blue gradient for filled buttons carrying WHITE text. */
  ctaGradient:   readonly [string, string];
  /** Aliases so components can read intent rather than remember which is which. */
  textPrimary:   string;
  textSecondary: string;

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

  // ── Brand card surfaces (premium cards, e.g. Finish the Sentence deck) ────
  // A soft, light "medallion" the brand logo sits on so the dark-navy Us+
  // wordmark stays legible in BOTH themes (the plate is intentionally light in
  // dark mode too — it's the logo's backdrop, not a page surface). And a colored
  // brand glow that, unlike brandShadow, keeps its hue in dark mode.
  brandLogoPlate: string; // light: near-white blush / dark: light blush plate
  brandGlow:      string; // brand primary in both themes (opacity lives in style)
  onBrand:        string; // text/icon color that sits ON the brand gradient (both themes)

  // ── Gradient arrays ───────────────────────────────────────────────────────
  // 2-stop overlay or card-fill gradient (replaces {!darkMode && <LinearGradient>})
  cardGradient:    readonly [string, string]; // light: [primary+"18", accent+"18"], dark: [card, card]
  // Fully-opaque brand gradient (e.g. Compete wizard card background)
  filledGradient:  readonly [string, string]; // light: [primary, accent], dark: [card, card]
  // Fully-opaque purple gradient (e.g. Grow wizard card background)
  purpleGradient:  readonly [string, string]; // light: [purple, secondary], dark: [card, card]

  // ── Elevated Home "hero" cards (Daily Check-In, Today's Inspiration) ──────
  // In DARK these deliberately reproduce the fixed premium charcoal card the
  // Home screen has always used (#1B1D22 + white/soft-gray text) — dark mode
  // must look exactly as before. In LIGHT they become soft, elevated light
  // surfaces (a subtle brand-tinted blush for the check-in card, a pale
  // neutral for the inspiration card) with charcoal text, a low-contrast
  // hairline border and a soft diffused shadow — so both cards feel like one
  // design system instead of two heavy black blocks floating on cream.
  homeCardCheckInBg:      string; // light: subtle brand-tinted blush   / dark: #1B1D22
  homeCardNeutralBg:      string; // light: warm pale neutral off-white  / dark: #1B1D22
  homeCardBorderSoft:     string; // light: subtle low-opacity gray hairline / dark: theme border
  homeCardBorderWidth:    number; // light: 1 (thin border) / dark: 0 (borderless, as before)
  homeCardShadow:         string; // shadow color — soft, diffused (opacity lives in the style)
  homeCardText:           string; // primary text — light: near-black charcoal / dark: #FFFFFF
  homeCardTextSecondary:  string; // secondary text — light: medium gray / dark: rgba(255,255,255,0.74)
  homeCardTextMuted:      string; // lowest-priority hint — light: lighter gray / dark: rgba(255,255,255,0.55)
  homeCardSubtitle:       string; // priority-card subtitle — light: medium gray / dark: rgba(255,255,255,0.5)
};

// Blend two #rrggbb hex colors — t is how far from `base` toward `towards`
// (0 → base, 1 → towards). Used to derive near-white, theme-aware card tints
// from each theme's own brand/foreground colors, so the light-mode surfaces
// stay on-brand across every theme instead of being hardcoded per theme.
function mix(base: string, towards: string, t: number): string {
  const parse = (h: string) => {
    const s = h.replace("#", "");
    return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
  };
  const [r1, g1, b1] = parse(base);
  const [r2, g2, b2] = parse(towards);
  const to2 = (n: number) => Math.round(n).toString(16).padStart(2, "0");
  return `#${to2(r1 + (r2 - r1) * t)}${to2(g1 + (g2 - g1) * t)}${to2(b1 + (b2 - b1) * t)}`;
}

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
      brandLogoPlate: mix("#FFFFFF", c.primary, 0.06), // light plate so the dark wordmark reads on the dark card
      brandGlow:      c.primary,
      onBrand:        "#FFFFFF", // white sits on the deep-blue CTA gradient

      // Brand blue lightens on dark so it stays legible as text (9.1:1).
      primaryText:   "#6FBEEC",
      onPrimary:     "#111820", // near-black on the light-blue fill — 7.3:1
      primarySoft:   c.primary + "1F",
      primaryMuted:  c.primary + "40",
      ctaGradient:   [c.accent, c.secondary] as const,
      textPrimary:   c.foreground,
      textSecondary: c.mutedForeground,

      cardGradient:   [c.card, c.card],
      filledGradient: [c.card, c.card],
      purpleGradient: [c.card, c.card],

      // Dark: reproduce the existing fixed charcoal hero cards exactly.
      homeCardCheckInBg:     "#1B1D22",
      homeCardNeutralBg:     "#1B1D22",
      homeCardBorderSoft:    c.border,
      homeCardBorderWidth:   0,
      homeCardShadow:        "#000000",
      homeCardText:          "#FFFFFF",
      homeCardTextSecondary: "rgba(255,255,255,0.74)",
      homeCardTextMuted:     "rgba(255,255,255,0.55)",
      homeCardSubtitle:      "rgba(255,255,255,0.5)",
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
    brandLogoPlate: mix("#FFFFFF", c.primary, 0.05), // subtle blush plate, seamless on the light card
    brandGlow:      c.primary,
    onBrand:        "#FFFFFF",

    // #55AEE3 measures 2.46:1 against white, so anything carrying white text
    // uses the deeper rung instead; anything carrying dark text keeps the logo
    // blue. Both remain unmistakably Becoming+ blue.
    primaryText:   c.accent,   // #2673A8 — 4.95:1 as text on the page
    onPrimary:     "#111820",  // near-black on the light-blue fill — 7.3:1
    primarySoft:   c.primary + "1F",
    primaryMuted:  c.primary + "40",
    ctaGradient:   [c.accent, c.secondary] as const,  // white → 5.1:1 / 6.9:1
    textPrimary:   c.foreground,
    textSecondary: c.mutedForeground,

    cardGradient:   [c.primary + "18", c.accent + "18"],
    filledGradient: [c.primary, c.accent],
    purpleGradient: [c.purple, c.secondary],

    // Light: soft, elevated light surfaces derived from the theme's own
    // colors so they stay on-brand across every theme.
    //   • check-in card — a very subtle brand-tinted blush (white nudged
    //     ~5.5% toward the brand primary; coral → blush-pink for Us+ Classic).
    //   • inspiration card — a warm pale neutral (white nudged ~2% toward the
    //     charcoal foreground), distinct enough from the cream page to read
    //     as elevated.
    homeCardCheckInBg:     mix("#FFFFFF", c.primary,    0.055),
    homeCardNeutralBg:     mix("#FFFFFF", c.foreground, 0.02),
    homeCardBorderSoft:    c.foreground + "12", // ~7% charcoal — thin, low-contrast gray hairline
    homeCardBorderWidth:   1,
    homeCardShadow:        "#000000",           // soft & diffused via low opacity in the style
    homeCardText:          c.foreground,        // near-black charcoal, never pure black
    homeCardTextSecondary: c.mutedForeground,   // medium gray
    homeCardTextMuted:     c.mutedForeground + "A6", // ~65% — lighter hint gray
    homeCardSubtitle:      c.mutedForeground,   // medium gray
  };
}
