// ─────────────────────────────────────────────────────────────────────────────
// CARRY IT WITH YOU — building the day's prompts from the identity.
//
// The morning flow ends at GO LIVE IT. This is what comes after it, and it is
// NOT another step: a place the user returns to at 11am, or in a queue at 4pm,
// whenever they need reminding who they said they were becoming today.
//
// ── One prompt, one screen ───────────────────────────────────────────────────
//
// What this returns is a running order, not a page. The Carry screen gives each
// card the whole screen and the user swipes vertically for the next one. That
// is the difference between something read once and something returned to: a
// long column of thoughts is an article, and nobody reopens an article at 4pm.
//
// Content lives in constants/carryContent; selection lives here. Same split as
// `lib/carryTruths` and `lib/becomingActions`, and for the same reason: the
// words can be edited without touching the rules, and the rules can be tested
// without reading the words.
//
// ── The identity is the anchor, always ───────────────────────────────────────
//
//   Kind        → the feed is about kindness
//   Patient     → the feed is about patience
//   Disciplined → the feed is about discipline
//
// There is no path through this module that reaches content the identity did
// not select. A built-in word uses its own hand-written pieces first; a typed
// identity ("more patient with my kids") resolves to themes through the same
// matcher RECEIVE uses, and draws from those. When even that finds nothing, the
// fallback is three named themes — still a defensible connection, never a
// random pool of motivation.
//
// ── Three kinds, and no Scripture ────────────────────────────────────────────
//
// THOUGHT, TIP, SPEAK LIFE. Scripture leads in Today's Foundation and is
// deliberately not repeated here: a verse card turned Carry into a second
// devotional, when what it is for is a few seconds of reinforcement. The
// selection machinery for it is gone rather than disabled, so there is no way
// to reach a verse from this module at all.
//
// ── Fixed for the whole day ──────────────────────────────────────────────────
//
// Every choice is a pure function of the local date key and the identity. No
// clock, no randomness: closing the app and reopening it at teatime finds the
// same feed in the same order, which is what makes it something a user can come
// back to rather than a slot machine.
// ─────────────────────────────────────────────────────────────────────────────

import type { ProverbTheme } from "../constants/proverbs";
import {
  identityPiecesFor, THEME_CARRY, CARRY_LABELS, CARRY_FALLBACK_THEMES,
  type CarryKind, type CarryPiece,
} from "../constants/carryContent";
import { builtInIdentityWord, themesForIdentity } from "./identityScripture";

export type CarryCardKind = CarryKind;

export type CarryCard = {
  /**
   * Stable for the PIECE, not for its position.
   *
   * Derived from the text itself (or, for Scripture, the passage id), so the
   * same thought carries the same id whoever draws it and whenever. That is
   * what makes it safe to save: a positional id — `carry_thought_3` — would
   * quietly point at a different sentence tomorrow, and a saved prompt that
   * changes its own words is worse than no saving at all.
   */
  id: string;
  kind: CarryCardKind;
  /** THOUGHT, TIP or SPEAK LIFE. */
  label: string;
  text: string;
};

/**
 * The order the cards are handed out in.
 *
 * ONE per screen, so this is a running order rather than a layout. A thought
 * opens it because that is the one to hold; a tip follows because the day is
 * still in front of them; an affirmation closes each round because it is the
 * one the user says rather than reads.
 *
 * The three rotate rather than grouping, so the feed never becomes three
 * thoughts and then three practices — and a slot whose pool has run dry is
 * skipped rather than padded with a repeat.
 */
const SEQUENCE: CarryCardKind[] = [
  "thought", "tip", "speak_life",
  "thought", "tip", "speak_life",
  "thought", "tip", "speak_life",
];

