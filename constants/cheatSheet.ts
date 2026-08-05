// ── Partner Cheat Sheet — data model + category catalog ────────────────────────
//
// A private, per-user collection of the little things that matter about YOUR
// partner (favorites, gift ideas, sizes, dates, notes…). It is intentionally
// private to the user who records it (gift ideas must never notify the partner),
// so it persists locally per-account via AsyncStorage — see context/CheatSheetContext.
//
// The item shape is deliberately flexible so every future category (Phases 2–7)
// stores through the SAME model without a migration: favorites/clothing use
// label+value, gifts add link/priority/status/photo, dates add date+reminder,
// notes use title+notes. Phase 8's "smart suggestions" will create items through
// this same shape.

export type CheatCategory =
  | "favorites" | "gifts" | "love" | "clothing" | "dates" | "notes";

export type GiftStatus = "idea" | "purchased" | "gifted" | "hidden";
export type CheatPriority = "low" | "medium" | "high";

export type CheatItem = {
  id: string;
  category: CheatCategory;
  // key/value fields (favorites, clothing, love & connection)
  label?: string;
  value?: string;
  // free-form fields (gifts, notes)
  title?: string;
  notes?: string;
  link?: string;
  priority?: CheatPriority;
  status?: GiftStatus;      // gifts only
  photoUri?: string;
  // important dates
  date?: string;            // ISO date
  reminder?: boolean;
  // provenance (Phase 8 suggestions will stamp a source later)
  source?: string;
  createdAt: string;        // ISO
  updatedAt: string;        // ISO
};

// ── Smart Suggestions (Phase 8) — infrastructure only, no AI ────────────────────
// A future Us+ feature can propose adding something to the Cheat Sheet (e.g. after
// a check-in, a game answer, or a note). It hands the store a CheatSuggestion; the
// reusable <CheatSuggestionCard> surfaces "Save to {Category}?" and, on accept,
// creates the item through the normal addItem path. Nothing produces these yet.

export type SuggestedItem = Partial<Pick<CheatItem,
  "label" | "value" | "title" | "notes" | "link" | "priority" | "status" | "photoUri" | "date" | "reminder" | "source">>;

export type CheatSuggestion = {
  id: string;
  category: CheatCategory;
  prompt: string;         // human sentence, e.g. "Aly said her favorite restaurant is Texas Roadhouse."
  actionLabel?: string;   // CTA, defaults to "Save to {Category}?"
  item: SuggestedItem;    // the fields to create if accepted
  source?: string;        // which feature proposed it (analytics / dedupe)
  createdAt: string;
};

// A suggestion before the store stamps id + createdAt.
export type NewCheatSuggestion = Omit<CheatSuggestion, "id" | "createdAt">;

export type CheatCategoryMeta = {
  key: CheatCategory;
  title: string;
  emoji: string;
  color: string;   // accent used for the category tile
  blurb: string;   // one-line description (used by later phases)
  route?: string;  // destination screen — set as each category's screen ships
};

export const CHEAT_CATEGORIES: CheatCategoryMeta[] = [
  { key: "favorites", title: "Favorites",         emoji: "❤️", color: "#F43F5E", blurb: "The foods, drinks & things they love",      route: "/cheat-sheet-favorites" },
  { key: "gifts",     title: "Gift Ideas",        emoji: "🎁", color: "#8B5CF6", blurb: "A private wishlist & surprise vault",     route: "/cheat-sheet-gifts" },
  { key: "love",      title: "Love & Connection", emoji: "💕", color: "#EC4899", blurb: "How they feel loved & understood",         route: "/cheat-sheet-love" },
  { key: "clothing",  title: "Clothing & Sizes",  emoji: "👕", color: "#06B6D4", blurb: "Sizes & brands to make shopping easy",     route: "/cheat-sheet-clothing" },
  { key: "dates",     title: "Important Dates",   emoji: "📅", color: "#F59E0B", blurb: "Birthdays, anniversaries & milestones",    route: "/cheat-sheet-dates" },
  { key: "notes",     title: "Notes",             emoji: "📝", color: "#22C55E", blurb: "Anything worth remembering",              route: "/cheat-sheet-notes" },
];

// ── Favorites (Phase 2) ────────────────────────────────────────────────────────
// Curated prompts the user picks from (they can also add a custom one). Each is a
// label the user fills with a value, e.g. "Coffee Order" → "Oat milk latte".

