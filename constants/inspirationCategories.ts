// ── Today's Inspiration — Category Theme (single source of truth) ────────────
// One config per category, consumed by every screen that renders an
// inspiration category: components/InspirationCard.tsx (Home), and
// app/saved-inspirations.tsx (Saved / filtering), and any future inspiration
// UI (notifications, lists, etc.). Nothing else in the app should hardcode
// a category's label/emoji/color — import CATEGORY_CONFIG instead.
//
// Each category gets exactly one accent hex (`accentColor`). Every other
// `accentColor`-derived field (background tint, border, badge fill/border)
// is *derived* from that one hex via a consistent alpha recipe, so there is
// only ever one color literal per category to keep in sync — this is what
// app/saved-inspirations.tsx renders, and it is intentionally untouched by
// the Home card redesign below.
//
// Home card redesign note: the Today's Inspiration card itself no longer
// changes its whole surface color per category — it's always the app's
// fixed premium dark charcoal card, with category only coloring small
// accents (chip, icon, quote marks, refresh button). Rather
// than reuse the 19 unique `accentColor` hexes for that (too many distinct
// colors for a handful of small accents to feel like "one design system"),
// the Home card groups the 19 content types into 8 broad Us+ brand
// "families" that each share one `homeAccent` color — reusing one color
// across a family is intentional here (Apple/Spotify-style: a handful of
// consistent accents, not a rainbow). `accentColor` and everything derived
// from it stays exactly as before for every other consumer.
//
// Entertainment categories (Movie Quote, Song, Book Rec, Around the World)
// were removed — the rotation is now relationship/faith-focused only. See
// constants/InspirationContent.ts (FAITH_CYCLE / NON_FAITH_CYCLE).

import { InspirationItemType } from "./InspirationContent";

// The 10 decorative-artwork "kinds" rendered by components/InspirationArtwork.tsx
// in the bottom-right corner of the Today's Inspiration card (see that file
// for the actual shapes). Deliberately fewer than the 19 content types —
// several thematically-close types intentionally share one kind (e.g.
// love_tip/love_language/quote all get "hearts"), same philosophy as the 8
// `homeAccent` families above.
export type ArtworkKind =
  | "hearts" | "faith" | "quote" | "humor" | "psychology"
  | "growth" | "prayer" | "communication" | "celebration" | "date_night";

export type CategoryTheme = {
  id:             InspirationItemType;
  label:          string;
  icon:           string;   // emoji glyph — the dynamic category pill on the Home card (components/InspirationCard.tsx) AND the Saved Inspirations chips
  accentColor:    string;   // solid hex, unique per category — Saved Inspirations icon/text/border/badge
  backgroundTint: string;   // accentColor at low alpha — flat card wash (Saved Inspirations)
  borderColor:    string;   // accentColor at low-mid alpha — card hairline border (Saved Inspirations)
  badgeColor:     string;   // accentColor at low-mid alpha — badge fill (Saved Inspirations)
  badgeBorder:    string;   // accentColor at mid alpha — badge hairline (Saved Inspirations)

  // Home card only (components/InspirationCard.tsx) — grouped family accent,
  // deliberately shared across related categories. See note above.
  outlineIcon:   string;   // Ionicons outline glyph (legacy — kept for any icon-based consumer; the Home pill now uses the emoji `icon`)
  homeAccent:    string;   // one of 8 shared family hexes
  homeChipFill:  string;   // homeAccent at low alpha — Home card's glass category chip fill
  homeChipBorder: string;  // homeAccent at mid alpha — Home card's glass category chip border
  homeCardBorder: string;  // homeAccent at a dimmer alpha than homeChipBorder — the card's own
                           // outer outline (e.g. Humor/amber reads as "gold") — kept deliberately
                           // ~25% less bright/saturated than the chip border so the frame around
                           // the whole card reads as elegant, not glowing.
  artworkKind:   ArtworkKind; // which decorative artwork components/InspirationArtwork.tsx draws
};

// Alpha recipe — the only place these percentages live. Changing one of
// these updates every category's derived shade at once.
const TINT_ALPHA         = "14"; // ~8%   — background wash (Saved Inspirations card)
const BORDER_ALPHA       = "33"; // ~20%  — card hairline border (Saved Inspirations card)
const BADGE_BG_ALPHA     = "20"; // ~12.5%— badge fill (Saved Inspirations card)
const BADGE_BORDER_ALPHA = "40"; // ~25%  — badge hairline
const HOME_CHIP_FILL_ALPHA   = "24"; // ~14% — Home card's glass chip fill, over the fixed dark surface
const HOME_CHIP_BORDER_ALPHA = "55"; // ~33% — Home card's glass chip hairline
const HOME_CARD_BORDER_ALPHA = "40"; // ~25% — the card's own outer outline, ~24% dimmer than the
                                      // chip border above (within the requested 20-30% reduction)

// The 8 Us+ brand families and their one outline icon + accent color each —
// Home card only.
const FAITH      = { icon: "book-outline",                color: "#14B8A6" }; // Teal
const ADVICE     = { icon: "compass-outline",             color: "#3B82F6" }; // Blue
const COMMS      = { icon: "chatbubble-ellipses-outline", color: "#8B5CF6" }; // Purple
const LOVE       = { icon: "heart-outline",               color: "#EC4899" }; // Pink
const HUMOR      = { icon: "happy-outline",               color: "#F59E0B" }; // Amber
const GRATITUDE  = { icon: "flower-outline",              color: "#22C55E" }; // Green
const FUN_FACT   = { icon: "bulb-outline",                color: "#06B6D4" }; // Cyan
const MOTIVATION = { icon: "rocket-outline",              color: "#6366F1" }; // Indigo

