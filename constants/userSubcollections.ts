// Every subcollection that hangs off users/{accountId}.
//
// The Firestore client SDK cannot enumerate subcollections (that is Admin-SDK
// only), so account deletion has to work from a known list. ANYTHING added
// under the user root must be added here too, or it is orphaned when the
// account is deleted.
//
// Kept as plain data in constants/ rather than inside the deletion service so
// it can be asserted in tests without pulling in the Firebase SDK.
export const USER_SUBCOLLECTIONS = [
  "calendarEvents",
  "challengeSettings",
  // My Cheat Sheet was removed from the app. The collection STAYS listed:
  // existing users still have documents under it, and account deletion works
  // from this list alone — dropping the name would orphan their data forever.
  "cheatSheets",
  "connect",
  "dailyInspiration",
  "dailyPriorities",
  "dailyReflections",
  "datingBoundaries",
  "datingNonNegotiables",
  "datingReflections",
  "datingStandards",
  "datingToolkit",
  "debtPayoff",
  "favoriteConversations",
  "gameHistory",
  "growthWheel",
  "home",
  "journey",
  "journeyProgress",
  "livingFaith",
  "meta",
  // My Life (Phase 1: settings only — which areas someone chose). Device-only
  // kinds such as mental wellness and injury recovery never reach the account.
  "myLife",
  // RETIRED (One Step was consolidated into Today's LIVE step). Kept in the
  // sweep list so any document written before the removal is still deleted with
  // the account — nothing writes here any more.
  "oneStep",
  "outcomeRandomizer",
  "personalBests",
  "prayerRequests",
  "recalibrations",
  "savedInspirations",
  "selfChallenges",
  "savedProverbs",
  "settings",
  "sharedReflections",
  "singleSeasonMemories",
  "speakLife",
  "todayFlow",
  "usScore",
  "weeklyConnection",
  "wisdomNotes",
] as const;
