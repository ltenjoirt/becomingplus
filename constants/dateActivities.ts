// ── Date Preferences — shared types + activity taxonomy ──────────────────────
// The single source of truth for the couple "Date Preferences" personalization
// system. Kept as a PURE module (no React / Firebase imports) so both the
// Firestore context (context/DatePreferencesContext.tsx) and the deterministic
// recommendation engine (lib/dateRecommendation.ts) can import it without an
// import cycle.
//
// Design intent: every activity here is an everyday, low-friction thing a real
// couple with kids, jobs, and a normal budget could actually do. There are
// deliberately NO extreme / expensive entries (skydiving, helicopter rides,
// luxury trips, etc.) — the recommendation engine only ever draws from this
// pool, so it can never suggest something unrealistic.
// ─────────────────────────────────────────────────────────────────────────────

// ── Preference enums (stored on the shared couple profile) ───────────────────

export type PriceLevel = "$" | "$$" | "$$$";

export type FavoriteRestaurant = {
  id:       string;      // stable local id (see makeId)
  name:     string;
  cuisine?: string;
  meal?:    string;      // "favorite meal"
  price?:   PriceLevel;
};

export type BudgetPref     = "free" | "under20" | "under50" | "50plus";
export type DateLengthPref = "15min" | "30min" | "1hr" | "2plus";
export type TimePref       = "morning" | "afternoon" | "evening";
export type EnergyPref     = "relaxing" | "moderate" | "adventurous";
export type KidsPref       = "with" | "without" | "both";
export type StylePref      = "home" | "out" | "surprise";

// The complete shared "Date Preferences" blob, stored under
// couples/{accountId}.datePreferences. Every field is optional so a couple can
// fill in as little or as much as they like — the engine degrades gracefully.
export type DatePreferences = {
  restaurants?:    FavoriteRestaurant[];   // up to MAX_RESTAURANTS
  activities?:     string[];               // activity ids (or "custom:Label"), up to MAX_ACTIVITIES
  // ── Per-user + combined interests (drive Date Night recommendations) ────────
  // Each partner's own interest picks, keyed by invite code — kept separate so a
  // partner's list is never overwritten and both selections survive. Mirrored
  // from each user's own profile (users/{code}.interests). See
  // lib/dateCategoryPrefs.ts for the combine helpers.
  interestsByUser?:      Record<string, string[]>;
  // The auto-refreshed couple interest profile derived from interestsByUser:
  //   combinedInterests    — union of both partners' picks
  //   sharedInterests      — picked by BOTH (highest recommendation weight)
  //   partnerOnlyInterests — picked by only one (lower but meaningful weight)
  combinedInterests?:    string[];
  sharedInterests?:      string[];
  partnerOnlyInterests?: string[];
  budget?:         BudgetPref;
  dateLength?:     DateLengthPref;
  time?:           TimePref;
  energy?:         EnergyPref;
  kids?:           KidsPref;
  style?:          StylePref;
  // Log of completed date-idea recommendations ({ id, date:"YYYY-MM-DD" }),
  // most-recent last, capped. Powers "moves to the back once completed for the
  // day" on the Home card and the engine's "avoid recently completed" rotation.
  completedRecs?:  { id: string; date: string }[];
  lastUpdatedBy?:  string;
  lastActivityAt?: string;
};

export const MAX_RESTAURANTS = 20;
export const MAX_ACTIVITIES  = 20;

// ── Option label maps (for chips / summaries) ────────────────────────────────

export const BUDGET_OPTIONS: { id: BudgetPref; label: string }[] = [
  { id: "free",    label: "Free" },
  { id: "under20", label: "Under $20" },
  { id: "under50", label: "Under $50" },
  { id: "50plus",  label: "$50+" },
];

export const LENGTH_OPTIONS: { id: DateLengthPref; label: string }[] = [
  { id: "15min", label: "15 minutes" },
  { id: "30min", label: "30 minutes" },
  { id: "1hr",   label: "1 hour" },
  { id: "2plus", label: "2+ hours" },
];

