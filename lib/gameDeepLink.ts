// ── Centralized game deep-link resolver (Phase 6) ─────────────────────────────
// ONE place that turns a tapped notification's data payload into a game
// destination — no per-game navigation chains. Every multiplayer game (and the
// legacy "game_invite") opens the SAME universal route, /play-game-session,
// which already resolves active-vs-results and handles a missing session or a
// non-member (rules deny the read → the route shows a friendly "unavailable").
//
// Server payloads carry { type, eventType, gameType, sessionId }; legacy invites
// carry { type: "game_invite", sessionId }. Both resolve here.
// ──────────────────────────────────────────────────────────────────────────────

export const GAME_EVENT_TYPES = new Set<string>([
  "your_turn", "partner_moved", "action_required", "round_started",
  "guess_required", "draw_required", "spin_required", "response_required",
  "result_ready",
]);

export type GameNotificationData = {
  type?: string;
  eventType?: string;
  gameType?: string;
  sessionId?: string;
};

// Does this notification point at a multiplayer game session?
export function isGameNotification(data: GameNotificationData | undefined): boolean {
  if (!data) return false;
  if (data.type === "game_invite") return true;                 // legacy invites
  const t = data.type ?? data.eventType;
  if (t && GAME_EVENT_TYPES.has(t)) return true;                // standardized events
  return !!data.gameType && !!data.sessionId;                   // any future game payload
}

// The one destination for every game notification: the universal session route.
// Returns the sessionId to open, or null when the payload isn't a game deep link
// (or is missing a session id).
export function resolveGameDeepLink(
  data: GameNotificationData | undefined,
): { sessionId: string } | null {
  if (!isGameNotification(data)) return null;
  const sid = data?.sessionId;
  if (typeof sid !== "string" || !sid) return null;
  return { sessionId: sid };
}
