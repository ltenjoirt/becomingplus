// ── Sketch & Guess prompt library ────────────────────────────────────────────
// Curated, family-friendly, drawable prompts grouped by category. Players choose
// which categories to play (any number) on the Category Selection screen; each
// round a prompt is drawn at random ONLY from the selected categories. Kept
// intentionally concrete/visual so they're fun to draw and fair to guess.
//
// "random" is a meta-category (not a real prompt pool) meaning "any category".
// If the selected set is empty OR includes "random", every real category is used.
// ──────────────────────────────────────────────────────────────────────────────

export type SketchDifficulty = "Easy" | "Medium" | "Hard" | "Mixed";

export type SketchCategoryMeta = {
  id:          string;
  name:        string;
  description: string;
  difficulty:  SketchDifficulty;
  icon:        string; // Ionicons name
};

export type SketchPrompt = { text: string; category: string };

export const RANDOM_CATEGORY_ID = "random";

// Order here is the display order in the grid. "random" is surfaced specially.
export const SKETCH_CATEGORY_META: SketchCategoryMeta[] = [
  { id: "random",        name: "Random",          description: "A surprise mix from every category.",   difficulty: "Mixed",  icon: "shuffle" },
  { id: "animals",       name: "Animals",         description: "Creatures big and small.",              difficulty: "Easy",   icon: "paw" },
  { id: "food",          name: "Food",            description: "Snacks, meals and treats.",             difficulty: "Easy",   icon: "fast-food" },
  { id: "objects",       name: "Objects",         description: "Everyday things around you.",           difficulty: "Easy",   icon: "cube" },
  { id: "nature",        name: "Nature",          description: "The great outdoors.",                   difficulty: "Easy",   icon: "leaf" },
  { id: "sports",        name: "Sports",          description: "Games, gear and moves.",                difficulty: "Easy",   icon: "basketball" },
  { id: "jobs",          name: "Jobs",            description: "People and their professions.",         difficulty: "Easy",   icon: "briefcase" },
  { id: "kids",          name: "Kids",            description: "Toys and playful things.",              difficulty: "Easy",   icon: "balloon" },
  { id: "relationships", name: "Relationships",   description: "Sweet couple moments.",                 difficulty: "Easy",   icon: "heart" },
  { id: "holidays",      name: "Holidays",        description: "Seasons and celebrations.",             difficulty: "Easy",   icon: "gift" },
  { id: "places",        name: "Places",          description: "Landmarks and locations.",              difficulty: "Medium", icon: "location" },
  { id: "movies",        name: "Movies",          description: "Cinema and the silver screen.",         difficulty: "Medium", icon: "film" },
  { id: "tv",            name: "TV Shows",        description: "Everything on the box.",                difficulty: "Medium", icon: "tv" },
  { id: "videogames",    name: "Video Games",     description: "Controllers, power-ups and quests.",    difficulty: "Medium", icon: "game-controller" },
  { id: "fantasy",       name: "Fantasy",         description: "Silly and magical creatures.",          difficulty: "Medium", icon: "color-wand" },
  { id: "bible",         name: "Bible",           description: "Faith-filled scenes and symbols.",      difficulty: "Medium", icon: "book" },
  { id: "emoji",         name: "Emoji Challenge", description: "Draw the emoji, guess the vibe.",        difficulty: "Medium", icon: "happy" },
  { id: "history",       name: "History",         description: "Moments from the past.",                difficulty: "Hard",   icon: "hourglass" },
  { id: "science",       name: "Science",         description: "Labs, space and discovery.",            difficulty: "Hard",   icon: "flask" },
  { id: "hard",          name: "Hard Mode",       description: "Abstract ideas — good luck!",           difficulty: "Hard",   icon: "flame" },
];

