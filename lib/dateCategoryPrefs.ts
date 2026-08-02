// ── Date preferences ⇄ Date Night Wheel bridge ───────────────────────────────
// Turns each partner's onboarding date picks into the Date Night Wheel's own
// category taxonomy, and combines both partners' choices into one weighted
// recommendation pool. Pure module (no React / Firebase) so the wheel screen,
// the preference gate/editor, and the couple context can all share it.
//
// Two representations meet here:
//   • constants/dateActivities.ts  → fine-grained ACTIVITIES the couple picks
//     during onboarding (coffee, hiking, bowling…), grouped by ActivityCategory.
//   • lib/dateIdeasDb.ts           → the wheel's own WheelCategory space (food,
//     outdoors, fun, …) that every date idea and wheel segment is keyed to.
//
// Model: each partner picks ACTIVITIES (interests) — in onboarding, the one-time
// wheel gate, and the in-wheel editor. Both partners' picks are combined into a
// couple interest profile (shared vs partner-only), and the wheel DERIVES its
// weighted WheelCategories from that profile.
// ─────────────────────────────────────────────────────────────────────────────

import { WheelCategory } from "./dateIdeasDb";
import { ActivityCategory, ACTIVITY_BY_ID } from "../constants/dateActivities";

// ── Activity taxonomy → Wheel taxonomy (topical, full 10-category space) ──────
// Coarse but stable: an activity's ActivityCategory decides its WheelCategory.
// ActivityCategory has no "home"/"budget" members, so those two wheel
// categories only ever come from a couple picking them directly in the editor.
const ACTIVITY_CATEGORY_TO_WHEEL: Record<ActivityCategory, WheelCategory> = {
  Food:          "food",
  Relaxing:      "romantic",
  Competitive:   "fun",
  Creative:      "creative",
  Outdoors:      "outdoors",
  Entertainment: "entertainment",
  Faith:         "faith",
  Fitness:       "adventure",
};

// The full set the gate / in-wheel editor offers, with display metadata. Order
// mirrors the wheel's own WHEEL_SEGMENTS ordering so the two feel consistent.
export type PickableCategory = { id: WheelCategory; label: string; icon: string };
export const PICKABLE_WHEEL_CATEGORIES: PickableCategory[] = [
  { id: "food",          label: "Food & Drink",  icon: "restaurant-outline"       },
  { id: "outdoors",      label: "Outdoors",       icon: "leaf-outline"             },
  { id: "fun",           label: "Fun & Games",    icon: "game-controller-outline"  },
  { id: "creative",      label: "Creative",       icon: "color-palette-outline"    },
  { id: "romantic",      label: "Romantic",       icon: "heart-outline"            },
  { id: "home",          label: "Night In",       icon: "home-outline"             },
  { id: "adventure",     label: "Adventure",      icon: "compass-outline"          },
  { id: "entertainment", label: "Entertainment",  icon: "film-outline"             },
  { id: "faith",         label: "Faith",          icon: "book-outline"             },
  { id: "budget",        label: "Free Fun",       icon: "gift-outline"             },
];

export function categoryLabel(cat: WheelCategory): string {
  return PICKABLE_WHEEL_CATEGORIES.find(c => c.id === cat)?.label ?? cat;
}

// ── Derive a partner's preferred WheelCategories from their activity ids ──────
// Deduplicated, order-stable (follows PICKABLE order). "custom:*" activities and
// unknown ids are ignored — they have no wheel category.
export function deriveWheelCategoriesFromActivities(activityIds: string[]): WheelCategory[] {
  const set = new Set<WheelCategory>();
  for (const id of activityIds ?? []) {
    const a = ACTIVITY_BY_ID[id];
    if (a) set.add(ACTIVITY_CATEGORY_TO_WHEEL[a.category]);
  }
  return PICKABLE_WHEEL_CATEGORIES.map(c => c.id).filter(c => set.has(c));
}

// ── Landing collapse: 10 topical categories → the 6 the visual wheel can land
// on (food, adventure, home, creative, entertainment, fun). The wheel screen
// prominently shows the segment it lands on, so a preferred category with no
// segment of its own is surfaced under its nearest landable segment instead. ──
export const LANDABLE_CATEGORIES: WheelCategory[] = [
  "food", "adventure", "home", "creative", "entertainment", "fun",
];

export const LANDING_COLLAPSE: Record<WheelCategory, WheelCategory> = {
  food:          "food",
  outdoors:      "adventure",
  fun:           "fun",
  creative:      "creative",
  romantic:      "home",
  home:          "home",
  adventure:     "adventure",
  entertainment: "entertainment",
  faith:         "home",
  budget:        "fun",
};

// ── Couple interest profile ───────────────────────────────────────────────────
// From each partner's own interest list (keyed by invite code) → the union
// (combined), the intersection (shared — picked by BOTH), and everything picked
// by only one partner (partnerOnly). Solo (0-1 partners): no one to share with,
// so every pick is treated as one-sided. Deterministic + order-stable so both
// devices compute the identical profile.
export function computeCoupleInterests(
  interestsByUser: Record<string, string[] | undefined>,
): { combined: string[]; shared: string[]; partnerOnly: string[] } {
  const lists = Object.values(interestsByUser ?? {}).map(l => (Array.isArray(l) ? l : []));
  const combined = [...new Set(lists.flat())];
  if (lists.length <= 1) return { combined, shared: [], partnerOnly: combined };
  const sets = lists.map(l => new Set(l));
  const shared = combined.filter(a => sets.every(s => s.has(a)));
  const sharedSet = new Set(shared);
  const partnerOnly = combined.filter(a => !sharedSet.has(a));
  return { combined, shared, partnerOnly };
}

// ── Weighted wheel categories from the couple interest profile ────────────────
// Shared interests' categories get the highest weight (2, prioritized); the
// categories of partner-only interests get a lower but meaningful weight (1), so
// both people still get turns. A category in both buckets keeps the higher
// weight. Output sorted by weight desc, then PICKABLE order.
export type WeightedCategory = { category: WheelCategory; weight: number };

export function combineInterestCategories(
  shared: string[], partnerOnly: string[],
): WeightedCategory[] {
  const weight = new Map<WheelCategory, number>();
  const apply = (ids: string[], w: number) => {
    for (const cat of deriveWheelCategoriesFromActivities(ids)) {
      weight.set(cat, Math.max(weight.get(cat) ?? 0, w));
    }
  };
  apply(partnerOnly, 1);
  apply(shared, 2);
  const order = PICKABLE_WHEEL_CATEGORIES.map(c => c.id);
  return [...weight.entries()]
    .map(([category, w]) => ({ category, weight: w }))
    .sort((a, b) => b.weight - a.weight || order.indexOf(a.category) - order.indexOf(b.category));
}

// The idea-pool categories to draw from once the wheel lands on `segmentCat`:
// the landed category itself, plus any preferred categories that collapse into
// it (e.g. landing on "adventure" also surfaces a couple's "outdoors" ideas).
export function poolCategoriesFor(
  segmentCat: WheelCategory, preferred: WheelCategory[],
): WheelCategory[] {
  const cats = new Set<WheelCategory>([segmentCat]);
  for (const p of preferred) if (LANDING_COLLAPSE[p] === segmentCat) cats.add(p);
  return [...cats];
}
