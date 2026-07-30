// ─────────────────────────────────────────────────────────────────────────────
// Development Screen Picker — centralized route config (Phase 2)
//
// SINGLE SOURCE OF TRUTH for the dev screen picker. Every entry maps to a route
// file that ACTUALLY EXISTS in this project's Expo Router tree (app/**),
// hand-verified against the filesystem — no roadmap items, no planned
// games/modes, no placeholder or future entries.
//
//   availability: "available" → openable cold.
//   availability: "disabled"  → needs a route param / active session we must NOT
//                               invent; still points at a real screen, just gated
//                               with `disabledReason`.
//   requiresAuthentication    → resolved at runtime against the live session; when
//                               no session exists it is disabled with a clear note.
//
// To update later: add / remove one typed line here — the picker UI regenerates.
// ─────────────────────────────────────────────────────────────────────────────

export type DevRouteCategory =
  | "Tabs"
  | "Auth"
  | "Onboarding & Pairing"
  | "Devotional & Journeys"
  | "Relationship & Connection"
  | "Dates, Meals & Family"
  | "Goals, Fitness & Home"
  | "Play Together"
  | "Settings & Profile";

export type DevRoute = {
  displayName: string;
  category: DevRouteCategory;
  /** Real Expo Router path (verified to exist in app/**). */
  pathname: string;
  /** Extra terms the search matches, in addition to name/path/category. */
  searchAliases: string[];
  requiresAuthentication: boolean;
  requiresParameters: boolean;
  requiredParameters: string[];
  /** Static openability: "disabled" = needs a param/active session. */
  availability: "available" | "disabled";
  /** Why it is statically disabled (param / live-data routes only). */
  disabledReason?: string;
};

export const DEV_HOME_PATH = "/(tabs)/";

