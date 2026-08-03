import { sampleCaptionCards, captionCategoryName, CAPTION_ROUNDS_PER_GAME } from "../playTogetherContent/captionThis";
import { CaptionImage, pickCaptionImages } from "./images";

// ── Caption This — pure model (no Firestore) ──────────────────────────────────
// A cooperative couples game: pick a category → for each round a funny image +
// the SAME set of caption cards; both partners secretly pick one, both picks are
// revealed together, both react, then advance. No scores/winners. The whole game
// lives on gameSessions/{id}.captionThis so one session listener syncs both
// partners and reconnection restores the exact round + picks. Round transitions
// are round-guarded (idempotent + stale-safe) so a round can never be skipped or
// double-advanced.
// ──────────────────────────────────────────────────────────────────────────────

export const CAPTION_OPTIONS_PER_ROUND = 6;

export type CaptionReactionId = "laugh" | "so_us" | "crying" | "good_one";
export const CAPTION_REACTIONS: { id: CaptionReactionId; emoji: string; label: string }[] = [
  { id: "laugh",    emoji: "😂", label: "Made me laugh" },
  { id: "so_us",    emoji: "❤️", label: "That's so us" },
  { id: "crying",   emoji: "🤣", label: "I'm crying" },
  { id: "good_one", emoji: "👍", label: "Good one" },
];

export type CaptionThisStatus = "category_select" | "playing" | "summary";

// The image shown for a round, denormalized onto the session so BOTH partners
// resolve the identical picture. `bundledKey` → offline data URI; `storageUrl` →
// remote (download+cache, bundled fallback). Serializable (no require() refs).
export type CaptionRoundImage = {
  id:          string;
  category:    string;
  description: string;               // accessibility only
  bundledKey?: string | null;
  storageUrl?: string | null;
};
export type CaptionRound = { image: CaptionRoundImage; options: string[] };

export type CaptionThisState = {
  hostId:       string;              // creator — the only one who picks the category
  playerIds:    string[];
  category:     string | null;
  categoryName: string | null;
  status:       CaptionThisStatus;
  totalRounds:  number;
  currentRound: number;              // 1-based; 0 while choosing the category
  rounds:       CaptionRound[];
  // round(1-based, as string) → inviteCode → chosen option index
  picks:        Record<string, Record<string, number>>;
  // round → inviteCode → reaction id
  reactions:    Record<string, Record<string, CaptionReactionId>>;
  favorites:    string[];            // saved round keys ("1", "4", …)
  completionRecorded?: boolean;      // once-only history/stats claim
  startedAt:    string;
};

export function createCaptionThisState(playerIds: string[], hostId: string, nowIso: string): CaptionThisState {
  return {
    hostId, playerIds, category: null, categoryName: null, status: "category_select",
    totalRounds: 0, currentRound: 0, rounds: [], picks: {}, reactions: {}, favorites: [], startedAt: nowIso,
  };
}

function toRoundImage(im: CaptionImage): CaptionRoundImage {
  return { id: im.id, category: im.category, description: im.description, bundledKey: im.bundledKey ?? null, storageUrl: im.storageUrl ?? null };
}

// Build the fixed round sequence for a category from the combined image pool
// (bundled + remote). Each round gets a REAL image (avoiding recent/back-to-back
// repeats) plus its own shared set of caption cards (identical for both partners).
export function buildCaptionRounds(
  pool: CaptionImage[], categoryId: string, recentKeys: string[] = [], rand: () => number = Math.random,
): CaptionRound[] {
  return pickCaptionImages(pool, categoryId, CAPTION_ROUNDS_PER_GAME, recentKeys, rand)
    .map(im => ({ image: toRoundImage(im), options: sampleCaptionCards(CAPTION_OPTIONS_PER_ROUND, rand) }));
}

const roundKey = (round: number) => String(round);
const pickCount = (s: CaptionThisState, round: number) => Object.keys(s.picks[roundKey(round)] ?? {}).length;
export function bothPicked(s: CaptionThisState, round: number): boolean {
  const rp = s.picks[roundKey(round)] ?? {};
  return s.playerIds.length > 0 && s.playerIds.every(p => rp[p] != null);
}

// ── Pure transitions (the service wraps each in a host/round-guarded transaction) ─

// HOST-only: lock the category and build the rounds → start playing at round 1.
export function chooseCategoryState(s: CaptionThisState, categoryId: string, rounds: CaptionRound[]): CaptionThisState | null {
  if (s.status !== "category_select") return null;
  if (!categoryId || rounds.length === 0) return null;
  return { ...s, category: categoryId, categoryName: captionCategoryName(categoryId), rounds, totalRounds: rounds.length, currentRound: 1, status: "playing" };
}

