// ─────────────────────────────────────────────────────────────────────────────
// Us+ Home — Today's Priorities carousel: priority engine
//
// A reusable, pure sorter that orders the EXISTING carousel cards by what matters
// most to the couple right now. The carousel component never hardcodes order —
// it hands each card a category + urgency and this engine ranks them. Adding a
// future card is just assigning it a category here; no carousel rewrite.
//
// Lower rank = closer to the front. Sorting is STABLE, so cards that share a
// rank keep their existing order (e.g. the journey list's own dueToday-first
// tiering is preserved within a category).
// ─────────────────────────────────────────────────────────────────────────────

export type CarouselCategory =
  | "celebrate"   // 1: just completed / ready-to-view — briefly surfaced, then falls back
  | "checkin"     // 2: Daily Check-In not done by both partners
  | "devotional"  // 3: today's devotional not done
  | "challenge"   // 4: an active challenge needing attention
  | "tasks"       // 5: unfinished shared tasks (reserved — not a card in this carousel today)
  | "datenight"   // 6: date night scheduled / approaching
  | "gratitude"   // 7: today's gratitude not done — kept toward the middle
  | "other"       // 8: everything else (goals, fitness, …)
  | "done"        // completed-for-today / acknowledged — animates toward the back
  | "paused";     // paused — always last

// Base rank per priority category (the priority ORDER from the spec).
const CATEGORY_BASE: Record<CarouselCategory, number> = {
  celebrate:  100,
  checkin:    200,
  devotional: 300,
  challenge:  400,
  tasks:      500,
  datenight:  600,
  gratitude:  700,
  other:      800,
  done:      2000,
  paused:    3000,
};

// Within a category, how urgent the card is today (finer ordering).
export type CarouselUrgency = "action" | "waiting" | "nearly" | "idle";
const URGENCY_ADJ: Record<CarouselUrgency, number> = {
  action:  0,   // ready / due today — your move
  waiting: 10,  // you did your part, waiting on partner
  nearly:  20,  // close to complete
  idle:    30,  // nothing pressing
};

export type CarouselItemMeta = { category: CarouselCategory; urgency: CarouselUrgency };

export function carouselRank(m: CarouselItemMeta): number {
  return CATEGORY_BASE[m.category] + URGENCY_ADJ[m.urgency];
}

/**
 * Stable priority sort. `meta(item, index)` classifies each card; items are then
 * ordered by rank, ties broken by their original index so nothing jumps around
 * unnecessarily. Returns a NEW array; never mutates the input.
 */
export function sortByPriority<T>(
  items: T[],
  meta: (item: T, index: number) => CarouselItemMeta,
): T[] {
  return items
    .map((item, index) => ({ item, index, rank: carouselRank(meta(item, index)) }))
    .sort((a, b) => (a.rank - b.rank) || (a.index - b.index))
    .map((x) => x.item);
}
