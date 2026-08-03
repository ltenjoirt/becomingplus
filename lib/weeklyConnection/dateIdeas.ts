// ── Weekly Connection — simple date ideas (pure, offline) ─────────────────────
// The pool the ritual recommends from when a connection begins. Each idea is
// self-contained (title, estimated time, budget, location, short description).
// Selection is either deterministic from the week (so both partners see the SAME
// opening recommendation with no write) or an explicit shuffle that's persisted.
// ──────────────────────────────────────────────────────────────────────────────

export type DateLocation = "Home" | "Out";

export type DateIdea = {
  id:          string;
  title:       string;
  time:        string;   // estimated time
  budget:      string;   // "Free", "$", "$$"
  location:    DateLocation;
  description: string;
};

export const DATE_IDEAS: DateIdea[] = [
  { id: "movie-night",     title: "Movie Night",        time: "2 hours",     budget: "Free", location: "Home", description: "Pick a movie you both love (or have never seen), make it cozy, and watch together." },
  { id: "byo-pizza",       title: "Build Your Own Pizza", time: "1–2 hours", budget: "$",    location: "Home", description: "Grab a few toppings and make personal pizzas together — bonus points for a taste test." },
  { id: "ice-cream-walk",  title: "Ice Cream Walk",     time: "1 hour",      budget: "$",    location: "Out",  description: "Grab a scoop and take a slow walk. Simple, sweet, and easy to talk along the way." },
  { id: "coffee-porch",    title: "Coffee on the Porch", time: "45 minutes", budget: "Free", location: "Home", description: "Brew something warm and sit outside together with no phones — just the two of you." },
  { id: "board-game",      title: "Board Game Night",   time: "1–2 hours",   budget: "Free", location: "Home", description: "Dust off a favorite game (or a deck of cards) and play a few friendly rounds." },
  { id: "bake-cookies",    title: "Bake Cookies Together", time: "1 hour",   budget: "$",    location: "Home", description: "Bake a batch of cookies side by side. Messy, fun, and delicious." },
  { id: "sunset-walk",     title: "Sunset Walk",        time: "45 minutes",  budget: "Free", location: "Out",  description: "Head out to catch the sunset together and enjoy the quiet end of the day." },
  { id: "dessert-date",    title: "Dessert Date",       time: "1 hour",      budget: "$$",   location: "Out",  description: "Skip dinner out and go straight for dessert somewhere new." },
  { id: "picnic",          title: "Picnic",             time: "1–2 hours",   budget: "$",    location: "Out",  description: "Pack a simple basket and find a spot to spread a blanket and slow down together." },
  { id: "drive-new",       title: "Drive Somewhere New", time: "1–2 hours",  budget: "$",    location: "Out",  description: "Pick a direction you've never explored and drive with a good playlist on." },
  { id: "cook-together",   title: "Cook a New Recipe",  time: "1–2 hours",   budget: "$$",   location: "Home", description: "Choose a recipe neither of you has tried and make it together from scratch." },
  { id: "stargaze",        title: "Stargaze",           time: "45 minutes",  budget: "Free", location: "Out",  description: "Find a dark spot, lie back, and look up. Talk about anything and everything." },
  { id: "game-cafe",       title: "Coffee & Conversation", time: "1 hour",   budget: "$$",   location: "Out",  description: "Visit a local coffee shop and just talk — no agenda, no rush." },
  { id: "living-room-camp", title: "Living Room Campout", time: "2 hours",   budget: "Free", location: "Home", description: "Build a blanket fort, bring snacks, and camp out in your living room." },
];

export function dateIdeaById(id: string | null | undefined): DateIdea | undefined {
  return id ? DATE_IDEAS.find(d => d.id === id) : undefined;
}

// Small stable hash (djb2-ish) for deterministic selection from a string seed.
function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return h >>> 0;
}

// The opening recommendation for a week — deterministic from the week key, so
// both partners see the identical idea before anyone shuffles (no write needed).
export function deterministicIdeaId(seed: string): string {
  return DATE_IDEAS[hash(seed) % DATE_IDEAS.length].id;
}

// A random idea different from the current one (for Shuffle). Falls back to any
// idea if the pool is tiny.
export function shuffleIdeaId(currentId: string, rand: () => number = Math.random): string {
  if (DATE_IDEAS.length <= 1) return DATE_IDEAS[0].id;
  let next = currentId;
  let guard = 0;
  while (next === currentId && guard < 20) { next = DATE_IDEAS[Math.floor(rand() * DATE_IDEAS.length)].id; guard++; }
  return next;
}
