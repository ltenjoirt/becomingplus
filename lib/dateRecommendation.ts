// ── Date Night — deterministic personalized recommendation engine ────────────
// Turns a couple's shared Date Preferences (favorite restaurants + activities +
// budget/time/energy/style/kids) into warm, handcrafted-feeling date ideas.
//
// Guarantees:
//   • DETERMINISTIC — the same (preferences, day, index) always yields the same
//     idea, so BOTH partners see the identical daily recommendation with no
//     server round-trip. Seeding is a pure FNV-1a hash (no Math.random / Date).
//   • REALISTIC — every idea is assembled from the curated everyday activity
//     pool in constants/dateActivities.ts plus the couple's own saved spots. It
//     is structurally incapable of suggesting skydiving, helicopter rides,
//     luxury trips, or anything requiring weeks of planning.
//   • ROTATING — day-to-day jitter reshuffles near-equal ideas, and recently
//     completed ideas are skipped, so it stays fresh instead of repeating.
//   • PERSONAL — ideas prefer the couple's actual restaurants/activities and
//     honor their budget, time, energy, indoor/outdoor, kids and season, and
//     each carries a plain-language "why we picked this".
// ─────────────────────────────────────────────────────────────────────────────

import {
  DatePreferences, FavoriteRestaurant, EnergyPref,
  ACTIVITY_BY_ID, labelForActivity, hashString,
} from "../constants/dateActivities";

export type Season = "spring" | "summer" | "fall" | "winter";

export type DateRecommendation = {
  id:          string;           // stable id (dedup + "avoid recent")
  title:       string;
  description: string;
  cost:        string;           // "Free" | "$" | "$$" | "$$$"
  time:        string;           // "15 min" | "30 min" | "1 hour" | "2+ hours"
  why:         string;           // "Because you both enjoy coffee and bookstores."
  setting:     "home" | "out";
  activityIds: string[];         // which saved activities it drew from
  restaurantId?: string;
};

export type RecommendationInput = {
  prefs:     DatePreferences;
  epochDay:  number;             // Math.floor(localMidnightMs / 86,400,000)
  faith?:    boolean;
  season?:   Season;
  avoidIds?: string[];           // recently completed recommendation ids
};

// ── Small pure helpers ───────────────────────────────────────────────────────

type TimeKey = "15min" | "30min" | "1hr" | "2plus";
const TIME_LABEL: Record<TimeKey, string> = {
  "15min": "15 min", "30min": "30 min", "1hr": "1 hour", "2plus": "2+ hours",
};

type CostKey = "free" | "$" | "$$" | "$$$";
const COST_LABEL: Record<CostKey, string> = {
  free: "Free", "$": "$", "$$": "$$", "$$$": "$$$",
};
const COST_RANK: Record<CostKey, number> = { free: 0, "$": 1, "$$": 2, "$$$": 3 };
const BUDGET_CAP: Record<NonNullable<DatePreferences["budget"]>, number> = {
  free: 0, under20: 1, under50: 2, "50plus": 3,
};

function joinLabels(ids: string[]): string {
  const labels = ids.map(labelForActivity);
  if (labels.length === 0) return "";
  if (labels.length === 1) return labels[0].toLowerCase();
  if (labels.length === 2) return `${labels[0].toLowerCase()} and ${labels[1].toLowerCase()}`;
  return `${labels.slice(0, -1).map(l => l.toLowerCase()).join(", ")}, and ${labels[labels.length - 1].toLowerCase()}`;
}

// Deterministic 0..(n-1) index from a string seed.
function seededIndex(seed: string, n: number): number {
  if (n <= 0) return 0;
  return Math.abs(hashString(seed)) % n;
}

export function todayEpochDay(nowMs = Date.now()): number {
  // Local-midnight based so "today" flips at the user's midnight; both partners
  // in the same timezone share the value (matches the app's daily conventions).
  const d = new Date(nowMs);
  const localMidnight = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.floor(localMidnight / 86400000);
}

