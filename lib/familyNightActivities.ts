// Family Night's activity content library — both the quick-glance deck of
// cards swiped through in app/family-night.tsx AND the rich detail view
// (components/FamilyActivityDetailSheet.tsx) opened by tapping one. Static/
// local (no AI, no network) so the deck is instant and offline-safe; the
// library is designed to grow to hundreds of entries without any code
// changes elsewhere (every screen reads through FAMILY_ACTIVITIES +
// filterActivities()).

export type FamilyNightAge      = "toddlers" | "young_kids" | "teens" | "all_ages";
export type FamilyNightSeason   = "spring" | "summer" | "fall" | "winter" | "any";
export type FamilyNightDuration = "30min" | "1hr" | "half_day";
export type FamilyNightCost     = "free" | "under25" | "under50";

const COST_ORDER: FamilyNightCost[] = ["free", "under25", "under50"];

// Activity-specific AI enhancement — only activities that define one show the
// "✨ Generate ___" button in the detail sheet (a nonsensical AI feature on
// every one of 24 unrelated activities would be worse than none at all).
export type FamilyActivityAiFeature = {
  label: string;       // "Generate Movie Suggestions"
  kind:  "movie_suggestions";
};

export type FamilyActivity = {
  id:             string;
  emoji:          string;              // title-row + CTA emoji, e.g. "🎬"
  title:          string;
  description:    string;              // short, exciting — used on both the swipe card and detail sheet
  icon:           string;              // Ionicons name — the hero's focal glyph (no real photo pipeline in this app)
  gradient:       [string, string];
  durationLabel:  string;              // display, e.g. "2-3 hours"
  durationBucket: FamilyNightDuration; // filter bucket
  costLabel:      string;              // display, e.g. "Free" | "$" | "$$"
  costTier:       FamilyNightCost;     // filter bucket
  indoor:         boolean;
  ages:           FamilyNightAge[];
  weekend:        boolean;
  season:         FamilyNightSeason;
  whatYouNeed:          string[];
  makeItSpecial:        string[];
  conversationStarters: string[];
  aiFeature?:           FamilyActivityAiFeature;
};

