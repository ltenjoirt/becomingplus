// ─────────────────────────────────────────────────────────────────────────────
// Rank It — category library (data-driven)
//
// Each category has exactly 5 items. Both partners drag the items into their
// preferred order; when both submit, the rankings are revealed side by side with
// conversation insights. Adding a category is pure data — no code changes.
//
// Item ids are stable (`${categoryId}_n`) so rankings (ordered id arrays) stay
// valid across sessions and reconnects.
// ─────────────────────────────────────────────────────────────────────────────

export const RANK_IT_ITEMS_PER_CATEGORY = 5;

export type RankItItem = { id: string; label: string; emoji: string };
export type RankItCategory = { id: string; title: string; prompt: string; items: RankItItem[] };

// Small helper to build a category with auto-generated item ids.
const cat = (
  id: string,
  title: string,
  prompt: string,
  items: [string, string][],
): RankItCategory => ({
  id,
  title,
  prompt,
  items: items.map(([emoji, label], i) => ({ id: `${id}_${i + 1}`, label, emoji })),
});

export const RANK_IT_CATEGORIES: RankItCategory[] = [
  cat("ideal_vacation", "Ideal Vacation", "Rank your dream getaways", [
    ["🏖️", "Beach resort"], ["🏔️", "Mountain cabin"], ["🏙️", "City tour"], ["🚗", "Road trip"], ["🚢", "Cruise"],
  ]),
  cat("weekend_vibes", "Weekend Vibes", "Rank the perfect weekend", [
    ["😴", "Sleep in"], ["🥞", "Brunch out"], ["🥾", "Go hiking"], ["🍿", "Movie marathon"], ["🧹", "Get things done"],
  ]),
  cat("comfort_foods", "Comfort Foods", "Rank your comfort foods", [
    ["🍕", "Pizza"], ["🧀", "Mac & cheese"], ["🍦", "Ice cream"], ["🍔", "Burgers"], ["🌮", "Tacos"],
  ]),
  cat("love_languages", "Love Languages", "Rank how you feel loved", [
    ["💬", "Words of affirmation"], ["⏳", "Quality time"], ["🤝", "Acts of service"], ["🤗", "Physical touch"], ["🎁", "Gifts"],
  ]),
  cat("date_night", "Date Night", "Rank your ideal date night", [
    ["🍽️", "Fancy dinner"], ["🎬", "Movie night"], ["🎲", "Game night"], ["🎵", "Live music"], ["👩‍🍳", "Cooking together"],
  ]),
  cat("superpowers", "Superpowers", "Rank the powers you'd want", [
    ["🕊️", "Flight"], ["👻", "Invisibility"], ["✨", "Teleportation"], ["🧠", "Read minds"], ["⏰", "Time travel"],
  ]),
  cat("dream_homes", "Dream Homes", "Rank where you'd love to live", [
    ["🏝️", "Beach house"], ["🌲", "Mountain lodge"], ["🌆", "City loft"], ["🚜", "Countryside farm"], ["🏡", "Cozy cottage"],
  ]),
  cat("morning_routine", "Morning Routine", "Rank your morning must-haves", [
    ["☕", "Coffee first"], ["🏋️", "Workout"], ["⏰", "Snooze button"], ["📱", "Scroll the phone"], ["🍳", "Big breakfast"],
  ]),
  cat("pet_choices", "Pets", "Rank the pets you'd pick", [
    ["🐶", "Dog"], ["🐱", "Cat"], ["🐦", "Bird"], ["🐠", "Fish"], ["🦎", "Reptile"],
  ]),
  cat("movie_genres", "Movie Genres", "Rank your favorite genres", [
    ["😂", "Comedy"], ["💥", "Action"], ["💘", "Romance"], ["👻", "Horror"], ["🎥", "Documentary"],
  ]),
  cat("ways_to_relax", "Ways to Relax", "Rank how you unwind", [
    ["🛁", "A long bath"], ["😴", "A nap"], ["📖", "Reading"], ["🌳", "A nature walk"], ["📺", "Streaming"],
  ]),
  cat("bucket_list", "Bucket List", "Rank your bucket-list dreams", [
    ["🌌", "See the northern lights"], ["🪂", "Go skydiving"], ["🗼", "Visit Japan"], ["🎸", "Learn an instrument"], ["✍️", "Write a book"],
  ]),
  cat("guilty_pleasures", "Guilty Pleasures", "Rank your guilty pleasures", [
    ["📺", "Reality TV"], ["🍟", "Fast food"], ["🛍️", "Online shopping"], ["🛌", "Sleeping in"], ["🍫", "Junk-food snacks"],
  ]),
  cat("holiday_traditions", "Holiday Traditions", "Rank your favorite traditions", [
    ["🍽️", "Big family dinner"], ["🎁", "Gift giving"], ["🎄", "Decorating"], ["✈️", "Traveling"], ["🏠", "Staying cozy at home"],
  ]),
  cat("dream_date", "Dream Date", "Rank these once-in-a-while dates", [
    ["🎈", "Hot-air balloon ride"], ["🧺", "Beach picnic"], ["🎤", "A concert"], ["🍷", "Fancy restaurant"], ["🌟", "Stargazing"],
  ]),
  cat("chores", "Chores", "Rank chores from most to least tolerable", [
    ["🍽️", "Dishes"], ["🧺", "Laundry"], ["🧹", "Vacuuming"], ["🍳", "Cooking"], ["🌱", "Yard work"],
  ]),
  cat("travel_styles", "Travel Styles", "Rank how you like to travel", [
    ["💎", "Luxury"], ["🎒", "Backpacking"], ["🏨", "All-inclusive"], ["🚗", "Road trip"], ["🎲", "Totally spontaneous"],
  ]),
  cat("getaways", "Weekend Getaways", "Rank your ideal getaways", [
    ["🍇", "Wine country"], ["🌆", "A big city"], ["🏞️", "A national park"], ["🏖️", "A beach town"], ["🛖", "A cabin retreat"],
  ]),
  cat("show_love", "Ways to Show Love", "Rank how you show you care", [
    ["👩‍🍳", "Cook a meal"], ["🎁", "Give a gift"], ["🎉", "Plan a surprise"], ["📝", "Write a note"], ["👂", "Just listen"],
  ]),
  cat("dream_jobs", "Dream Jobs", "Rank the jobs you'd love", [
    ["✈️", "Travel blogger"], ["👨‍🍳", "Chef"], ["🎨", "Artist"], ["💼", "Entrepreneur"], ["🍎", "Teacher"],
  ]),
  cat("music_genres", "Music Genres", "Rank your go-to music", [
    ["🎧", "Pop"], ["🎸", "Rock"], ["🤠", "Country"], ["🎤", "Hip-hop"], ["🎻", "Classical"],
  ]),
  cat("seasons", "Seasons", "Rank the seasons", [
    ["🌸", "Spring"], ["☀️", "Summer"], ["🍂", "Fall"], ["❄️", "Winter"], ["🌧️", "Rainy days"],
  ]),
  cat("ideal_saturday", "Ideal Saturday", "Rank your perfect Saturday", [
    ["🧗", "Adventure out"], ["🛋️", "Lazy at home"], ["🎉", "Time with friends"], ["🛠️", "Productive projects"], ["💕", "A date day"],
  ]),
  cat("snacks", "Snacks", "Rank your favorite snacks", [
    ["🥔", "Chips"], ["🍫", "Chocolate"], ["🍿", "Popcorn"], ["🍓", "Fruit"], ["🥜", "Nuts"],
  ]),
  cat("unwind", "Unwinding After Work", "Rank how you decompress", [
    ["🏃", "Exercise"], ["📺", "TV time"], ["🗣️", "Talk it out"], ["🤫", "Quiet alone time"], ["🚶", "Get out of the house"],
  ]),
  cat("values", "Things We Value", "Rank what matters most", [
    ["👨‍👩‍👧", "Family"], ["🧭", "Adventure"], ["🛡️", "Security"], ["🌱", "Growth"], ["🎉", "Fun"],
  ]),
  cat("vacation_activities", "Vacation Activities", "Rank your favorite trip activities", [
    ["🏖️", "Relaxing on the beach"], ["🏛️", "Exploring museums"], ["🍜", "Trying local food"], ["🥾", "Outdoor adventures"], ["🛍️", "Shopping"],
  ]),
  cat("cozy_night", "Cozy Night In", "Rank your cozy-night favorites", [
    ["🎲", "Board games"], ["🎬", "A movie"], ["🍲", "A home-cooked meal"], ["📚", "Reading together"], ["💬", "Deep conversation"],
  ]),
  cat("amusement_park", "Amusement Park", "Rank the theme-park must-dos", [
    ["🎢", "Roller coasters"], ["🎯", "Games"], ["🍢", "Food stalls"], ["🎭", "Shows"], ["👀", "People watching"],
  ]),
  cat("growth_goals", "Growth Goals", "Rank what you want to work on", [
    ["💪", "Get fit"], ["🧠", "Learn a skill"], ["🌍", "Travel more"], ["💰", "Save money"], ["🧘", "Be more present"],
  ]),
];

// ── Lookup + validation helpers (data-driven; no game logic here) ─────────────
export function rankItCategoryById(id: string): RankItCategory | undefined {
  return RANK_IT_CATEGORIES.find(c => c.id === id);
}

export function rankItItemLabel(categoryId: string, itemId: string): string {
  return rankItCategoryById(categoryId)?.items.find(i => i.id === itemId)?.label ?? "";
}

// Pick `count` distinct random categories for a session (Fisher–Yates).
export function pickRankItCategoryIds(count: number): string[] {
  const ids = RANK_IT_CATEGORIES.map(c => c.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids.slice(0, Math.min(count, ids.length));
}

// True when `orderedIds` is a valid full permutation of the category's items.
export function isValidRankItOrder(categoryId: string, orderedIds: string[]): boolean {
  const c = rankItCategoryById(categoryId);
  if (!c || orderedIds.length !== c.items.length) return false;
  const want = new Set(c.items.map(i => i.id));
  const seen = new Set(orderedIds);
  if (seen.size !== orderedIds.length) return false; // no dupes
  return orderedIds.every(id => want.has(id));
}