export function currentSeason(nowMs = Date.now()): Season {
  const m = new Date(nowMs).getMonth(); // 0=Jan
  if (m <= 1 || m === 11) return "winter";
  if (m <= 4) return "spring";
  if (m <= 7) return "summer";
  return "fall";
}

// ── Templates ────────────────────────────────────────────────────────────────

type BuildCtx = {
  prefs:      DatePreferences;
  restaurant?: FavoriteRestaurant;
  faith:      boolean;
};

type Template = {
  id:            string;
  need?:         string[];        // ALL these activity ids must be saved
  needRestaurant?: boolean;
  faithBoost?:   boolean;         // extra weight for faith couples
  setting:       "home" | "out";
  energy:        EnergyPref;
  cost:          CostKey;
  time:          TimeKey;
  kidFriendly?:  boolean;
  seasons?:      Season[];
  build: (ctx: BuildCtx) => { title: string; description: string; why?: string };
};

// Curated combos — the "wow, that's us" ideas. More `need` entries = more
// specific = higher base score, so a couple that saved both activities gets the
// tailored combo before any single-activity idea.
const COMBO_TEMPLATES: Template[] = [
  {
    id: "combo_minigolf_icecream", need: ["mini_golf", "ice_cream"],
    setting: "out", energy: "moderate", cost: "$$", time: "1hr", kidFriendly: true,
    build: () => ({
      title: "Mini Golf, Then a Sweet Finish",
      description: "Play a quick round of mini golf, then settle the score over ice cream. Loser buys the cone.",
    }),
  },
  {
    id: "combo_minigolf_dessert", need: ["mini_golf", "dessert"],
    setting: "out", energy: "moderate", cost: "$$", time: "1hr", kidFriendly: true,
    build: () => ({
      title: "Mini Golf & Dessert",
      description: "A relaxed round of mini golf, then split something sweet and replay the best shots.",
    }),
  },
  {
    id: "combo_biblestudy_coffee", need: ["bible_study", "coffee"], faithBoost: true,
    setting: "out", energy: "relaxing", cost: "$", time: "30min",
    build: () => ({
      title: "Coffee Shop Devotional",
      description: "Grab your usual coffee order and work through one short passage together at a quiet table. Faith and caffeine, no rush.",
      why: "Because you both enjoy coffee and time in the Word.",
    }),
  },
  {
    id: "combo_hiking_photography", need: ["hiking", "photography"],
    setting: "out", energy: "adventurous", cost: "free", time: "2plus",
    build: () => ({
      title: "Trail + Photo Challenge",
      description: "Pick an easy local trail and give each other a theme to photograph along the way. Compare your shots at the top.",
    }),
  },
  {
    id: "combo_movies_dessert", need: ["movies", "dessert"],
    setting: "home", energy: "relaxing", cost: "$$", time: "2plus", kidFriendly: true,
    build: () => ({
      title: "Movie Night, Dessert First",
      description: "Start with a shared dessert, then queue up a movie one of you has been wanting to see. Phones in the other room.",
    }),
  },
  {
    id: "combo_boardgames_coffee", need: ["board_games", "coffee"],
    setting: "home", energy: "relaxing", cost: "$", time: "1hr", kidFriendly: true,
    build: () => ({
      title: "Cozy Game Café at Home",
      description: "Brew a good coffee, pull out the game that always makes you both laugh, and play best of three.",
    }),
  },
  {
    id: "combo_walking_coffee", need: ["walking", "coffee"],
    setting: "out", energy: "relaxing", cost: "$", time: "30min",
    build: () => ({
      title: "Coffee Walk",
      description: "Grab your usual coffee order and take a slow walk somewhere green. No phones—just conversation.",
    }),
  },
  {
    id: "combo_picnic_parks", need: ["picnic", "parks"],
    setting: "out", energy: "relaxing", cost: "$", time: "1hr", kidFriendly: true, seasons: ["spring", "summer"],
    build: () => ({
      title: "Park Picnic",
      description: "Pack a simple picnic and claim a spot at your favorite park. Bring one question neither of you has asked before.",
    }),
  },
  {
    id: "combo_stargazing_drive", need: ["stargazing", "scenic_drives"],
    setting: "out", energy: "relaxing", cost: "free", time: "1hr", seasons: ["summer", "fall"],
    build: () => ({
      title: "Drive to the Dark",
      description: "Take a short drive somewhere the sky opens up, park, and just watch the stars for a while.",
    }),
  },
  {
    id: "combo_baking_boardgames", need: ["baking", "board_games"],
    setting: "home", energy: "relaxing", cost: "$", time: "1hr", kidFriendly: true,
    build: () => ({
      title: "Bake & Play",
      description: "Bake something easy together, then play a round of your favorite game while it cools.",
    }),
  },
  {
    id: "combo_farmersmarket_breakfast", need: ["farmers_market", "breakfast"],
    setting: "out", energy: "relaxing", cost: "$", time: "1hr", kidFriendly: true, seasons: ["spring", "summer", "fall"],
    build: () => ({
      title: "Market Morning",
      description: "Wander the farmers market, pick one thing you've never tried, and turn it into breakfast together.",
    }),
  },
  {
    id: "combo_bowling_dessert", need: ["bowling", "dessert"],
    setting: "out", energy: "moderate", cost: "$$", time: "1hr", kidFriendly: true,
    build: () => ({
      title: "Bowling & a Treat",
      description: "Bowl a quick game or two, then grab dessert on the way home and crown tonight's champion.",
    }),
  },
];

