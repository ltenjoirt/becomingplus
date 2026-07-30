// ── Sketch & Guess prompt library (Phase 3; expanded in Phase 10) ─────────────
// Curated, family-friendly, drawable prompts grouped by category. Each round the
// Artist is offered a few random picks. Kept intentionally concrete/visual so
// they're fun to draw and fair to guess.
// ──────────────────────────────────────────────────────────────────────────────

export type SketchCategory = "Relationship" | "Bible" | "Everyday" | "Funny" | "Seasonal";

export type SketchPrompt = { text: string; category: SketchCategory };

export const SKETCH_PROMPTS: Record<SketchCategory, string[]> = {
  Relationship: [
    "First Date", "Wedding", "Hug", "Date Night", "Holding Hands", "Road Trip", "Family Dinner",
    "Love Letter", "Proposal", "Slow Dance", "Movie Night", "Picnic", "Breakfast in Bed", "Anniversary",
    "Kiss", "Cozy Blanket", "Sharing Dessert", "Sunset Walk", "Wedding Ring", "Bouquet", "Heart",
    "Candlelight Dinner", "Beach Walk", "Coffee Date", "Stargazing", "Piggyback Ride", "Dancing",
    "Gift", "Bench for Two", "Shared Umbrella", "Hot Air Balloon", "Cooking Together", "Game Night",
    "Camping Together", "Ferris Wheel", "Love Note", "Newlyweds", "Honeymoon", "Porch Swing",
    "Greeting Card", "Rose", "Matching Sweaters", "Milkshake for Two", "Fireplace", "Wedding Cake",
    "Locket", "Park Bench", "Roller Skating", "Fishing Trip", "Sharing Headphones",
  ],
  Bible: [
    "Noah's Ark", "David and Goliath", "Cross", "Prayer", "Angel", "Shepherd", "Fish",
    "Dove", "Manger", "Fishing Boat", "Ten Commandments", "Garden of Eden", "Whale", "Crown of Thorns",
    "Lamb", "Star of Bethlehem", "Loaves and Fishes", "Rainbow Promise", "Burning Bush", "Moses' Staff",
    "Bread", "Grapevine", "Olive Branch", "Well", "Temple", "Scroll", "Crown", "Trumpet", "Harp",
    "Candle", "Bethlehem", "Wise Men", "Camel", "Donkey", "Palm Branch", "Fig Tree", "Mustard Seed",
    "Nativity", "Stone Tablets", "Sling", "Shield", "Sandals", "Lantern", "Empty Tomb", "Fishing Net",
    "Sheep", "Wheat", "Ladder", "Anchor", "Crown of Life",
  ],
  Everyday: [
    "Pizza", "Coffee", "Toothbrush", "Car", "Laundry", "Backpack", "Dog", "Cat",
    "Umbrella", "Sunglasses", "Bicycle", "Alarm Clock", "Sandwich", "House Keys", "Shopping Cart",
    "Ice Cream Cone", "Guitar", "Lamp", "Book", "Sneakers", "Phone", "Kettle", "Toaster", "Clock",
    "Scissors", "Envelope", "Pencil", "Hammer", "Ladder", "Broom", "Mug", "Spoon", "Fork", "Plate",
    "Frying Pan", "Watch", "Wallet", "Eyeglasses", "Hat", "T-Shirt", "Sock", "Chair", "Table", "Door",
    "Window", "Refrigerator", "Stove", "Shower", "Mailbox", "Vacuum",
  ],
  Funny: [
    "Dinosaur", "Alien", "Banana", "Penguin", "Pirate", "Chicken", "Robot",
    "Unicorn", "Ninja", "Sock Puppet", "Dancing Cactus", "Grumpy Cat", "Superhero", "Mermaid",
    "Rubber Duck", "Wizard", "Sneaky Raccoon", "Sloth", "Llama", "Narwhal", "Yeti", "Vampire", "Ghost",
    "Zombie", "Clown", "Jester", "Gnome", "Troll", "Dragon", "Frog Prince", "Talking Toaster",
    "Flying Pig", "Cat in a Box", "Party Parrot", "Disco Ball", "Sasquatch", "Kraken", "Cyclops",
    "Bubble Bath", "Banana Peel", "Mustache", "Googly Eyes", "Chicken Dance", "Space Hamster",
    "Wizard Hat", "Roller-skating Dog", "Grumpy Cloud", "Ninja Cat", "Superhero Hamster", "Alien Taco",
  ],
  Seasonal: [
    "Christmas Tree", "Pumpkin", "Fireworks", "Snowman", "Beach", "Turkey",
    "Easter Egg", "Sandcastle", "Falling Leaves", "Hot Cocoa", "Kite", "Campfire",
    "Sledding", "Sunflower", "Jack-o'-Lantern", "Gift Box", "Santa Hat", "Reindeer", "Snowflake",
    "Mistletoe", "Candy Cane", "Wreath", "Stocking", "Gingerbread Man", "Ornament", "Ice Skates",
    "Mittens", "Scarf", "Autumn Tree", "Scarecrow", "Bat", "Spider Web", "Witch Hat", "Cornucopia",
    "Pie", "Beach Ball", "Flip Flops", "Watermelon", "Popsicle", "Beach Umbrella", "Bonfire",
    "Snow Globe", "New Year Ball", "Party Hat", "Confetti", "Heart Balloon", "Shamrock", "Tulips",
    "Autumn Acorn", "Winter Cabin",
  ],
};

export const SKETCH_CATEGORIES = Object.keys(SKETCH_PROMPTS) as SketchCategory[];

function allPrompts(): SketchPrompt[] {
  const out: SketchPrompt[] = [];
  for (const cat of SKETCH_CATEGORIES) for (const text of SKETCH_PROMPTS[cat]) out.push({ text, category: cat });
  return out;
}

// N distinct random prompts (varied categories where possible) to offer the Artist.
export function pickPromptChoices(n = 3): SketchPrompt[] {
  const pool = allPrompts();
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const chosen: SketchPrompt[] = [];
  const seen = new Set<string>();
  for (const p of pool) {
    if (seen.has(p.text)) continue;
    seen.add(p.text); chosen.push(p);
    if (chosen.length === n) break;
  }
  return chosen;
}
