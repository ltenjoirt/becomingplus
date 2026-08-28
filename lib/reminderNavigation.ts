/**
 * Where an identity reminder opens.
 *
 * Pure, so the routing decision can be checked without a device — the tap
 * itself is native, but what it resolves to is not.
 *
 * ── Why every reminder lands on Today ───────────────────────────────────────
 *
 * The reminder is about the identity the person chose this morning, and that
 * identity's content — devotional, tip, action, verse — is Today's Foundation.
 * There is no separate per-identity screen to open, and inventing one would
 * take them somewhere they did not build.
 *
 * ── Why `navigate` and not `push` ───────────────────────────────────────────
 *
 * A reminder can be tapped while Today is already the visible screen — the
 * common case for a foreground notification. `push` would stack a second copy,
 * so Back would return to an identical page, which is the duplicate-screen and
 * wrong-back-behaviour failure at once. `navigate` reuses the existing route
 * instead. The other handlers in the dispatcher push because their targets are
 * genuinely elsewhere; this one is frequently already open.
 */

export type ReminderNavigation =
  | { action: "navigate"; pathname: string; params?: Record<string, string> }
  | { action: "ignore"; reason: string };

export type ReminderNavigationInput = {
  data: Record<string, unknown> | undefined | null;
  /** The identity on today's record, when there is one. */
  todayIdentity?: string | null;
};

export function reminderDestination(input: ReminderNavigationInput): ReminderNavigation {
  const data = input.data;
  if (!data) return { action: "ignore", reason: "no-data" };
  if (data.type !== "identity_reminder") return { action: "ignore", reason: "not-a-reminder" };

  const identity = typeof data.identity === "string" ? data.identity.trim() : "";
  if (!identity) return { action: "ignore", reason: "no-identity" };

  // A reminder that outlived its day — the app was closed past midnight, or the
  // identity has since changed. Today's Foundation is still the right place:
  // it shows whatever today actually is, rather than yesterday's content or a
  // blank screen built from a stale word.
  const stale = !!input.todayIdentity && input.todayIdentity.trim() !== identity;

  return {
    action: "navigate",
    pathname: "/today",
    // Carried so the screen can tell an arrival-by-reminder from a normal open.
    // Never used to SELECT an identity: a notification must not silently change
    // what someone chose this morning.
    params: { from: "reminder", identity, ...(stale ? { stale: "1" } : {}) },
  };
}
