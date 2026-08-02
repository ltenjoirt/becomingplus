import { FINISH_THE_SENTENCE } from "../playTogetherContent/finishTheSentence";

// ─────────────────────────────────────────────────────────────────────────────
// Finish the Sentence — turn-based round model (Phase 2)
//
// This module is the SINGLE source of truth for the game's data shape and rules.
// It is deliberately PURE: no Firestore, no React, no Date/Math.random inside the
// transforms (timestamps, ids, and shuffles are passed in). That keeps every rule
// unit-testable and lets Phase 3 wrap these transforms in Firestore transactions
// without duplicating a single line of game logic.
//
// The whole round model lives on the existing gameSessions/{id} doc under one
// optional `finishSentence` field (see GameSession in context/GameSessionContext),
// exactly like the board games' `turnState`. One doc → one live listener already
// syncs everything to both partners, transactions on that doc serialize actions,
// and reconnection is free.
//
// Round flow (per the spec):
//   active player draws a card (2 unfinished sentences) → chooses one for the
//   partner → prompt locks → partner finishes it → both see the completed
//   sentence → turn switches → repeat.
// ─────────────────────────────────────────────────────────────────────────────

export const PROMPTS_PER_CARD = 2;
export const FTS_RESPONSE_MAX = 200; // character limit (matches the prior game)

// Fixed game length: the game sparks a conversation, it doesn't run forever.
// 6 total rounds = 3 turns per player (turns alternate every round). Configurable
// per session (stored on the state), defaulting here.
export const FTS_TOTAL_ROUNDS = 6;

// Explicit per-round states (spec Phase 2). `response_submitted` is the atomic
// state the server sets the instant a response lands; the shared reveal both
// partners see is `round_reveal`. `waiting_for_next_turn`/`completed` are set as a
// round is archived when the turn advances.
export type FinishSentenceRoundStatus =
  | "waiting_to_draw"
  | "choosing_prompt"
  | "waiting_for_response"
  | "response_submitted"
  | "round_reveal"
  | "waiting_for_next_turn"
  | "completed";

export type FinishSentencePromptOption = { id: string; text: string };

export type FinishSentenceRound = {
  roundId: string;
  roundNumber: number;            // 1-based
  selectorUserId: string;         // active player: draws + chooses
  responderUserId: string;        // partner: finishes the sentence
  promptOptions: FinishSentencePromptOption[]; // [] until drawn, then exactly 2
  selectedPromptId: string | null;
  selectedPromptText: string | null;
  response: string | null;
  status: FinishSentenceRoundStatus;
  reactions: Record<string, string>; // reactorCode -> reactionId (reveal reactions)
  createdAt: string;
  selectedAt: string | null;
  answeredAt: string | null;
  completedAt: string | null;
};

// Stored on gameSessions/{id}.finishSentence
export type FinishSentenceState = {
  activePlayerId: string;      // whose turn it is to draw + choose (the selector)
  currentRoundNumber: number;  // 1-based; points at the latest (active) round
  totalRounds: number;         // fixed game length (default FTS_TOTAL_ROUNDS)
  usedPromptIds: string[];     // prompts already CHOSEN this session — never reused
  rounds: FinishSentenceRound[]; // all rounds, oldest → newest (in-session history)
};

// ── Prompt bank access ───────────────────────────────────────────────────────

export function promptTextById(id: string): string {
  return FINISH_THE_SENTENCE.find(p => p.id === id)?.prompt ?? "";
}

export function allPromptIds(): string[] {
  return FINISH_THE_SENTENCE.map(p => p.id);
}

// Ids still available to draw (not yet chosen in this session).
export function availablePromptIds(usedPromptIds: string[]): string[] {
  const used = new Set(usedPromptIds);
  return allPromptIds().filter(id => !used.has(id));
}

export function hasEnoughPromptsToDraw(usedPromptIds: string[]): boolean {
  return availablePromptIds(usedPromptIds).length >= PROMPTS_PER_CARD;
}

// Pick the two prompts for a card. PURE: the caller supplies a pre-shuffled id
// order (Phase 3 shuffles with Math.random); here we just take the first two
// available ids in that order, so the same inputs always yield the same card.
// Because a CHOSEN prompt is added to usedPromptIds, no prompt — and therefore no
// exact pair — can ever be shown twice in a session.
export function drawCardOptions(usedPromptIds: string[], shuffledOrder: string[]): FinishSentencePromptOption[] {
  const used = new Set(usedPromptIds);
  const picked: FinishSentencePromptOption[] = [];
  for (const id of shuffledOrder) {
    if (used.has(id)) continue;
    if (picked.some(p => p.id === id)) continue;
    picked.push({ id, text: promptTextById(id) });
    if (picked.length === PROMPTS_PER_CARD) break;
  }
  return picked;
}

