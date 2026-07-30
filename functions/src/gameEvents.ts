/**
 * gameEvents — the reusable, game-agnostic notification event layer.
 *
 * ONE place that turns a gameSessions doc change (before -> after) into zero
 * or more standardized notification events. Every multiplayer game plugs in by
 * having its gameType handled by a resolver here; the Cloud Function
 * orchestration (presence, dedup, tokens, send) in index.ts is identical for
 * all of them. Pure functions only — no Firestore, no admin, no I/O — so this
 * is trivially testable and never leaks private game data.
 *
 * Phase 3 ships the turn-game resolver wired for tic_tac_toe. Phase 4 adds the
 * remaining turn games; Phase 5 adds comparison / creative / wheel resolvers.
 */

// A presence record older than this is treated as stale (-> not viewing ->
// notify). Mirrors the client's heartbeat TTL in lib/gamePresence.ts.
export const PRESENCE_TTL_MS = 60_000;

export type GameEventType =
  | "your_turn" | "partner_moved" | "action_required" | "round_started"
  | "guess_required" | "draw_required" | "spin_required" | "response_required"
  | "result_ready";

export interface ResolvedEvent {
  eventType: GameEventType;
  recipient: string; // inviteCode who must act (or receive the result)
  actor: string; // inviteCode who caused the change (never notified)
  turnKey: string; // deterministic dedup component, e.g. "turn_4"
}

/** Minimal shape we read off a gameSessions doc (extended in later phases). */
export interface SessionData {
  gameType?: string;
  participantIds?: string[];
  status?: string;
  completedBy?: string[];
  twoTruthsCreatedBy?: string[];
  turnState?: {
    version?: number;
    currentTurn?: string;
    outcome?: { status?: string };
    moves?: Array<{ by?: string }>;
  };
}

// Games whose notifications flow through the shared turn resolver. Every one
// has its screen presence hook wired (Phase 2/4), so all are enabled.
export const TURN_GAMES = new Set<string>([
  "tic_tac_toe", "connect_four", "dots_and_boxes", "hangman",
]);

// Simultaneous-answer comparison games + creative submission games: all share
// the completedBy/status model (markParticipantComplete). Two Truths also uses
// it for its guessing gate (its create gate is resolved separately).
export const COMPLETION_GAMES = new Set<string>([
  "would_you_rather", "this_or_that", "never_have_i_ever", "most_likely",
  "finish_sentence", "caption_this", "draw_together", "photo_prompt",
  "two_truths_a_lie",
]);

/**
 * Turn-based resolver. A committed move bumps turnState.version and flips
 * currentTurn to the other player; while still playing, that player must act.
 * @param {SessionData | undefined} before Pre-update session.
 * @param {SessionData} after Post-update session.
 * @return {ResolvedEvent[]} Zero or one "your_turn" event.
 */
function turnResolver(
  before: SessionData | undefined, after: SessionData,
): ResolvedEvent[] {
  const a = after.turnState;
  if (!a) return [];
  const bv = before?.turnState?.version ?? -1;
  const av = a.version ?? 0;
  if (av <= bv) return []; // no new move committed
  if (a.outcome?.status !== "playing") return []; // ended -> no "your turn"
  if (!a.currentTurn) return [];
  const moves = a.moves ?? [];
  const actor = moves.length ? (moves[moves.length - 1].by ?? "") : "";
  return [{
    eventType: "your_turn",
    recipient: a.currentTurn,
    actor,
    turnKey: `turn_${av}`,
  }];
}

/**
 * The "your action is needed" event type for a game's waiting state.
 * @param {string} gameType The game type.
 * @return {GameEventType} The waiting event type.
 */
function waitingEventFor(gameType: string): GameEventType {
  if (gameType === "draw_together") return "draw_required";
  if (gameType === "photo_prompt") return "action_required";
  return "response_required";
}

/**
 * Shared completedBy/status resolver (comparison, creative, two-truths guess).
 * A member newly added to completedBy means either the OTHER player must now
 * act (waiting) or, once everyone is done, the non-actor should see results.
 * @param {SessionData | undefined} before Pre-update session.
 * @param {SessionData} after Post-update session.
 * @return {ResolvedEvent[]} Resolved events.
 */
function completionResolver(
  before: SessionData | undefined, after: SessionData,
): ResolvedEvent[] {
  const bc = new Set(before?.completedBy ?? []);
  const ac = after.completedBy ?? [];
  const added = ac.filter((c) => !bc.has(c));
  if (!added.length) return [];
  const actor = added[added.length - 1];
  const participants = after.participantIds ?? [];
  const allDone = participants.length > 0 &&
    participants.every((id) => ac.includes(id));
  if (allDone) {
    const recipient = participants.find((id) => id !== actor);
    return recipient ?
      [{eventType: "result_ready", recipient, actor, turnKey: "final"}] :
      [];
  }
  const pending = participants.filter((id) => !ac.includes(id));
  return pending.map((recipient) => ({
    eventType: waitingEventFor(after.gameType ?? ""),
    recipient,
    actor,
    turnKey: `resp_${actor}`,
  }));
}

