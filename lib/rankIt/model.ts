import {
  RANK_IT_CATEGORIES, RankItCategory, rankItCategoryById, rankItItemLabel, isValidRankItOrder,
} from "../../constants/rankItCategories";

// ─────────────────────────────────────────────────────────────────────────────
// Rank It — pure model (no Firestore / React / Date / Math.random here)
//
// Both partners independently drag the same 5 items into their order; when both
// submit, the round reveals both rankings side by side with conversation
// insights. 3 rounds, one category each. The whole model lives on
// gameSessions/{id}.rankIt, so one live listener syncs both partners and
// reconnection restores exact state.
//
// This game is NOT turn-based and NOT scored — both rank simultaneously; the
// reveal sparks conversation, never a winner.
// ─────────────────────────────────────────────────────────────────────────────

export const RANK_IT_TOTAL_ROUNDS = 3;

export type RankItRoundStatus = "ranking" | "revealed" | "completed";

export type RankItRound = {
  roundNumber: number;
  categoryId: string;
  rankings: Record<string, string[]>; // playerCode -> ordered item ids (length 5)
  status: RankItRoundStatus;
  createdAt: string;
  revealedAt: string | null;
  completedAt: string | null;
};

export type RankItState = {
  currentRoundNumber: number;   // 1-based
  totalRounds: number;
  playerIds: string[];          // invite codes expected to rank (usually 2)
  categoryIds: string[];        // one per round, chosen at creation
  rounds: RankItRound[];
};

// ── Builders (pure — caller supplies timestamps + chosen category ids) ────────

function makeRound(roundNumber: number, categoryId: string, nowIso: string): RankItRound {
  return { roundNumber, categoryId, rankings: {}, status: "ranking", createdAt: nowIso, revealedAt: null, completedAt: null };
}

export function createInitialState(
  playerIds: string[],
  categoryIds: string[],
  nowIso: string,
  totalRounds: number = RANK_IT_TOTAL_ROUNDS,
): RankItState {
  return {
    currentRoundNumber: 1,
    totalRounds,
    playerIds,
    categoryIds,
    rounds: [makeRound(1, categoryIds[0], nowIso)],
  };
}

export function getCurrentRound(state: RankItState | null | undefined): RankItRound | null {
  if (!state || state.rounds.length === 0) return null;
  return state.rounds.find(r => r.roundNumber === state.currentRoundNumber) ?? state.rounds[state.rounds.length - 1];
}

function withCurrentRound(state: RankItState, mutate: (r: RankItRound) => RankItRound): RankItState {
  const current = getCurrentRound(state);
  if (!current) return state;
  return { ...state, rounds: state.rounds.map(r => (r.roundNumber === current.roundNumber ? mutate(current) : r)) };
}

// Record one player's ranking; flip to "revealed" once every player has submitted.
export function applyRanking(state: RankItState, code: string, orderedIds: string[], nowIso: string): RankItState {
  return withCurrentRound(state, r => {
    const rankings = { ...r.rankings, [code]: orderedIds };
    const allIn = state.playerIds.every(p => Array.isArray(rankings[p]) && rankings[p].length > 0);
    return { ...r, rankings, status: allIn ? "revealed" : r.status, revealedAt: allIn ? (r.revealedAt ?? nowIso) : r.revealedAt };
  });
}

export function isFinalRound(state: RankItState): boolean {
  return state.currentRoundNumber >= state.totalRounds;
}

export function isGameOver(state: RankItState | null | undefined): boolean {
  if (!state) return false;
  const current = getCurrentRound(state);
  return !!current && state.currentRoundNumber >= state.totalRounds && current.status === "completed";
}

// Archive the current round; open the next one (next category) unless it was the
// final round, in which case the game ends (no new round → isGameOver true).
export function advanceState(state: RankItState, nowIso: string): RankItState {
  const current = getCurrentRound(state);
  if (!current) return state;
  const archived: RankItRound = { ...current, status: "completed", completedAt: current.completedAt ?? nowIso };
  const roundsArchived = state.rounds.map(r => (r.roundNumber === current.roundNumber ? archived : r));
  if (isFinalRound(state)) return { ...state, rounds: roundsArchived };

  const nextNumber = state.currentRoundNumber + 1;
  const nextCategoryId = state.categoryIds[nextNumber - 1];
  return {
    ...state,
    currentRoundNumber: nextNumber,
    rounds: [...roundsArchived, makeRound(nextNumber, nextCategoryId, nowIso)],
  };
}

// ── Rule predicates (re-checked inside the service transaction) ───────────────

