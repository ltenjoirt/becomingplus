// ─────────────────────────────────────────────────────────────────────────────
// WORDS TO CARRY — which quote today is.
//
// Content lives in constants/christianQuotes; choosing lives here. Same split
// as every other daily selection in the app, and for the same reason: the words
// can be edited without touching the rules.
//
// ── The quote belongs to the identity ────────────────────────────────────────
//
// It did not, at first. The main screen drew from one global pool because a
// quote is worth carrying for who said it rather than for matching today's
// word — which reads well as an argument and produced a Courageous morning
// followed by a quote about household budgeting.
//
// So the pool is now the identity's. Every quote is hand-tagged in
// constants/christianQuotes; there is no keyword matching at runtime and no
// similarity score. `quotesForIdentity` is the only way into the library, and
// it cannot return a quote nobody tagged for that word.
//
// ── One quote per local day, and no state ────────────────────────────────────
//
// The choice is a pure function of the local date key. Nothing is written down,
// nothing is read back, and there is no "last shown" record to fall out of sync
// — closing the app at 9am and reopening it at 8pm finds the same quote because
// it is the same date, not because anything remembered it.
//
// ── Why a stride rather than a hash ──────────────────────────────────────────
//
// Hashing the date into the list is the obvious approach and it repeats: a hash
// spreads uniformly, which for 25 quotes means a collision every few days —
// yesterday's words showing up again tomorrow. Walking the list by a stride
// COPRIME with its length visits every quote exactly once before any of them
// comes round again, so "avoid recently displayed" is a property of the
// arithmetic instead of a filter that has to be maintained.
//
// With 25 quotes, that is a 25-day cycle.
// ─────────────────────────────────────────────────────────────────────────────

import {
  CHRISTIAN_QUOTES, WORDS_TO_CARRY_LABEL, type ChristianQuote,
} from "../constants/christianQuotes";
import type { SaveableCard } from "./carrySaved";

/**
 * How far the list advances each day.
 *
 * Must be coprime with the number of quotes or the cycle is short: a stride
 * sharing a factor with the length visits only some of the list and repeats
 * early. `wordsToCarryCycleOk` checks it, and a test asserts it — adding a
 * 28th quote must not silently shorten the rotation.
 */
export const QUOTE_STRIDE = 7;

/**
 * The smallest pool an identity may rotate through.
 *
 * Below this, the same handful of quotes would come round every few days and
 * the feature would read as repetitive. An identity with fewer specific quotes
 * is topped up from the ones tagged `universal` — reviewed as fitting for any
 * identity — rather than from the library at large. Nothing untagged is ever
 * shown, which is the rule this whole module exists to keep.
 */
export const MIN_POOL = 6;

/**
 * The quotes eligible for an identity, in library order.
 *
 * Specific tags first, then the universal ones, and the universal ones only if
 * the specific pool is too small to rotate. That ordering is what makes the
 * pool genuinely change when the identity changes: a word with enough of its
 * own quotes draws only on those.
 *
 * With no identity — a day where BECOME was never answered — the pool is the
 * universal set. Those are the quotes that were reviewed against every word,
 * so they are the right answer when there is no word at all.
 */
export function quotesForIdentity(
  identity?: string | null,
  quotes: readonly ChristianQuote[] = CHRISTIAN_QUOTES,
): ChristianQuote[] {
  const word = identity?.trim().toLowerCase();
  const universal = quotes.filter(q => q.universal);
  if (!word) return universal;

  const specific = quotes.filter(q =>
    q.identities.some(i => i.toLowerCase() === word));
  if (specific.length >= MIN_POOL) return specific;
  return [...specific, ...universal];
}

/** Whether a quote was tagged — specifically or universally — for an identity. */
export function taggedFor(q: ChristianQuote, identity: string): boolean {
  const word = identity.trim().toLowerCase();
  return !!q.universal || q.identities.some(i => i.toLowerCase() === word);
}

