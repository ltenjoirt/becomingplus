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
  todayHeading: "TODAY",
  areasHeading: "YOUR AREAS",
  questionHeading: "A QUESTION TO SIT WITH",
  toolsHeading: "TOOLS",

  /** Shown on an area screen whose tools arrive in a later phase. */
  areaPlaceholder: "Routines and tools for this area will live here.",

  /** Faith's card: present, unmeasured, and free of requirements. */
  faithNote: "Time with God is never tracked here. Come as you are.",
} as const;

export const ROUTINE_COPY = {
  title: "Routines",
  morning: "Morning",
  evening: "Evening",
  emptyRoutine: "Nothing here yet. Add a habit that would help your day.",
  gentleLabel: "Gentle day",
  gentleHint: "Shows the lighter version of each habit. Some days call for less, and that's fine.",
  gentleOn: "Gentle day — lighter versions shown.",
  history: "RECENT DAYS",
  historyEmpty: "Your days will show here once you add a habit.",
  edit: "Edit",
  editTitle: (name: string) => `${name} routine`,
  addPlaceholder: "Add a habit",
  add: "Add",
  lighterPlaceholder: "Lighter version (optional)",
  lighterHelp: "What this could look like on a hard day.",
  daysLabel: "Days",
  paused: "Paused",
  pause: "Pause",
  resume: "Resume",
  remove: "Remove",
  moveUp: "Move up",
  moveDown: "Move down",
  reminder: "Reminder",
  reminderHelp: "On the days this routine has habits.",
  reminderTime: "Time",
  done: "Done",
  starters: {
    morning: ["Drink a glass of water", "Make the bed", "Stretch for 5 minutes", "Plan the day"],
    evening: ["Tidy one space", "Set out tomorrow's clothes", "Put the phone away", "Read for 10 minutes"],
  },
  startersLabel: "Ideas",
} as const;

export const WATER_COPY = {
  title: "Water",
  ofGoal: (total: string, goal: string) => `${total} of ${goal}`,
  quickAdd: "ADD",
  custom: "Other amount",
  customPlaceholder: (unit: string) => `Amount in ${unit}`,
  undo: "Undo last",
  today: "TODAY",
  noneToday: "Nothing logged yet today.",
  history: "RECENT DAYS",
  settings: "SETTINGS",
  unit: "Unit",
  goal: "Daily goal",
  reminder: "Reminders",
  reminderHelp: "A gentle nudge through the day.",
  from: "From",
  to: "To",
  every: "Every",
  hours: (n: number) => (n === 1 ? "hour" : `${n} hours`),
  remove: "Remove",
} as const;

export const READING_COPY = {
  title: "Reading",
  goalHeading: "DAILY GOAL",
  pages: "Pages",
  minutes: "Minutes",
  todayOfGoal: (done: number, goal: number, unit: string) => `${done} of ${goal} ${unit} today`,
  books: "BOOKS",
  noBooks: "Add a book you're reading.",
  addBook: "Add book",
  titlePlaceholder: "Title",
  authorPlaceholder: "Author",
  pagesPlaceholder: "Total pages",
  pageOf: (cur: number, total: number) => `Page ${cur} of ${total}`,
  finished: "Finished",
  log: "Log reading",
  logPages: "Pages read",
  logMinutes: "Minutes read",
  save: "Save",
  cancel: "Cancel",
  remove: "Remove book",
  todayLogs: "TODAY",
  history: "RECENT DAYS",
  undo: "Undo",
} as const;

/**
 * Faith in My Life: doors to Scripture and prayer, never a task.
 * No checkbox, no count, no "done" — anywhere on this screen.
 */
export const FAITH_COPY = {
  title: "Faith",
  intro: "Nothing here is asked of you. These are open doors, whenever you want them.",
  scriptureTitle: "Scripture",
  scriptureBody: "Today's Foundation: the verse for who you're becoming today.",
  proverbsTitle: "Proverbs",
  proverbsBody: "Today's chapter of Proverbs.",
  prayerTitle: "Prayer",
  prayerBody: "A quiet prompt, if it helps. Pray in your own words, or simply sit with God.",
  prayerPrompts: [
    "Thank God for one thing from today, however small.",
    "Bring Him whatever is weighing on you, just as it is.",
    "Ask for wisdom about one decision in front of you.",
    "Pray for someone you love by name.",
    "Ask to see one person the way He sees them today.",
    "Rest for a moment in being known and loved.",
    "Offer Him tomorrow before it begins.",
  ],
  anotherPrompt: "Another prompt",
} as const;