// Restaurant-anchored ideas — used when the couple has saved favorites.
const RESTAURANT_TEMPLATES: Template[] = [
  {
    id: "rest_favorite", needRestaurant: true,
    setting: "out", energy: "relaxing", cost: "$$", time: "2plus",
    build: ({ restaurant }) => ({
      title: `Your Table at ${restaurant?.name ?? "Your Favorite Spot"}`,
      description: `You both love ${restaurant?.name ?? "your favorite spot"}. Skip cooking tonight and enjoy${restaurant?.meal ? ` the ${restaurant.meal}` : " your go-to meal"} together. Afterwards, take a 15-minute walk and share one thing you're each thankful for.`,
      why: `Because ${restaurant?.name ?? "it"} is one of your favorites.`,
    }),
  },
  {
    id: "rest_takeout_home", needRestaurant: true,
    setting: "home", energy: "relaxing", cost: "$$", time: "1hr",
    build: ({ restaurant }) => ({
      title: "Takeout, Candle, Five Questions",
      description: `Order your favorite from ${restaurant?.name ?? "your go-to spot"}, light a candle at home, and ask each other five questions you've never asked before.`,
      why: `Because ${restaurant?.name ?? "your favorite takeout"} always hits, and staying in is easy.`,
    }),
  },
];

