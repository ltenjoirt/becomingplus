import type { ImageSourcePropType } from "react-native";

// ── Caption This — content library (couples laughter game) ────────────────────
// A cooperative "What Do You Meme meets date night" game: a funny image fills the
// screen, both partners secretly pick the caption they find funniest from the
// SAME set of cards, then both picks are revealed together and reacted to. No
// scores, winners, or judges — just shared laughs.
//
// Images are source-agnostic: each scene carries an optional `source`
// (ImageSourcePropType — a bundled `require(...)` asset OR a `{ uri }`). When a
// scene has no source yet, the screen renders a clean themed placeholder from its
// `alt` description, so the game is fully playable today and real funny photos
// drop in per-scene with no code changes. (The old emoji-prompt system is gone.)
// ──────────────────────────────────────────────────────────────────────────────

export const CAPTION_ROUNDS_PER_GAME = 8;

export type CaptionCategory = { id: string; name: string };

// Category picker options (Random is virtual — it draws scenes from every category).
export const CAPTION_RANDOM_ID = "random";
export const CAPTION_CATEGORIES: CaptionCategory[] = [
  { id: CAPTION_RANDOM_ID, name: "Random" },
  { id: "marriage",       name: "Marriage" },
  { id: "parenting",      name: "Parenting" },
  { id: "christian",      name: "Christian Humor" },
  { id: "church",         name: "Church" },
  { id: "work",           name: "Work" },
  { id: "food",           name: "Food" },
  { id: "travel",         name: "Travel" },
  { id: "pets",           name: "Pets" },
  { id: "movies_tv",      name: "Movies & TV" },
  { id: "everyday",       name: "Everyday Life" },
];

export function captionCategoryName(id?: string | null): string {
  if (!id) return "";
  return CAPTION_CATEGORIES.find(c => c.id === id)?.name ?? id;
}

export type CaptionScene = {
  id:       string;
  category: string;                        // one of the real category ids
  alt:      string;                        // funny description; also the placeholder label
  source?:  ImageSourcePropType | null;    // real photo when available; null → placeholder
};

// A funny scene per situation. `source` is intentionally null for now — set it to
// a require("../../assets/…") image (or { uri }) to swap in the real photo.
export const CAPTION_SCENES: CaptionScene[] = [
  // Marriage
  { id: "mar1", category: "marriage", alt: "One partner asleep mid-sentence during date night", source: null },
  { id: "mar2", category: "marriage", alt: "Couple staring into an open fridge with zero dinner ideas", source: null },
  { id: "mar3", category: "marriage", alt: "The 'I'm fine' face across the dinner table", source: null },
  { id: "mar4", category: "marriage", alt: "Trying to fold a fitted sheet together", source: null },
  { id: "mar5", category: "marriage", alt: "Both reaching for the last piece of dessert", source: null },
  // Parenting
  { id: "par1", category: "parenting", alt: "Toddler who drew on the wall, mid-masterpiece", source: null },
  { id: "par2", category: "parenting", alt: "Parent stepping on a rogue building block", source: null },
  { id: "par3", category: "parenting", alt: "Kid asleep everywhere except their own bed", source: null },
  { id: "par4", category: "parenting", alt: "The suspicious quiet from the other room", source: null },
  { id: "par5", category: "parenting", alt: "Snack negotiations at the grocery store", source: null },
  // Christian Humor
  { id: "chr1", category: "christian", alt: "Reaching for the last communion cracker", source: null },
  { id: "chr2", category: "christian", alt: "Realizing the sermon just hit point number seven", source: null },
  { id: "chr3", category: "christian", alt: "The friend who always says 'let's circle back to prayer'", source: null },
  { id: "chr4", category: "christian", alt: "Finding the verse right after the pastor moves on", source: null },
  { id: "chr5", category: "christian", alt: "The potluck table after the first service lets out", source: null },
  // Church
  { id: "cch1", category: "church", alt: "Waking up during the closing prayer", source: null },
  { id: "cch2", category: "church", alt: "The greeter who will not let go of the handshake", source: null },
  { id: "cch3", category: "church", alt: "A phone ringing in the quietest possible moment", source: null },
  { id: "cch4", category: "church", alt: "Racing for the back-row seats", source: null },
  { id: "cch5", category: "church", alt: "The worship leader saying 'last verse' for the third time", source: null },
  // Work
  { id: "wrk1", category: "work", alt: "Smiling on a video call that could've been an email", source: null },
  { id: "wrk2", category: "work", alt: "'Per my last email' energy", source: null },
  { id: "wrk3", category: "work", alt: "Pretending to take notes in the meeting", source: null },
  { id: "wrk4", category: "work", alt: "The printer jams five minutes before the deadline", source: null },
  { id: "wrk5", category: "work", alt: "Monday morning, first coffee not kicking in yet", source: null },
  // Food
  { id: "fod1", category: "food", alt: "An ambitious recipe that did not go to plan", source: null },
  { id: "fod2", category: "food", alt: "The confident first pancake of the batch", source: null },
  { id: "fod3", category: "food", alt: "Ordering 'just a little' and getting a feast", source: null },
  { id: "fod4", category: "food", alt: "Opening the fridge again hoping food appeared", source: null },
  { id: "fod5", category: "food", alt: "The dramatic reveal of a slightly burnt dinner", source: null },
  // Travel
  { id: "trv1", category: "travel", alt: "Packing everything 'just in case' the night before", source: null },
  { id: "trv2", category: "travel", alt: "Sprinting through the airport to the gate", source: null },
  { id: "trv3", category: "travel", alt: "The 'we're definitely lost but staying calm' road trip", source: null },
  { id: "trv4", category: "travel", alt: "A hotel bed with forty-seven decorative pillows", source: null },
  { id: "trv5", category: "travel", alt: "Trying to fit one more thing in the carry-on", source: null },
  // Pets
  { id: "pet1", category: "pets", alt: "A dog in sunglasses living its best life", source: null },
  { id: "pet2", category: "pets", alt: "A cat that just knocked something over — no regrets", source: null },
  { id: "pet3", category: "pets", alt: "A very guilty-looking dog next to a chewed shoe", source: null },
  { id: "pet4", category: "pets", alt: "A pet demanding dinner four hours early", source: null },
  { id: "pet5", category: "pets", alt: "A dog convinced the mail carrier is the enemy", source: null },
  // Movies & TV
  { id: "mov1", category: "movies_tv", alt: "The dramatic slow-motion hero walk", source: null },
  { id: "mov2", category: "movies_tv", alt: "A villain monologue that goes on a little too long", source: null },
  { id: "mov3", category: "movies_tv", alt: "The 'we should split up' horror-movie decision", source: null },
  { id: "mov4", category: "movies_tv", alt: "Everyone freezing at the plot twist", source: null },
  { id: "mov5", category: "movies_tv", alt: "The sidekick who did not sign up for this", source: null },
  // Everyday Life
  { id: "evd1", category: "everyday", alt: "Waving back at someone who was waving past you", source: null },
  { id: "evd2", category: "everyday", alt: "The 'I meant to do that' after a small trip", source: null },
  { id: "evd3", category: "everyday", alt: "Finally sitting down and remembering ten to-dos", source: null },
  { id: "evd4", category: "everyday", alt: "Holding the door for someone slightly too far away", source: null },
  { id: "evd5", category: "everyday", alt: "The Monday face on a Wednesday", source: null },
];

