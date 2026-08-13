// ─────────────────────────────────────────────────────────────────────────────
// Development Screen Picker — Becoming+ route config.
//
// SINGLE SOURCE OF TRUTH for the picker. Every entry points at a route file that
// ACTUALLY EXISTS in app/**, hand-verified against the filesystem. No planned
// screens, no placeholders, and nothing carried over from Us+ — the couples
// screens (check-in, devotional, gratitude, play together, pairing) are gone
// along with the features.
//
//   availability: "available" → openable cold.
//   availability: "disabled"  → real screen, but needs state we must NOT invent.
//   requiresAuthentication    → resolved at runtime against the live session.
//
// `pathname` may carry a query string. Formation steps use `/today?step=…`,
// which `resumeAt()` CLAMPS to how far the day has actually got — so jumping to
// Live on a fresh day lands on Receive rather than faking progress. Use the
// Testing tab to advance the state first; that is the honest order.
// ─────────────────────────────────────────────────────────────────────────────

export type DevRouteCategory =
  | "Today"
  | "Daily Formation"
  | "Reflection"
  | "Grow"
  | "Me"
  | "Test Screens";

export type DevRoute = {
  displayName: string;
  category: DevRouteCategory;
  /** Real Expo Router path, optionally with a query string. */
  pathname: string;
  /** Extra terms the search matches, in addition to name/path/category. */
  searchAliases: string[];
  requiresAuthentication: boolean;
  requiresParameters: boolean;
  requiredParameters: string[];
  availability: "available" | "disabled";
  disabledReason?: string;
  /** Shown under the name — how this behaves, when it is not obvious. */
  note?: string;
};

export const DEV_HOME_PATH = "/(tabs)/";

const auth = {
  requiresAuthentication: true,
  requiresParameters: false,
  requiredParameters: [] as string[],
  availability: "available" as const,
};

