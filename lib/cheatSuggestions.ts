import { NewCheatSuggestion, SuggestedItem, suggestionActionLabel } from "../constants/cheatSheet";

// ── Cheat Sheet — suggestion builders (Phase 8 infrastructure) ─────────────────
// Convenience factories a future Us+ feature uses to propose a Cheat Sheet entry.
// A producer builds one of these and calls `useCheatSheet().suggest(...)`; nothing
// produces suggestions yet (this is architecture only). No AI here — a feature just
// maps something the user said/did into a structured, one-tap-to-save proposal.
//
// Example (future, not wired):
//   const { suggest } = useCheatSheet();
//   suggest(makeFavoriteSuggestion("Favorite Restaurant", "Texas Roadhouse",
//     "Aly said her favorite restaurant is Texas Roadhouse.", "check-in"));

function make(
  category: NewCheatSuggestion["category"],
  prompt: string,
  item: SuggestedItem,
  source?: string,
): NewCheatSuggestion {
  return { category, prompt, actionLabel: suggestionActionLabel(category), item, source };
}

export const makeFavoriteSuggestion = (label: string, value: string, prompt: string, source?: string): NewCheatSuggestion =>
  make("favorites", prompt, { label, value }, source);

export const makeLoveSuggestion = (label: string, value: string, prompt: string, source?: string): NewCheatSuggestion =>
  make("love", prompt, { label, value }, source);

export const makeClothingSuggestion = (label: string, value: string, prompt: string, source?: string): NewCheatSuggestion =>
  make("clothing", prompt, { label, value }, source);

export const makeGiftSuggestion = (
  title: string, prompt: string, extra?: Pick<SuggestedItem, "notes" | "link" | "priority">, source?: string,
): NewCheatSuggestion =>
  make("gifts", prompt, { title, status: "idea", priority: "medium", ...extra }, source);

export const makeNoteSuggestion = (body: string, prompt: string, title?: string, source?: string): NewCheatSuggestion =>
  make("notes", prompt, { title, notes: body }, source);

export const makeDateSuggestion = (label: string, dateIso: string, prompt: string, title?: string, source?: string): NewCheatSuggestion =>
  make("dates", prompt, { label, title, date: dateIso }, source);