// ── Current round + turn helpers ─────────────────────────────────────────────

export function getCurrentRound(state: FinishSentenceState | null | undefined): FinishSentenceRound | null {
  if (!state || state.rounds.length === 0) return null;
  return state.rounds.find(r => r.roundNumber === state.currentRoundNumber)
    ?? state.rounds[state.rounds.length - 1];
}

// The partner who is NOT the given code, from a 2-code round.
function otherOf(round: FinishSentenceRound, code: string): string {
  return code === round.selectorUserId ? round.responderUserId : round.selectorUserId;
}

// ── State builders (pure) — Phase 3 supplies ids/timestamps/shuffles ─────────

export function createInitialState(
  selectorUserId: string,
  responderUserId: string,
  roundId: string,
  nowIso: string,
  totalRounds: number = FTS_TOTAL_ROUNDS,
): FinishSentenceState {
  return {
    activePlayerId: selectorUserId,
    currentRoundNumber: 1,
    totalRounds,
    usedPromptIds: [],
    rounds: [makeRound(1, selectorUserId, responderUserId, roundId, nowIso)],
  };
}

function makeRound(
  roundNumber: number,
  selectorUserId: string,
  responderUserId: string,
  roundId: string,
  nowIso: string,
): FinishSentenceRound {
  return {
    roundId,
    roundNumber,
    selectorUserId,
    responderUserId,
    promptOptions: [],
    selectedPromptId: null,
    selectedPromptText: null,
    response: null,
    status: "waiting_to_draw",
    reactions: {},
    createdAt: nowIso,
    selectedAt: null,
    answeredAt: null,
    completedAt: null,
  };
}

export function isFinalRound(state: FinishSentenceState): boolean {
  return state.currentRoundNumber >= state.totalRounds;
}

// The game is over once the FINAL round has been archived (completed) — no
// further round is created beyond totalRounds.
export function isGameOver(state: FinishSentenceState | null | undefined): boolean {
  if (!state) return false;
  const current = getCurrentRound(state);
  return !!current && state.currentRoundNumber >= state.totalRounds && current.status === "completed";
}

// Archive the current round. On a non-final round, open the next one with roles
// swapped (new selector = previous responder). On the FINAL round, end the game —
// archive only, create no new round (isGameOver becomes true).
export function advanceState(
  state: FinishSentenceState,
  roundId: string,
  nowIso: string,
): FinishSentenceState {
  const current = getCurrentRound(state);
  if (!current) return state;
  const archived: FinishSentenceRound = {
    ...current,
    status: "completed",
    completedAt: current.completedAt ?? nowIso,
  };
  const roundsArchived = state.rounds.map(r => (r.roundNumber === current.roundNumber ? archived : r));

  if (isFinalRound(state)) {
    return { ...state, rounds: roundsArchived };   // final round → game over
  }

  const nextNumber = state.currentRoundNumber + 1;
  const nextSelector = current.responderUserId;
  const nextResponder = current.selectorUserId;
  const nextRound = makeRound(nextNumber, nextSelector, nextResponder, roundId, nowIso);
  return {
    ...state,
    activePlayerId: nextSelector,
    currentRoundNumber: nextNumber,
    rounds: [...roundsArchived, nextRound],
  };
}

// Replace the current round with a mutated copy (internal helper).
function withCurrentRound(
  state: FinishSentenceState,
  mutate: (r: FinishSentenceRound) => FinishSentenceRound,
): FinishSentenceState {
  const current = getCurrentRound(state);
  if (!current) return state;
  const updated = mutate(current);
  return {
    ...state,
    rounds: state.rounds.map(r => (r.roundNumber === current.roundNumber ? updated : r)),
  };
}

export function applyDraw(state: FinishSentenceState, options: FinishSentencePromptOption[]): FinishSentenceState {
  return withCurrentRound(state, r => ({ ...r, promptOptions: options, status: "choosing_prompt" }));
}

export function applyChoose(state: FinishSentenceState, promptId: string, nowIso: string): FinishSentenceState {
  const current = getCurrentRound(state);
  if (!current) return state;
  const option = current.promptOptions.find(o => o.id === promptId);
  if (!option) return state;
  const next = withCurrentRound(state, r => ({
    ...r,
    selectedPromptId: option.id,
    selectedPromptText: option.text,
    status: "waiting_for_response",
    selectedAt: nowIso,
  }));
  return { ...next, usedPromptIds: [...next.usedPromptIds, option.id] };
}

export function applyResponse(state: FinishSentenceState, response: string, nowIso: string): FinishSentenceState {
  return withCurrentRound(state, r => ({
    ...r,
    response,
    status: "round_reveal",
    answeredAt: nowIso,
  }));
}

