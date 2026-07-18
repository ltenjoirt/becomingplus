import { Ionicons } from "@expo/vector-icons";

// Chore Relay pool — used by the Chore Relay mini-game
// (components/ChoreRelaySetup.tsx / components/ChoreRaceGameScreen.tsx).
// Both partners race through the SAME checklist, chosen by the challenge
// creator at setup time — nothing here is randomly assigned per player.

export type ChorePoolItem = {
  id:    string;
  label: string;
  icon:  keyof typeof Ionicons.glyphMap;
};

export const CHORE_POOL: ChorePoolItem[] = [
  { id: "dishes",    label: "Dishes",           icon: "restaurant-outline" },
  { id: "laundry",   label: "Laundry",          icon: "shirt-outline" },
  { id: "vacuum",    label: "Vacuum",           icon: "sparkles-outline" },
  { id: "sweep",     label: "Sweep",            icon: "brush-outline" },
  { id: "mop",       label: "Mop",              icon: "water-outline" },
  { id: "make-bed",  label: "Make Bed",         icon: "bed-outline" },
  { id: "trash",     label: "Take Out Trash",   icon: "trash-outline" },
  { id: "bathroom",  label: "Clean Bathroom",   icon: "flower-outline" },
  { id: "groceries", label: "Grocery Shopping", icon: "cart-outline" },
  { id: "cook",      label: "Cook Dinner",      icon: "flame-outline" },
  { id: "pets",      label: "Feed Pets",        icon: "paw-outline" },
  { id: "yard",      label: "Yard Work",        icon: "leaf-outline" },
  { id: "dust",      label: "Dust",             icon: "cloud-outline" },
  { id: "car-wash",  label: "Car Wash",         icon: "car-outline" },
  { id: "organize",  label: "Organize Room",    icon: "cube-outline" },
  { id: "budget",    label: "Budget / Bills",   icon: "wallet-outline" },
  { id: "toys",      label: "Pick Up Toys",     icon: "gift-outline" },
  { id: "counters",  label: "Wipe Counters",    icon: "hand-left-outline" },
  { id: "kitchen",   label: "Clean Kitchen",    icon: "home-outline" },
  { id: "mail",      label: "Check Mail",       icon: "mail-outline" },
];
