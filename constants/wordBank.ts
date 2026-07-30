// ── Word bank for the Word Game Engine (Phase 5D) ─────────────────────────────
// ~360 clean, family-friendly words across 9 categories. Curated to avoid
// offensive, ambiguous, or hard-to-spell words. Multi-word / hyphenated answers
// are allowed — the engine reveals spaces & punctuation automatically and only
// A–Z letters are guessable. Categories are designed to expand later: add a
// category to WORD_CATEGORIES + WORD_BANK and every word game picks it up.
// ──────────────────────────────────────────────────────────────────────────────

export type WordCategory =
  | "Animals" | "Food" | "Movies" | "Relationships"
  | "Bible" | "Nature" | "Household" | "Sports" | "General";

export const WORD_CATEGORIES: WordCategory[] = [
  "Animals", "Food", "Movies", "Relationships", "Bible", "Nature", "Household", "Sports", "General",
];

export const WORD_BANK: Record<WordCategory, string[]> = {
  Animals: [
    "DOG", "CAT", "ELEPHANT", "GIRAFFE", "DOLPHIN", "PENGUIN", "KANGAROO", "TIGER", "LION", "ZEBRA",
    "MONKEY", "RABBIT", "HORSE", "TURTLE", "OCTOPUS", "BUTTERFLY", "SQUIRREL", "HEDGEHOG", "PANDA", "KOALA",
    "CHEETAH", "FLAMINGO", "PEACOCK", "RACCOON", "OTTER", "WALRUS", "HAMSTER", "BEAVER", "LEOPARD", "BUFFALO",
    "GORILLA", "PARROT", "LOBSTER", "JELLYFISH", "CHAMELEON", "ANTELOPE", "MEERKAT", "PLATYPUS", "TORTOISE", "PELICAN",
  ],
  Food: [
    "PIZZA", "PASTA", "BURGER", "TACO", "SANDWICH", "PANCAKE", "WAFFLE", "OMELETTE", "SALAD", "NOODLE",
    "DUMPLING", "BURRITO", "LASAGNA", "PRETZEL", "MUFFIN", "COOKIE", "BROWNIE", "PUDDING", "CUPCAKE", "POPCORN",
    "RISOTTO", "CURRY", "SUSHI", "BAGEL", "DONUT", "SMOOTHIE", "CHOCOLATE", "STRAWBERRY", "PINEAPPLE", "AVOCADO",
    "BROCCOLI", "SPAGHETTI", "MEATBALL", "OATMEAL", "CROISSANT", "BISCUIT", "PORRIDGE", "LEMONADE", "MILKSHAKE", "PANCAKES",
  ],
  Movies: [
    "TOY STORY", "FROZEN", "MOANA", "TANGLED", "CINDERELLA", "ALADDIN", "MULAN", "COCO", "BRAVE", "CARS",
    "ENCANTO", "ZOOTOPIA", "PINOCCHIO", "HERCULES", "RATATOUILLE", "WALL-E", "TURNING RED", "ONWARD", "LION KING", "JUNGLE BOOK",
    "PETER PAN", "SNOW WHITE", "FINDING NEMO", "INSIDE OUT", "MONSTERS INC", "DUMBO", "BAMBI", "LUCA", "SOUL", "TARZAN",
    "POCAHONTAS", "FANTASIA", "SHREK", "MADAGASCAR", "KUNG FU PANDA", "DESPICABLE ME", "THE INCREDIBLES", "SPIRITED AWAY", "BIG HERO SIX", "WRECK IT RALPH",
  ],
  Relationships: [
    "LOVE", "TRUST", "MARRIAGE", "PARTNER", "ROMANCE", "AFFECTION", "DEVOTION", "LOYALTY", "COMPANION", "CHERISH",
    "EMBRACE", "TOGETHER", "FOREVER", "WEDDING", "HONEYMOON", "ANNIVERSARY", "KINDNESS", "PATIENCE", "LAUGHTER", "SUPPORT",
    "RESPECT", "HARMONY", "GRATITUDE", "FRIENDSHIP", "COMMITMENT", "TENDERNESS", "CUDDLE", "SWEETHEART", "ADMIRE", "FORGIVE",
    "LISTEN", "COMFORT", "PROMISE", "MEMORIES", "TEAMWORK", "CONNECTION", "DEVOTED", "COURTSHIP", "SOULMATE", "TREASURE",
  ],
  Bible: [
    "NOAH", "MOSES", "DAVID", "GOLIATH", "JONAH", "DANIEL", "ABRAHAM", "JOSEPH", "ESTHER", "RUTH",
    "SOLOMON", "ELIJAH", "SAMSON", "MIRACLE", "PARABLE", "DISCIPLE", "GENESIS", "EXODUS", "PSALMS", "PROVERBS",
    "GOSPEL", "PROPHET", "ANGEL", "HEAVEN", "FAITH", "GRACE", "MERCY", "BLESSING", "PRAYER", "WORSHIP",
    "TEMPLE", "COVENANT", "JORDAN", "JERICHO", "BETHLEHEM", "NAZARETH", "GALILEE", "SHEPHERD", "KINGDOM", "CREATION",
  ],
  Nature: [
    "MOUNTAIN", "RIVER", "OCEAN", "FOREST", "DESERT", "VALLEY", "WATERFALL", "RAINBOW", "THUNDER", "LIGHTNING",
    "GLACIER", "VOLCANO", "CANYON", "MEADOW", "SUNSET", "SUNRISE", "BREEZE", "BLOSSOM", "MAPLE", "WILLOW",
    "BOULDER", "PRAIRIE", "LAGOON", "ISLAND", "TROPICS", "TUNDRA", "JUNGLE", "SAVANNA", "CORAL", "SEASHELL",
    "HORIZON", "AURORA", "ICEBERG", "WETLAND", "SUNFLOWER", "LAVENDER", "CLOVER", "ACORN", "DEWDROP", "PEBBLE",
  ],
  Household: [
    "PILLOW", "BLANKET", "LAMP", "MIRROR", "CURTAIN", "CABINET", "DRAWER", "KETTLE", "TOASTER", "BLENDER",
    "MICROWAVE", "DISHWASHER", "VACUUM", "BROOM", "BUCKET", "SPONGE", "TOWEL", "CANDLE", "CLOCK", "CALENDAR",
    "BOOKSHELF", "MATTRESS", "WARDROBE", "DRESSER", "FAUCET", "SHOWER", "BATHTUB", "DOORBELL", "STAIRCASE", "FIREPLACE",
    "CARPET", "CUSHION", "TEAPOT", "SKILLET", "SPATULA", "WHISK", "NAPKIN", "PANTRY", "HALLWAY", "LADDER",
  ],
  Sports: [
    "SOCCER", "BASKETBALL", "BASEBALL", "TENNIS", "HOCKEY", "VOLLEYBALL", "SWIMMING", "CYCLING", "RUNNING", "BOXING",
    "WRESTLING", "SKIING", "SNOWBOARD", "SURFING", "ROWING", "ARCHERY", "FENCING", "GYMNASTICS", "BADMINTON", "CRICKET",
    "RUGBY", "GOLF", "BOWLING", "SKATING", "CLIMBING", "HIKING", "KAYAKING", "DIVING", "MARATHON", "TRIATHLON",
    "LACROSSE", "HANDBALL", "CURLING", "KARATE", "SPRINTING", "HURDLES", "JAVELIN", "DODGEBALL", "PARAGLIDING", "SAILING",
  ],
  General: [
    "ADVENTURE", "JOURNEY", "TREASURE", "MYSTERY", "PUZZLE", "LANTERN", "COMPASS", "BALLOON", "UMBRELLA", "BICYCLE",
    "GUITAR", "PIANO", "CAMERA", "TELESCOPE", "BACKPACK", "NOTEBOOK", "KEYBOARD", "ENVELOPE", "SUITCASE", "FIREWORKS",
    "CARNIVAL", "FESTIVAL", "HOLIDAY", "VACATION", "SANDCASTLE", "ORIGAMI", "JIGSAW", "RIDDLE", "GALAXY", "PLANET",
    "COMET", "MAGNET", "RAINCOAT", "WHISTLE", "TROPHY", "ANCHOR", "MARBLE", "CRAYON", "SNOWFLAKE", "PARACHUTE",
  ],
};

export type WordEntry = { word: string; category: WordCategory };

export function allWords(): WordEntry[] {
  const out: WordEntry[] = [];
  for (const cat of WORD_CATEGORIES) for (const word of WORD_BANK[cat]) out.push({ word, category: cat });
  return out;
}

// One random answer, optionally restricted to a set of categories.
export function pickRandomWord(categories?: WordCategory[]): WordEntry {
  const cats = categories && categories.length ? categories : WORD_CATEGORIES;
  const pool: WordEntry[] = [];
  for (const cat of cats) for (const word of WORD_BANK[cat]) pool.push({ word, category: cat });
  return pool[Math.floor(Math.random() * pool.length)];
}