export const TIME_OPTIONS: { id: TimePref; label: string }[] = [
  { id: "morning",   label: "Morning" },
  { id: "afternoon", label: "Afternoon" },
  { id: "evening",   label: "Evening" },
];

export const ENERGY_OPTIONS: { id: EnergyPref; label: string }[] = [
  { id: "relaxing",    label: "Relaxing" },
  { id: "moderate",    label: "Moderate" },
  { id: "adventurous", label: "Adventurous" },
];

export const KIDS_OPTIONS: { id: KidsPref; label: string }[] = [
  { id: "with",    label: "Usually bring kids" },
  { id: "without", label: "Usually date without kids" },
  { id: "both",    label: "Both" },
];

export const STYLE_OPTIONS: { id: StylePref; label: string }[] = [
  { id: "home",     label: "At Home" },
  { id: "out",      label: "Going Out" },
  { id: "surprise", label: "Surprise Me" },
];

// ── Activity taxonomy ────────────────────────────────────────────────────────

export type ActivityCategory =
  | "Food" | "Relaxing" | "Competitive" | "Creative"
  | "Outdoors" | "Entertainment" | "Faith" | "Fitness";

export type DateActivity = {
  id:       string;
  label:    string;
  category: ActivityCategory;
  setting:  "home" | "out" | "either";
  energy:   EnergyPref;
  cost:     "free" | "$" | "$$";
  faith?:   boolean;
};

// Ionicons glyph per category — used for section headers / chips (no emojis).
export const CATEGORY_ICON: Record<ActivityCategory, string> = {
  Food:          "cafe-outline",
  Relaxing:      "leaf-outline",
  Competitive:   "game-controller-outline",
  Creative:      "color-palette-outline",
  Outdoors:      "trail-sign-outline",
  Entertainment: "film-outline",
  Faith:         "book-outline",
  Fitness:       "barbell-outline",
};

export const ACTIVITY_CATEGORY_ORDER: ActivityCategory[] = [
  "Food", "Relaxing", "Competitive", "Creative",
  "Outdoors", "Entertainment", "Faith", "Fitness",
];

