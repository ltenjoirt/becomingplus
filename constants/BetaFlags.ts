// ── Beta feature flags ────────────────────────────────────────────────────────
// Flip ENABLE_COMPANIONS to true after beta to restore the full companion
// onboarding flow and all companion UI across the app.
// All backend XP tracking, levels, and sync continue regardless of this flag.
export const ENABLE_COMPANIONS = false;

// AI Coach — coaching messages, smart suggestions, and household insights.
// Set to true to enable AI-powered workload coaching in the Shared Workload
// screen. All architecture and component slots are already in place — this
// single flag makes them visible.
//
// Gated capabilities (see lib/aiCoach.ts for full architecture):
//   • Household balance coaching messages
//   • Smart task recommendations
//   • Suggested task reassignment
//   • Habit recognition and encouragement
//   • Burnout pattern detection
//   • Personalized weekly relationship summaries
//   • Smart reminders based on household patterns
export const ENABLE_AI_COACH = false;