// Bespoke single-activity ideas for the most-loved activities. Anything selected
// but not listed here falls back to a gentle synthesized idea (see synthSingle).
const SINGLE_IDEAS: Record<string, { title: string; description: string; setting: "home" | "out"; energy: EnergyPref; cost: CostKey; time: TimeKey; kidFriendly?: boolean }> = {
  coffee:         { title: "Slow Coffee Together", description: "Grab your usual coffee order and take a slow walk through a nearby park. No phones—just conversation.", setting: "out", energy: "relaxing", cost: "$", time: "30min" },
  bookstores:     { title: "Bookstore Secret Picks", description: "Head to your favorite bookstore and secretly pick one book that reminds you of your partner. Exchange them over coffee.", setting: "out", energy: "relaxing", cost: "free", time: "1hr" },
  cooking:        { title: "One New Ingredient", description: "Choose one ingredient you've never cooked with before and make dinner together tonight.", setting: "home", energy: "relaxing", cost: "$", time: "1hr", kidFriendly: true },
  ice_cream:      { title: "Ice Cream Run", description: "Take a spontaneous ice cream run and try each other's flavor. Take the long way home.", setting: "out", energy: "relaxing", cost: "$", time: "30min", kidFriendly: true },
  walking:        { title: "Evening Walk", description: "Head out for an evening walk around the neighborhood and talk about the best part of each other's day.", setting: "out", energy: "relaxing", cost: "free", time: "30min", kidFriendly: true },
  board_games:    { title: "Board Game Night", description: "Pick the game that always gets competitive and play best of three. Winner picks dessert.", setting: "home", energy: "relaxing", cost: "free", time: "1hr", kidFriendly: true },
  stargazing:     { title: "Backyard Stars", description: "Lay a blanket in the backyard, look up, and see who can spot the first shooting star.", setting: "home", energy: "relaxing", cost: "free", time: "30min" },
  bowling:        { title: "A Couple Games of Bowling", description: "Bowl a game or two, keep it playful, and give tonight's loser bragging-rights homework.", setting: "out", energy: "moderate", cost: "$$", time: "1hr", kidFriendly: true },
  hiking:         { title: "Easy Trail Together", description: "Pick an easy local trail and hike it slowly. Bring water and one big question to talk through.", setting: "out", energy: "adventurous", cost: "free", time: "2plus" },
  movies:         { title: "Movie Night In", description: "Build a blanket fort or just dim the lights and watch an old favorite you both love.", setting: "home", energy: "relaxing", cost: "$", time: "2plus", kidFriendly: true },
  farmers_market: { title: "Farmers Market Wander", description: "Stroll the farmers market with no shopping list and let yourselves try something new.", setting: "out", energy: "relaxing", cost: "$", time: "1hr", kidFriendly: true },
  sunset:         { title: "Catch the Sunset", description: "Find a spot with a clear west view and watch the sunset together. Stay for the colors after.", setting: "out", energy: "relaxing", cost: "free", time: "30min" },
  baking:         { title: "Bake Something Sweet", description: "Bake cookies together and eat the first warm one straight off the tray.", setting: "home", energy: "relaxing", cost: "$", time: "1hr", kidFriendly: true },
  devotional:     { title: "Read a Devotional Together", description: "Read one short devotional out loud and pray over one thing you're each carrying this week.", setting: "home", energy: "relaxing", cost: "free", time: "15min" },
  bike_ride:      { title: "Sunset Bike Ride", description: "Take an easy bike ride around the neighborhood or a local path as the day cools off.", setting: "out", energy: "adventurous", cost: "free", time: "1hr" },
  museums:        { title: "Slow Museum Visit", description: "Wander a local museum and take turns picking the one piece you'd take home.", setting: "out", energy: "relaxing", cost: "$", time: "2plus" },
  new_restaurants:{ title: "Try Somewhere New", description: "Pick a restaurant neither of you has tried and order something you can't pronounce.", setting: "out", energy: "moderate", cost: "$$", time: "2plus" },
  arcade:         { title: "Arcade Face-Off", description: "Hit the arcade with a set budget of tokens and go head-to-head. Winner's choice for the ride home.", setting: "out", energy: "moderate", cost: "$$", time: "1hr", kidFriendly: true },
  serving:        { title: "Serve Together", description: "Spend an hour serving somewhere local together—it's the kind of thing you'll still talk about later.", setting: "out", energy: "moderate", cost: "free", time: "2plus" },
};