export const FAMILY_ACTIVITIES: FamilyActivity[] = [
  { id: "movie_night", emoji: "🎬", title: "Family Movie Night",
    description: "Turn your living room into a cozy theater with popcorn, blankets, and everyone's favorite movie.",
    icon: "film-outline", gradient: ["#4C1D95", "#F97316"], durationLabel: "2-3 hours", durationBucket: "half_day",
    costLabel: "Free", costTier: "free", indoor: true, ages: ["all_ages"], weekend: false, season: "any",
    whatYouNeed: ["Popcorn", "Drinks", "Blankets", "A movie"],
    makeItSpecial: [
      "Everyone picks a favorite snack.",
      "Vote on the movie.",
      "Build a blanket fort.",
      "Wear pajamas.",
      "Turn off all phones.",
      "Let the kids hand out movie tickets.",
    ],
    conversationStarters: ["Favorite part?", "Who was the funniest character?", "What would you change about the ending?"],
    aiFeature: { label: "Generate Movie Suggestions", kind: "movie_suggestions" } },

  { id: "backyard_campout", emoji: "⛺️", title: "Backyard Campout",
    description: "Pitch a tent under the stars for a night of flashlight games and stories in your own backyard.",
    icon: "trail-sign-outline", gradient: ["#0F766E", "#1E3A8A"], durationLabel: "Evening into overnight", durationBucket: "half_day",
    costLabel: "$", costTier: "under25", indoor: false, ages: ["young_kids", "teens", "all_ages"], weekend: true, season: "summer",
    whatYouNeed: ["Tent", "Sleeping bags", "Flashlights", "Snacks"],
    makeItSpecial: ["Tell flashlight ghost stories.", "Look for constellations.", "Pack a surprise midnight snack.", "No screens after dark."],
    conversationStarters: ["Scariest story you know?", "What sound was that?!", "What's your favorite thing about camping?"] },

  { id: "pizza_board_games", emoji: "🎲", title: "Pizza & Board Games",
    description: "Order in your favorite pie and settle in for a night of friendly competition and laughs.",
    icon: "game-controller-outline", gradient: ["#F97316", "#F59E0B"], durationLabel: "2-3 hours", durationBucket: "half_day",
    costLabel: "$", costTier: "under25", indoor: true, ages: ["all_ages"], weekend: false, season: "any",
    whatYouNeed: ["Pizza", "Drinks", "A board game", "A scoreboard"],
    makeItSpecial: ["Winner picks next week's game.", "Everyone builds their own pizza.", "Loser does the dishes.", "Play best of three."],
    conversationStarters: ["Best game strategy tonight?", "What game should we get next?", "Who's the family champion?"] },

  { id: "ice_cream_run", emoji: "🍦", title: "Ice Cream Run",
    description: "A spontaneous scoop run where everyone picks their favorite flavor and toppings.",
    icon: "ice-cream-outline", gradient: ["#EC4899", "#F472B6"], durationLabel: "30-45 min", durationBucket: "30min",
    costLabel: "$", costTier: "under25", indoor: false, ages: ["toddlers", "young_kids", "teens", "all_ages"], weekend: false, season: "summer",
    whatYouNeed: ["A few dollars", "Napkins"],
    makeItSpecial: ["Try a flavor you've never had.", "Rate each other's scoops.", "Walk somewhere new to eat them."],
    conversationStarters: ["Best flavor combo?", "Weirdest flavor you'd try?", "Ice cream or cake?"] },

  { id: "visit_zoo", emoji: "🦁", title: "Visit the Zoo",
    description: "Spend the day wandering habitats and meeting animals from every corner of the world.",
    icon: "paw-outline", gradient: ["#22C55E", "#0EA5E9"], durationLabel: "Half day", durationBucket: "half_day",
    costLabel: "$$", costTier: "under50", indoor: false, ages: ["toddlers", "young_kids", "all_ages"], weekend: true, season: "any",
    whatYouNeed: ["Tickets", "Water bottles", "Comfortable shoes", "Camera"],
    makeItSpecial: ["Everyone picks one animal to research first.", "Take a family photo with your favorite exhibit.", "Play zoo scavenger bingo."],
    conversationStarters: ["Favorite animal today?", "Which animal would you be?", "What did you learn?"] },

  { id: "bowling", emoji: "🎳", title: "Bowling",
    description: "Rent some shoes and see who takes home bragging rights for the week.",
    icon: "trophy-outline", gradient: ["#3B82F6", "#06B6D4"], durationLabel: "1-2 hours", durationBucket: "1hr",
    costLabel: "$$", costTier: "under50", indoor: true, ages: ["young_kids", "teens", "all_ages"], weekend: true, season: "any",
    whatYouNeed: ["Bowling shoes (rented)", "Socks"],
    makeItSpecial: ["Bumpers on for the little ones.", "Silly walk-up dance for every strike.", "Loser buys the snacks."],
    conversationStarters: ["Best throw of the night?", "Gutter ball stories?", "Who's the reigning champ?"] },

  { id: "family_walk", emoji: "🚶", title: "Family Walk",
    description: "A slow lap around the neighborhood, just to talk, stretch your legs, and enjoy the evening air.",
    icon: "walk-outline", gradient: ["#22C55E", "#16A34A"], durationLabel: "30-45 min", durationBucket: "30min",
    costLabel: "Free", costTier: "free", indoor: false, ages: ["toddlers", "young_kids", "teens", "all_ages"], weekend: false, season: "any",
    whatYouNeed: ["Comfortable shoes", "Water"],
    makeItSpecial: ["Take a new route.", "Count something together (dogs, red doors).", "No phones — just talk."],
    conversationStarters: ["Best part of your day?", "What are you looking forward to?", "Anything on your mind?"] },

  { id: "scavenger_hunt", emoji: "🔍", title: "Scavenger Hunt",
    description: "Hide clues around the house or yard and race as a team to crack them all.",
    icon: "search-outline", gradient: ["#8B5CF6", "#6366F1"], durationLabel: "About 1 hour", durationBucket: "1hr",
    costLabel: "Free", costTier: "free", indoor: false, ages: ["young_kids", "teens", "all_ages"], weekend: false, season: "any",
    whatYouNeed: ["Paper for clues", "Pen", "A small prize"],
    makeItSpecial: ["Split into teams.", "Add a silly forfeit for last place.", "Hide a surprise prize at the final clue."],
    conversationStarters: ["Trickiest clue?", "Who found the most?", "Where should the next hunt happen?"] },

  { id: "bake_cookies", emoji: "🍪", title: "Bake Cookies Together",
    description: "Get flour everywhere and a warm batch of cookies out of it — the mess is half the fun.",
    icon: "fast-food-outline", gradient: ["#F59E0B", "#EAB308"], durationLabel: "1-2 hours", durationBucket: "1hr",
    costLabel: "$", costTier: "under25", indoor: true, ages: ["young_kids", "teens", "all_ages"], weekend: false, season: "any",
    whatYouNeed: ["Cookie dough or ingredients", "Baking sheet", "Oven mitts", "Decorations"],
    makeItSpecial: ["Everyone decorates their own batch.", "Save a few to share with a neighbor.", "Rate them like a baking show."],
    conversationStarters: ["Best cookie ever made?", "What should we bake next?", "Judge's favorite from tonight?"] },

  { id: "blanket_fort", emoji: "🏰", title: "Build a Blanket Fort",
    description: "Couch cushions, blankets, and flashlights — build the ultimate family hideout.",
    icon: "cube-outline", gradient: ["#EC4899", "#8B5CF6"], durationLabel: "About 1 hour", durationBucket: "1hr",
    costLabel: "Free", costTier: "free", indoor: true, ages: ["toddlers", "young_kids", "all_ages"], weekend: false, season: "any",
    whatYouNeed: ["Blankets", "Pillows", "Flashlights", "Chairs to prop it up"],
    makeItSpecial: ["Give the fort a name.", "String up fairy lights inside.", "Read stories inside with flashlights."],
    conversationStarters: ["What should we name the fort?", "Best fort you've ever built?", "What's the fort rule book?"] },

  { id: "water_balloon_fight", emoji: "💦", title: "Water Balloon Fight",
    description: "Fill up a bucket of balloons and let the backyard chaos begin.",
    icon: "water-outline", gradient: ["#06B6D4", "#3B82F6"], durationLabel: "30-45 min", durationBucket: "30min",
    costLabel: "Free", costTier: "free", indoor: false, ages: ["young_kids", "teens", "all_ages"], weekend: false, season: "summer",
    whatYouNeed: ["Water balloons", "Towels", "A change of clothes"],
    makeItSpecial: ["Split into teams.", "Set a safe zone.", "Loser gets the first towel."],
    conversationStarters: ["Best hit of the day?", "Who got soaked the most?", "Rematch next weekend?"] },

  { id: "visit_park", emoji: "🌳", title: "Visit the Park",
    description: "Swings, slides, and fresh air — a classic afternoon for a reason.",
    icon: "leaf-outline", gradient: ["#16A34A", "#22C55E"], durationLabel: "1-2 hours", durationBucket: "1hr",
    costLabel: "Free", costTier: "free", indoor: false, ages: ["toddlers", "young_kids", "all_ages"], weekend: false, season: "any",
    whatYouNeed: ["Water bottles", "Sunscreen", "A ball or frisbee"],
    makeItSpecial: ["Pack a small picnic.", "Try a slide/swing you haven't.", "Bring a ball for a pickup game."],
    conversationStarters: ["Favorite thing at the park?", "Who won the race?", "What should we bring next time?"] },

  { id: "mini_golf", emoji: "⛳️", title: "Mini Golf",
    description: "Windmills, ramps, and friendly trash talk on every single hole.",
    icon: "golf-outline", gradient: ["#22C55E", "#14B8A6"], durationLabel: "1-2 hours", durationBucket: "1hr",
    costLabel: "$", costTier: "under25", indoor: false, ages: ["young_kids", "teens", "all_ages"], weekend: true, season: "any",
    whatYouNeed: ["Tickets", "A scorecard"],
    makeItSpecial: ["Winner picks the next family outing.", "Best trick shot wins a prize.", "Everyone gives their hole a nickname."],
    conversationStarters: ["Best shot of the round?", "Trickiest hole?", "Who's buying the ice cream after?"] },

  { id: "library_adventure", emoji: "📚", title: "Library Adventure",
    description: "Pick out new books and settle in together for story time.",
    icon: "library-outline", gradient: ["#7C3AED", "#A855F7"], durationLabel: "About 1 hour", durationBucket: "1hr",
    costLabel: "Free", costTier: "free", indoor: true, ages: ["toddlers", "young_kids", "all_ages"], weekend: false, season: "any",
    whatYouNeed: ["Library card"],
    makeItSpecial: ["Everyone picks a book for someone else.", "Find a cozy reading nook.", "Check out a book above your usual pick."],
    conversationStarters: ["Best book you found?", "What should we read together next?", "Favorite character today?"] },

  { id: "arts_crafts_night", emoji: "🎨", title: "Arts & Crafts Night",
    description: "Break out the supplies and make something together, mess and all.",
    icon: "color-palette-outline", gradient: ["#F472B6", "#F59E0B"], durationLabel: "1-2 hours", durationBucket: "1hr",
    costLabel: "$", costTier: "under25", indoor: true, ages: ["toddlers", "young_kids", "all_ages"], weekend: false, season: "any",
    whatYouNeed: ["Paper", "Paint or markers", "Glue", "An old shirt or apron"],
    makeItSpecial: ["Make something for someone else in the family.", "Host a mini art show after.", "Sign and date every piece."],
    conversationStarters: ["What did you make?", "What inspired it?", "Where should we hang it?"] },

  { id: "lego_challenge", emoji: "🧱", title: "LEGO Challenge",
    description: "Race the clock to build the tallest tower or the craziest creation.",
    icon: "construct-outline", gradient: ["#EF4444", "#F59E0B"], durationLabel: "1-2 hours", durationBucket: "1hr",
    costLabel: "Free", costTier: "free", indoor: true, ages: ["young_kids", "teens", "all_ages"], weekend: false, season: "any",
    whatYouNeed: ["LEGO bricks", "A timer"],
    makeItSpecial: ["Set a surprise theme.", "5-minute speed build round.", "Vote on the most creative build."],
    conversationStarters: ["What did you build?", "Whose build gets the trophy?", "What should next week's theme be?"] },

  { id: "karaoke_night", emoji: "🎤", title: "Karaoke Night",
    description: "Everyone gets a turn at the mic — no talent required, only enthusiasm.",
    icon: "musical-notes-outline", gradient: ["#8B5CF6", "#EC4899"], durationLabel: "1-2 hours", durationBucket: "1hr",
    costLabel: "Free", costTier: "free", indoor: true, ages: ["teens", "all_ages"], weekend: false, season: "any",
    whatYouNeed: ["A karaoke app or playlist", "A hairbrush microphone"],
    makeItSpecial: ["Everyone picks a song for someone else.", "Score performances like a talent show.", "Duet round."],
    conversationStarters: ["Best performance of the night?", "Song you'd never admit to loving?", "Who should win the mic trophy?"] },

  { id: "campfire_smores", emoji: "🔥", title: "Campfire & S'mores",
    description: "Gather around the fire and toast marshmallows till the stars come out.",
    icon: "flame-outline", gradient: ["#F97316", "#EF4444"], durationLabel: "1-2 hours", durationBucket: "1hr",
    costLabel: "$", costTier: "under25", indoor: false, ages: ["young_kids", "teens", "all_ages"], weekend: true, season: "fall",
    whatYouNeed: ["Marshmallows", "Chocolate", "Graham crackers", "Roasting sticks"],
    makeItSpecial: ["Tell a story around the fire.", "Try a s'mores topping twist.", "No phones — just firelight."],
    conversationStarters: ["Best story tonight?", "Perfectly toasted or burnt marshmallow?", "Favorite campfire memory?"] },

  { id: "museum_visit", emoji: "🖼️", title: "Museum Visit",
    description: "Wander through exhibits and discover something new together.",
    icon: "business-outline", gradient: ["#3B82F6", "#6366F1"], durationLabel: "Half day", durationBucket: "half_day",
    costLabel: "$$", costTier: "under50", indoor: true, ages: ["young_kids", "teens", "all_ages"], weekend: true, season: "any",
    whatYouNeed: ["Tickets", "Comfortable shoes"],
    makeItSpecial: ["Everyone picks their favorite exhibit to share.", "Sketch something that catches your eye.", "Grab a treat at the gift shop."],
    conversationStarters: ["Coolest thing you saw?", "What would you want to learn more about?", "Favorite exhibit?"] },

  { id: "family_bike_ride", emoji: "🚲", title: "Family Bike Ride",
    description: "Roll out together and explore a new trail or route as a family.",
    icon: "bicycle-outline", gradient: ["#06B6D4", "#22C55E"], durationLabel: "1-2 hours", durationBucket: "1hr",
    costLabel: "Free", costTier: "free", indoor: false, ages: ["young_kids", "teens", "all_ages"], weekend: true, season: "any",
    whatYouNeed: ["Bikes", "Helmets", "Water bottles"],
    makeItSpecial: ["Pick a new route to explore.", "Stop for a halfway snack break.", "Race to the next landmark."],
    conversationStarters: ["Best part of the ride?", "Where should we ride next time?", "Toughest hill?"] },

  { id: "volunteer_together", emoji: "🤝", title: "Volunteer Together",
    description: "Give back as a family — a food bank, cleanup, or shelter visit.",
    icon: "hand-left-outline", gradient: ["#14B8A6", "#0F766E"], durationLabel: "Half day", durationBucket: "half_day",
    costLabel: "Free", costTier: "free", indoor: false, ages: ["teens", "all_ages"], weekend: true, season: "any",
    whatYouNeed: ["Comfortable clothes", "Water", "A willing heart"],
    makeItSpecial: ["Let each person choose a cause.", "Talk about why it matters afterward.", "Make it a monthly tradition."],
    conversationStarters: ["How did that feel?", "Who did we help today?", "What should we do again?"] },

  { id: "picnic_park", emoji: "🧺", title: "Picnic at the Park",
    description: "Pack a basket and spread out a blanket for lunch under the trees.",
    icon: "basket-outline", gradient: ["#84CC16", "#22C55E"], durationLabel: "1-2 hours", durationBucket: "1hr",
    costLabel: "$", costTier: "under25", indoor: false, ages: ["toddlers", "young_kids", "all_ages"], weekend: true, season: "summer",
    whatYouNeed: ["Blanket", "Food & drinks", "A frisbee or ball"],
    makeItSpecial: ["Everyone packs their own favorite snack.", "Bring a game to play after eating.", "Find a new spot you've never picnicked."],
    conversationStarters: ["Best bite of the picnic?", "What should we bring next time?", "Favorite spot in the park?"] },

  { id: "arcade_night", emoji: "🕹️", title: "Arcade Night",
    description: "Trade tickets, chase high scores, and split one big prize together.",
    icon: "flash-outline", gradient: ["#A855F7", "#EC4899"], durationLabel: "1-2 hours", durationBucket: "1hr",
    costLabel: "$$", costTier: "under50", indoor: true, ages: ["young_kids", "teens", "all_ages"], weekend: true, season: "any",
    whatYouNeed: ["Game cards or tokens"],
    makeItSpecial: ["Pool tickets for one big prize.", "Everyone picks one game to master.", "Track the family high score."],
    conversationStarters: ["Best game of the night?", "Who got the high score?", "What's the prize going to be?"] },

  { id: "diy_pizza_night", emoji: "🍕", title: "DIY Pizza Night",
    description: "Everyone builds their own pie, then bakes them together for a fresh family feast.",
    icon: "pizza-outline", gradient: ["#EF4444", "#F97316"], durationLabel: "1-2 hours", durationBucket: "1hr",
    costLabel: "$", costTier: "under25", indoor: true, ages: ["young_kids", "teens", "all_ages"], weekend: false, season: "any",
    whatYouNeed: ["Dough", "Sauce & cheese", "Toppings", "Baking sheet"],
    makeItSpecial: ["Everyone names their own creation.", "Judge each other's pies.", "Try one wild topping combo."],
    conversationStarters: ["Best pizza tonight?", "Weirdest topping combo?", "What should next week's pizza theme be?"] },
];

