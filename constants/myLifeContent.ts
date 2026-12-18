// ─────────────────────────────────────────────────────────────────────────────
// My Life — every word it says.
//
// Kept in one place so the tone can be read, and tested, as a whole. The
// rules it is held to (see __tests__/myLifeGuardrails.test.ts):
//
//   • No guilt. Nothing implies falling behind, failing, or owing the app.
//   • No spiritual performance. Faith is never scored, ranked or "completed",
//     and time with God never has a requirement attached.
//   • Calm and short, in the same voice as Words to Carry and the Foundation.
// ─────────────────────────────────────────────────────────────────────────────

export const MY_LIFE_COPY = {
  title: "My Life",
  buttonLabel: "My Life",

  // The picker
  pickTitle: "Choose your areas",
  pickIntro: "Pick the parts of life you want to give attention to in this season. You can change them any time.",
  pickSave: "Save",
  pickNoneYet: "Choose at least one area.",

  // The dashboard
  emptyTitle: "Shape My Life around what matters to you",
  emptyBody: "Choose the areas you want to focus on, and they will gather here.",
  emptyCta: "Choose areas",
  editAreas: "Edit areas",

  /** Shown on every area card until later phases give it something to hold. */
  areaPlaceholder: "Routines and tools for this area will live here.",

  /** Faith's card: present, unmeasured, and free of requirements. */
  faithNote: "Time with God is never tracked here. Come as you are.",
} as const;