export const DEV_ROUTES: DevRoute[] = [
  // ── Today ────────────────────────────────────────────────────────────────
  { ...auth, displayName: "Today / Home", category: "Today", pathname: "/(tabs)/",
    searchAliases: ["home", "today", "dashboard", "main", "formation card"] },
  { ...auth, displayName: "Expanded Calendar", category: "Today", pathname: "/(tabs)/",
    searchAliases: ["calendar", "month", "expand", "drawer", "history"],
    note: "Opens Home — pull the calendar down, or tap its grabber." },

  // ── Daily Formation ──────────────────────────────────────────────────────
  // One flow, four steps. `resumeAt` clamps a request to the furthest step
  // reached, so these never fabricate progress.
  { ...auth, displayName: "Receive", category: "Daily Formation", pathname: "/today?step=receive",
    searchAliases: ["receive", "scripture", "proverb", "formation", "step 1"] },
  { ...auth, displayName: "Choose", category: "Daily Formation", pathname: "/today?step=choose",
    searchAliases: ["choose", "truth", "formation", "step 2"],
    note: "Clamps to Receive until Receive is done." },
  { ...auth, displayName: "Become", category: "Daily Formation", pathname: "/today?step=become",
    searchAliases: ["become", "identity", "formation", "step 3"],
    note: "Clamps back until Choose is done." },
  { ...auth, displayName: "Live", category: "Daily Formation", pathname: "/today?step=live",
    searchAliases: ["live", "action", "formation", "step 4"],
    note: "Clamps back until Become is done." },
  { ...auth, displayName: "Formation Complete", category: "Daily Formation", pathname: "/today",
    searchAliases: ["complete", "done", "living", "finished formation"],
    note: "Resumes at the stored step — complete the formation first." },

  // ── Reflection ───────────────────────────────────────────────────────────
  { ...auth, displayName: "Evening Reflection", category: "Reflection", pathname: "/today",
    searchAliases: ["reflect", "reflection", "evening", "end of day", "night"],
    note: "Offered once the day is Live. Use Force Reflection Available first." },
  { ...auth, displayName: "Reflection Complete", category: "Reflection", pathname: "/today",
    searchAliases: ["reflection complete", "day complete", "finished"],
    note: "Shows the completed day once a reflection has been saved." },

  // ── Grow ─────────────────────────────────────────────────────────────────
  { ...auth, displayName: "Grow Home", category: "Grow", pathname: "/(tabs)/goals",
    searchAliases: ["grow", "library", "browse", "sections"] },
  { ...auth, displayName: "Growth History", category: "Grow", pathname: "/recalibrate",
    searchAliases: ["growth", "history", "wheel", "recalibrate", "attention", "weekly"] },
  { ...auth, displayName: "Growth Wheel", category: "Grow", pathname: "/growth-wheel",
    searchAliases: ["wheel", "areas", "chart", "spin"] },
  { ...auth, displayName: "Saved Inspirations", category: "Grow", pathname: "/saved-inspirations",
    searchAliases: ["saved", "bookmarks", "bookmarked", "favourites", "favorites"] },
  { ...auth, displayName: "Becoming Statement", category: "Grow", pathname: "/becoming-statement",
    searchAliases: ["statement", "becoming", "identity statement"] },

  // ── Me ───────────────────────────────────────────────────────────────────
  { ...auth, displayName: "Profile", category: "Me", pathname: "/(tabs)/me",
    searchAliases: ["me", "profile", "account", "you"] },
  { ...auth, displayName: "Settings", category: "Me", pathname: "/settings",
    searchAliases: ["settings", "preferences", "options", "theme", "notifications"] },

  // ── Test Screens ─────────────────────────────────────────────────────────
  // The recap needs a real date; the Testing tab's history tools open it with
  // one. Listing it without a date would open an empty archive day.
  { displayName: "Past Day Recap", category: "Test Screens", pathname: "/daily-recap",
    searchAliases: ["recap", "past day", "archive", "history", "yesterday"],
    requiresAuthentication: true, requiresParameters: true, requiredParameters: ["date"],
    availability: "disabled",
    disabledReason: "Needs a date — use Testing → Calendar & History." },
  { ...auth, displayName: "Inspiration — Default State", category: "Test Screens", pathname: "/inspiration",
    searchAliases: ["inspiration", "daily inspiration", "card", "front"] },
  { ...auth, displayName: "Inspiration — Think About It", category: "Test Screens", pathname: "/inspiration",
    searchAliases: ["think about it", "reflection question", "back", "second state"],
    note: "Use Testing → Open Think About It State to force the back face." },
  { ...auth, displayName: "Speak Life", category: "Test Screens", pathname: "/speak-life",
    searchAliases: ["speak life", "affirmation", "statements"] },
  { ...auth, displayName: "Connect", category: "Test Screens", pathname: "/connect",
    searchAliases: ["connect", "pour into", "reach out"] },
];

export const DEV_ROUTE_CATEGORIES: DevRouteCategory[] = [
  "Today",
  "Daily Formation",
  "Reflection",
  "Grow",
  "Me",
  "Test Screens",
];

// Effective open-state for a route given the live session. Never returns a state
// that would navigate somewhere broken.
export function resolveDevRouteState(
  route: DevRoute,
  isAuthenticated: boolean,
): { openable: boolean; reason?: string } {
  if (route.availability === "disabled") {
    return { openable: false, reason: route.disabledReason ?? "Needs data we should not invent." };
  }
  if (route.requiresAuthentication && !isAuthenticated) {
    return { openable: false, reason: "Requires a signed-in session." };
  }
  return { openable: true };
}

export function matchesDevSearch(route: DevRoute, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [
    route.displayName, route.pathname, route.category, ...route.searchAliases,
  ].join(" ").toLowerCase();
  return haystack.includes(q);
}

/** Strip a query string / trailing slash so paths compare cleanly. */
export function normalizeDevPath(pathname: string): string {
  const bare = pathname.split("?")[0];
  return bare.length > 1 && bare.endsWith("/") ? bare.slice(0, -1) : bare;
}
