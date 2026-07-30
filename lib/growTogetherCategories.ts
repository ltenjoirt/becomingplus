import { GoalType } from "../context/GoalsContext";

// Shared between app/(tabs)/goals.tsx (the Grow Together tab — featured
// journey, quick browse, and per-category content sections) and
// app/grow-together-category.tsx (the full-screen per-category page: create
// a new journey, or open/manage one that's already active). One source of
// truth for the taxonomy and the journeys/activities that live in each, so
// the two screens never drift apart.

export type LifeCategory =
  | "Faith" | "Marriage" | "Fitness" | "Play Together" | "Date Night"
  | "Home" | "Money" | "Family" | "Custom";

// Icon names are Ionicons (@expo/vector-icons) — the app's one consistent
// icon set, standing in for SF Symbols on Android/cross-platform. Outline
// variants throughout for a premium, consistent line-icon look — no emojis.
export const CATEGORY_ORDER: { key: LifeCategory; icon: string; description: string }[] = [
  { key: "Faith",      icon: "book-outline",            description: "Grow closer to God together." },
  { key: "Marriage",   icon: "heart-outline",           description: "Strengthen your relationship intentionally." },
  { key: "Fitness",    icon: "barbell-outline",         description: "Build healthy habits together." },
  { key: "Date Night", icon: "wine-outline",            description: "Make time for each other, on repeat." },
  { key: "Home",       icon: "home-outline",            description: "Create a home you're both proud of." },
  { key: "Money",      icon: "wallet-outline",          description: "Build financial confidence together." },
  { key: "Custom",     icon: "sparkles-outline",        description: "Create your own habit together." },
];
// NOTE: "Play Together" and "Family" are intentionally NOT in CATEGORY_ORDER
// (the Grow tab's Explore navigation). Play Together is now a core Home-screen
// experience (Today's Priorities), and Family is out of the initial release.
// Both keys remain in `LifeCategory` + the color/activity maps below so any
// journeys a couple already started keep rendering correctly; they simply have
// no top-level Grow browse entry (no new ones can be created).

// One consistent, theme-aware tint per category — used for icon color and
// its subtle pastel background everywhere a category shows up. Semantic
// tokens (colors.primary/purple/gold) stay theme-reactive; the rest are
// fixed hues chosen to stay visually distinct from each other and from the
// three semantic ones. Kept intentionally "soft"/muted — these are accent
// colors (icon tile background, hairline border, tiny decorative touches),
// never a fill for the whole card.
export function getCategoryColor(key: LifeCategory, colors: { primary: string; purple: string; gold: string }): string {
  switch (key) {
    case "Faith":      return colors.purple;   // soft purple
    case "Marriage":   return colors.primary;  // soft pink
    case "Fitness":    return "#22C55E";       // soft green
    case "Play Together": return "#3B82F6";    // soft blue
    case "Date Night": return "#F97316";       // soft orange
    case "Home":       return "#0EA5E9";       // soft sky blue
    case "Money":      return colors.gold;     // soft gold
    case "Family":     return "#14B8A6";       // soft teal
    case "Custom":     return "#6366F1";       // soft indigo
  }
}

export const GOAL_TYPE_CATEGORY: Record<GoalType, LifeCategory> = {
  prayer: "Faith", meditation: "Faith",
  "date-night": "Date Night",
  walk: "Fitness",
  savings: "Money",
  standard: "Custom",
};

// growActivity id -> category, for grow_together Challenges
export const GROW_ACTIVITY_CATEGORY: Record<string, LifeCategory> = {
  devotional: "Faith", pray: "Faith", gratitude: "Faith",
  datenight: "Date Night", book: "Marriage",
  walk: "Fitness",
  home: "Home",
  save: "Money",
  family: "Family", adventure: "Family", volunteer: "Family",
  custom_gt: "Custom",
};

// Real, creatable journeys — each backed by an actual grow_together
// Challenge (see the start___ handlers in app/grow-together-category.tsx).
export type CreationOption =
  | { kind: "bespoke";    id: string; label: string; icon: string; description: string; category: LifeCategory }
  | { kind: "generic_gt"; id: string; label: string; icon: string; description: string; category: LifeCategory; unit: string; presetGoals: { label: string; value: number }[]; isCustomName?: boolean };