/**
 * Two Truths create gate. A member newly added to twoTruthsCreatedBy means the
 * partner should add theirs, or (once both created) it's time to guess. Uses
 * response_required for both (generic "it's your turn" copy — never the
 * drawing-specific guess copy).
 * @param {SessionData | undefined} before Pre-update session.
 * @param {SessionData} after Post-update session.
 * @return {ResolvedEvent[]} Resolved events.
 */
function twoTruthsCreateResolver(
  before: SessionData | undefined, after: SessionData,
): ResolvedEvent[] {
  const bc = new Set(before?.twoTruthsCreatedBy ?? []);
  const ac = after.twoTruthsCreatedBy ?? [];
  const added = ac.filter((c) => !bc.has(c));
  if (!added.length) return [];
  const actor = added[added.length - 1];
  const participants = after.participantIds ?? [];
  const allCreated = participants.length > 0 &&
    participants.every((id) => ac.includes(id));
  if (allCreated) {
    const recipient = participants.find((id) => id !== actor);
    return recipient ? [{
      eventType: "response_required",
      recipient,
      actor,
      turnKey: "guess_unlocked",
    }] : [];
  }
  const pending = participants.filter((id) => !ac.includes(id));
  return pending.map((recipient) => ({
    eventType: "response_required",
    recipient,
    actor,
    turnKey: `create_${actor}`,
  }));
}

/**
 * Resolve all notification events for a session change.
 * @param {SessionData | undefined} before Pre-update session.
 * @param {SessionData} after Post-update session.
 * @return {ResolvedEvent[]} Events to process (empty when nothing to send).
 */
export function resolveEvents(
  before: SessionData | undefined, after: SessionData,
): ResolvedEvent[] {
  const gt = after.gameType;
  if (!gt) return [];
  if (TURN_GAMES.has(gt)) return turnResolver(before, after);
  const events: ResolvedEvent[] = [];
  if (gt === "two_truths_a_lie") {
    events.push(...twoTruthsCreateResolver(before, after));
  }
  if (COMPLETION_GAMES.has(gt)) {
    events.push(...completionResolver(before, after));
  }
  return events;
}

export const GAME_LABELS: Record<string, string> = {
  tic_tac_toe: "Tic Tac Toe",
  connect_four: "Connect Four",
  dots_and_boxes: "Dots & Boxes",
  hangman: "Hangman",
  draw_together: "Draw Together",
  photo_prompt: "Photo Prompt",
  two_truths_a_lie: "Two Truths & a Lie",
  finish_sentence: "Finish the Sentence",
  caption_this: "Caption This",
  this_or_that: "This or That",
  never_have_i_ever: "Never Have I Ever",
  would_you_rather: "Would You Rather",
  most_likely: "Most Likely To",
  truth_or_dare: "Truth or Dare",
};

/**
 * Human-readable label for a game type.
 * @param {string} gameType The internal game type.
 * @return {string} Display label.
 */
export function gameLabel(gameType: string): string {
  return GAME_LABELS[gameType] ?? "your game";
}

/**
 * Notification copy per event type, with the dynamic partner (actor) name.
 * @param {GameEventType} eventType The resolved event type.
 * @param {string} partnerName The acting partner's display name.
 * @param {string} label The game's display label.
 * @return {{title: string, body: string}} The notification copy.
 */
export function copyFor(
  eventType: GameEventType, partnerName: string, label: string,
): { title: string; body: string } {
  switch (eventType) {
  case "your_turn":
  case "partner_moved":
    return {
      title: "Your turn",
      body: `${partnerName} made their move in ${label}.`,
    };
  case "draw_required":
    return {
      title: "Time to draw",
      body: `${partnerName} is waiting for your drawing.`,
    };
  case "guess_required":
    return {
      title: "Start guessing",
      body: `${partnerName} has started drawing.`,
    };
  case "spin_required":
    return {
      title: "Your spin",
      body: `${partnerName} is waiting for your spin.`,
    };
  case "result_ready":
    return {
      title: "Results are ready",
      body: `See how you and ${partnerName} did.`,
    };
  case "response_required":
  case "action_required":
  case "round_started":
  default:
    return {
      title: "Your answer is waiting",
      body: `It's your turn in ${label}.`,
    };
  }
}
