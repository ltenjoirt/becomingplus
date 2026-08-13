import type { BecomingAreaId } from "../becomingAreas";
import type { CategoryEntry } from "./types";

import { FAMILY }        from "./family";
import { FRIENDSHIP }    from "./friendship";
import { LEARNING }      from "./learning";
import { FINANCES }      from "./finances";
import { CHARACTER }     from "./character";
import { DISCIPLINE }    from "./discipline";
import { WORK }          from "./work";
import { PURPOSE }       from "./purpose";
import { RELATIONSHIPS } from "./relationships";
import { FAITH }         from "./faith";
import { GROWTH_TIP }    from "./growthTip";
import { WISDOM }        from "./wisdom";
import { CHALLENGE }     from "./challenge";
import { PERSPECTIVE }   from "./perspective";
import { REFLECTION }    from "./reflectionCat";
import { PRACTICAL_TIP } from "./practicalTip";
import { VERSE }         from "./verse";
import { QUOTE }         from "./quote";

// ─────────────────────────────────────────────────────────────────────────────
// The library, assembled.
//
// Category files hold the writing; everything a category IS lives here, once.
// Adding a category means adding one row to CATEGORIES and one file — nothing
// else in the app needs to know how many there are.
// ─────────────────────────────────────────────────────────────────────────────

export type InspirationCategory =
  | "verse" | "quote" | "growth_tip" | "wisdom" | "challenge" | "perspective"
  | "reflection" | "practical_tip" | "faith" | "relationships" | "work"
  | "discipline" | "character" | "purpose" | "family" | "friendship"
  | "learning" | "finances";

type CategoryDef = {
  id: InspirationCategory;
  /** The eyebrow on the card and the text in the pill. */
  label: string;
  entries: CategoryEntry[];
  /**
   * Growth areas this category speaks to. The seam for later personalization —
   * held per CATEGORY rather than per item, because tagging 900 entries
   * individually would be 900 chances to disagree with the category they are in.
   */
  areas: BecomingAreaId[];
  /**
   * Hidden entirely when faith content is off.
   *
   * Gating whole categories rather than individual items is deliberate: the
   * rotation depends on every visible category having exactly fifty entries, so
   * removing items from inside one would break its cycle. A user with faith off
   * sees sixteen complete categories rather than eighteen partial ones.
   */
  faithOnly?: boolean;
};

/** Display order — this is the order the category pills appear in. */
export const CATEGORIES: CategoryDef[] = [
  { id: "family",        label: "FAMILY",        entries: FAMILY,        areas: ["family"] },
  { id: "friendship",    label: "FRIENDSHIP",    entries: FRIENDSHIP,    areas: ["friendship"] },
  { id: "learning",      label: "LEARNING",      entries: LEARNING,      areas: ["learning"] },
  { id: "finances",      label: "STEWARDSHIP",   entries: FINANCES,      areas: ["finances"] },
  { id: "character",     label: "CHARACTER",     entries: CHARACTER,     areas: ["character"] },
  { id: "discipline",    label: "DISCIPLINE",    entries: DISCIPLINE,    areas: ["discipline"] },
  { id: "work",          label: "WORK",          entries: WORK,          areas: ["work"] },
  { id: "purpose",       label: "PURPOSE",       entries: PURPOSE,       areas: ["purpose"] },
  { id: "relationships", label: "RELATIONSHIPS", entries: RELATIONSHIPS, areas: ["relationships"] },
  { id: "growth_tip",    label: "GROWTH TIP",    entries: GROWTH_TIP,    areas: ["character", "discipline"] },
  { id: "wisdom",        label: "WISDOM",        entries: WISDOM,        areas: ["character", "purpose"] },
  { id: "challenge",     label: "CHALLENGE",     entries: CHALLENGE,     areas: ["discipline", "character"] },
  { id: "perspective",   label: "PERSPECTIVE",   entries: PERSPECTIVE,   areas: ["purpose", "character"] },
  { id: "reflection",    label: "REFLECTION",    entries: REFLECTION,    areas: ["character"] },
  { id: "practical_tip", label: "PRACTICAL TIP", entries: PRACTICAL_TIP, areas: ["discipline", "health"] },
  { id: "faith",         label: "FAITH",         entries: FAITH,         areas: ["faith"], faithOnly: true },
  { id: "verse",         label: "BIBLE VERSE",   entries: VERSE,         areas: ["faith"], faithOnly: true },
  { id: "quote",         label: "QUOTE",         entries: QUOTE,         areas: ["character", "purpose"] },
];