/** Greatest common divisor. The one thing the stride rule needs. */
function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/**
 * The stride to walk a pool of `n` quotes by.
 *
 * A fixed 7 was correct while there was one library of fifty. Pools are
 * per-identity now and any size, and a stride sharing a factor with the pool
 * visits only part of it — a pool of exactly seven, walked by seven, shows the
 * SAME quote every day forever.
 *
 * So the stride is the first of these that is coprime with the pool. It is
 * still fixed for a given size, so the choice is deterministic and no state is
 * involved; it just stops being wrong for sizes that divide into 7.
 */
export function strideFor(n: number): number {
  for (const s of [QUOTE_STRIDE, 5, 3, 2]) if (n > s && gcd(n, s) === 1) return s;
  return 1;
}

/** True when the stride visits every quote before repeating any. */
export function wordsToCarryCycleOk(
  count = CHRISTIAN_QUOTES.length,
  stride = strideFor(count),
): boolean {
  return count > 0 && gcd(count, stride) === 1;
}

/** How long an identity's rotation runs before a quote comes round again. */
export function cycleLengthFor(identity?: string | null): number {
  return quotesForIdentity(identity).length;
}

/**
 * A day number for a local date key, counting from a fixed point.
 *
 * Built from the calendar parts rather than a Date, so it cannot pick up a
 * timezone offset: "2026-08-29" means the same day everywhere, which is exactly
 * what a LOCAL date key already is. Days-from-civil, the standard algorithm.
 */