export const SKETCH_PROMPTS: Record<string, string[]> = {
  animals: [
    "Dog", "Cat", "Elephant", "Lion", "Giraffe", "Penguin", "Owl", "Snake", "Frog", "Butterfly",
    "Fish", "Rabbit", "Bear", "Monkey", "Turtle", "Horse", "Fox", "Whale", "Octopus", "Ladybug",
  ],
  food: [
    "Pizza", "Burger", "Ice Cream Cone", "Taco", "Donut", "Sushi", "Hot Dog", "Cupcake", "Apple",
    "Banana", "Pineapple", "Popcorn", "Sandwich", "Pretzel", "Cookie", "Watermelon", "Egg", "Cheese",
    "Carrot", "Lollipop",
  ],
  objects: [
    "Umbrella", "Sunglasses", "Bicycle", "Alarm Clock", "House Keys", "Guitar", "Lamp", "Book",
    "Sneakers", "Phone", "Kettle", "Toaster", "Scissors", "Envelope", "Pencil", "Hammer", "Ladder",
    "Broom", "Mug", "Wallet", "Umbrella", "Backpack", "Camera", "Light Switch",
  ],
  nature: [
    "Tree", "Mountain", "River", "Waterfall", "Cloud", "Rainbow", "Flower", "Sun", "Moon", "Star",
    "Leaf", "Cactus", "Mushroom", "Seashell", "Snowflake", "Lightning", "Wave", "Forest", "Volcano", "Rose",
  ],
  sports: [
    "Soccer Ball", "Basketball", "Baseball Bat", "Tennis Racket", "Football", "Golf Club", "Bowling Pin",
    "Skateboard", "Boxing Glove", "Trophy", "Whistle", "Goal Net", "Ski", "Surfboard", "Hockey Stick",
    "Dumbbell", "Medal", "Running Shoe",
  ],
  jobs: [
    "Doctor", "Chef", "Firefighter", "Police Officer", "Teacher", "Astronaut", "Farmer", "Pilot",
    "Artist", "Nurse", "Mail Carrier", "Scientist", "Construction Worker", "Judge", "Barber", "Fisherman",
    "Waiter", "Detective",
  ],
  kids: [
    "Teddy Bear", "Balloon", "Kite", "Building Blocks", "Crayon", "Toy Train", "Rubber Duck", "Slide",
    "Swing", "Sandcastle", "Yo-Yo", "Spinning Top", "Bubbles", "Rocking Horse", "Beach Ball", "Puzzle",
    "Wagon", "Jump Rope",
  ],
  relationships: [
    "First Date", "Wedding", "Hug", "Date Night", "Holding Hands", "Road Trip", "Love Letter", "Proposal",
    "Slow Dance", "Movie Night", "Picnic", "Breakfast in Bed", "Kiss", "Wedding Ring", "Bouquet", "Heart",
    "Candlelight Dinner", "Coffee Date", "Stargazing", "Gift",
  ],
  holidays: [
    "Christmas Tree", "Pumpkin", "Fireworks", "Snowman", "Turkey", "Easter Egg", "Falling Leaves",
    "Hot Cocoa", "Santa Hat", "Reindeer", "Snowflake", "Candy Cane", "Wreath", "Stocking", "Gingerbread Man",
    "Ornament", "Party Hat", "Confetti", "Heart Balloon", "Jack-o'-Lantern",
  ],
  places: [
    "Eiffel Tower", "Pyramid", "Statue of Liberty", "Lighthouse", "Castle", "Bridge", "Windmill", "Igloo",
    "Skyscraper", "Barn", "Church", "Ferris Wheel", "Island", "Tent", "Cabin", "Fountain", "Bus Stop", "Farmhouse",
  ],
  movies: [
    "Popcorn Bucket", "Movie Ticket", "Clapperboard", "Film Reel", "3D Glasses", "Red Carpet",
    "Award Trophy", "Cinema Screen", "Director's Chair", "Spotlight", "Movie Poster", "Ticket Stub",
    "Film Camera", "Megaphone", "Curtain Stage",
  ],
  tv: [
    "Television", "Remote Control", "News Anchor", "Game Show Wheel", "Weather Map", "Antenna",
    "Talk Show Couch", "Cooking Show", "Cartoon", "Studio Camera", "Trophy", "Microphone", "Satellite Dish", "Channel Buttons",
  ],
  videogames: [
    "Game Controller", "Joystick", "Arcade Machine", "Coin", "Power-Up", "Health Bar", "Pixel Heart",
    "Treasure Chest", "Sword", "Shield", "Racing Car", "Spaceship", "Trophy", "Level Up", "Mushroom", "Star Power",
  ],
  fantasy: [
    "Dinosaur", "Alien", "Unicorn", "Ninja", "Wizard", "Mermaid", "Dragon", "Robot", "Ghost", "Vampire",
    "Yeti", "Pirate", "Superhero", "Troll", "Gnome", "Kraken", "Fairy", "Wizard Hat", "Flying Pig", "Sea Serpent",
  ],
  bible: [
    "Noah's Ark", "David and Goliath", "Cross", "Prayer", "Angel", "Shepherd", "Dove", "Manger",
    "Ten Commandments", "Garden of Eden", "Whale", "Crown of Thorns", "Lamb", "Star of Bethlehem",
    "Rainbow Promise", "Burning Bush", "Olive Branch", "Fishing Net", "Empty Tomb", "Nativity",
  ],
  emoji: [
    "Smiley Face", "Heart", "Thumbs Up", "Star", "Fire", "Sunglasses Face", "Crying Laughing", "Rocket",
    "Rainbow", "Lightning Bolt", "Snowman", "Party Popper", "Skull", "Ghost", "Alien", "Poop", "Sun", "Crown",
  ],
  history: [
    "Pyramid", "Castle", "Knight", "Crown", "Scroll", "Compass", "Sailing Ship", "Cannon", "Sword",
    "Dinosaur Fossil", "Ancient Vase", "Column", "Torch", "Chariot", "Shield", "Treasure Map", "Hourglass", "Sundial",
  ],
  science: [
    "Test Tube", "Microscope", "Rocket", "Atom", "Magnet", "Telescope", "DNA", "Beaker", "Planet",
    "Battery", "Light Bulb", "Gears", "Volcano", "Molecule", "Satellite", "Thermometer", "Galaxy", "Petri Dish",
  ],
  hard: [
    "Freedom", "Gravity", "Time", "Jealousy", "Democracy", "Echo", "Nostalgia", "Infinity", "Balance",
    "Silence", "Courage", "Dream", "Karma", "Wisdom", "Chaos", "Patience", "Justice", "Momentum",
  ],
};