// Generic fallbacks — always available so even an empty profile gets warm,
// realistic ideas. Low base score, so personalized ideas always win first.
const GENERIC_TEMPLATES: Template[] = [
  { id: "gen_dessert_patio", setting: "home", energy: "relaxing", cost: "$", time: "30min", kidFriendly: true,
    build: () => ({ title: "Dessert on the Patio", description: "Make a simple dessert and eat it outside together. Leave the phones inside." }) },
  { id: "gen_20questions", setting: "home", energy: "relaxing", cost: "free", time: "30min",
    build: () => ({ title: "20 Questions", description: "Take turns asking each other twenty questions you've never asked before—start easy, end deep." }) },
  { id: "gen_pizza_night", setting: "home", energy: "relaxing", cost: "$", time: "1hr", kidFriendly: true,
    build: () => ({ title: "Homemade Pizza Night", description: "Make homemade pizza together—one topping each, and no vetoes." }) },
  { id: "gen_milkshakes", setting: "home", energy: "relaxing", cost: "$", time: "30min", kidFriendly: true,
    build: () => ({ title: "Milkshakes & Memories", description: "Make milkshakes and take turns sharing a favorite memory from your first year together." }) },
  { id: "gen_appreciation", setting: "home", energy: "relaxing", cost: "free", time: "15min",
    build: () => ({ title: "Appreciation Notes", description: "Write each other three quick notes of appreciation and read them out loud before bed." }) },
  { id: "gen_target_walk", setting: "out", energy: "relaxing", cost: "free", time: "30min", kidFriendly: true,
    build: () => ({ title: "Walk Around Target", description: "Walk around Target with no list and nothing to buy—just wander and laugh at the impulse aisle." }) },
  { id: "gen_blanket_movie", setting: "home", energy: "relaxing", cost: "free", time: "2plus", kidFriendly: true,
    build: () => ({ title: "Blanket Fort Movie", description: "Build a blanket fort and watch an old favorite movie from the comfort of the floor." }) },
];

const ALL_TEMPLATES: Template[] = [...COMBO_TEMPLATES, ...RESTAURANT_TEMPLATES, ...GENERIC_TEMPLATES];

// ── Candidate generation + scoring ───────────────────────────────────────────

type Candidate = { rec: DateRecommendation; score: number };

function synthSingle(id: string): Template | null {
  const a = ACTIVITY_BY_ID[id];
  if (!a) return null;
  const bespoke = SINGLE_IDEAS[id];
  if (bespoke) {
    return {
      id: `single_${id}`, need: [id], setting: bespoke.setting, energy: bespoke.energy,
      cost: bespoke.cost, time: bespoke.time, kidFriendly: bespoke.kidFriendly,
      faithBoost: a.faith,
      build: () => ({ title: bespoke.title, description: bespoke.description }),
    };
  }
  // Gentle synthesized idea for any activity without a bespoke write-up.
  const setting: "home" | "out" = a.setting === "either" ? "home" : a.setting;
  return {
    id: `single_${id}`, need: [id], setting, energy: a.energy,
    cost: a.cost, time: "1hr", faithBoost: a.faith,
    build: () => ({
      title: `${a.label} Together`,
      description: `Make time for ${a.label.toLowerCase()} together this week—keep it simple and unhurried, and let the conversation lead.`,
    }),
  };
}

function costWithin(cost: CostKey, prefs: DatePreferences): boolean {
  if (!prefs.budget) return true;
  return COST_RANK[cost] <= BUDGET_CAP[prefs.budget];
}

