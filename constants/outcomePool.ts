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
};

export const REWARD_POOL: OutcomePoolItem[] = [
  { id: "r-date",    label: "Plan a Date Night",   icon: "heart-outline" },
  { id: "r-movie",   label: "Movie Night Pick",    icon: "film-outline" },
  { id: "r-dinner",  label: "Pick Dinner",         icon: "restaurant-outline" },
  { id: "r-massage", label: "Full Body Massage",   icon: "heart-circle-outline" },
  { id: "r-bed",     label: "Breakfast in Bed",    icon: "sunny-outline" },
  { id: "r-sleep",   label: "Sleep In",            icon: "moon-outline" },
  { id: "r-chore",   label: "Chore-Free Night",    icon: "home-outline" },
  { id: "r-dessert", label: "Dessert Run",         icon: "ice-cream-outline" },
  { id: "r-gift",    label: "Surprise Gift",       icon: "gift-outline" },
];

export const CONSEQUENCE_POOL: OutcomePoolItem[] = [
  { id: "c-dishes",  label: "Dishes for a Week",   icon: "water-outline" },
  { id: "c-laundry", label: "All Laundry",         icon: "shirt-outline" },
  { id: "c-car",     label: "Wash the Car",        icon: "car-outline" },
  { id: "c-cook",    label: "Cook Dinner",         icon: "restaurant-outline" },
  { id: "c-grocery", label: "Solo Grocery Run",    icon: "cart-outline" },
  { id: "c-trash",   label: "Trash Duty",          icon: "trash-outline" },
  { id: "c-bath",    label: "Scrub Bathrooms",     icon: "flash-outline" },
  { id: "c-massage", label: "Foot Massage",        icon: "hand-left-outline" },
  { id: "c-post",    label: "Embarrassing Post",   icon: "camera-outline" },
];
