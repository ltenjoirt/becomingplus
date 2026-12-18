// ─────────────────────────────────────────────────────────────────────────────
// My Life — the release switch.
//
// My Life is being built in phases. Phase 1 is the shell: the entry point, the
// area picker, the dashboard's structure and its local-first store. It has no
// content yet, so it must not reach anyone through the App Store or TestFlight.
//
//   • Development builds (`__DEV__`: Expo Go, the dev client, `expo run:ios`)
//     always show it, so it can be tried on a real phone while it is built.
//   • Release builds (TestFlight, App Store) show it only once
//     MY_LIFE_RELEASED is flipped to true, by a deliberate commit.
//
// Every surface reads `myLifeEnabled()`: the button on Words to Carry, and both
// screens, which send anyone who arrives by a stale link back home. Turning it
// off again is this one line.
// ─────────────────────────────────────────────────────────────────────────────

/** Flip to true only when My Life is ready for everyone. */
export const MY_LIFE_RELEASED = false;

/** Whether My Life is reachable in THIS build. */
export function myLifeEnabled(): boolean {
  return MY_LIFE_RELEASED || (typeof __DEV__ !== "undefined" && __DEV__ === true);
}