export const DEV_ROUTES: DevRoute[] = [
  // ── Tabs ─────────────────────────────────────────────────────────────────────
  { displayName: "Home", category: "Tabs", pathname: "/(tabs)/", searchAliases: ["home", "dashboard", "today", "start", "main"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Shared Workload", category: "Tabs", pathname: "/(tabs)/workload", searchAliases: ["task", "tasks", "chore", "chores", "shared", "household", "workload", "todo", "to-do"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Challenges", category: "Tabs", pathname: "/(tabs)/challenges", searchAliases: ["challenge", "challenges", "compete", "versus"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Goals", category: "Tabs", pathname: "/(tabs)/goals", searchAliases: ["goal", "goals", "target", "objective"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Us (Settings)", category: "Tabs", pathname: "/(tabs)/us", searchAliases: ["settings", "profile", "account", "us", "me", "preferences"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },

  // ── Auth (public) ─────────────────────────────────────────────────────────────
  { displayName: "Sign In", category: "Auth", pathname: "/sign-in", searchAliases: ["login", "log in", "sign in", "auth", "email login"], requiresAuthentication: false, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Sign In Options", category: "Auth", pathname: "/sign-in-options", searchAliases: ["welcome back", "sign in options", "login options", "auth options"], requiresAuthentication: false, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Create Account", category: "Auth", pathname: "/create-account", searchAliases: ["sign up", "signup", "register", "create account", "new account"], requiresAuthentication: false, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Delete Account", category: "Auth", pathname: "/delete-account", searchAliases: ["delete account", "remove account", "close account"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },

  // ── Onboarding & Pairing ──────────────────────────────────────────────────────
  { displayName: "Onboarding", category: "Onboarding & Pairing", pathname: "/onboarding", searchAliases: ["onboarding", "welcome", "get started", "intro", "setup"], requiresAuthentication: false, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Pairing", category: "Onboarding & Pairing", pathname: "/pairing-screen", searchAliases: ["pair", "pairing", "connect", "partner code", "link", "invite"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "First Journey", category: "Onboarding & Pairing", pathname: "/first-journey", searchAliases: ["first journey", "welcome journey", "new couple"], requiresAuthentication: false, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Companion Setup", category: "Onboarding & Pairing", pathname: "/companion-setup", searchAliases: ["companion setup", "pet setup", "create companion", "mascot setup"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },

  // ── Devotional & Journeys ─────────────────────────────────────────────────────
  { displayName: "Devotional", category: "Devotional & Journeys", pathname: "/devotional", searchAliases: ["devotional", "bible", "scripture", "verse", "faith", "prayer"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Marriage Journey", category: "Devotional & Journeys", pathname: "/marriage-journey", searchAliases: ["marriage", "marriage journey", "milestones"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Gratitude Journey", category: "Devotional & Journeys", pathname: "/gratitude-journey", searchAliases: ["gratitude", "thankful", "journal"], requiresAuthentication: true, requiresParameters: true, requiredParameters: ["challengeId"], availability: "disabled", disabledReason: "Requires a challenge ID — open from a gratitude challenge." },

  // ── Relationship & Connection ─────────────────────────────────────────────────
  { displayName: "Connection", category: "Relationship & Connection", pathname: "/connection", searchAliases: ["connection", "connect", "relationship", "grow together"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Communication Exercises", category: "Relationship & Connection", pathname: "/communication-exercises", searchAliases: ["communication", "talk", "exercises", "listening"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Communication Session", category: "Relationship & Connection", pathname: "/communication-exercise-session", searchAliases: ["communication session"], requiresAuthentication: true, requiresParameters: true, requiredParameters: ["exerciseId"], availability: "disabled", disabledReason: "Requires an exercise ID — start from Communication Exercises." },
  { displayName: "Conflict Resolution", category: "Relationship & Connection", pathname: "/conflict-resolution", searchAliases: ["conflict", "fight", "argument", "resolve", "repair"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Conflict Session", category: "Relationship & Connection", pathname: "/conflict-resolution-session", searchAliases: ["conflict session"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "disabled", disabledReason: "Requires an active session — start from Conflict Resolution." },
  { displayName: "Deep Conversations", category: "Relationship & Connection", pathname: "/deep-conversations", searchAliases: ["deep conversations", "questions", "talk deep"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Deep Conversation Session", category: "Relationship & Connection", pathname: "/deep-conversations-session", searchAliases: ["deep conversation session"], requiresAuthentication: true, requiresParameters: true, requiredParameters: ["category"], availability: "disabled", disabledReason: "Requires a category — start from Deep Conversations." },
  { displayName: "Reflection", category: "Relationship & Connection", pathname: "/reflection", searchAliases: ["reflection", "reflect", "review"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Reflection Session", category: "Relationship & Connection", pathname: "/reflection-session", searchAliases: ["reflection session"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "disabled", disabledReason: "Requires an active session — start from Reflection." },
  { displayName: "Love Languages", category: "Relationship & Connection", pathname: "/love-languages", searchAliases: ["love language", "love languages", "affection"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Love Languages Quiz", category: "Relationship & Connection", pathname: "/love-languages-quiz", searchAliases: ["love language quiz", "quiz"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Check-In Answers", category: "Relationship & Connection", pathname: "/check-in-answers", searchAliases: ["check in", "check-in", "checkin", "answers", "daily check in"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Check-In Reflection", category: "Relationship & Connection", pathname: "/check-in-reflection", searchAliases: ["check in", "check-in", "checkin", "check in reflection"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Companion", category: "Relationship & Connection", pathname: "/companion", searchAliases: ["companion", "pet", "creature", "mascot"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Us+ Score", category: "Relationship & Connection", pathname: "/usplus-score", searchAliases: ["score", "us score", "us+ score", "relationship score", "health"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Partner Profile", category: "Relationship & Connection", pathname: "/partner", searchAliases: ["partner", "spouse", "significant other", "profile"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },

  // ── Dates, Meals & Family ─────────────────────────────────────────────────────
  { displayName: "Date History", category: "Dates, Meals & Family", pathname: "/date-history", searchAliases: ["date history", "past dates", "date", "dates"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Date Itinerary", category: "Dates, Meals & Family", pathname: "/date-itinerary", searchAliases: ["date itinerary", "date plan", "plan a date", "date", "dates"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Date Wheel", category: "Dates, Meals & Family", pathname: "/date-wheel", searchAliases: ["date wheel", "spin", "random date", "date", "dates"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Saved Dates", category: "Dates, Meals & Family", pathname: "/saved-dates", searchAliases: ["saved dates", "favorite dates", "date", "dates"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Saved Inspirations", category: "Dates, Meals & Family", pathname: "/saved-inspirations", searchAliases: ["saved inspirations", "inspiration", "ideas", "saved"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Family Night", category: "Dates, Meals & Family", pathname: "/family-night", searchAliases: ["family night", "family", "kids"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Family Night Saved", category: "Dates, Meals & Family", pathname: "/family-night-saved", searchAliases: ["family night saved", "saved family"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Meals", category: "Dates, Meals & Family", pathname: "/meals", searchAliases: ["meals", "food", "recipes", "dinner", "cooking"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Calendar", category: "Dates, Meals & Family", pathname: "/calendar", searchAliases: ["calendar", "schedule", "events", "date", "dates"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Memories", category: "Dates, Meals & Family", pathname: "/memories", searchAliases: ["memories", "photos", "moments", "album"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Grow Together", category: "Dates, Meals & Family", pathname: "/grow-together-category", searchAliases: ["grow together", "growth", "category"], requiresAuthentication: true, requiresParameters: true, requiredParameters: ["category"], availability: "disabled", disabledReason: "Requires a category — open from Grow Together." },

  // ── Goals, Fitness & Home ─────────────────────────────────────────────────────
  { displayName: "Goal Setup (New)", category: "Goals, Fitness & Home", pathname: "/goal-setup", searchAliases: ["goal setup", "new goal", "create goal", "add goal"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Goal Details", category: "Goals, Fitness & Home", pathname: "/goal-details", searchAliases: ["goal details", "goal detail"], requiresAuthentication: true, requiresParameters: true, requiredParameters: ["goalId"], availability: "disabled", disabledReason: "Requires a goal ID — open from Goals." },
  { displayName: "Goal Planning", category: "Goals, Fitness & Home", pathname: "/goal-planning", searchAliases: ["goal planning", "plan goal"], requiresAuthentication: true, requiresParameters: true, requiredParameters: ["goalId"], availability: "disabled", disabledReason: "Requires a goal ID — open from a goal." },
  { displayName: "Savings Goal", category: "Goals, Fitness & Home", pathname: "/savings-goal", searchAliases: ["savings", "savings goal", "money goal", "budget"], requiresAuthentication: true, requiresParameters: true, requiredParameters: ["goalId"], availability: "disabled", disabledReason: "Requires a goal ID — open from a savings goal." },
  { displayName: "Fitness", category: "Goals, Fitness & Home", pathname: "/fitness", searchAliases: ["fitness", "workout", "exercise", "gym", "health"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Workout Session", category: "Goals, Fitness & Home", pathname: "/workout-session", searchAliases: ["workout session", "exercise session"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "disabled", disabledReason: "Requires an active workout — start from Fitness." },
  { displayName: "History", category: "Goals, Fitness & Home", pathname: "/history", searchAliases: ["history", "past", "log", "activity"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Household Balance", category: "Goals, Fitness & Home", pathname: "/household-balance", searchAliases: ["household balance", "chore balance", "workload balance", "fairness"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Weekly Rules", category: "Goals, Fitness & Home", pathname: "/weekly-rules", searchAliases: ["weekly rules", "rules", "agreements"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Home Project", category: "Goals, Fitness & Home", pathname: "/home-project", searchAliases: ["home project", "house project", "diy"], requiresAuthentication: true, requiresParameters: true, requiredParameters: ["challengeId"], availability: "disabled", disabledReason: "Requires a challenge ID — open from a home project." },

  // ── Play Together ─────────────────────────────────────────────────────────────
  { displayName: "Play Together History", category: "Play Together", pathname: "/play-together-history", searchAliases: ["play together", "games history", "game history", "play"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Play Game Setup", category: "Play Together", pathname: "/play-game-setup", searchAliases: ["play game setup", "new game", "game setup", "play"], requiresAuthentication: true, requiresParameters: true, requiredParameters: ["gameType"], availability: "disabled", disabledReason: "Requires a game type — start from Play Together." },
  { displayName: "Play Game Session", category: "Play Together", pathname: "/play-game-session", searchAliases: ["play game session", "game session", "play"], requiresAuthentication: true, requiresParameters: true, requiredParameters: ["sessionId"], availability: "disabled", disabledReason: "Requires an active game session." },

  // ── Settings & Profile ────────────────────────────────────────────────────────
  { displayName: "Appearance", category: "Settings & Profile", pathname: "/appearance", searchAliases: ["appearance", "theme", "dark mode", "light mode", "display"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Notifications", category: "Settings & Profile", pathname: "/notifications", searchAliases: ["notifications", "alerts", "reminders", "push"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Support", category: "Settings & Profile", pathname: "/support", searchAliases: ["support", "help", "contact", "faq"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
  { displayName: "Request Feature", category: "Settings & Profile", pathname: "/request-feature", searchAliases: ["request feature", "feedback", "suggest", "idea"], requiresAuthentication: true, requiresParameters: false, requiredParameters: [], availability: "available" },
];

export const DEV_ROUTE_CATEGORIES: DevRouteCategory[] = [
  "Tabs",
  "Auth",
  "Onboarding & Pairing",
  "Devotional & Journeys",
  "Relationship & Connection",
  "Dates, Meals & Family",
  "Goals, Fitness & Home",
  "Play Together",
  "Settings & Profile",
];

// Effective open-state for a route given the live session. Never returns a state
// that would open a route unsafely.
export type DevRouteState = { openable: boolean; reason?: string };

export function resolveDevRouteState(route: DevRoute, isAuthenticated: boolean): DevRouteState {
  if (route.availability === "disabled") return { openable: false, reason: route.disabledReason };
  if (route.requiresAuthentication && !isAuthenticated) return { openable: false, reason: "Requires an authenticated session." };
  return { openable: true };
}

// Case-insensitive search across display name, pathname, category, and aliases.
export function matchesDevSearch(route: DevRoute, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [route.displayName, route.pathname, route.category, ...route.searchAliases].join(" ").toLowerCase();
  return q.split(/\s+/).every(term => haystack.includes(term));
}

// Normalizes a router pathname (which omits group segments like "(tabs)") so it
// can be matched against DEV_ROUTES pathnames. Used only to label the current
// route — never to navigate.
export function normalizeDevPath(path: string | null | undefined): string {
  if (!path) return "";
  const stripped = path.replace(/\/\([^)]+\)/g, "");
  return stripped === "" ? "/" : stripped;
}