// ── Filters ───────────────────────────────────────────────────────────────────

export type FamilyNightFilters = {
  setting?:  "indoor" | "outdoor";
  budget?:   FamilyNightCost;             // "Under $25" etc. — loosest bucket that still fits
  ages:      FamilyNightAge[];            // OR within group
  weekend?:  boolean;
  durations: FamilyNightDuration[];        // OR within group
  seasons:   FamilyNightSeason[];          // OR within group; "any" activities always pass
};

export const EMPTY_FAMILY_NIGHT_FILTERS: FamilyNightFilters = {
  ages: [], durations: [], seasons: [],
};

export function activeFilterCount(f: FamilyNightFilters): number {
  return (f.setting ? 1 : 0) + (f.budget ? 1 : 0) + (f.weekend ? 1 : 0)
    + f.ages.length + f.durations.length + f.seasons.length;
}

export function filterActivities(all: FamilyActivity[], f: FamilyNightFilters): FamilyActivity[] {
  return all.filter(a => {
    if (f.setting === "indoor" && !a.indoor) return false;
    if (f.setting === "outdoor" && a.indoor) return false;
    if (f.budget) {
      const maxIdx = COST_ORDER.indexOf(f.budget);
      if (COST_ORDER.indexOf(a.costTier) > maxIdx) return false;
    }
    if (f.weekend && !a.weekend) return false;
    if (f.ages.length > 0 && !f.ages.some(age => a.ages.includes(age))) return false;
    if (f.durations.length > 0 && !f.durations.includes(a.durationBucket)) return false;
    if (f.seasons.length > 0 && a.season !== "any" && !f.seasons.includes(a.season)) return false;
    return true;
  });
}

