// ─────────────────────────────────────────────────────────────────────────────
// Us+ Home — layout foundation
//
// ONE source of truth for the Home screen's spacing/radius/shadow grid, so every
// section lines up on the same rails: identical left/right edges, consistent
// gaps between sections and cards, and a single card corner-radius + shadow.
//
// Values match the Home screen's current dominant layout, so wiring the existing
// containers to these tokens changes nothing visually — it just replaces scattered
// magic numbers with a shared system that new/updated sections can adopt.
//
// Colors are never hardcoded here: the shadow helper reads the theme's
// `homeCardShadow` semantic token, so it adapts to light and dark automatically.
// ─────────────────────────────────────────────────────────────────────────────

import { NAV_CLEARANCE } from "./navigation";

export const HomeLayout = {
  /** Horizontal page padding — every section's left/right edge aligns to this. */
  pagePadding:  24,
  /** Vertical space between sections (the content container's `gap`). */
  sectionGap:   28,
  /** Vertical space between stacked cards within a section. */
  cardGap:      12,
  /** Space below a section heading, above its content. */
  headingGap:   10,
  /** Extra bottom scroll padding, added to the safe-area inset — shared with
      every other tab so content clears the fixed nav bar identically. */
  scrollBottom: NAV_CLEARANCE,
  /** Standard card corner radius. */
  radius:       20,
  /** Hero / feature card corner radius. */
  radiusLarge:  24,
  /** Standard width for horizontally-scrolling cards. */
  cardWidth:    220,
} as const;

// Minimal shape needed for the shadow/card helpers — avoids importing the full
// theme type (and any import cycle) while staying theme-aware.
type HomeCardColors = { card: string; homeCardShadow: string };

/**
 * Standard soft card shadow, theme-aware (shadow color from the semantic token,
 * so it adapts light/dark). Spread into a card style:
 *   { ...homeCardShadow(colors) }
 */
export function homeCardShadow(c: { homeCardShadow: string }) {
  return {
    shadowColor:   c.homeCardShadow,
    shadowOffset:  { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius:  12,
    elevation:     2,
  } as const;
}

/**
 * Base surface card: themed background + standard radius + standard shadow.
 * A section spreads this and adds its own padding/gap:
 *   { ...homeCard(colors), padding: 16, gap: 12 }
 */
export function homeCard(c: HomeCardColors) {
  return {
    backgroundColor: c.card,
    borderRadius:    HomeLayout.radius,
    ...homeCardShadow(c),
  } as const;
}