// One curated, everyday activity list. `id`s are stable — never rename an id
// (labels can change freely). Metadata (setting/energy/cost/faith) feeds the
// recommendation engine's preference matching.
export const DATE_ACTIVITIES: DateActivity[] = [
  // Food
  { id: "coffee",          label: "Coffee",                  category: "Food",          setting: "out",    energy: "relaxing",    cost: "$" },
  { id: "ice_cream",       label: "Ice Cream",               category: "Food",          setting: "out",    energy: "relaxing",    cost: "$" },
  { id: "dessert",         label: "Dessert",                 category: "Food",          setting: "out",    energy: "relaxing",    cost: "$" },
  { id: "pizza",           label: "Pizza",                   category: "Food",          setting: "either", energy: "relaxing",    cost: "$" },
  { id: "breakfast",       label: "Breakfast",               category: "Food",          setting: "out",    energy: "relaxing",    cost: "$" },
  { id: "food_trucks",     label: "Food Trucks",             category: "Food",          setting: "out",    energy: "moderate",    cost: "$" },
  { id: "new_restaurants", label: "Trying New Restaurants",  category: "Food",          setting: "out",    energy: "moderate",    cost: "$$" },
  { id: "cooking",         label: "Cooking Together",        category: "Food",          setting: "home",   energy: "relaxing",    cost: "$" },
  { id: "baking",          label: "Baking",                  category: "Food",          setting: "home",   energy: "relaxing",    cost: "$" },

  // Relaxing
  { id: "walking",         label: "Walking",                 category: "Relaxing",      setting: "out",    energy: "relaxing",    cost: "free" },
  { id: "scenic_drives",   label: "Scenic Drives",           category: "Relaxing",      setting: "out",    energy: "relaxing",    cost: "free" },
  { id: "sunset",          label: "Watching the Sunset",     category: "Relaxing",      setting: "out",    energy: "relaxing",    cost: "free" },
  { id: "reading",         label: "Reading",                 category: "Relaxing",      setting: "home",   energy: "relaxing",    cost: "free" },
  { id: "stargazing",      label: "Stargazing",              category: "Relaxing",      setting: "out",    energy: "relaxing",    cost: "free" },
  { id: "picnic",          label: "Picnic",                  category: "Relaxing",      setting: "out",    energy: "relaxing",    cost: "$" },

  // Competitive
  { id: "bowling",         label: "Bowling",                 category: "Competitive",   setting: "out",    energy: "moderate",    cost: "$$" },
  { id: "mini_golf",       label: "Mini Golf",               category: "Competitive",   setting: "out",    energy: "moderate",    cost: "$$" },
  { id: "pickleball",      label: "Pickleball",              category: "Competitive",   setting: "out",    energy: "adventurous", cost: "free" },
  { id: "arcade",          label: "Arcade",                  category: "Competitive",   setting: "out",    energy: "moderate",    cost: "$$" },
  { id: "pool",            label: "Pool",                    category: "Competitive",   setting: "out",    energy: "moderate",    cost: "$" },
  { id: "board_games",     label: "Board Games",             category: "Competitive",   setting: "home",   energy: "relaxing",    cost: "free" },
  { id: "card_games",      label: "Card Games",              category: "Competitive",   setting: "home",   energy: "relaxing",    cost: "free" },
  { id: "video_games",     label: "Video Games",             category: "Competitive",   setting: "home",   energy: "relaxing",    cost: "free" },

  // Creative
  { id: "painting",        label: "Painting",                category: "Creative",      setting: "home",   energy: "moderate",    cost: "$" },
  { id: "pottery",         label: "Pottery",                 category: "Creative",      setting: "out",    energy: "moderate",    cost: "$$" },
  { id: "lego",            label: "LEGO",                    category: "Creative",      setting: "home",   energy: "relaxing",    cost: "$" },
  { id: "photography",     label: "Photography",             category: "Creative",      setting: "out",    energy: "moderate",    cost: "free" },
  { id: "diy",             label: "DIY Projects",            category: "Creative",      setting: "home",   energy: "moderate",    cost: "$" },

  // Outdoors
  { id: "hiking",          label: "Hiking",                  category: "Outdoors",      setting: "out",    energy: "adventurous", cost: "free" },
  { id: "fishing",         label: "Fishing",                 category: "Outdoors",      setting: "out",    energy: "relaxing",    cost: "$" },
  { id: "zoo",             label: "Zoo",                     category: "Outdoors",      setting: "out",    energy: "moderate",    cost: "$$" },
  { id: "aquarium",        label: "Aquarium",                category: "Outdoors",      setting: "out",    energy: "moderate",    cost: "$$" },
  { id: "botanical",       label: "Botanical Gardens",       category: "Outdoors",      setting: "out",    energy: "relaxing",    cost: "$" },
  { id: "farmers_market",  label: "Farmers Market",          category: "Outdoors",      setting: "out",    energy: "relaxing",    cost: "$" },
  { id: "parks",           label: "Parks",                   category: "Outdoors",      setting: "out",    energy: "relaxing",    cost: "free" },
  { id: "bike_ride",       label: "Bike Ride",               category: "Outdoors",      setting: "out",    energy: "adventurous", cost: "free" },
  { id: "road_trips",      label: "Road Trips",              category: "Outdoors",      setting: "out",    energy: "moderate",    cost: "$" },

  // Entertainment
  { id: "movies",          label: "Movies",                  category: "Entertainment", setting: "either", energy: "relaxing",    cost: "$$" },
  { id: "live_music",      label: "Live Music",              category: "Entertainment", setting: "out",    energy: "moderate",    cost: "$$" },
  { id: "museums",         label: "Museums",                 category: "Entertainment", setting: "out",    energy: "relaxing",    cost: "$" },
  { id: "bookstores",      label: "Bookstores",              category: "Entertainment", setting: "out",    energy: "relaxing",    cost: "free" },
  { id: "libraries",       label: "Libraries",               category: "Entertainment", setting: "out",    energy: "relaxing",    cost: "free" },
  { id: "thrifting",       label: "Thrifting",               category: "Entertainment", setting: "out",    energy: "moderate",    cost: "$" },
  { id: "shopping",        label: "Shopping",                category: "Entertainment", setting: "out",    energy: "moderate",    cost: "$$" },
  { id: "escape_room",     label: "Escape Room",             category: "Entertainment", setting: "out",    energy: "adventurous", cost: "$$" },

  // Faith
  { id: "devotional",      label: "Daily Devotional",        category: "Faith",         setting: "home",   energy: "relaxing",    cost: "free", faith: true },
  { id: "prayer_walk",     label: "Prayer Walk",             category: "Faith",         setting: "out",    energy: "relaxing",    cost: "free", faith: true },
  { id: "church_event",    label: "Church Event",            category: "Faith",         setting: "out",    energy: "moderate",    cost: "free", faith: true },
  { id: "bible_study",     label: "Bible Study",             category: "Faith",         setting: "either", energy: "relaxing",    cost: "free", faith: true },
  { id: "serving",         label: "Serving Together",        category: "Faith",         setting: "out",    energy: "moderate",    cost: "free", faith: true },

  // Fitness
  { id: "gym",             label: "Gym",                     category: "Fitness",       setting: "out",    energy: "moderate",    cost: "$" },
  { id: "yoga",            label: "Yoga",                    category: "Fitness",       setting: "either", energy: "relaxing",    cost: "free" },
  { id: "tennis",          label: "Tennis",                  category: "Fitness",       setting: "out",    energy: "adventurous", cost: "free" },
  { id: "sports",          label: "Sports",                  category: "Fitness",       setting: "out",    energy: "adventurous", cost: "free" },
];

