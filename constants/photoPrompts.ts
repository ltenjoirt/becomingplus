// Photo Prompt — configurable prompt pack. Mirrors the Draw Together prompt
// system exactly: one prompt id is drawn per session (buildSessionQuestionIds →
// questionIds[0]) and stored on the shared session, so both partners always
// receive the identical prompt and it never changes on rerender. Prompts are
// easy, safe, family-friendly, relationship-focused, and doable from home —
// no travel, weather, or specific location required.
export type PhotoPrompt = { id: string; text: string };

export const PHOTO_PROMPTS: PhotoPrompt[] = [
  { id: "pp_reminds",  text: "Take a picture of something that reminds you of us." },
  { id: "pp_place",    text: "Show your favorite place in the house." },
  { id: "pp_smile",    text: "Photograph something that makes you smile." },
  { id: "pp_today",    text: "Take a picture that represents today." },
  { id: "pp_snack",    text: "Capture your favorite snack." },
  { id: "pp_heart",    text: "Find something shaped like a heart." },
  { id: "pp_view",     text: "Show your current view." },
  { id: "pp_color",    text: "Photograph your happiest color." },
  { id: "pp_grateful", text: "Capture something you're grateful for." },
  { id: "pp_peace",    text: "Take a picture that represents peace." },
];

export function photoPromptText(id?: string): string {
  return PHOTO_PROMPTS.find(p => p.id === id)?.text ?? "Take a photo for each other.";
}