// All real (non-meta) category ids.
export function realCategoryIds(): string[] {
  return SKETCH_CATEGORY_META.filter(c => c.id !== RANDOM_CATEGORY_ID).map(c => c.id);
}

export function categoryMeta(id: string): SketchCategoryMeta | undefined {
  return SKETCH_CATEGORY_META.find(c => c.id === id);
}

export function categoryName(id: string | null | undefined): string {
  if (!id) return "";
  return categoryMeta(id)?.name ?? id;
}

// A human summary of the selected set (e.g. "Animals, Food + 1 more").
export function categoriesSummary(ids: string[]): string {
  if (!ids.length || ids.includes(RANDOM_CATEGORY_ID)) return "Random";
  const names = ids.map(categoryName);
  if (names.length <= 2) return names.join(", ");
  return `${names.slice(0, 2).join(", ")} + ${names.length - 2} more`;
}

// Pick ONE random prompt from the union of the selected categories. An empty
// selection — or one that includes "random" — draws from every real category.
export function pickRandomPrompt(categoryIds: string[]): SketchPrompt {
  const all = realCategoryIds();
  let pool = (categoryIds ?? []).filter(id => id !== RANDOM_CATEGORY_ID && SKETCH_PROMPTS[id]?.length);
  if (pool.length === 0) pool = all;                         // default → Random (all)
  const cat = pool[Math.floor(Math.random() * pool.length)];
  const prompts = SKETCH_PROMPTS[cat] ?? [];
  const text = prompts[Math.floor(Math.random() * prompts.length)] ?? cat;
  return { text, category: cat };
}