function theme(
  id: InspirationItemType, label: string, icon: string, accentColor: string,
  family: { icon: string; color: string }, artworkKind: ArtworkKind,
): CategoryTheme {
  return {
    id, label, icon, accentColor,
    backgroundTint: accentColor + TINT_ALPHA,
    borderColor:    accentColor + BORDER_ALPHA,
    badgeColor:     accentColor + BADGE_BG_ALPHA,
    badgeBorder:    accentColor + BADGE_BORDER_ALPHA,

    outlineIcon:    family.icon,
    homeAccent:     family.color,
    homeChipFill:   family.color + HOME_CHIP_FILL_ALPHA,
    homeChipBorder: family.color + HOME_CHIP_BORDER_ALPHA,
    homeCardBorder: family.color + HOME_CARD_BORDER_ALPHA,
    artworkKind,
  };
}

// 19 distinct accent hexes — no two categories share a color (still enforced
// below). Where two categories are thematically related (e.g. verse/prayer
// are both faith categories) they're kept in the same hue family but at a
// different exact shade, so they still read as a "family" without ever
// being visually identical — this is what Saved Inspirations renders.
export const CATEGORY_CONFIG: Record<InspirationItemType, CategoryTheme> = {
  verse:         theme("verse",         "Bible Verse",             "🙏", "#8B5CF6", FAITH,      "faith"),
  quote:         theme("quote",         "Relationship Advice",     "❤️", "#F0427A", ADVICE,     "hearts"),
  fact:          theme("fact",          "Relationship Fun Fact",   "💡", "#F59E0B", FUN_FACT,   "psychology"),
  growth:        theme("growth",        "Personal Growth",         "🌱", "#22C55E", MOTIVATION, "growth"),
  humor:         theme("humor",         "Couple Humor",            "😂", "#FB923C", HUMOR,      "humor"),
  psychology:    theme("psychology",    "Relationship Psychology", "🧠", "#6366F1", ADVICE,     "psychology"),
  love_tip:      theme("love_tip",      "Love Tip",                "💕", "#EC4899", LOVE,       "hearts"),
  kindness:      theme("kindness",      "Act of Kindness",         "🎲", "#14B8A6", GRATITUDE,  "growth"),
  date_night:    theme("date_night",    "Date Night Idea",         "🥰", "#EF4444", LOVE,       "date_night"),
  wisdom:        theme("wisdom",        "Marriage Tip",            "💍", "#A16207", ADVICE,     "quote"),
  love_language: theme("love_language", "Love Languages",          "❤️", "#F43F5E", LOVE,       "hearts"),
  win:           theme("win",           "Relationship Win",        "🏆", "#D97706", MOTIVATION, "celebration"),
  this_or_that:  theme("this_or_that",  "Conversation Starter",    "💬", "#D946EF", FUN_FACT,   "communication"),
  communication: theme("communication", "Comm. Tip",               "🤝", "#0891B2", COMMS,      "communication"),
  mission:       theme("mission",       "Daily Challenge",         "🎯", "#DC2626", MOTIVATION, "growth"),
  prayer:        theme("prayer",        "Prayer Prompt",        "🙏", "#A78BFA", FAITH,         "prayer"),
  gratitude:     theme("gratitude",     "Gratitude Prompt",     "🌟", "#FCD34D", GRATITUDE,     "celebration"),
  conflict:      theme("conflict",      "Conflict Resolution",  "🕊️", "#64748B", COMMS,        "communication"),
  seasonal:      theme("seasonal",      "Seasonal Inspiration", "🎄", "#16A34A", FAITH,         "faith"),
};

// Defensive fallback only — every real InspirationItemType is covered above,
// this exists purely so an unrecognized/legacy `type` string never crashes
// a render or silently mislabels itself as some unrelated real category.
export const DEFAULT_CATEGORY_THEME: CategoryTheme = theme(
  "quote", "Today's Inspiration", "✨", "#8B5CF6", ADVICE, "quote",
);

export function getCategoryTheme(id: string | undefined | null): CategoryTheme {
  if (!id) return DEFAULT_CATEGORY_THEME;
  return CATEGORY_CONFIG[id as InspirationItemType] ?? DEFAULT_CATEGORY_THEME;
}

// Dev-only guard: warns immediately if a future edit reintroduces a color
// collision between two categories' `accentColor` (the Saved Inspirations
// palette, which is still meant to be 19-unique) — deliberately does NOT
// check `homeAccent`, since sharing one of the 8 family colors across
// related categories there is the intended design.
if (__DEV__) {
  const seen = new Map<string, InspirationItemType>();
  for (const cat of Object.values(CATEGORY_CONFIG)) {
    const dupeOf = seen.get(cat.accentColor);
    if (dupeOf) {
      console.warn(
        `[inspirationCategories] Color collision: "${cat.id}" and "${dupeOf}" both use ${cat.accentColor}. Every category must have a unique accentColor.`,
      );
    }
    seen.set(cat.accentColor, cat.id);
  }
}