// Secretly pick a caption for the current round. Allowed to change until BOTH
// have picked (then it's locked and revealed). Round-guarded.
export function pickCaptionState(s: CaptionThisState, code: string, round: number, optionIndex: number): CaptionThisState | null {
  if (s.status !== "playing" || s.currentRound !== round) return null;
  const r = s.rounds[round - 1];
  if (!r || optionIndex < 0 || optionIndex >= r.options.length) return null;
  if (bothPicked(s, round)) return null;                 // locked once revealed
  const key = roundKey(round);
  return { ...s, picks: { ...s.picks, [key]: { ...(s.picks[key] ?? {}), [code]: optionIndex } } };
}

// React to the revealed pair (only after both picked). Reaction is changeable.
export function reactState(s: CaptionThisState, code: string, round: number, reaction: CaptionReactionId): CaptionThisState | null {
  if (s.status !== "playing" || s.currentRound !== round) return null;
  if (!bothPicked(s, round)) return null;                // reveal not reached yet
  const key = roundKey(round);
  return { ...s, reactions: { ...s.reactions, [key]: { ...(s.reactions[key] ?? {}), [code]: reaction } } };
}

export function toggleFavoriteState(s: CaptionThisState, round: number): CaptionThisState {
  const key = roundKey(round);
  const has = s.favorites.includes(key);
  return { ...s, favorites: has ? s.favorites.filter(f => f !== key) : [...s.favorites, key] };
}

// Advance to the next image (or the summary after the last). Round-guarded +
// idempotent: only the caller that observed THIS round, once both have picked,
// advances it — a stale/duplicate call can never skip an image.
export function nextRoundState(s: CaptionThisState, fromRound: number): CaptionThisState | null {
  if (s.status !== "playing" || s.currentRound !== fromRound) return null;
  if (!bothPicked(s, fromRound)) return null;            // don't advance before the reveal
  if (fromRound >= s.totalRounds) return { ...s, status: "summary" };
  return { ...s, currentRound: fromRound + 1 };
}

// Number of rounds the couple actually completed (both picked) — for the summary.
export function laughsShared(s: CaptionThisState): number {
  let n = 0;
  for (let r = 1; r <= s.totalRounds; r++) if (bothPicked(s, r)) n++;
  return n;
}

// ── View derivation (single mapping the UI reads) ─────────────────────────────
export type CaptionPhase = "loading" | "category_select" | "waiting_host" | "selecting" | "reveal" | "summary";

export type CaptionView = {
  phase:           CaptionPhase;
  isHost:          boolean;
  roundNumber:     number;
  totalRounds:     number;
  image:           CaptionRoundImage | null;
  options:         string[];
  myPick:          number | null;
  partnerPick:     number | null;
  iPicked:         boolean;
  bothPicked:      boolean;
  myReaction:      CaptionReactionId | null;
  partnerReaction: CaptionReactionId | null;
  isFavorite:      boolean;
  laughCount:      number;
  category:        string | null;
  categoryName:    string | null;
};

export function deriveCaptionView(s: CaptionThisState | null | undefined, code: string): CaptionView {
  const host = s?.hostId ?? s?.playerIds?.[0] ?? "";
  const base = {
    isHost: !!code && host === code,
    roundNumber: s?.currentRound ?? 0,
    totalRounds: s?.totalRounds ?? 0,
    image: null as CaptionRoundImage | null,
    options: [] as string[],
    myPick: null as number | null,
    partnerPick: null as number | null,
    iPicked: false,
    bothPicked: false,
    myReaction: null as CaptionReactionId | null,
    partnerReaction: null as CaptionReactionId | null,
    isFavorite: false,
    laughCount: s ? laughsShared(s) : 0,
    category: s?.category ?? null,
    categoryName: s?.categoryName ?? null,
  };
  if (!s) return { ...base, phase: "loading" };
  if (s.status === "summary") return { ...base, phase: "summary" };
  if (s.status === "category_select") return { ...base, phase: host === code ? "category_select" : "waiting_host" };

  const round = s.currentRound;
  const r = s.rounds[round - 1];
  const key = roundKey(round);
  const rp = s.picks[key] ?? {};
  const rr = s.reactions[key] ?? {};
  const otherCode = s.playerIds.find(p => p !== code);
  const myPick = rp[code] ?? null;
  const partnerPick = (otherCode && rp[otherCode] != null) ? rp[otherCode] : null;
  const both = bothPicked(s, round);
  const filled = {
    ...base,
    image: r?.image ?? null,
    options: r?.options ?? [],
    myPick, partnerPick,
    iPicked: myPick != null,
    bothPicked: both,
    myReaction: rr[code] ?? null,
    partnerReaction: (otherCode && rr[otherCode]) ? rr[otherCode] : null,
    isFavorite: s.favorites.includes(key),
  };
  return { ...filled, phase: both ? "reveal" : "selecting" };
}