export const FAVORITE_SUGGESTIONS: LabeledSuggestion[] = [
  { label: "Favorite Food",         emoji: "🍕" },
  { label: "Favorite Restaurant",   emoji: "🍽️" },
  { label: "Favorite Drink",        emoji: "🥤" },
  { label: "Coffee Order",          emoji: "☕" },
  { label: "Favorite Snack",        emoji: "🍿" },
  { label: "Favorite Candy",        emoji: "🍬" },
  { label: "Favorite Flower",       emoji: "🌷" },
  { label: "Favorite Color",        emoji: "🎨" },
  { label: "Favorite Movie",        emoji: "🎬" },
  { label: "Favorite TV Show",      emoji: "📺" },
  { label: "Favorite Music",        emoji: "🎵" },
  { label: "Favorite Book",         emoji: "📚" },
  { label: "Favorite Bible Verse",  emoji: "📖" },
  { label: "Favorite Hobby",        emoji: "🎯" },
  { label: "Favorite Sports Team",  emoji: "🏈" },
  { label: "Favorite Vacation Spot",emoji: "🏝️" },
];

const FAVORITE_EMOJI: Record<string, string> =
  FAVORITE_SUGGESTIONS.reduce((acc, s) => { acc[s.label.toLowerCase()] = s.emoji; return acc; }, {} as Record<string, string>);

// Emoji for a favorite by its label — falls back to a star for custom labels.
export function emojiForFavorite(label?: string): string {
  if (!label) return "⭐";
  return FAVORITE_EMOJI[label.trim().toLowerCase()] ?? "⭐";
}

// Generic label→emoji lookup for any suggestion list (used by the shared
// key-value screen for Love & Connection, Clothing & Sizes, …).
export function labelEmoji(suggestions: LabeledSuggestion[], label: string | undefined, fallback: string): string {
  if (!label) return fallback;
  const hit = suggestions.find(s => s.label.toLowerCase() === label.trim().toLowerCase());
  return hit?.emoji ?? fallback;
}

export type LabeledSuggestion = { label: string; emoji: string };

// ── Love & Connection (Phase 4) ────────────────────────────────────────────────
export const LOVE_SUGGESTIONS: LabeledSuggestion[] = [
  { label: "Love Language",              emoji: "🫶" },
  { label: "Apology Language",           emoji: "🕊️" },
  { label: "Favorite Date Night",        emoji: "🌙" },
  { label: "Favorite Way To Relax",      emoji: "🛁" },
  { label: "Dream Vacation",             emoji: "✈️" },
  { label: "Favorite Worship Song",      emoji: "🎶" },
  { label: "Prayer Requests",            emoji: "🙏" },
  { label: "Big Goals",                  emoji: "🎯" },
  { label: "Current Stressors",          emoji: "🌧️" },
  { label: "Feels Most Loved When…",     emoji: "💕" },
  { label: "Needs Encouragement By…",    emoji: "🌟" },
  { label: "Things That Make Them Smile",emoji: "😊" },
];

// ── Notes (Phase 7) — freeform; these are just empty-state starters ────────────
export const NOTE_PROMPTS: string[] = [
  "Things to remember",
  "Random facts",
  "Prayer requests",
  "Funny stories",
  "Future plans",
  "Dream home ideas",
  "Vacation ideas",
  "Relationship goals",
];

// ── Important Dates (Phase 6) ──────────────────────────────────────────────────
export const DATE_SUGGESTIONS: LabeledSuggestion[] = [
  { label: "Birthday",            emoji: "🎂" },
  { label: "Anniversary",         emoji: "💞" },
  { label: "First Date",          emoji: "💘" },
  { label: "Wedding Date",        emoji: "💒" },
  { label: "Parent's Birthday",   emoji: "👪" },
  { label: "Kid's Birthday",      emoji: "🧒" },
  { label: "Special Celebration", emoji: "🎉" },
  { label: "Graduation",          emoji: "🎓" },
  { label: "Favorite Holiday",    emoji: "🎄" },
];

// Date types where showing elapsed years (age / years together) is meaningful.
export const DATE_AGE_LABELS = new Set(["Birthday", "Parent's Birthday", "Kid's Birthday"]);
export const DATE_YEARS_LABELS = new Set(["Anniversary", "First Date", "Wedding Date"]);

// ── Clothing & Sizes (Phase 5) ─────────────────────────────────────────────────
export const CLOTHING_SUGGESTIONS: LabeledSuggestion[] = [
  { label: "Shirt Size",       emoji: "👕" },
  { label: "Pants Size",       emoji: "👖" },
  { label: "Dress Size",       emoji: "👗" },
  { label: "Shoe Size",        emoji: "👟" },
  { label: "Ring Size",        emoji: "💍" },
  { label: "Hat Size",         emoji: "🧢" },
  { label: "Favorite Brands",  emoji: "🏷️" },
  { label: "Preferred Colors", emoji: "🎨" },
  { label: "Preferred Stores", emoji: "🛍️" },
];

export const CHEAT_CATEGORY_META: Record<CheatCategory, CheatCategoryMeta> =
  CHEAT_CATEGORIES.reduce((acc, c) => { acc[c.key] = c; return acc; }, {} as Record<CheatCategory, CheatCategoryMeta>);

// Default CTA for a suggestion targeting a category, e.g. "Save to Favorites?".
export function suggestionActionLabel(category: CheatCategory): string {
  return `Save to ${CHEAT_CATEGORY_META[category].title}?`;
}
