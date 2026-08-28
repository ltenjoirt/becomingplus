// ─────────────────────────────────────────────────────────────────────────────
// Foundation Feed — the revert switch.
//
// A TEST presentation for Today's Foundation: four full-screen slides the user
// swipes through, in place of the multi-step flow with its own CTA per step.
//
// This constant is the whole switch. `false` restores the original flow
// exactly — nothing in app/today.tsx was removed to make the test, and no state,
// content or completion logic differs between the two. Deleting the test means
// deleting components/FoundationFeed.tsx, this file, and the one branch in
// app/today.tsx that reads it.
//
// It is a plain constant rather than a setting: a test that can be toggled at
// runtime is a feature, and this is not one yet.
// ─────────────────────────────────────────────────────────────────────────────

export const FOUNDATION_FEED = true;