export const ACTIVITY_BY_ID: Record<string, DateActivity> = Object.fromEntries(
  DATE_ACTIVITIES.map(a => [a.id, a]),
);

export function activitiesByCategory(cat: ActivityCategory): DateActivity[] {
  return DATE_ACTIVITIES.filter(a => a.category === cat);
}

// Human label for any stored activity value — resolves taxonomy ids and the
// "custom:Label" form used for user-added activities.
export function labelForActivity(value: string): string {
  if (value.startsWith("custom:")) return value.slice(7);
  return ACTIVITY_BY_ID[value]?.label ?? value;
}

// A curated default set surfaced in onboarding / the empty-state — the everyday
// favorites most couples relate to, in a friendly order.
export const ONBOARDING_ACTIVITY_IDS: string[] = [
  "coffee", "hiking", "mini_golf", "bowling", "movies", "cooking",
  "board_games", "video_games", "museums", "zoo", "aquarium", "arcade",
  "escape_room", "live_music", "shopping", "ice_cream", "dessert", "walking",
  "picnic", "sports", "bible_study", "serving", "new_restaurants", "road_trips",
  "sunset", "photography", "painting", "farmers_market",
];

// Stable id generator for user-entered restaurants — avoids Math.random/Date so
// two rapid adds still differ (counter-salted by the caller when needed).
let _idSeq = 0;
export function makeId(prefix = "r"): string {
  _idSeq = (_idSeq + 1) % 100000;
  return `${prefix}_${_idSeq.toString(36)}_${Math.abs(hashString(prefix + _idSeq)).toString(36)}`;
}

// Small, stable string hash (FNV-1a) — shared by makeId and the engine's
// deterministic seeding so both partners compute identical values.
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h | 0;
}
