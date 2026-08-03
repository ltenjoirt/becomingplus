// Draw Together — prompt + modifier library. A prompt (and, occasionally, a
// challenge modifier) is chosen at session creation and stored on the shared
// session, so both partners always see the identical prompt for their
// collaborative turn-based drawing.
export type DrawPromptCategory = "Us" | "Fantasy" | "Places" | "Fun" | "Nature";
export type DrawPrompt = { id: string; text: string; category: DrawPromptCategory };

export const DRAW_PROMPTS: DrawPrompt[] = [
  { id: "dp_vacation",   text: "Draw your dream vacation.",                       category: "Us" },
  { id: "dp_first_date", text: "Draw your first date.",                           category: "Us" },
  { id: "dp_ark",        text: "Draw Noah's Ark.",                                category: "Fantasy" },
  { id: "dp_pirate",     text: "Draw a pirate ship.",                             category: "Fantasy" },
  { id: "dp_dragon",     text: "Draw a dragon.",                                  category: "Fantasy" },
  { id: "dp_house",      text: "Draw your dream house.",                          category: "Us" },
  { id: "dp_family",     text: "Draw your family.",                               category: "Us" },
  { id: "dp_pizza",      text: "Draw a giant pizza.",                             category: "Fun" },
  { id: "dp_saturday",   text: "Draw your perfect Saturday.",                     category: "Us" },
  { id: "dp_zoo",        text: "Draw a zoo.",                                     category: "Nature" },
  { id: "dp_space",      text: "Draw outer space.",                               category: "Places" },
  { id: "dp_superhero",  text: "Draw a superhero.",                               category: "Fun" },
  { id: "dp_datenight",  text: "Draw your ideal date night.",                     category: "Us" },
  { id: "dp_pet",        text: "Draw the pet you'd adopt together.",              category: "Us" },
  { id: "dp_adventure",  text: "Draw an adventure you want to take together.",    category: "Places" },
  { id: "dp_castle",     text: "Draw a magical castle.",                          category: "Fantasy" },
  { id: "dp_garden",     text: "Draw a secret garden.",                           category: "Nature" },
  { id: "dp_road_trip",  text: "Draw your ultimate road trip.",                   category: "Places" },
];

// Optional challenge modifiers — appear infrequently to keep it fresh.
export const DRAW_MODIFIERS: string[] = [
  "Only use one color.",
  "No erasing allowed.",
  "Thick brush only.",
  "Thin brush only.",
  "Opposite-hand challenge!",
  "Add something funny.",
  "Give it a Christmas twist.",
  "Make it a zombie version.",
  "Sneak a pet into it.",
  "Add a hidden heart somewhere.",
];

// ~1 in 3 games gets a modifier. `rand` is injected so callers stay testable.
export const DRAW_MODIFIER_CHANCE = 1 / 3;

export function pickDrawPrompt(rand: () => number = Math.random): string {
  return DRAW_PROMPTS[Math.floor(rand() * DRAW_PROMPTS.length)].text;
}

// Pick a full prompt entry (text + category), so the category can be stored on
// the session and persisted with the finished artwork.
export function pickDrawPromptEntry(rand: () => number = Math.random): DrawPrompt {
  return DRAW_PROMPTS[Math.floor(rand() * DRAW_PROMPTS.length)];
}

export function pickDrawModifier(rand: () => number = Math.random): string | null {
  if (rand() >= DRAW_MODIFIER_CHANCE) return null;
  return DRAW_MODIFIERS[Math.floor(rand() * DRAW_MODIFIERS.length)];
}

export function drawPromptText(id?: string): string {
  return DRAW_PROMPTS.find(p => p.id === id)?.text ?? "Draw something together.";
}

// ── Host-chosen categories + topics ───────────────────────────────────────────
// Before a game begins, the host picks a CATEGORY, then a specific TOPIC to draw.
// Each category holds a large, reusable list of simple, recognizable subjects.
// "Random" is a virtual category that draws topics from every category.
export type DrawTopicCategory = { id: string; name: string; topics: string[] };

export const DRAW_RANDOM_CATEGORY_ID = "random";

