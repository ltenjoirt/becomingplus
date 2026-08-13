import type { WheelCategoryId } from "./growthWheelContent";

// ─────────────────────────────────────────────────────────────────────────────
// My Single Season — categories and copy.
//
// A private record of a life being lived. Not a feed, not a countdown, not a
// scrapbook addressed to someone who hasn't arrived yet.
//
// The copy rule for this whole feature:
//
//   Never frame this season as waiting, and never address a future spouse.
//   No "while you wait", no "your future spouse will love this", no "until you
//   find someone". Marriage may become another chapter. It is not when a life
//   starts, and nothing here is allowed to imply otherwise.
//
// Pure data. Logic lives in lib/singleSeason.ts.
// ─────────────────────────────────────────────────────────────────────────────

export type MemoryCategoryId =
  | "adventure" | "faith" | "friends" | "family" | "accomplishment"
  | "growth" | "courage" | "learning" | "service" | "health"
  | "creativity" | "fun" | "other";

export type MemoryCategory = {
  id:    MemoryCategoryId;
  label: string;
  icon:  string;   // Ionicons
  color: string;   // fixed hex — reads on a photo overlay in both themes
};

export const MEMORY_CATEGORIES: MemoryCategory[] = [
  { id: "adventure",      label: "Adventure",      icon: "compass",       color: "#F0427A" },
  { id: "faith",          label: "Faith",          icon: "book",          color: "#8B5CF6" },
  { id: "friends",        label: "Friends",        icon: "people",        color: "#3B82F6" },
  { id: "family",         label: "Family",         icon: "home",          color: "#EC4899" },
  { id: "accomplishment", label: "Accomplishment", icon: "trophy",        color: "#EAB308" },
  { id: "growth",         label: "Growth",         icon: "trending-up",   color: "#22A45D" },
  { id: "courage",        label: "Courage",        icon: "flash",         color: "#F97316" },
  { id: "learning",       label: "Learning",       icon: "school",        color: "#2E9E7A" },
  { id: "service",        label: "Service",        icon: "heart-circle",  color: "#E0417A" },
  { id: "health",         label: "Health",         icon: "fitness",       color: "#16A34A" },
  { id: "creativity",     label: "Creativity",     icon: "color-palette", color: "#A855F7" },
  { id: "fun",            label: "Fun",            icon: "happy",         color: "#FF8A3D" },
  { id: "other",          label: "Other",          icon: "ellipse",       color: "#6366F1" },
];

export const MEMORY_CATEGORY_BY_ID: Record<MemoryCategoryId, MemoryCategory> =
  Object.fromEntries(MEMORY_CATEGORIES.map(c => [c.id, c])) as Record<MemoryCategoryId, MemoryCategory>;

/**
 * Growth Wheel category → memory category. Used when a completed Growth Wheel
 * activity becomes a memory, so the user never has to re-classify what they
 * just did.
 */
export const WHEEL_TO_MEMORY_CATEGORY: Record<WheelCategoryId, MemoryCategoryId> = {
  adventure:     "adventure",
  try_new:       "growth",
  faith:         "faith",
  skill:         "learning",
  relationships: "friends",
  serve:         "service",
  money:         "accomplishment",
  health:        "health",
  rest:          "growth",
  courage:       "courage",
  create:        "creativity",
  fun:           "fun",
};

// ── Copy ─────────────────────────────────────────────────────────────────────

export const SEASON_TITLE     = "My Single Season";
export const SEASON_TAGLINE   = "Your life is happening now.";
export const SEASON_SUBHEAD   = "Don't rush through this chapter.";

export const EMPTY_BODY =
  "Capture the experiences, growth, accomplishments, and moments you don't want to forget.";
export const EMPTY_CTA       = "Add My First Memory";
export const EMPTY_SECONDARY = "Spin the Growth Wheel";

export const ADD_CTA           = "Add a Memory";
export const REFLECTION_PROMPT = "What made this worth remembering?";
export const WHEEL_ADD_CTA     = "ADD TO MY SINGLE SEASON";

/** A milestone is not a badge. It means one thing: this mattered to me. */
export const MILESTONE_LABEL = "Milestone";
export const MILESTONE_HINT  = "This one mattered.";

export const TITLE_MAX      = 120;
export const REFLECTION_MAX = 2000;
