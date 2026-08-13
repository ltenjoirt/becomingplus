// ─────────────────────────────────────────────────────────────────────────────
// Daily inspiration rotation.
//
// One inspiration per category per local calendar day, chosen by a PURE
// function of (category, local day). Nothing is stored, and that is the whole
// design — every requirement the feature has falls out of determinism:
//
//   stable all day .............. same inputs all day, so the same answer
//   survives a restart .......... nothing was in memory to lose
//   survives sign-out/in ........ the account is not an input
//   unchanged by rerenders ...... not a render-time random draw
//   unchanged by switching tabs . category is an input, not a trigger
//   history stays truthful ...... recomputing 9 August returns 9 August's item
//
// A stored assignment table would have to be written, migrated, synced, and
// repaired when it disagreed with itself. This cannot disagree with itself.
//
// ── No repeats before the cycle is done ──────────────────────────────────────
//
// Randomly picking each day would repeat within a week (birthday problem: at 50
// items a repeat is more likely than not after ~9 days). Instead each block of
// 50 days is a full PERMUTATION of the 50 items, seeded by the cycle number:
//
//   cycle = floor(dayIndex / 50)      which lap through the library
//   pos   = dayIndex mod 50           where in that lap
//   item  = permutation(category, cycle)[pos]
//
// So every item appears exactly once per lap, and each lap is shuffled
// differently. The only weak point is the boundary between laps, where the tail
// of one could lead the next; see SEAM_GUARD for how much of that is repaired
// and why it cannot be repaired completely.
// ─────────────────────────────────────────────────────────────────────────────

/** Items per category. Load-bearing: it is the length of a rotation cycle. */
export const CYCLE_LENGTH = 50;

/**
 * FNV-1a. Chosen because it is short, has no dependencies, and — unlike
 * anything seeded from a clock — returns the same number on every device and
 * every run, which is what makes the whole rotation reproducible.
 */
export function hashString(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** mulberry32 — a small, well-distributed, fully deterministic PRNG. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The order category `key` is visited in during lap `cycle`.
 *
 * A seeded Fisher-Yates, so it is a true permutation: every index exactly once.
 */
export function cyclePermutation(key: string, cycle: number, length: number): number[] {
  const rand = mulberry32(hashString(`${key}:${cycle}`));
  const out = Array.from({ length }, (_, i) => i);
  for (let i = length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = out[i]; out[i] = out[j]; out[j] = tmp;
  }
  return out;
}

/**
 * How far either side of a lap boundary the no-repeat guard reaches.
 *
 * Reshuffling every lap and never repeating inside a ROLLING fifty-day window
 * are mutually exclusive: the only sequence where every fifty consecutive days
 * are all distinct is one that repeats the same order forever. The brief asked
 * for a reshuffle, so the aligned lap is the guarantee, and this is how much of
 * the seam gets protected on top of it.
 *
 * With a guard of ten, nothing from the last ten days of a lap can appear in
 * the first ten of the next, which puts the minimum gap between any two
 * showings of the same inspiration at eleven days.
 */
const SEAM_GUARD = 10;

/**
 * The lap order, with near-repeats around the seam removed.
 *
 * Without this the item that closed lap N could open lap N+1 — the same card
 * two days running after fifty days of never repeating, which reads as a bug
 * precisely because the rest is so orderly.
 *
 * Repairs only touch the MIDDLE of the permutation, never the last `guard`
 * entries. That is what lets the previous lap's tail be read from
 * `cyclePermutation` directly instead of recursing back through every earlier
 * lap to find out what its repaired tail was.
 */
export function cycleOrder(key: string, cycle: number, length: number): number[] {
  const perm = cyclePermutation(key, cycle, length);
  if (cycle <= 0 || length < 8) return perm;

  const guard = Math.min(SEAM_GUARD, Math.floor(length / 4));
  const previousTail = new Set(
    cyclePermutation(key, cycle - 1, length).slice(length - guard),
  );

  // Walk the safe middle region once, swapping out any opener that would be a
  // near-repeat. The middle is `length - 2 * guard` wide and only `guard`
  // entries can need moving, so there is always somewhere to put them.
  let donor = guard;
  for (let i = 0; i < guard; i++) {
    if (!previousTail.has(perm[i])) continue;
    while (donor < length - guard && previousTail.has(perm[donor])) donor++;
    if (donor >= length - guard) break;
    const tmp = perm[i]; perm[i] = perm[donor]; perm[donor] = tmp;
    donor++;
  }
  return perm;
}

/**
 * Which item index category `key` shows on day `dayIndex`.
 *
 * `dayIndex` must be a LOCAL day number — see `localDayIndex` in lib/dailyCycle.
 * Using a UTC epoch day here would roll the card over mid-afternoon for users
 * west of Greenwich and after bedtime for users east of it.
 */
export function dailyIndex(key: string, dayIndex: number, length: number): number {
  if (length <= 0) return -1;
  const cycle = Math.floor(dayIndex / length);
  const pos   = ((dayIndex % length) + length) % length;
  return cycleOrder(key, cycle, length)[pos];
}
