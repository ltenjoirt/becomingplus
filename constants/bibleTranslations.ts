// ─────────────────────────────────────────────────────────────────────────────
// Bible translation registry.
//
// Scripture TEXT and Before+ COMMENTARY are kept in separate fields everywhere
// (see constants/proverbs.ts) precisely so translations can be managed properly:
// swapped, licensed, or fetched at runtime without touching a single line of
// Before+'s own writing.
//
// Licensing is the reason this file exists. Most modern translations — NIV, ESV,
// NLT, NASB, CSB, MSG — are copyrighted and may not be embedded in an app
// without a licence agreement. Shipping them because they read nicely is a legal
// problem, not a style choice.
//
// Before+ therefore ships a PUBLIC DOMAIN translation, and the data model allows
// a licensed one to be added later per-verse without a migration.
// ─────────────────────────────────────────────────────────────────────────────

export type TranslationLicense =
  | "public-domain"
  /** Licensed for embedding — requires a signed agreement on file. */
  | "licensed"
  /** Reference only: we may cite the reference but not embed the text. */
  | "reference-only";

export type BibleTranslation = {
  id:          string;
  name:        string;
  abbreviation: string;
  license:     TranslationLicense;
  /** Shown wherever the text is displayed, when the licence requires it. */
  attribution: string;
  notes?:      string;
};

export const TRANSLATIONS: Record<string, BibleTranslation> = {
  web: {
    id: "web",
    name: "World English Bible",
    abbreviation: "WEB",
    license: "public-domain",
    attribution: "World English Bible (public domain)",
    notes:
      "Modern English, explicitly released into the public domain. Uses the " +
      "divine name 'Yahweh' where most translations render 'the LORD' — that " +
      "is correct WEB wording, not an error.",
  },
  kjv: {
    id: "kjv",
    name: "King James Version",
    abbreviation: "KJV",
    license: "public-domain",
    attribution: "King James Version (public domain)",
    notes: "Public domain in the United States. Retained as a fallback option.",
  },
  nlt: {
    id: "nlt",
    name: "New Living Translation",
    abbreviation: "NLT",
    // NOT "licensed". Tyndale House holds the copyright and there is no
    // agreement on file, so canEmbedText() returns false and no NLT text can be
    // rendered — which is the point. See PREFERRED_TRANSLATION_ID below.
    license: "reference-only",
    attribution:
      "Holy Bible, New Living Translation, copyright © 1996, 2004, 2015 by " +
      "Tyndale House Foundation. Used by permission.",
    notes:
      "The translation Becoming+ reads from. Text may not be embedded until a " +
      "Tyndale licence is signed; at that point flip this to \"licensed\" and add " +
      "`nlt` text to the passages in constants/proverbs, and every Scripture " +
      "surface renders NLT with no other change.",
  },
};

/**
 * The translation Becoming+ INTENDS to read — the product decision.
 *
 * This is separate from DEFAULT_TRANSLATION_ID on purpose. This one says which
 * wording Becoming+ wants a user to receive; that one says which wording the app
 * may legally put on screen today. Where they disagree, the licence wins and the
 * public-domain text is shown with its own credit — the alternative is labelling
 * one translation's words as another's, which is the one thing that must never
 * happen. Nothing here paraphrases, approximates, or relabels Scripture.
 */
export const PREFERRED_TRANSLATION_ID = "nlt";

/** The translation Before+ ships and renders by default. */
export const DEFAULT_TRANSLATION_ID = "web";

export function translation(id: string): BibleTranslation | undefined {
  return TRANSLATIONS[id];
}

/** True when we may embed this translation's text in the app. */
export function canEmbedText(id: string): boolean {
  const t = TRANSLATIONS[id];
  return !!t && (t.license === "public-domain" || t.license === "licensed");
}

/**
 * The translation whose text may actually be rendered, given what we want.
 *
 * Asks for the preferred translation (NLT) and falls back to the one we ship
 * only when the licence forbids embedding it. The day NLT becomes "licensed",
 * this returns "nlt" everywhere at once.
 */
export function embeddableTranslationId(
  preferred: string = PREFERRED_TRANSLATION_ID,
): string {
  return canEmbedText(preferred) ? preferred : DEFAULT_TRANSLATION_ID;
}