function scoreTemplate(t: Template, input: RecommendationInput, restaurant?: FavoriteRestaurant): number {
  const { prefs, faith, season } = input;
  const specificity = (t.need?.length ?? 0) * 10 + (t.needRestaurant ? 12 : 0);
  let score = specificity;

  // Budget: honor the ceiling (soft — never empties the pool).
  if (prefs.budget) score += costWithin(t.cost, prefs) ? 4 : -6;
  // Indoor vs outdoor / style.
  if (prefs.style === "home" && t.setting === "home") score += 5;
  if (prefs.style === "out"  && t.setting === "out")  score += 5;
  // Energy: relaxing vs adventurous.
  if (prefs.energy && prefs.energy === t.energy) score += 4;
  // Preferred date length.
  if (prefs.dateLength && prefs.dateLength === t.time) score += 3;
  // Kids.
  if (prefs.kids === "with" && t.kidFriendly) score += 3;
  if (prefs.kids === "without" && !t.kidFriendly) score += 2;
  // Faith couples lean into faith-friendly ideas.
  if (faith && t.faithBoost) score += 5;
  // Seasonality.
  if (season && t.seasons?.includes(season)) score += 6;
  // Day-varying jitter so near-equal ideas rotate day to day (0..3, small
  // enough that it never overrides specificity/preference tiers).
  score += Math.abs(hashString(`${t.id}:${input.epochDay}`)) % 4;

  return score;
}

function templateSatisfied(t: Template, saved: Set<string>, hasRestaurant: boolean): boolean {
  if (t.needRestaurant && !hasRestaurant) return false;
  if (t.need && !t.need.every(id => saved.has(id))) return false;
  return true;
}

function buildCandidate(t: Template, input: RecommendationInput): Candidate | null {
  const prefs = input.prefs;
  const faith = !!input.faith;
  let restaurant: FavoriteRestaurant | undefined;
  if (t.needRestaurant) {
    const list = prefs.restaurants ?? [];
    if (list.length === 0) return null;
    // Deterministic rotating restaurant pick.
    restaurant = list[seededIndex(`${t.id}:${input.epochDay}`, list.length)];
  }
  const built = t.build({ prefs, restaurant, faith });
  const why = built.why
    ?? (t.need && t.need.length > 0
        ? `Because you both enjoy ${joinLabels(t.need)}.`
        : "A simple, easy idea to reconnect tonight.");
  const rec: DateRecommendation = {
    id: t.needRestaurant && restaurant ? `${t.id}_${restaurant.id}` : t.id,
    title: built.title,
    description: built.description,
    cost: COST_LABEL[t.cost],
    time: TIME_LABEL[t.time],
    why,
    setting: t.setting,
    activityIds: t.need ?? [],
    restaurantId: restaurant?.id,
  };
  return { rec, score: scoreTemplate(t, input, restaurant) };
}

// Full ranked list of ideas for a couple, best first, recently-completed
// filtered out. Deterministic for a given (prefs, epochDay).
export function generateRecommendationList(input: RecommendationInput): DateRecommendation[] {
  const saved = new Set(input.prefs.activities ?? []);
  const hasRestaurant = (input.prefs.restaurants?.length ?? 0) > 0;

  const templates: Template[] = [...ALL_TEMPLATES];
  // Add a single-activity template for every saved activity.
  for (const id of saved) {
    const s = synthSingle(id);
    if (s) templates.push(s);
  }

  const candidates: Candidate[] = [];
  const seenIds = new Set<string>();
  for (const t of templates) {
    if (!templateSatisfied(t, saved, hasRestaurant)) continue;
    const c = buildCandidate(t, input);
    if (!c || seenIds.has(c.rec.id)) continue;
    seenIds.add(c.rec.id);
    candidates.push(c);
  }

  const avoid = new Set(input.avoidIds ?? []);
  candidates.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    // Deterministic, day-varying tie-break.
    return seededIndex(`${a.rec.id}:${input.epochDay}`, 997) - seededIndex(`${b.rec.id}:${input.epochDay}`, 997);
  });

  const ordered = candidates.map(c => c.rec);
  // Push recently-completed ideas to the back rather than dropping them, so the
  // list never empties even if everything was recently done.
  const fresh = ordered.filter(r => !avoid.has(r.id));
  const stale = ordered.filter(r => avoid.has(r.id));
  return [...fresh, ...stale];
}

// The one canonical daily idea (index 0) — identical for both partners.
export function getDailyRecommendation(input: RecommendationInput): DateRecommendation | null {
  return generateRecommendationList(input)[0] ?? null;
}