export function canSubmit(state: RankItState, code: string): boolean {
  const r = getCurrentRound(state);
  return !!r && r.status === "ranking" && !r.rankings[code] && state.playerIds.includes(code);
}

// Either partner can advance from a revealed round (transaction makes it single).
export function canAdvance(state: RankItState, code: string): boolean {
  const r = getCurrentRound(state);
  return !!r && r.status === "revealed" && state.playerIds.includes(code);
}

// ── View derivation (the single mapping the UI reads) ────────────────────────

export type RankItViewState = "loading" | "ranking" | "waiting_for_partner" | "reveal" | "completed";

export type RankItView = {
  state: RankItViewState;
  roundNumber: number;
  totalRounds: number;
  category: RankItCategory | null;
  myOrder: string[] | null;       // my submitted order (reveal)
  partnerOrder: string[] | null;  // partner's submitted order (reveal)
};

export function deriveView(state: RankItState | null | undefined, code: string): RankItView {
  const totalRounds = state?.totalRounds ?? RANK_IT_TOTAL_ROUNDS;
  const round = getCurrentRound(state);
  const base = { roundNumber: round?.roundNumber ?? 0, totalRounds, category: round ? rankItCategoryById(round.categoryId) ?? null : null, myOrder: null as string[] | null, partnerOrder: null as string[] | null };

  if (!state || !round) return { ...base, state: "loading" };
  if (isGameOver(state)) return { ...base, state: "completed" };

  const partnerCode = state.playerIds.find(p => p !== code);
  const iSubmitted = !!round.rankings[code];
  const allSubmitted = state.playerIds.every(p => !!round.rankings[p]);

  if (allSubmitted) {
    return { ...base, state: "reveal", myOrder: round.rankings[code] ?? null, partnerOrder: partnerCode ? round.rankings[partnerCode] ?? null : null };
  }
  if (iSubmitted) return { ...base, state: "waiting_for_partner", myOrder: round.rankings[code] ?? null };
  return { ...base, state: "ranking" };
}

// Completed rounds, newest first — for history/summary.
export function completedRounds(state: RankItState | null | undefined): RankItRound[] {
  if (!state) return [];
  return state.rounds.filter(r => r.status === "completed").sort((a, b) => b.roundNumber - a.roundNumber);
}

// ── Conversation insights (pure) — agreements, differences, observations ─────

export type RankItInsights = { agreements: string[]; differences: string[]; observations: string[] };

export function buildRankItInsights(
  mine: string[],
  theirs: string[],
  category: RankItCategory,
  myName: string,
  partnerName: string,
): RankItInsights {
  const agreements: string[] = [];
  const differences: string[] = [];
  const observations: string[] = [];
  const label = (id: string) => rankItItemLabel(category.id, id);
  const posMine = (id: string) => mine.indexOf(id);
  const posTheirs = (id: string) => theirs.indexOf(id);
  const n = category.items.length;

  // Same-position agreements.
  const sameSpots = category.items.filter(it => posMine(it.id) === posTheirs(it.id));
  if (mine[0] && mine[0] === theirs[0]) {
    observations.push(`You both put ${label(mine[0])} at #1.`);
  }
  sameSpots
    .filter(it => it.id !== mine[0]) // top pick already called out
    .forEach(it => agreements.push(`You both ranked ${it.label} #${posMine(it.id) + 1}.`));

  // Biggest difference (largest position gap).
  let gapItem: RankItItemRef | null = null;
  let gap = 0;
  category.items.forEach(it => {
    const d = Math.abs(posMine(it.id) - posTheirs(it.id));
    if (d > gap) { gap = d; gapItem = it; }
  });
  if (gapItem && gap > 0) {
    const g = gapItem as RankItItemRef;
    differences.push(`${g.label}: #${posMine(g.id) + 1} for ${myName}, #${posTheirs(g.id) + 1} for ${partnerName}.`);
  }

  // Opposite extremes (someone's favorite = other's least favorite).
  category.items.forEach(it => {
    const a = posMine(it.id), b = posTheirs(it.id);
    if ((a === 0 && b === n - 1) || (a === n - 1 && b === 0)) {
      observations.push(`${it.label} was a favorite for one of you and last for the other!`);
    }
  });

  // Overall sync level.
  if (sameSpots.length === n) observations.unshift("You're completely in sync on this one! 🎯");
  else if (sameSpots.length === 0) observations.unshift("You saw this one totally differently! 😄");

  return { agreements, differences, observations };
}

type RankItItemRef = { id: string; label: string; emoji: string };

// Re-export the category count so screens can size the list.
export { RANK_IT_CATEGORIES };