export function applyReaction(state: FinishSentenceState, reactorCode: string, reactionId: string | null): FinishSentenceState {
  return withCurrentRound(state, r => {
    const reactions = { ...r.reactions };
    if (reactionId === null) delete reactions[reactorCode];
    else reactions[reactorCode] = reactionId;
    return { ...r, reactions };
  });
}

// ── Rule predicates (pure) — enforced again inside Phase 3 transactions ──────

export function canDraw(state: FinishSentenceState, code: string): boolean {
  const r = getCurrentRound(state);
  return !!r && r.status === "waiting_to_draw" && r.selectorUserId === code
    && hasEnoughPromptsToDraw(state.usedPromptIds);
}

export function canChoose(state: FinishSentenceState, code: string, promptId: string): boolean {
  const r = getCurrentRound(state);
  return !!r && r.status === "choosing_prompt" && r.selectorUserId === code
    && r.promptOptions.some(o => o.id === promptId);
}

export function canRespond(state: FinishSentenceState, code: string): boolean {
  const r = getCurrentRound(state);
  return !!r && r.status === "waiting_for_response" && r.responderUserId === code;
}

// Advancing (taking the next turn) is done by the partner who just answered — the
// responder — who then becomes the next selector. One actor → no double-advance.
export function canAdvance(state: FinishSentenceState, code: string): boolean {
  const r = getCurrentRound(state);
  return !!r && (r.status === "round_reveal" || r.status === "response_submitted")
    && r.responderUserId === code;
}

// ── View derivation (pure) — the single mapping the UI reads ─────────────────

export type FinishSentenceViewState =
  | "loading"              // no state yet (pre-init)
  | "waiting_to_draw"      // you are the selector; draw a card
  | "choosing_prompt"      // you are the selector; pick one of two prompts
  | "waiting_for_response" // you are the responder; finish the sentence
  | "round_reveal"         // both partners: the completed sentence
  | "waiting_for_partner"  // the other player is acting; you wait
  | "completed"            // all rounds done — completion screen
  | "out_of_cards";        // no prompts left to draw this session

export type FinishSentenceView = {
  state: FinishSentenceViewState;
  role: "selector" | "responder";
  isMyTurn: boolean;                    // the app expects an action from me now
  round: FinishSentenceRound | null;
  roundNumber: number;
  totalRounds: number;
  activePlayerId: string;
};

export function deriveView(state: FinishSentenceState | null | undefined, code: string): FinishSentenceView {
  const round = getCurrentRound(state);
  const totalRounds = state?.totalRounds ?? FTS_TOTAL_ROUNDS;
  if (!state || !round) {
    return { state: "loading", role: "selector", isMyTurn: false, round: null, roundNumber: 0, totalRounds, activePlayerId: state?.activePlayerId ?? "" };
  }
  const role: "selector" | "responder" = code === round.selectorUserId ? "selector" : "responder";
  const base = { role, round, roundNumber: round.roundNumber, totalRounds, activePlayerId: state.activePlayerId };

  // Game over — both partners see the completion screen.
  if (isGameOver(state)) {
    return { ...base, state: "completed", isMyTurn: false };
  }

  switch (round.status) {
    case "waiting_to_draw":
      if (role === "selector") {
        return hasEnoughPromptsToDraw(state.usedPromptIds)
          ? { ...base, state: "waiting_to_draw", isMyTurn: true }
          : { ...base, state: "out_of_cards", isMyTurn: false };
      }
      return { ...base, state: "waiting_for_partner", isMyTurn: false };

    case "choosing_prompt":
      return role === "selector"
        ? { ...base, state: "choosing_prompt", isMyTurn: true }
        : { ...base, state: "waiting_for_partner", isMyTurn: false };

    case "waiting_for_response":
      return role === "responder"
        ? { ...base, state: "waiting_for_response", isMyTurn: true }
        : { ...base, state: "waiting_for_partner", isMyTurn: false };

    case "response_submitted":
    case "round_reveal":
      // Both see the reveal; only the responder (who becomes the next selector)
      // has the active "Next Turn" control.
      return { ...base, state: "round_reveal", isMyTurn: role === "responder" };

    default:
      return { ...base, state: "waiting_for_partner", isMyTurn: false };
  }
}

// Completed rounds, newest first — Phase 9 round-history source.
export function completedRounds(state: FinishSentenceState | null | undefined): FinishSentenceRound[] {
  if (!state) return [];
  return state.rounds
    .filter(r => r.status === "completed" || r.status === "round_reveal")
    .sort((a, b) => b.roundNumber - a.roundNumber);
}
