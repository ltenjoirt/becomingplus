// ─────────────────────────────────────────────────────────────────────────────
// One category's library.
//
// Category files hold ONLY the writing. The category id, the growth areas it
// maps to and any faith gating are attached once in `index.ts`, so 50 entries
// never repeat the same three fields 50 times — and so a category can never
// disagree with itself about what it is.
// ─────────────────────────────────────────────────────────────────────────────

export type CategoryEntry = {
  /**
   * Stable and permanent. It is the bookmark key AND the rotation is index-based
   * over a sorted-by-id pool, so renumbering an id silently rewrites which
   * inspiration every past date resolves to. Never renumber.
   */
  id: string;
  /** The line itself. One sentence, ideally under fifteen words. */
  inspiration: string;
  /** The "Think About It" — written for THIS line, never reusable. */
  reflection: string;
  /**
   * Accurate attribution, and only ever on genuinely external material.
   * Original Becoming+ writing carries no reference and is never attributed.
   */
  reference?: string;
};