export function dayNumber(dateKey: string): number {
  const [ys, ms, ds] = dateKey.slice(0, 10).split("-");
  const y = Number(ys), m = Number(ms), d = Number(ds);
  if (!y || !m || !d) return 0;
  const yy = m <= 2 ? y - 1 : y;
  const era = Math.floor(yy / 400);
  const yoe = yy - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

/**
 * The local date key a day number refers to. The inverse of `dayNumber`.
 *
 * Needed so "the days before this one" can be expressed as dates again and run
 * through the same selection everything else uses — rather than a second copy
 * of the arithmetic that could disagree with it.
 *
 * Civil-from-days, the standard algorithm.
 *
 * @param n Days since 1970-01-01.
 * @returns The date key, YYYY-MM-DD.
 */
export function dateKeyForDayNumber(n: number): string {
  const z = Math.floor(n) + 719468;
  const era = Math.floor((z >= 0 ? z : z - 146096) / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const y = yoe + era * 400;
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp + (mp < 10 ? 3 : -9);
  const yy = y + (m <= 2 ? 1 : 0);
  return `${String(yy).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/**
 * Today's quote.
 *
 * Never null while any quote is shipped, so the main screen has no empty branch
 * to design for. `null` only if the library itself is emptied.
 */
export function wordsToCarryFor(
  dateKey: string,
  identity?: string | null,
  quotes: readonly ChristianQuote[] = CHRISTIAN_QUOTES,
): ChristianQuote | null {
  // The first of the day's stack, so there is ONE rule about what today holds
  // rather than two that could drift apart. Every caller that wants a single
  // quote — the share card, a widget, a test — gets the one the reader opens on.
  return wordsToCarryStack(dateKey, identity, STACK_SIZE, quotes)[0] ?? null;
}

/**
 * How many quotes a day offers.
 *
 * Five is the design. An identity with fewer eligible quotes than that shows
 * only what it actually has — padding the stack from outside the identity's
 * pool is the one thing this module exists to prevent, and a placeholder in a
 * quotation is worse than a shorter stack.
 */
export const STACK_SIZE = 5;

/**
 * Today's five quotes, in the order they are read.
 *
 * ── Blocks of the same walk ──────────────────────────────────────────────────
 *
 * The single-quote version walked the pool one step per day: position
 * `day × stride`. Five a day is the same walk taken five positions at a time,
 * so day 0 reads positions 0-4 of the sequence, day 1 reads 5-9, and so on. The
 * sequence itself is unchanged — it is still a stride coprime with the pool, so
 * it still visits every quote exactly once before any of them comes round
 * again. Only the size of each day's bite changed.
 *
 * That is what makes both rules hold at once: no quote repeats WITHIN a day
 * (the five positions are distinct), and none repeats ACROSS days until the
 * pool has cycled (the walk never revisits a position early).
 *
 * ── Still no state ───────────────────────────────────────────────────────────
 *
 * A pure function of the date key and the identity, exactly as before. The five
 * quotes and their order survive closing the app, force-quitting it and
 * reinstalling it, because nothing was written down to survive — they are
 * recomputed identically. Tomorrow is a different date and therefore a
 * different block.
 *
 * @param dateKey The LOCAL calendar date, YYYY-MM-DD.
 * @param identity The word this day was built on.
 * @param size How many to offer. Clamped to the pool.
 * @param quotes The library, injectable for tests.
 * @returns Between 0 and `size` quotes, all tagged for the identity.
 */
export function wordsToCarryStack(
  dateKey: string,
  identity?: string | null,
  size: number = STACK_SIZE,
  quotes: readonly ChristianQuote[] = CHRISTIAN_QUOTES,
): ChristianQuote[] {
  const pool = quotesForIdentity(identity, quotes);
  const n = pool.length;
  if (n === 0) return [];

  // An identity with fewer eligible quotes than the stack shows all of them and
  // nothing else. The counter reads "1 of 3" and that is the honest number.
  const take = Math.min(Math.max(1, Math.floor(size)), n);
  const stride = strideFor(n);
  // Modulo of a negative day number (a date before 1970) would index backwards,
  // so it is normalised. Not reachable from the app clock; cheap to be right.
  const start = dayNumber(dateKey) * take;

  const out: ChristianQuote[] = [];
  for (let k = 0; k < take; k++) {
    const i = (((start + k) * stride) % n + n) % n;
    out.push(pool[i]);
  }
  return out;
}

/**
 * The quotes shown over the `days` days BEFORE this one, most recent first.
 *
 * The recent-repeat rule is checkable rather than assumed: `wordsToCarryFor`
 * never returns something in this list for any window shorter than the cycle,
 * and a test walks a year of dates proving it.
 */
export function recentWordsToCarry(
  dateKey: string,
  days: number,
  identity?: string | null,
  quotes: readonly ChristianQuote[] = CHRISTIAN_QUOTES,
): ChristianQuote[] {
  const pool = quotesForIdentity(identity, quotes);
  if (pool.length === 0) return [];
  // Whole days, most recent first — every quote each of those days offered, not
  // just its first. A day shows five now, so "was this shown recently" has to
  // ask about five.
  const out: ChristianQuote[] = [];
  const today = dayNumber(dateKey);
  for (let back = 1; back <= days; back++) {
    const key = dateKeyForDayNumber(today - back);
    out.push(...wordsToCarryStack(key, identity, STACK_SIZE, quotes));
  }
  return out;
}

/**
 * A saved quote's id.
 *
 * Prefixed so it cannot collide with a Carry piece's content-addressed id, and
 * built from the quote's own stable id rather than its words — saving the same
 * quote twice is the same entry, on any day, from any screen.
 */
export function quoteSaveId(quoteId: string): string {
  return `quote_${quoteId}`;
}

/**
 * A quote, in the shape the saved store takes.
 *
 * Built here rather than at the screen so the label, the id and the attribution
 * are decided once — the Saved page renders whatever was stored, and a quote
 * saved without its speaker could never get one back.
 */
export function quoteSaveCard(q: ChristianQuote): SaveableCard {
  return {
    id: quoteSaveId(q.id),
    kind: "quote",
    label: WORDS_TO_CARRY_LABEL,
    text: q.text,
    attribution: q.speaker,
  };
}

/**
 * What goes out when a quote is shared as text.
 *
 * The fallback only — the primary share is always the PNG. Kept here beside the
 * selection so the attribution travels with the words in every form.
 */
export function quoteShareText(q: ChristianQuote): string {
  return [`“${q.text}”`, "", `— ${q.speaker}`, "", "Becoming+"].join("\n");
}
