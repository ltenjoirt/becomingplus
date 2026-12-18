// ─────────────────────────────────────────────────────────────────────────────
// My Life — where each kind of data is allowed to live.
//
// Decided before any of it exists, so later phases inherit the rule instead of
// choosing one feature at a time.
//
//   account   Kept on the device AND mirrored to the person's own account
//             (users/{accountId}/myLife/…), like the rest of Becoming+.
//             Owner-only under the existing Firestore rules, and removed with
//             the account (constants/userSubcollections lists "myLife").
//
//   device    Kept ON THE DEVICE ONLY. Never written to Firestore or any other
//             server. Mental wellness and injury recovery entries are here by
//             default: they are the most personal things the app will hold.
//             Moving either to the account needs the owner's explicit approval
//             and a change to this file, which the tests watch.
//
// Phase 1 writes only `settings` (which areas someone chose). Nothing in the
// device-only categories exists yet.
// ─────────────────────────────────────────────────────────────────────────────

export type MyLifeStorage = "account" | "device";

export type MyLifeDataKind =
  | "settings"
  | "routines"
  | "finances"
  | "fitness"
  | "nutrition"
  | "hydration"
  | "reading"
  | "journeys"
  | "mental_wellness"
  | "injury_recovery";

export const MY_LIFE_DATA_POLICY: Record<MyLifeDataKind, MyLifeStorage> = {
  settings:        "account",
  routines:        "account",
  finances:        "account",
  fitness:         "account",
  nutrition:       "account",
  hydration:       "account",
  reading:         "account",
  journeys:        "account",
  mental_wellness: "device",
  injury_recovery: "device",
};

/** Kinds that must never leave the device. */
export const DEVICE_ONLY_KINDS: MyLifeDataKind[] =
  (Object.keys(MY_LIFE_DATA_POLICY) as MyLifeDataKind[]).filter(k => MY_LIFE_DATA_POLICY[k] === "device");

/** Whether a kind may be mirrored to the person's account. */
export function maySync(kind: MyLifeDataKind): boolean {
  return MY_LIFE_DATA_POLICY[kind] === "account";
}
