// ─────────────────────────────────────────────────────────────────────────────
// CARRY — the one truth Becoming+ draws out of today's Scripture.
//
// Pure and dependency-free, in the same shape as `lib/becomingActions.ts`:
// content lives in constants, selection lives here.
//
// ── CARRY is given, not chosen ───────────────────────────────────────────────
//
// BECOME is the user's decision. Everything after it is Becoming+ building the
// day around that decision, so this step hands over one statement rather than a
// menu. A list here would make the Foundation two decisions about the same
// thing, and would let the user pick a truth their Scripture never said.
//
// ── What it is derived from ──────────────────────────────────────────────────
//
//   the identity  →  the themes it is about        (lib/identityScripture)
//   the Scripture →  the themes the passage holds  (constants/proverbs)
//   the OVERLAP   →  the truth
//
// The shared theme is the reason the verse was chosen in the first place, so
// building the truth from it is what keeps RECEIVE and CARRY saying the same
// thing. "Patient" + a verse about being slow to anger yields a truth about not
// reacting — never a truth about money that happens to be in the same chapter.
//
// ── It is Becoming+'s words, never Scripture ─────────────────────────────────
//
// THEME_TRUTHS is our writing. It is rendered as a plain statement — no quote
// marks, no reference — because a paraphrase presented as a quotation is the
// one thing this feature must never do. The verse is on the screen before it,
// in its own card, credited.
//
// ── Stable for the whole day ─────────────────────────────────────────────────
//
// Derived from the date key and the passage id. No clock, no randomness: the
// same day and the same verse always produce the same truth, so leaving CARRY
// and coming back cannot change what the user is carrying.
// ─────────────────────────────────────────────────────────────────────────────

import type { ProverbPassage, ProverbTheme } from "../constants/proverbs";
import { THEME_TRUTHS } from "../constants/todayContent";
import { themesForIdentity } from "./identityScripture";

export type CarryTruth = {
  text: string;
  /** The theme the identity and the Scripture share. Why this truth, in a word. */
  theme: ProverbTheme;
};

/** A small stable hash — the truth must not change under the user mid-day. */
function seedOf(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

/**
 * The theme CARRY speaks from: what the identity and the passage agree on.
 *
 * Walks the identity's themes in order of centrality and takes the first the
 * passage also holds. When they share nothing — only possible when the verse
 * came from the date-based fallback rather than from the identity — the
 * passage's own leading theme wins, because the truth must always describe the
 * Scripture the user just read.
 */
export function carryThemeFor(
  passage: ProverbPassage,
  identity?: string | null,
): ProverbTheme | null {
  const wanted = themesForIdentity(identity);
  const shared = wanted.find(t => passage.themes.includes(t));
  return shared ?? passage.themes[0] ?? null;
}

/**
 * Today's truth. ONE statement, given.
 *
 * Returns null only for a passage carrying no themes at all, which no shipped
 * passage does; callers treat that as "no truth available" rather than
 * inventing one.
 */
export function carryTruthFor(o: {
  passage: ProverbPassage | null | undefined;
  identity?: string | null;
  dateKey: string;
}): CarryTruth | null {
  if (!o.passage) return null;
  const theme = carryThemeFor(o.passage, o.identity);
  if (!theme) return null;

  const pool = THEME_TRUTHS[theme];
  if (!pool?.length) return null;

  // Rotates with the day and the passage, so the same theme two weeks apart is
  // not word-for-word the same morning.
  const i = seedOf(`${o.dateKey}:${o.passage.id}`) % pool.length;
  return { text: pool[i], theme };
}