export const CREATION_OPTIONS: CreationOption[] = [
  // Pray Together was removed from this list — prayer is already part of
  // the Daily Devotional flow, so a separate creation option felt redundant.
  { kind: "bespoke", id: "devotional", label: "Daily Devotional",  icon: "book-outline",      description: "Read scripture together, one day at a time.", category: "Faith" },
  { kind: "bespoke", id: "gratitude",  label: "Gratitude Journey", icon: "sunny-outline",     description: "Share what you're thankful for.",              category: "Faith" },

  { kind: "bespoke", id: "datenight",  label: "Date Night Quest", icon: "wine-outline", description: "Intentional time together, on repeat.", category: "Date Night" },

  { kind: "bespoke", id: "book", label: "Marriage Journey", icon: "library-outline", description: "Strengthen your relationship through guided lessons and practical exercises.", category: "Marriage" },

  // Fitness — Walking Challenge moved to live directly on the Fitness home
  // page (app/fitness.tsx)'s "Fitness Features" list, since Fitness now skips
  // straight to /fitness instead of this category's creation flow.

  { kind: "bespoke", id: "home", label: "Home Project",  icon: "construct-outline",  description: "Let AI build a roadmap for your next home project.", category: "Home" },

  { kind: "bespoke", id: "save", label: "Save Together", icon: "wallet-outline", description: "Save toward something together.", category: "Money" },

  // Family creation options (Family Night / Weekend Adventure / Volunteer
  // Together) were removed with the Family category — Family is out of the
  // initial release, so no new Family journeys can be started from Grow.

  { kind: "generic_gt", id: "custom_gt", label: "Build Your Own Journey", icon: "sparkles-outline", description: "Your own journey, your way.", category: "Custom", unit: "sessions", isCustomName: true,
    presetGoals: [{ label: "10 sessions", value: 10 }, { label: "20 sessions", value: 20 }, { label: "30 sessions", value: 30 }] },
];

// A few wishlist items map to a *different*, already-built Us+ feature
// rather than a Grow Together journey — these link straight there instead
// of going through the creation flow.
export type ExternalRealItem = { id: string; label: string; icon: string; description: string; category: LifeCategory; route: string };

export const EXTERNAL_REAL_ITEMS: ExternalRealItem[] = [
  { id: "ext_workout",   label: "Workout Together",   icon: "barbell-outline", description: "Your AI-generated daily workout.",       category: "Fitness",    route: "/fitness" },
  { id: "ext_tasks",     label: "Shared Tasks",       icon: "checkbox-outline",description: "See what needs to get done together.",    category: "Home",       route: "/workload" },
];

// Per-growActivity display metadata for the Featured Journey card. Keyed by
// growActivity id, which does NOT always match its CREATION_OPTIONS id
// (e.g. Recipe Royale's option id is "cook" but its growActivity is "recipe").
export const GROW_ACTIVITY_META: Record<string, { icon: string; description: string }> = {
  devotional: { icon: "book-outline",      description: "Read scripture together, one day at a time." },
  pray:       { icon: "hand-left-outline", description: "Bring your hearts to God together." },
  gratitude:  { icon: "sunny-outline",     description: "Share what you're thankful for." },
  datenight:  { icon: "wine-outline",      description: "Intentional time together, on repeat." },
  book:       { icon: "library-outline",  description: "Guided lessons to strengthen your marriage." },
  walk:       { icon: "walk-outline",      description: "Evening walks, side by side." },
  home:       { icon: "construct-outline", description: "Let AI build a roadmap for your next home project." },
  save:       { icon: "wallet-outline",    description: "Save toward something together." },
  family:     { icon: "people-outline",    description: "Family nights, together." },
  adventure:  { icon: "compass-outline",   description: "Weekend adventures, together." },
  volunteer:  { icon: "gift-outline",      description: "Give back together." },
  custom_gt:  { icon: "sparkles-outline",  description: "Your own journey, your way." },
};

// Not built yet — shown as disabled "Coming Soon" cards so each category
// feels fuller/roadmapped rather than sparse, matching the Duolingo/Fitness+
// convention of showing what's next without pretending it already works.
export type ComingSoonItem = { label: string; icon: string; category: LifeCategory };

export const COMING_SOON_ITEMS: ComingSoonItem[] = [
  // Faith
  { label: "Bible Reading",       icon: "book-outline",             category: "Faith" },
  { label: "Bible Trivia",        icon: "help-circle-outline",      category: "Faith" },
  { label: "Marriage Devotional", icon: "heart-outline",            category: "Faith" },
  // Marriage — Deep Conversations, Reflection, Communication Exercises,
  // Conflict Resolution, and Love Languages are now real features (see the
  // cat === "Marriage" special case in app/grow-together-category.tsx).
  { label: "Daily Check-In",          icon: "checkmark-circle-outline", category: "Marriage" },
  // Fitness — Meal Planning / Hydration / Weight Goal moved to live directly
  // on the Fitness home page (app/fitness.tsx) instead of the category
  // browse list, since Fitness now skips straight there.
  // Play Together and Family Coming Soon items were removed with those two
  // categories (Play Together is now a core Home experience; Family is out of
  // the initial release).
  // Date Night — moved to live directly on the Date Wheel page
  // (app/date-wheel.tsx) instead of the category browse list, since Date
  // Night now skips straight to the wheel.
  // Home
  { label: "Cleaning Sprint", icon: "timer-outline", category: "Home" },
  { label: "Grocery List",    icon: "cart-outline",  category: "Home" },
  // Money
  { label: "Budget Together",    icon: "pie-chart-outline",     category: "Money" },
  { label: "Debt Payoff",        icon: "trending-down-outline", category: "Money" },
  { label: "No Spend Challenge", icon: "ban-outline",           category: "Money" },
  // Custom
  { label: "Create Your Own Habit",     icon: "add-circle-outline", category: "Custom" },
  { label: "Create Your Own Challenge", icon: "flag-outline",       category: "Custom" },
];
