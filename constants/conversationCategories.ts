// ── Deep Conversations — Category Color System (single source of truth) ──────
// One config per category, consumed by every Deep Conversations screen
// (app/deep-conversations.tsx, app/deep-conversations-session.tsx) so a
// category always renders with the exact same color everywhere. Mirrors the
// same "one accent hex, everything else derived" pattern used for Today's
// Inspiration (constants/inspirationCategories.ts) — nothing else should
// hardcode one of these hexes; import CATEGORY_THEME instead.
//
// Palette is intentionally muted/deep rather than bright — "premium," not
// "playful": every accent below sits ~20-30% darker and less saturated than
// a typical bright UI accent of the same hue.

import { ConversationCategoryId } from "../lib/deepConversationsContent";
import { darkenHex } from "../lib/colorUtils";

export type ConversationCategoryTheme = {
  id:              ConversationCategoryId;
  accentColor:     string; // solid — icon glyph, progress fill, buttons, count text
  backgroundTint:  string; // accentColor at ~6% alpha — the card's soft tinted fill
  iconTileTint:    string; // accentColor at ~16% alpha — a "slightly stronger" tint for the icon container
  pressedTint:     string; // accentColor at ~11% alpha — richer background on press
};

const BG_ALPHA      = "0F"; // ~6%  — soft card tint
const ICON_ALPHA     = "29"; // ~16% — icon container tint
const PRESSED_ALPHA  = "1C"; // ~11% — pressed-state card tint (between BG and ICON)

function theme(id: ConversationCategoryId, accentColor: string): ConversationCategoryTheme {
  return {
    id, accentColor,
    backgroundTint: accentColor + BG_ALPHA,
    iconTileTint:   accentColor + ICON_ALPHA,
    pressedTint:    accentColor + PRESSED_ALPHA,
  };
}

export const CATEGORY_THEME: Record<ConversationCategoryId, ConversationCategoryTheme> = {
  "communication":       theme("communication",       "#0F8A7B"), // soft teal / teal icon
  "dreams-goals":        theme("dreams-goals",         "#6D5DAD"), // soft lavender / purple icon
  "marriage":            theme("marriage",             "#A23B5C"), // soft rose / deep raspberry icon
  "parenting":           theme("parenting",            "#B8790A"), // soft gold / amber icon
  "faith":               theme("faith",                "#707C33"), // soft olive / deep olive icon
  "finances":            theme("finances",             "#158F63"), // soft mint / emerald icon
  "intimacy":            theme("intimacy",             "#C1554A"), // soft coral / coral red icon
  "conflict-resolution": theme("conflict-resolution",  "#B15C1E"), // soft peach / burnt orange icon
  "gratitude":           theme("gratitude",             "#B8860B"), // soft mustard / golden icon
  "memories":            theme("memories",              "#3E7CB8"), // soft sky blue / blue icon
  // Not named in the category color spec (Fun / Random are extra, non-"deep
  // conversation" categories in the same bank) — kept in the same muted
  // family so they don't clash with the 10 named colors above.
  "fun":                 theme("fun",                  "#A8447A"),
  "random":              theme("random",                "#75808C"),
};

export function getConversationCategoryTheme(id: ConversationCategoryId): ConversationCategoryTheme {
  return CATEGORY_THEME[id] ?? CATEGORY_THEME.random;
}

// Dev-only guard, mirroring the same check in inspirationCategories.ts.
if (__DEV__) {
  const seen = new Map<string, ConversationCategoryId>();
  for (const cat of Object.values(CATEGORY_THEME)) {
    const dupeOf = seen.get(cat.accentColor);
    if (dupeOf) {
      console.warn(`[conversationCategories] Color collision: "${cat.id}" and "${dupeOf}" both use ${cat.accentColor}.`);
    }
    seen.set(cat.accentColor, cat.id);
  }
}

// Re-exported for convenience where only the darkening utility is needed
// (e.g. a "pressed" state that darkens accentColor further rather than
// just adding more tint).
export { darkenHex };