/** A small stable hash. The feed must not re-roll under the user mid-day. */
function seedOf(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

/**
 * A piece's permanent id, from its own words.
 *
 * Content-addressed on purpose: nothing has to be numbered by hand, reordering
 * a table cannot re-point a saved prompt at a different sentence, and the id
 * survives the piece moving between the identity and theme tables. Editing the
 * text is a new piece, which is the honest answer — the words are the thing
 * that was saved.
 */
export function carryPieceId(kind: CarryCardKind, text: string): string {
  return `carry_${kind}_${seedOf(text).toString(36)}`;
}

/**
 * Words that carry no meaning for the purpose of spotting a repeat.
 *
 * Deliberately small. The point is to notice that "I keep my promises to
 * myself" and "I keep the promise I made to myself" are the same card, not to
 * do linguistics.
 */
const FILLER = new Set([
  "i", "a", "an", "the", "to", "my", "me", "you", "your", "is", "are", "be",
  "am", "and", "or", "of", "it", "its", "that", "this", "in", "on", "at",
  "for", "with", "not", "do", "does", "can", "could", "will", "would", "have",
  "has", "had", "if", "when", "what", "so", "as", "but",
]);

/** The words that actually carry the sentence, crudely stemmed. */
function significant(text: string): Set<string> {
  const out = new Set<string>();
  for (let w of text.toLowerCase().match(/[a-z']+/g) ?? []) {
    if (FILLER.has(w)) continue;
    for (const suffix of ["ing", "es", "ed", "s"]) {
      if (w.length > 4 && w.endsWith(suffix)) { w = w.slice(0, -suffix.length); break; }
    }
    // A trailing "e" as well, so "promise" and "promises" both reach "promis".
    // Without it the most common near-duplicate — a singular against its own
    // plural — reads as two different words.
    if (w.length > 4 && w.endsWith("e")) w = w.slice(0, -1);
    out.add(w);
  }
  return out;
}

/**
 * How much two cards say the same thing, 0 to 1.
 *
 * Jaccard overlap of the significant words. A crude measure, and crude is
 * right: it is a backstop against two near-identical cards landing in the same
 * day's feed, not a judgement about writing.
 */
export function carrySimilarity(a: string, b: string): number {
  const A = significant(a), B = significant(b);
  if (A.size === 0 || B.size === 0) return 0;
  let shared = 0;
  for (const w of A) if (B.has(w)) shared++;
  return shared / (A.size + B.size - shared);
}

/**
 * Above this, two cards are treated as the same card.
 *
 * The identity and theme tables are written to have no overlap at all (a test
 * asserts it), so in practice nothing is ever dropped here. It exists because
 * the two tables are edited independently, and a day that showed the same
 * thought twice in nine cards would be the most obvious possible flaw.
 */
export const CARRY_SIMILAR_ENOUGH = 0.6;

/** Rotate a list by the day's seed, so the same identity varies across days. */
function rotate<T>(items: readonly T[], seed: number): T[] {
  if (items.length === 0) return [];
  const at = seed % items.length;
  return [...items.slice(at), ...items.slice(0, at)];
}

/**
 * The themes this identity is about.
 *
 * Exactly what RECEIVE resolved, so the feed and the morning's Scripture are
 * reasoning from the same description of the word. The fallback is reached only
 * by an identity the matcher recognises nothing in.
 */
export function carryThemesFor(identity?: string | null): ProverbTheme[] {
  const themes = themesForIdentity(identity);
  return themes.length > 0 ? themes : [...CARRY_FALLBACK_THEMES];
}

/**
 * Every piece available for this identity, best first.
 *
 * The identity's own hand-written pieces lead — they are the exact word the
 * user chose. Its themes follow, in order of centrality, which is what gives a
 * built-in identity more than six pieces and a typed one anything at all.
 * Anything that repeats what an earlier piece already said is dropped — exact
 * matches, and near ones (see `carrySimilarity`), so a theme shared by two
 * entries cannot print the same idea twice in one day.
 */
export function carryPiecesFor(identity: string | null | undefined, seed: number): CarryPiece[] {
  // From whichever table holds this identity — the new four-group library, or
  // the legacy one for identities not yet moved. Feed groups only: there is no
  // path from here to an identity's Foundation Scripture.
  //
  // Rotated WITHIN each kind rather than across the flattened list. Rotating
  // the flat array only moves where it starts, so the thought queue kept
  // filling from the first three quotes every day however many were written —
  // eight quotes and the same three showing. Per-kind rotation is what makes
  // writing more content actually produce a different day.
  const pieces = identityPiecesFor(builtInIdentityWord(identity));
  const own = (["thought", "tip", "speak_life"] as const)
    .flatMap(kind => rotate(pieces.filter(p => p.kind === kind), seed));

  // Only the themes the identity leads with. The tail of the list is what a
  // word merely touches, and content drawn from there stops sounding like the
  // word the user actually chose.
  const themed = carryThemesFor(identity)
    .slice(0, 3)
    .flatMap(t => rotate(THEME_CARRY[t] ?? [], seed));

  // Exact repeats, and near ones. A feed of nine cards has no room to say the
  // same thing twice in slightly different words.
  const kept: CarryPiece[] = [];
  for (const piece of [...own, ...themed]) {
    const repeat = kept.some(k =>
      k.text === piece.text || carrySimilarity(k.text, piece.text) >= CARRY_SIMILAR_ENOUGH);
    if (!repeat) kept.push(piece);
  }
  return kept;
}

export type CarryFeedInput = {
  identity?: string | null;
  /** The local day. The feed is fixed for its whole length. */
  dateKey: string;
  /**
   * Kept for callers that still pass it, and deliberately unused.
   *
   * The feed no longer contains Scripture, so there is no verse to keep it from
   * reprinting. Accepting the field means the Lock Screen bridge and the screen
   * can go on passing today's passage id without either of them caring.
   */
  excludePassageId?: string | null;
};

/**
 * Today's Carry feed.
 *
 * Returns the cards in reading order. An identity with nothing behind it can
 * still produce a feed — the fallback themes see to that — so this never
 * returns an empty list for a day that has an identity at all.
 */
export function carryFeedFor(o: CarryFeedInput): CarryCard[] {
  const identity = (o.identity ?? "").trim();
  if (!identity) return [];

  const seed = seedOf(`${o.dateKey}:${identity}`);

  // One queue per kind, best-first, so the SEQUENCE below can take the next
  // unused piece of whatever it asks for.
  const queues: Record<CarryCardKind, CarryCard[]> = {
    thought: [], tip: [], speak_life: [],
  };

  carryPiecesFor(identity, seed).forEach(piece => {
    queues[piece.kind].push({
      id:    carryPieceId(piece.kind, piece.text),
      kind:  piece.kind,
      label: CARRY_LABELS[piece.kind],
      text:  piece.text,
    });
  });

  const feed: CarryCard[] = [];
  for (const kind of SEQUENCE) {
    const next = queues[kind].shift();
    if (next) feed.push(next);
  }
  return feed;
}

/**
 * One prompt, as shared text.
 *
 * Built here rather than in the screen so it can be read and tested in one
 * place, exactly like `buildShareText` for a day's recap.
 *
 * What goes out is the card and the identity it belongs to — the words on their
 * own are a quote, and the identity is what makes them this person's day. Nothing private travels with it: the
 * Carry content is Becoming+'s own writing and the user's chosen word, and
 * there is nothing else on this screen to leak.
 */
export function carryShareText(card: CarryCard, identity?: string | null): string {
  const lines = [card.text];
  const word = (identity ?? "").trim();
  if (word) lines.push("", `Becoming ${word} today.`);
  lines.push("", "Becoming+");
  return lines.join("\n");
}

// ─────────────────────────────────────────────────────────────────────────────
// The Lock Screen's share of it
//
// The widget shows the SAME prompts, so the app and the lock screen are one
// system rather than two features that both mention an identity. What it does
// not show is Scripture: a lock screen is visible to anyone who picks up the
// phone, and the widget has never carried a verse.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * When the widget changes what it is showing.
 *
 * Late morning, mid-afternoon, early evening — the three moments a decision
 * made at breakfast has usually worn off. Before the first of them the widget
 * shows the carried truth, which is the morning's own answer.
 */
export const CARRY_PROMPT_HOURS = [11, 15, 19];

export type CarryPrompt = {
  /** Local hour this becomes the one shown. */
  hour: number;
  text: string;
};

/**
 * The prompts the widget rotates through today.
 *
 * Drawn from the same feed the screen shows, in the same order, so a user who
 * glances at their lock screen and then opens the app finds the words they just
 * read.
 */
export function carryPromptsFor(o: CarryFeedInput): CarryPrompt[] {
  const feed = carryFeedFor(o);
  return CARRY_PROMPT_HOURS
    .map((hour, i) => ({ hour, text: feed[i]?.text ?? "" }))
    .filter(p => !!p.text);
}