export const CATEGORY_IDS: InspirationCategory[] = CATEGORIES.map(c => c.id);

export const CATEGORY_LABEL = Object.fromEntries(
  CATEGORIES.map(c => [c.id, c.label]),
) as Record<InspirationCategory, string>;

export const CATEGORY_AREAS = Object.fromEntries(
  CATEGORIES.map(c => [c.id, c.areas]),
) as Record<InspirationCategory, BecomingAreaId[]>;

export const FAITH_ONLY_CATEGORIES: InspirationCategory[] =
  CATEGORIES.filter(c => c.faithOnly).map(c => c.id);

export type Inspiration = CategoryEntry & {
  category: InspirationCategory;
  areas: BecomingAreaId[];
  faithBased: boolean;
};

/**
 * A category's fifty, in a FIXED order.
 *
 * Sorted by id rather than left in file order, because the daily rotation
 * indexes into this array — so reordering the file must not silently reassign
 * which inspiration every past date resolves to. Ids never change, therefore
 * this order never changes.
 */
const buildPool = (def: CategoryDef): Inspiration[] =>
  [...def.entries]
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map(e => ({ ...e, category: def.id, areas: def.areas, faithBased: !!def.faithOnly }));

const POOLS = new Map<InspirationCategory, Inspiration[]>(
  CATEGORIES.map(def => [def.id, buildPool(def)]),
);

/** Every inspiration in a category, in stable rotation order. */
export function categoryPool(category: InspirationCategory): Inspiration[] {
  return POOLS.get(category) ?? [];
}

/** The whole library, flattened. */
export const ALL_INSPIRATIONS: Inspiration[] =
  CATEGORIES.flatMap(def => categoryPool(def.id));

const BY_ID = new Map(ALL_INSPIRATIONS.map(i => [i.id, i]));

export function inspirationById(id: string): Inspiration | null {
  return BY_ID.get(id) ?? null;
}

// ── Content hygiene ──────────────────────────────────────────────────────────
// Carried over from the Us+ library. Becoming+ copy is emoji-free, and this is
// the rule enforced rather than merely documented.

const EMOJI_RE =
  /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2300}-\u{23FF}\u{2B00}-\u{2BFF}\u{1F1E6}-\u{1F1FF}\u{FE00}-\u{FE0F}\u{1F3FB}-\u{1F3FF}\u{200D}\u{20E3}\u{203C}\u{2049}]/gu;

export function stripEmoji(s: string): string {
  if (!s) return s;
  return s
    .replace(EMOJI_RE, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/ +([,.;:!?])/g, "$1")
    .replace(/[ \t]+$/gm, "")
    .trim();
}

export function sanitize(item: Inspiration): Inspiration {
  const out: Inspiration = {
    ...item,
    inspiration: stripEmoji(item.inspiration),
    reflection:  stripEmoji(item.reflection),
  };
  if (item.reference != null) out.reference = stripEmoji(item.reference);
  return out;
}

/**
 * Should the card wrap this line in quotation marks?
 *
 * Only material that is genuinely someone else's — which is exactly the
 * material that carries a reference. Original Becoming+ writing is presented as
 * a statement, because a growth tip in quote marks reads as a citation of
 * somebody who never said it.
 */
export function isQuotation(item: Inspiration): boolean {
  return !!item.reference;
}