export const DRAW_CATEGORIES: DrawTopicCategory[] = [
  { id: "animals", name: "Animals", topics: [
    "Dog", "Cat", "Elephant", "Lion", "Tiger", "Giraffe", "Monkey", "Bear", "Rabbit", "Horse",
    "Cow", "Pig", "Sheep", "Chicken", "Duck", "Owl", "Penguin", "Fish", "Shark", "Whale",
    "Dolphin", "Octopus", "Crab", "Turtle", "Frog", "Snake", "Butterfly", "Bee", "Spider", "Fox",
    "Wolf", "Deer", "Kangaroo", "Koala", "Panda", "Zebra", "Snail", "Ladybug", "Dinosaur", "Squirrel",
  ] },
  { id: "food", name: "Food", topics: [
    "Pizza", "Hamburger", "Hot dog", "Taco", "Sandwich", "Ice cream", "Cake", "Cupcake", "Donut", "Cookie",
    "Apple", "Banana", "Orange", "Strawberry", "Watermelon", "Grapes", "Pineapple", "Cherry", "Carrot", "Corn",
    "Egg", "Bacon", "Pancakes", "Waffle", "French fries", "Popcorn", "Pretzel", "Cheese", "Bread", "Coffee",
    "Milkshake", "Sushi", "Spaghetti", "Pie", "Lollipop", "Fried chicken", "Burrito", "Soup",
  ] },
  { id: "places", name: "Places", topics: [
    "House", "Castle", "Church", "School", "Hospital", "Barn", "Lighthouse", "Bridge", "Skyscraper", "Tent",
    "Igloo", "Pyramid", "Windmill", "Beach", "Mountain", "Island", "City", "Farm", "Park", "Playground",
    "Airport", "Library", "Restaurant", "Museum", "Stadium", "Waterfall", "Cave", "Treehouse", "Campsite", "Bakery",
  ] },
  { id: "objects", name: "Objects", topics: [
    "Chair", "Table", "Lamp", "Clock", "Umbrella", "Key", "Book", "Pencil", "Scissors", "Hammer",
    "Ladder", "Bicycle", "Car", "Bus", "Train", "Airplane", "Boat", "Rocket", "Balloon", "Kite",
    "Guitar", "Drum", "Piano", "Telephone", "Camera", "Television", "Computer", "Glasses", "Hat", "Shoe",
    "Backpack", "Toothbrush", "Cup", "Bottle", "Spoon", "Fork", "Anchor", "Crown", "Robot", "Envelope",
  ] },
  { id: "nature", name: "Nature", topics: [
    "Tree", "Flower", "Sun", "Moon", "Star", "Cloud", "Rainbow", "River", "Ocean", "Wave",
    "Leaf", "Mushroom", "Cactus", "Rose", "Sunflower", "Palm tree", "Snowflake", "Lightning", "Tornado", "Volcano",
    "Rock", "Fire", "Raindrop", "Forest", "Desert", "Iceberg", "Seashell", "Grass", "Pinecone", "Acorn",
  ] },
  { id: "movies_tv", name: "Movies and TV", topics: [
    "Popcorn bucket", "Movie ticket", "Film reel", "Clapboard", "TV remote", "Superhero cape", "Spaceship", "Wizard hat", "Dragon", "Robot",
    "Alien", "Ghost", "Pirate", "Cowboy", "Ninja", "Zombie", "Vampire", "Mermaid", "Treasure chest", "Magic wand",
    "Teddy bear", "Race car", "Monster", "Castle", "Knight", "Genie lamp", "Crown", "Rocket ship",
  ] },
  { id: "bible", name: "Bible", topics: [
    "Noah's Ark", "Cross", "Dove", "Fish", "Bread", "Lamb", "Shepherd", "Star of Bethlehem", "Manger", "Angel",
    "Rainbow", "Burning bush", "Whale", "Fig tree", "Olive branch", "Empty tomb", "Praying hands", "Church", "Candle", "Donkey",
    "Palm branch", "Well", "Crown of thorns", "Ten Commandments", "Fishing net", "Sheep", "Vine", "Anchor",
  ] },
];

// Category options for the picker — the real categories plus the virtual "Random".
export const DRAW_CATEGORY_META: { id: string; name: string }[] = [
  ...DRAW_CATEGORIES.map(c => ({ id: c.id, name: c.name })),
  { id: DRAW_RANDOM_CATEGORY_ID, name: "Random" },
];

export function drawCategoryName(id?: string | null): string {
  if (!id) return "";
  if (id === DRAW_RANDOM_CATEGORY_ID) return "Random";
  return DRAW_CATEGORIES.find(c => c.id === id)?.name ?? id;
}

// Every topic for a category. "Random" (or an unknown id) → the full pool.
export function getDrawTopics(categoryId: string): string[] {
  if (categoryId && categoryId !== DRAW_RANDOM_CATEGORY_ID) {
    const cat = DRAW_CATEGORIES.find(c => c.id === categoryId);
    if (cat) return cat.topics;
  }
  return DRAW_CATEGORIES.flatMap(c => c.topics);
}

// One random topic from a category (Random → across all). Used once, after both
// players are ready, to auto-pick the ONE shared prompt for the drawing.
export function pickDrawTopic(categoryId: string, rand: () => number = Math.random): string {
  const topics = getDrawTopics(categoryId);
  return topics.length ? topics[Math.floor(rand() * topics.length)] : "";
}

// A shuffled sample of `count` topics from a category (Random → across all).
export function sampleDrawTopics(categoryId: string, count = 12, rand: () => number = Math.random): string[] {
  const pool = [...getDrawTopics(categoryId)];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length));
}

// One fresh topic from a category, avoiding `exclude` (used for round 2's new
// prompt so the two drawings never share the same subject when possible).
export function pickDrawTopicExcluding(categoryId: string, exclude: string, rand: () => number = Math.random): string {
  const options = sampleDrawTopics(categoryId, 999, rand).filter(t => t !== exclude);
  return options[0] ?? exclude;
}
