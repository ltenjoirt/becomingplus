// Draw Together — configurable prompt library. One prompt id is chosen at
// session creation and stored on the shared session (buildSessionQuestionIds →
// questionIds[0]), so both partners always receive the identical prompt and it
// never changes on rerender. Random selection gives light rotation; a future
// history-aware picker can avoid recent repeats without changing the engine.
export type DrawPrompt = { id: string; text: string };

export const DRAW_PROMPTS: DrawPrompt[] = [
  { id: "dp_vacation",  text: "Draw your dream vacation together." },
  { id: "dp_superhero", text: "Draw your partner as a superhero." },
  { id: "dp_datenight", text: "Draw your ideal date night." },
  { id: "dp_home",      text: "Draw your future home." },
  { id: "dp_laugh",     text: "Draw a memory that always makes you laugh." },
  { id: "dp_meal",      text: "Draw the meal that best represents your relationship." },
  { id: "dp_logo",      text: "Draw what your relationship would look like as a logo." },
  { id: "dp_pet",       text: "Draw the pet you'd adopt together." },
  { id: "dp_weekend",   text: "Draw your perfect lazy weekend." },
  { id: "dp_adventure", text: "Draw an adventure you want to take together." },
];

export function drawPromptText(id?: string): string {
  return DRAW_PROMPTS.find(p => p.id === id)?.text ?? "Draw something for each other.";
}
