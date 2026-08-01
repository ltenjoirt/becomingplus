import { Ionicons } from "@expo/vector-icons";

// Shared reward/consequence content bank — the stable pool the shuffle-bag
// randomizer (lib/outcomeRandomizer.ts) draws from. Kept separate from
// GoalWizard's WagerOption list (which also merges in preset packs + custom
// user-authored items) because the randomizer needs one fixed set of ids to
// track "already used this cycle" against.

export type OutcomePoolItem = {
  id:    string;
  label: string;
  icon:  keyof typeof Ionicons.glyphMap;
  // Optional helper text shown under the option when it's selected — used for
  // the open-ended "winner chooses" options so couples know to agree on the
  // actual reward/consequence together.
  description?: string;
};

// Fun, competitive, and memorable — winning should feel rewarding and losing
// should sting a little (in a lighthearted way). A mix of playful winner perks,
// small treats/money (coffee, dessert, lunch, a sub-$25 gift, date night), and
// mildly-inconvenient chores, with a few relationship/faith options too. The
// ONLY hard lines: no public embarrassment, nothing degrading, nothing that
// could breed real resentment.
export const REWARD_POOL: OutcomePoolItem[] = [
  // Fun & competitive winner perks
  { id: "r-passenger",  label: "Passenger Princess/King for the Day", icon: "car-sport-outline" },
  { id: "r-tv",         label: "Control the TV Remote Tonight", icon: "tv-outline" },
  { id: "r-dj",         label: "DJ for the Next Drive",     icon: "musical-notes-outline" },
  { id: "r-music",      label: "Winner Picks the Music",    icon: "headset-outline" },
  { id: "r-bedside",    label: "Better Side of the Bed Tonight", icon: "bed-outline" },
  { id: "r-adventure",  label: "Choose the Next Adventure", icon: "compass-outline" },
  { id: "r-choose",     label: "Choose Your Reward",        icon: "sparkles-outline",
    description: "The winner chooses any reasonable reward you both agree on." },
  { id: "r-challenge",  label: "Choose the Next Challenge", icon: "trophy-outline" },
  { id: "r-movie",      label: "Movie Night Pick",          icon: "film-outline" },
  { id: "r-dinner",     label: "Choose Tonight's Dinner",   icon: "pizza-outline" },
  { id: "r-dessert",    label: "Winner Chooses Dessert",    icon: "ice-cream-outline" },
  { id: "r-hobby",      label: "Extra Hobby Time",          icon: "game-controller-outline" },
  // Pampered winner (partner does the work)
  { id: "r-bed",        label: "Breakfast in Bed",          icon: "sunny-outline" },
  { id: "r-massage",    label: "Back Massage",              icon: "hand-left-outline" },
  { id: "r-coffee",     label: "Coffee of Your Choice",     icon: "cafe-outline" },
  { id: "r-cook",       label: "Partner Cooks Your Favorite Meal", icon: "restaurant-outline" },
  { id: "r-chore",      label: "One Free Chore Pass",       icon: "checkmark-done-outline" },
  { id: "r-sleep",      label: "Sleep In Tomorrow",         icon: "moon-outline" },
  // Romance
  { id: "r-date",       label: "Plan the Next Date Night",  icon: "heart-outline" },
];

export const CONSEQUENCE_POOL: OutcomePoolItem[] = [
  // Household / punishments (mildly inconvenient — losing should sting)
  { id: "c-dishes",   label: "Do All the Dishes Tonight", icon: "water-outline" },
  { id: "c-cook",     label: "Cook Dinner Tonight",       icon: "pizza-outline" },
  { id: "c-laundry",  label: "Fold All the Laundry",      icon: "shirt-outline" },
  { id: "c-vacuum",   label: "Vacuum the House",          icon: "home-outline" },
  { id: "c-bath",     label: "Clean the Bathroom",        icon: "sparkles-outline" },
  { id: "c-trash",    label: "Take Out the Trash",        icon: "trash-outline" },
  { id: "c-kitchen",  label: "Clean the Kitchen",         icon: "restaurant-outline" },
  { id: "c-car",      label: "Wash the Car",              icon: "car-outline" },
  { id: "c-bedtime",  label: "Take Over Bedtime Tonight", icon: "moon-outline" },
  { id: "c-mealprep", label: "Meal Prep Tomorrow",        icon: "nutrition-outline" },
  { id: "c-grocery",  label: "Grocery Run",               icon: "cart-outline" },
  // Small treats / money (inexpensive)
  { id: "c-coffee",   label: "Buy Your Partner Coffee",   icon: "cafe-outline" },
  { id: "c-dessert",  label: "Buy Dessert",               icon: "ice-cream-outline" },
  { id: "c-lunch",    label: "Buy Lunch",                 icon: "fast-food-outline" },
  { id: "c-drink",    label: "Buy Their Favorite Drink",  icon: "wine-outline" },
  { id: "c-datenight", label: "Pay for Date Night",       icon: "card-outline" },
  { id: "c-gift",     label: "Surprise Gift (Under $25)", icon: "gift-outline" },
  // Winner's choice — open-ended, agreed on together (never auto-assigned)
  { id: "c-winnerchoose", label: "Winner Chooses the Consequence", icon: "trophy-outline",
    description: "The winner chooses a fun, respectful consequence that both partners agree on." },
  // Funny / random
  { id: "c-hat",      label: "Wear the Goofy Hat at Dinner", icon: "happy-outline" },
  { id: "c-compliments", label: "Compliment the Winner 10 Times", icon: "chatbubbles-outline" },
  { id: "c-breakfast", label: "Serve Breakfast in Bed Tomorrow", icon: "sunny-outline" },
  { id: "c-massage",  label: "Give a 5-Minute Massage",   icon: "hand-left-outline" },
  // A couple of relationship / faith options
  { id: "c-pray",     label: "Pray Together Tonight",     icon: "book-outline" },
  { id: "c-devotional", label: "Read a Devotional Together", icon: "bookmark-outline" },
];