// A shared pool of generic, image-agnostic captions (What-Do-You-Meme style).
// Both partners choose from the SAME sampled set each round; the humor comes from
// pairing a generic caption with a specific image.
export const CAPTION_CARDS: string[] = [
  "This seemed like a good idea yesterday.",
  "I immediately regretted my decision.",
  "When you realize you forgot something important.",
  "I have no idea what's happening, but I'm committed.",
  "Me pretending I know what I'm doing.",
  "This is exactly how I planned it.",
  "The confidence was there. The skill was not.",
  "It's not a phase, it's a lifestyle.",
  "I'm not saying it was my fault, but it was my fault.",
  "Emotional support snack required.",
  "We don't talk about what happened next.",
  "Living my best life, allegedly.",
  "This is fine. Everything is fine.",
  "Plot twist: nobody was in charge.",
  "I peaked five minutes ago.",
  "Certified professional at looking busy.",
  "My motivation left the chat.",
  "Trust the process. There is no process.",
  "That escalated faster than expected.",
  "Running on vibes and caffeine.",
  "I regret nothing. I regret everything.",
  "Somewhere, a plan is crying.",
  "Absolutely thriving. Absolutely not.",
  "New fear unlocked.",
  "And that's when I knew.",
  "Bold of me to assume this would work.",
  "Committed to the bit.",
  "The audacity of today.",
];

// Deterministic-ish shuffle helper (rand injected for testability).
function shuffle<T>(arr: T[], rand: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Scenes for a category (Random / unknown → every category), shuffled.
export function pickCaptionScenes(categoryId: string, count: number, rand: () => number = Math.random): CaptionScene[] {
  const scoped = categoryId && categoryId !== CAPTION_RANDOM_ID ? CAPTION_SCENES.filter(s => s.category === categoryId) : [];
  const pool = scoped.length ? scoped : CAPTION_SCENES;
  return shuffle(pool, rand).slice(0, Math.min(count, pool.length));
}

// A shared set of `count` caption cards for one round.
export function sampleCaptionCards(count: number, rand: () => number = Math.random): string[] {
  return shuffle(CAPTION_CARDS, rand).slice(0, Math.min(count, CAPTION_CARDS.length));
}

export function captionSceneById(id: string): CaptionScene | undefined {
  return CAPTION_SCENES.find(s => s.id === id);
}