// ── AI suggestions ────────────────────────────────────────────────────────────
// Lightweight, local heuristics (no network/AI call) inserted occasionally
// into the deck — "helpful, not intrusive" per spec, so this stays a short,
// low-frequency list rather than a full recommendation engine.

export type FamilyNightSuggestion = { text: string; icon: string };

export function buildAiSuggestions(
  events: { activityId: string; status: string; dateStr: string }[],
): FamilyNightSuggestion[] {
  const suggestions: FamilyNightSuggestion[] = [];

  const month = new Date().getMonth(); // 0-11
  if (month >= 3 && month <= 8) {
    suggestions.push({ text: "The weather's perfect today for something outdoors.", icon: "sunny-outline" });
  }

  const twoWeeksAgo = Date.now() - 14 * 86_400_000;
  const recentOutdoor = events.some(e => {
    if (e.status !== "completed") return false;
    const activity = FAMILY_ACTIVITIES.find(a => a.id === e.activityId);
    if (!activity || activity.indoor) return false;
    const [y, m, d] = e.dateStr.split("-").map(Number);
    return new Date(y, m - 1, d).getTime() >= twoWeeksAgo;
  });
  if (!recentOutdoor) {
    suggestions.push({ text: "Your family hasn't done an outdoor activity in a couple weeks.", icon: "leaf-outline" });
  }

  const allAges = FAMILY_ACTIVITIES.filter(a => a.ages.includes("all_ages"));
  if (allAges.length > 0) {
    const pick = allAges[Math.floor(Math.random() * allAges.length)];
    suggestions.push({ text: `${pick.title} matches your family's age.`, icon: pick.icon });
  }

  return suggestions;
}
