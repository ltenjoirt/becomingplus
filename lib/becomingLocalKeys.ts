import { ONBOARDED_FLAG_KEY, SIGNED_OUT_FLAG_KEY } from "./deletionState";

// ─────────────────────────────────────────────────────────────────────────────
// Everything Becoming+ writes to local storage.
//
// An inventory, deliberately kept apart from the code that acts on it: knowing
// what this app stores should not require pulling in Firestore, and a list that
// can be read on its own can be checked on its own.
//
// Named one by one. `AsyncStorage.clear()` would take anything else on the
// device with it, and the `usplus_*` namespace is left alone apart from the one
// key this app demonstrably owns.
// ─────────────────────────────────────────────────────────────────────────────

/** Everything Becoming+ writes locally. Named, never wildcarded. */
export const BECOMING_LOCAL_KEYS: string[] = [
  // Profile and onboarding
  "beforeplus_user_v5",
  ONBOARDED_FLAG_KEY,
  SIGNED_OUT_FLAG_KEY,
  "becomingplus_installation_id_v1",

  // The daily loop
  "becomingplus_today_v1",
  "becomingplus_today_recent_actions_v1",
  "becomingplus_carry_saved_v1",
  "beforeplus_speak_life_v1",
  "becomingplus_connect_v1",

  // Inspiration
  "becomingplus_saved_inspiration_v1",

  // Challenge Yourself
  "becomingplus_self_challenges_v1",
  "becomingplus_personal_bests_v1",

  // Growth Wheel, recalibration and journey
  "beforeplus_growth_wheel_v1",
  "beforeplus_growth_wheel_recent_v1",
  "becomingplus_recalibrations_v1",
  "beforeplus_reflection_periods_v1",
  "becomingplus_journey_v1",
  "becomingplus_becoming_statement_v1",

  // Journals and the rest of the solo content
  "beforeplus_my_three_v1",
  "beforeplus_my_three_intro_v1",
  "beforeplus_single_season_v1",
  "beforeplus_dating_toolkit_v1",
  "beforeplus_grow_today_v1",

  // My Life
  "becomingplus_my_life_v1",
  "becomingplus_my_life_routines_v1",
  "becomingplus_my_life_hydration_v1",
  "becomingplus_my_life_reading_v1",

  // Progress
  "usplus_streak_v1",          // this app's streak, despite the legacy prefix

  // Interface state
  "becomingplus_calendar_hint_v1",
];
