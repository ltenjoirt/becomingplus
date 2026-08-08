import { useEffect, useState } from "react";
import { doc, setDoc, onSnapshot, collection } from "./trackedListeners";
import { getDocs, query, where, runTransaction, updateDoc, arrayUnion } from "firebase/firestore";
import { db } from "./firebase";
import { POINTER_COLLECTION, pointerDocId } from "./gameSession/pairing";

// Shared multiplayer standard: this game joins the couple's single active-session
// pointer (gameSessionPointers/{coupleId}:sketch_guess) so create-or-join is
// race-safe — see findOrCreateSketchGuessMatch below.
const SG_GAME_TYPE = "sketch_guess";

// Dev-only turn tracing: round, current drawer, previous drawer, status, and the
// exact reason a turn transition happened. Stripped from release builds.
const sgLog = (...a: any[]) => { if (__DEV__) console.log("[SketchTurn]", ...a); };

// ── Sketch & Guess — match model + Firestore layer (Phase 1) ──────────────────
// A BRAND-NEW multiplayer game, fully independent of Draw Together. It has its
// own Firestore collection (`sketchGuessMatches/{matchId}`), its own match/state
// model, and its own live listener. Draw Together (gameSessions + the Creative
// Engine) is never imported or modified.
//
// One doc per match holds the whole game: roles, the current round's secret
// prompt + live strokes + guesses, the shared score, and completed-round
// results (for the gallery/stats). Later phases fill these fields in; Phase 1
// establishes the schema, the collection, create/find, and a live hook.
// ──────────────────────────────────────────────────────────────────────────────

export const SKETCH_GUESS_COLLECTION = "sketchGuessMatches";
export const SG_TOTAL_ROUNDS = 6;   // 3 draws each
export const SG_ROUND_SECONDS = 60;
export const SG_FINAL_GUESS_SECONDS = 5; // after the canvas locks, the guesser gets a final window
export const SG_REVEAL_SECONDS = 3;      // how long the answer reveal shows before auto-advancing

export type SketchGuessStatus =
  | "category_select" // HOST is choosing which categories to play (partner waits)
  | "lobby"           // categories locked → both-ready handshake + countdown
  | "choosing"        // per round: the round's prompt is being assigned to the artist
  | "drawing"         // artist draws; guesser guesses live
  | "final_guess"     // drawing timer hit 0 → canvas locked; guesser gets a final 5s window
  | "round_result"    // round solved / timed out; showing the outcome
  | "completed";      // all rounds done → results

// A single freehand stroke. Points are normalized 0..1 so any canvas size
// renders identically on both devices.
export type SGPoint  = { x: number; y: number };
// `by` (optional) records which player drew the stroke — used by Draw Together's
// saved artwork to attribute each stroke to a partner. Sketch & Guess ignores it.
export type SGStroke = { id: string; color: string; size: number; points: SGPoint[]; by?: string };

export type SGGuess = { by: string; text: string; at: string; correct: boolean };

export type SGRoundResult = {
  round:   number;
  artist:  string;           // inviteCode who drew
  guesser: string;           // inviteCode who guessed
  prompt:  string;           // the answer (revealed after the round)
  category?: string;
  solved:  boolean;
  points:  number;
  timeMs?: number | null;    // time to correct guess, if solved
  strokes: SGStroke[];       // the finished drawing (gallery)
};

export type SketchGuessMatch = {
  id:            string;
  coupleId:      string;
  participants:  string[];   // [creatorCode, partnerCode] — invite codes
  createdBy:     string;
  // The host — the ONLY player allowed to choose/confirm categories. Set once at
  // creation (= the creator's invite code) and never reassigned. Category
  // ownership is decided from this shared field, never from device/screen order.
  hostUserId:    string;
  status:        SketchGuessStatus;
  totalRounds:   number;
  round:         number;     // 1-based; 0 while in lobby
  firstArtist:   string | null;  // randomly chosen once; roles alternate from here
  artistCode:    string | null;
  presence:      Record<string, string>;  // inviteCode → last-seen ISO (lobby/connection)
  ready:         Record<string, boolean>; // inviteCode → tapped "I'm Ready" (lobby gate)
  // Lobby "Remind Again" trigger — the client bumps remindSeq; a Cloud Function
  // pushes the OTHER participant (server-side, since a client can't read the
  // partner's push token under the owner-only users/{code} rule).
  remindSeq?:    number;
  remindBy?:     string;
  // Selected prompt categories for the whole game (public + synced). Empty or
  // ["random"] → any category. Chosen by the HOST only, then locked on confirm.
  categories:    string[];
  categoriesLocked: boolean;  // true once the host confirms — no further edits

  // Current round (secret prompt is only meaningful to the artist / server):
  promptChoices: string[];   // the three options offered to the artist
  prompt:        string | null;
  category:      string | null;
  strokes:       SGStroke[]; // committed strokes for the current round
  liveStroke:    SGStroke | null; // the Artist's in-progress stroke (throttled live)
  guesses:       SGGuess[];  // guesses for the current round
  roundStartedAt: string | null;
  finalGuessStartedAt: string | null; // when the 5s final-guess window began (after drawing timer)
  solvedAt:      string | null;  // when the round was solved (for time-based points)
  // Shared, cooperative scoring + history:
  scoreTotal:    number;
  results:       SGRoundResult[];
  createdAt:     string;
  updatedAt:     string;
};

export function matchRef(matchId: string) {
  return doc(db, SKETCH_GUESS_COLLECTION, matchId);
}

// Create a fresh match. The creator becomes the HOST and lands straight on
// category selection; the partner (when they open the game) sees a waiting
// screen until the host confirms. The first Artist is chosen once here (roles
// then alternate), so category confirmation can flow directly into round 1.
export async function createSketchGuessMatch(
  coupleId: string, participants: string[], createdBy: string,
): Promise<string> {
  const id = `sg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();
  const first = participants[Math.random() < 0.5 ? 0 : 1] ?? participants[0] ?? createdBy;
  const match: SketchGuessMatch = {
    id, coupleId, participants, createdBy, hostUserId: createdBy,
    status: "category_select", totalRounds: SG_TOTAL_ROUNDS, round: 0, firstArtist: first, artistCode: first, presence: {}, ready: {},
    categories: [], categoriesLocked: false,
    promptChoices: [], prompt: null, category: null, strokes: [], liveStroke: null, guesses: [],
    roundStartedAt: null, finalGuessStartedAt: null, solvedAt: null, scoreTotal: 0, results: [], createdAt: now, updatedAt: now,
  };
  await setDoc(matchRef(id), match);
  return id;
}

// The Artist for a given round. The first Artist is chosen once (randomly);
// roles then strictly alternate, so over 6 rounds each partner draws 3 times.
export function artistForRound(m: Pick<SketchGuessMatch, "firstArtist" | "participants">, round: number): string | null {
  if (!m.firstArtist || m.participants.length < 2) return m.firstArtist ?? null;
  const other = m.participants.find(p => p !== m.firstArtist) ?? m.firstArtist;
  return round % 2 === 1 ? m.firstArtist : other;
}

// Both partners ready (after the countdown) → begin round 1. Categories are
// already chosen + locked by the host, so this only assigns roles and enters the
// first round. Race-safe (only the first caller past the lobby gate transitions),
// so both devices can call it at countdown end. Never starts before categories
// are locked — a hard guard against skipping the selection step.
export async function beginSketchGuessMatch(matchId: string): Promise<void> {
  const ref = matchRef(matchId);
  await runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const m = snap.data() as SketchGuessMatch;
    if (m.status !== "lobby") return;                    // already started elsewhere
    if (!m.categoriesLocked) return;                     // never start before categories are locked
    const first = m.firstArtist ?? m.participants[Math.random() < 0.5 ? 0 : 1] ?? m.participants[0];
    tx.update(ref, { status: "choosing", round: 1, firstArtist: first, artistCode: first, updatedAt: new Date().toISOString() });
  }).catch(() => {});
}

export type ConfirmCategoriesResult = { ok: boolean; reason?: string };

// HOST-ONLY category confirmation. A single transaction is the ONLY place the
// game's categories are ever written, so two devices can never produce
// conflicting selections. It re-reads the live doc and verifies, atomically:
//   • the caller is the host          (code === hostUserId)
//   • we're still choosing            (status === "category_select")
//   • nothing was confirmed already   (!categoriesLocked)  — dedupes double taps
//   • at least one category is chosen
// then writes the categories, locks them, and advances BOTH players to the Ready
// (lobby) screen. The partner never calls this; there is no per-tap write path.
export async function confirmSketchCategories(
  matchId: string, code: string | null, categories: string[],
): Promise<ConfirmCategoriesResult> {
  const ref = matchRef(matchId);
  let result: ConfirmCategoriesResult = { ok: false, reason: "unknown" };
  await runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) { result = { ok: false, reason: "missing" }; return; }
    const m = snap.data() as SketchGuessMatch;
    const host = m.hostUserId ?? m.createdBy;
    if (!code || code !== host) { result = { ok: false, reason: "not_host" }; return; }
    if (m.status !== "category_select") { result = { ok: false, reason: "bad_status" }; return; }
    if (m.categoriesLocked) { result = { ok: false, reason: "locked" }; return; }
    const cats = (categories ?? []).filter(Boolean);
    if (cats.length < 1) { result = { ok: false, reason: "empty" }; return; }
    tx.update(ref, { categories: cats, categoriesLocked: true, status: "lobby", updatedAt: new Date().toISOString() });
    result = { ok: true };
  }).catch(() => { result = { ok: false, reason: "error" }; });
  return result;
}

// Rematch WITHOUT creating a new doc — reset the same match to a fresh lobby
// (participants/coupleId preserved). A new doc is only made if none exists.
// Delete Game — permanently remove the active match for BOTH players. A hard
// delete is forbidden by the rules, so this soft-deletes (status "completed"),
// which drops it out of findActiveSketchGuessMatch so it never reopens. No
// replacement is created.
export async function deleteSketchGuessMatch(matchId: string): Promise<void> {
  await runTransaction(db, async tx => {
    const ref = matchRef(matchId);
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    tx.update(ref, { status: "completed", liveStroke: null, updatedAt: new Date().toISOString() });
  }).catch(() => {});
}

export async function rematchSketchGuess(matchId: string): Promise<void> {
  const ref = matchRef(matchId);
  await runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const m = snap.data() as SketchGuessMatch;
    // Reset to a fresh HOST category selection: unlock + clear categories and both
    // ready flags, re-pick the first artist, and wipe all round progress. The host
    // (hostUserId, left untouched) lands on category selection; the partner sees
    // the waiting screen — exactly like a brand-new game.
    const first = m.participants[Math.random() < 0.5 ? 0 : 1] ?? m.participants[0] ?? m.firstArtist;
    tx.update(ref, {
      status: "category_select", round: 0, firstArtist: first, artistCode: first, ready: {},
      categories: [], categoriesLocked: false,
      promptChoices: [], prompt: null, category: null, strokes: [], liveStroke: null, guesses: [],
      roundStartedAt: null, finalGuessStartedAt: null, solvedAt: null, scoreTotal: 0, results: [], updatedAt: new Date().toISOString(),
    });
  }).catch(() => {});
  // Also wipe every round's artist-only secret prompt so no stale answer leaks
  // into the new game (rematch reuses the same match doc + per-round secret docs).
  await clearSketchSecrets(matchId);
}

// Blank the per-round secret prompt docs (choices + answer) for a whole match.
// Used by Start Over so "Reset prompts" is complete and a new round 1 always gets
// a fresh prompt instead of inheriting the previous game's answer.
export async function clearSketchSecrets(matchId: string): Promise<void> {
  await Promise.all(
    Array.from({ length: SG_TOTAL_ROUNDS }, (_, i) =>
      setDoc(secretRef(matchId, i + 1), { choices: [], prompt: null, category: null }).catch(() => {}),
    ),
  );
}

// Lobby ready-gate: flip a player's "I'm Ready" flag. The game only begins once
// BOTH participants are ready (see the lobby countdown). Reusable pattern for
// any future multiplayer lobby that needs an explicit both-ready handshake.
export async function setSketchReady(matchId: string, code: string, isReady: boolean): Promise<void> {
  await updateDoc(matchRef(matchId), { [`ready.${code}`]: isReady, updatedAt: new Date().toISOString() }).catch(() => {});
}

// "Remind Again" — bump a sequence the sketchGuessLobbyRemind Cloud Function
// reacts to, pushing the partner who hasn't joined yet. Server-side send is the
// only reliable path (the client can't read the partner's token).
export async function remindSketchPartner(matchId: string, byCode: string): Promise<void> {
  await updateDoc(matchRef(matchId), { remindSeq: Date.now(), remindBy: byCode, updatedAt: new Date().toISOString() }).catch(() => {});
}

// ── Recovery / "Continue your game?" validation ───────────────────────────────
// A saved match must be a REAL, playable, recent game before we ever surface the
// Continue modal — otherwise a stale/half-created/corrupt doc becomes a "ghost"
// unfinished game. These pure predicates decide what's valid, what's expired, and
// what's actually resumable; findResumable/findActive apply them and auto-clean
// anything that fails.

export const SG_STALE_MS = 24 * 60 * 60 * 1000; // 24h → abandoned games auto-expire

const SG_ACTIVE_STATUSES: SketchGuessStatus[] = ["category_select", "lobby", "choosing", "drawing", "final_guess", "round_result"];
const SG_IN_PROGRESS_STATUSES: SketchGuessStatus[] = ["choosing", "drawing", "final_guess", "round_result"];

// Structurally sound + phase-consistent: has a session id, both players, a known
// non-terminal status, valid round counters, and the container fields. Any round
// that's actually underway must also carry its turn owner + the timer/drawing/
// result data that phase requires. Missing/empty/corrupt → invalid.
export function isValidSketchMatch(m: any): m is SketchGuessMatch {
  if (!m || typeof m !== "object") return false;
  if (!m.id || !m.coupleId) return false;                                   // session id + couple
  if (!Array.isArray(m.participants) || m.participants.length < 2) return false; // both players
  if (!SG_ACTIVE_STATUSES.includes(m.status)) return false;                 // known, in-progress status
  if (typeof m.totalRounds !== "number" || m.totalRounds <= 0) return false;
  if (typeof m.round !== "number" || m.round < 0) return false;             // current round
  if (!Array.isArray(m.strokes) || !Array.isArray(m.results) || !Array.isArray(m.guesses)) return false; // drawing state containers
  if (SG_IN_PROGRESS_STATUSES.includes(m.status)) {
    if (m.round < 1) return false;                                          // an active round needs a round number
    if (!m.artistCode || !m.participants.includes(m.artistCode)) return false; // current player's turn
  }
  if (m.status === "drawing" && !m.roundStartedAt) return false;            // timer state
  if (m.status === "final_guess" && !m.finalGuessStartedAt) return false;   // final-guess timer state
  if (m.status === "round_result" && !(m.results ?? []).some((r: SGRoundResult) => r.round === m.round)) return false; // the finished round must be saved
  return true;
}

// Untouched for ≥24h (or missing/unparseable timestamp) → expired/abandoned.
export function isExpiredSketchMatch(m: any, now: number = Date.now()): boolean {
  const ts = Date.parse(m?.updatedAt ?? m?.createdAt ?? "");
  if (!Number.isFinite(ts)) return true;
  return now - ts > SG_STALE_MS;
}

// The only thing that should ever trigger "Continue your game?": a valid, recent
// match with an actual round in progress (not a bare category-select/lobby that
// was opened but never played).
export function isResumableSketchMatch(m: any, now: number = Date.now()): boolean {
  return isValidSketchMatch(m) && !isExpiredSketchMatch(m, now) && SG_IN_PROGRESS_STATUSES.includes(m.status);
}

// Pure triage of a couple's matches → what to resume (modal), what to reuse
// (duplicate-guard on a fresh Start Game), and which stale/invalid/expired docs
// to clean up. Kept pure so the recovery logic is fully unit-testable.
export function triageSketchMatches(all: SketchGuessMatch[], now: number = Date.now()): {
  resume: SketchGuessMatch | null; reuse: SketchGuessMatch | null; staleIds: string[];
} {
  const live = (all ?? []).filter(m => m && m.status !== "completed");
  const staleIds = live.filter(m => !isValidSketchMatch(m) || isExpiredSketchMatch(m, now)).map(m => m.id).filter(Boolean);
  const keepers = live
    .filter(m => isValidSketchMatch(m) && !isExpiredSketchMatch(m, now))
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  return {
    reuse: keepers[0] ?? null,                                                // newest valid (any phase) — reuse before creating
    resume: keepers.find(m => SG_IN_PROGRESS_STATUSES.includes(m.status)) ?? null, // newest valid IN-PROGRESS — the modal
    staleIds,
  };
}

async function fetchCoupleMatches(coupleId: string): Promise<SketchGuessMatch[] | null> {
  const snap = await getDocs(query(collection(db, SKETCH_GUESS_COLLECTION), where("coupleId", "==", coupleId))).catch(() => null);
  return snap ? snap.docs.map(d => d.data() as SketchGuessMatch) : null;
}

// The couple's most recent unfinished match, if any (duplicate-match guard for a
// fresh Start Game). Auto-cleans invalid/expired docs as a side effect.
export async function findActiveSketchGuessMatch(coupleId: string): Promise<SketchGuessMatch | null> {
  const all = await fetchCoupleMatches(coupleId);
  if (!all) return null;
  const { reuse, staleIds } = triageSketchMatches(all);
  await Promise.all(staleIds.map(id => deleteSketchGuessMatch(id).catch(() => {})));
  return reuse;
}

// A match that should surface the "Continue your game?" modal — a valid, recent,
// actually-in-progress game. Auto-cleans stale/invalid/expired docs so they can
// never be resurfaced as ghosts, then returns the resumable game (or null).
export async function findResumableSketchGuessMatch(coupleId: string): Promise<SketchGuessMatch | null> {
  const all = await fetchCoupleMatches(coupleId);
  if (!all) return null;
  const { resume, staleIds } = triageSketchMatches(all);
  await Promise.all(staleIds.map(id => deleteSketchGuessMatch(id).catch(() => {})));
  return resume;
}

// Live listener → the couple's current joinable match (or null). Lets the SECOND
// partner auto-join the SAME match the moment the first creates it — no tap.
export function listenActiveSketchGuessMatch(coupleId: string, cb: (m: SketchGuessMatch | null) => void): () => void {
  return onSnapshot(
    query(collection(db, SKETCH_GUESS_COLLECTION), where("coupleId", "==", coupleId)),
    (snap: any) => {
      const all = snap.docs.map((d: any) => d.data() as SketchGuessMatch);
      cb(triageSketchMatches(all).reuse);
    },
    () => cb(null),
  );
}

// Race-safe create-or-join keyed by the couple's shared pointer: whoever taps
// Start first creates the ONE match; a simultaneous second tap JOINS it (the two
// transactions serialize on the pointer doc). No duplicate matches. Falls back to
// the legacy find-then-create only if the transaction fails, so play is never
// blocked.
export async function findOrCreateSketchGuessMatch(
  coupleId: string, participants: string[], createdBy: string,
): Promise<string> {
  const pointerRef = doc(db, POINTER_COLLECTION, pointerDocId(coupleId, SG_GAME_TYPE));
  try {
    return await runTransaction(db, async tx => {
      const pSnap = await tx.get(pointerRef);
      const activeId = pSnap.exists() ? (pSnap.data() as any).activeSessionId ?? null : null;
      if (activeId) {
        const mSnap = await tx.get(matchRef(activeId));
        const m = mSnap.exists() ? (mSnap.data() as any) : null;
        // Join only a still-playable match (valid, not expired, not completed).
        if (m && isValidSketchMatch(m) && !isExpiredSketchMatch(m) && m.status !== "completed") {
          return activeId as string;
        }
      }
      const id = `sg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const now = new Date().toISOString();
      const first = participants[Math.random() < 0.5 ? 0 : 1] ?? participants[0] ?? createdBy;
      const match: SketchGuessMatch = {
        id, coupleId, participants, createdBy, hostUserId: createdBy,
        status: "category_select", totalRounds: SG_TOTAL_ROUNDS, round: 0, firstArtist: first, artistCode: first, presence: {}, ready: {},
        categories: [], categoriesLocked: false,
        promptChoices: [], prompt: null, category: null, strokes: [], liveStroke: null, guesses: [],
        roundStartedAt: null, finalGuessStartedAt: null, solvedAt: null, scoreTotal: 0, results: [], createdAt: now, updatedAt: now,
      };
      tx.set(matchRef(id), match);
      tx.set(pointerRef, { coupleId, gameType: SG_GAME_TYPE, activeSessionId: id, updatedAt: now });
      return id;
    });
  } catch {
    const existing = await findActiveSketchGuessMatch(coupleId);
    return existing?.id ?? createSketchGuessMatch(coupleId, participants, createdBy);
  }
}

// Commit the current round's strokes (on stroke release / undo / clear). Also
// clears any in-progress liveStroke, since a commit ends the live segment.
export async function updateSketchStrokes(matchId: string, strokes: SGStroke[]): Promise<void> {
  await updateDoc(matchRef(matchId), { strokes, liveStroke: null, updatedAt: new Date().toISOString() });
}

// Throttled live streaming of the Artist's in-progress stroke → the Guesser
// renders strokes + liveStroke, so the drawing grows in near-real-time. The
// caller throttles (≈10/sec); idle time = zero writes.
export async function streamLiveStroke(matchId: string, stroke: SGStroke | null): Promise<void> {
  await updateDoc(matchRef(matchId), { liveStroke: stroke }).catch(() => {});
}

// ── Guessing ──────────────────────────────────────────────────────────────────
// Normalize for lenient comparison: lowercase, trim, drop punctuation, collapse
// spaces. "Noah's Ark!" and "noah ark" both → "noah ark".
export function normalizeGuess(s: string): string {
  return (s ?? "").toLowerCase().trim().replace(/[^a-z0-9\s]/g, "").replace(/\s+/g, " ").trim();
}

// True if the guess matches the answer, tolerating case/punctuation/spacing and
// simple singular↔plural variations (dog/dogs, cross/crosses, pizza/pizzas).
export function isGuessCorrect(guess: string, answer: string): boolean {
  const g = normalizeGuess(guess), a = normalizeGuess(answer);
  if (!g || !a) return false;
  if (g === a) return true;
  const variants = (w: string) => new Set([w, `${w}s`, `${w}es`, w.replace(/es$/, ""), w.replace(/s$/, "")]);
  return variants(g).has(a) || variants(a).has(g);
}

// The Guesser submits a guess into the shared history (correct is resolved by
// the Artist's device, which holds the secret answer).
export async function submitSketchGuess(matchId: string, code: string, text: string): Promise<void> {
  const trimmed = (text ?? "").trim();
  if (!trimmed) return;
  const guess: SGGuess = { by: code, text: trimmed, at: new Date().toISOString(), correct: false };
  await updateDoc(matchRef(matchId), { guesses: arrayUnion(guess), updatedAt: new Date().toISOString() });
}

// Called by the ARTIST's device when a guess matches: reveal the answer publicly,
// mark the winning guess, and move the round to its result. Race-safe.
// Scoring (shared, cooperative): ≤15s = 3, ≤30s = 2, otherwise (before the
// timer ended) = 1. Records the round result (incl. the finished drawing) for
// the gallery/stats and adds to the shared total.
export function sketchPoints(elapsedSec: number): number {
  if (elapsedSec <= 15) return 3;
  if (elapsedSec <= 30) return 2;
  return 1;
}

export async function solveSketchRound(matchId: string, winningAt: string, prompt: string, category?: string): Promise<void> {
  const ref = matchRef(matchId);
  await runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const m = snap.data() as SketchGuessMatch;
    // A correct guess can land during the main draw OR the final-guess window.
    if (m.status !== "drawing" && m.status !== "final_guess") return; // already resolved
    const now = new Date().toISOString();
    const elapsedSec = m.roundStartedAt ? (Date.parse(now) - Date.parse(m.roundStartedAt)) / 1000 : SG_ROUND_SECONDS;
    const points = sketchPoints(elapsedSec);
    const guesser = m.participants.find(p => p !== m.artistCode) ?? "";
    const guesses = (m.guesses ?? []).map(g => (g.at === winningAt ? { ...g, correct: true } : g));
    const result: SGRoundResult = {
      round: m.round, artist: m.artistCode ?? "", guesser, prompt, category, solved: true,
      points, timeMs: Math.round(elapsedSec * 1000), strokes: m.strokes ?? [],
    };
    tx.update(ref, {
      status: "round_result", prompt, guesses, liveStroke: null, solvedAt: now,
      scoreTotal: (m.scoreTotal ?? 0) + points, results: [...(m.results ?? []), result], updatedAt: now,
    });
  }).catch(() => {});
}

// Has the current DRAWING round's clock run out (optionally past a grace window)?
// Pure helper used by the recovery paths so no round can wait on the timer forever.
export function isSketchRoundExpired(m: Pick<SketchGuessMatch, "status" | "roundStartedAt">, graceSec = 0): boolean {
  if (m.status !== "drawing" || !m.roundStartedAt) return false;
  return (Date.now() - Date.parse(m.roundStartedAt)) / 1000 >= SG_ROUND_SECONDS + graceSec;
}

// Has the 5s FINAL-GUESS window run out (optionally past a grace window)?
export function isFinalGuessExpired(m: Pick<SketchGuessMatch, "status" | "finalGuessStartedAt">, graceSec = 0): boolean {
  if (m.status !== "final_guess" || !m.finalGuessStartedAt) return false;
  return (Date.now() - Date.parse(m.finalGuessStartedAt)) / 1000 >= SG_FINAL_GUESS_SECONDS + graceSec;
}

// Drawing timer hit 0 → lock the canvas and open the 5s final-guess window. Needs
// NO secret prompt, so EITHER device can drive it (race-safe) — the guesser is no
// longer dependent on the artist to leave the drawing phase.
export async function beginFinalGuess(matchId: string): Promise<void> {
  const ref = matchRef(matchId);
  await runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const m = snap.data() as SketchGuessMatch;
    if (m.status !== "drawing") return;                 // already transitioned
    if (!isSketchRoundExpired(m)) return;               // timer hasn't actually run out
    tx.update(ref, { status: "final_guess", finalGuessStartedAt: new Date().toISOString(), liveStroke: null, updatedAt: new Date().toISOString() });
  }).catch(() => {});
}

// "Done Drawing" — the Artist ends the drawing phase EARLY (before the timer),
// locking the canvas and giving the guesser the final-guess window right away.
// Same target state as beginFinalGuess, minus the expiry guard (artist-initiated).
export async function finishDrawingEarly(matchId: string): Promise<void> {
  const ref = matchRef(matchId);
  await runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const m = snap.data() as SketchGuessMatch;
    if (m.status !== "drawing") return;                 // already past drawing
    tx.update(ref, { status: "final_guess", finalGuessStartedAt: new Date().toISOString(), liveStroke: null, updatedAt: new Date().toISOString() });
  }).catch(() => {});
}

// Deadlock breaker: end an EXPIRED drawing round even without the secret answer.
// Called by the GUESSER's device (which cannot read the prompt) as a last resort
// if the Artist never resolves the timeout — so the round can never hang forever.
// Race-safe: no-ops if the Artist already resolved it (status left "drawing").
export async function forceTimeoutSketchRound(matchId: string): Promise<void> {
  const ref = matchRef(matchId);
  await runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const m = snap.data() as SketchGuessMatch;
    if (m.status !== "final_guess") return;             // only breaks a stuck final-guess window
    if (!isFinalGuessExpired(m)) return;                // not actually expired
    const now = new Date().toISOString();
    const guesser = m.participants.find(p => p !== m.artistCode) ?? "";
    const result: SGRoundResult = {
      round: m.round, artist: m.artistCode ?? "", guesser, prompt: m.prompt ?? "", category: m.category ?? undefined,
      solved: false, points: 0, timeMs: null, strokes: m.strokes ?? [],
    };
    tx.update(ref, { status: "round_result", prompt: m.prompt ?? "", liveStroke: null, solvedAt: null, results: [...(m.results ?? []), result], updatedAt: now });
  }).catch(() => {});
}

// Timer ran out with no correct guess — reveal the answer, record a 0-point
// round, no score change. Called by the Artist's device (holds the answer) when
// the FINAL-GUESS window ends with no correct guess.
export async function timeoutSketchRound(matchId: string, prompt: string, category?: string): Promise<void> {
  const ref = matchRef(matchId);
  await runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const m = snap.data() as SketchGuessMatch;
    if (m.status !== "final_guess") return;
    const now = new Date().toISOString();
    const guesser = m.participants.find(p => p !== m.artistCode) ?? "";
    const result: SGRoundResult = {
      round: m.round, artist: m.artistCode ?? "", guesser, prompt, category, solved: false,
      points: 0, timeMs: null, strokes: m.strokes ?? [],
    };
    tx.update(ref, { status: "round_result", prompt, liveStroke: null, solvedAt: null, results: [...(m.results ?? []), result], updatedAt: now });
  }).catch(() => {});
}

// Advance from a round result to the next round (roles alternate), or finish the
// match after the last round. ONE shared authoritative turn state; every caller
// passes the round it observed (`fromRound`) so the transaction is idempotent AND
// stale-safe:
//   • status must still be "round_result"  → a duplicate call (timer + button,
//     re-render, both devices) after the round already advanced is a no-op.
//   • the live round must equal fromRound   → a STALE call scheduled during an
//     earlier round (e.g. a timer that fired late after a reconnect/background)
//     can never advance the newer turn, so no drawer is ever skipped.
//   • the completed turn must already be saved (a result row for this round)
//     before the next drawer is assigned.
export async function advanceSketchRound(matchId: string, fromRound: number, reason: string): Promise<void> {
  const ref = matchRef(matchId);
  await runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const m = snap.data() as SketchGuessMatch;
    const prevDrawer = m.artistCode;
    if (m.status !== "round_result") { sgLog("advance ignored — not round_result", { round: m.round, status: m.status, fromRound, reason }); return; }
    if (m.round !== fromRound)        { sgLog("advance ignored — STALE round", { liveRound: m.round, fromRound, prevDrawer, reason }); return; }
    if (!(m.results ?? []).some(r => r.round === m.round)) { sgLog("advance deferred — turn not saved yet", { round: m.round, reason }); return; }
    const now = new Date().toISOString();
    if (m.round >= m.totalRounds) {
      sgLog("advance → completed", { round: m.round, prevDrawer, reason });
      tx.update(ref, { status: "completed", liveStroke: null, updatedAt: now });
      return;
    }
    const next = m.round + 1;
    const nextDrawer = artistForRound(m, next);
    sgLog("advance", { fromRound: m.round, toRound: next, prevDrawer, nextDrawer, guesser: m.participants.find(p => p !== nextDrawer) ?? null, status: m.status, reason });
    tx.update(ref, {
      status: "choosing", round: next, artistCode: nextDrawer,
      prompt: null, category: null, strokes: [], liveStroke: null, guesses: [],
      roundStartedAt: null, finalGuessStartedAt: null, solvedAt: null, updatedAt: now,
    });
  }).catch(() => {});
}

// ── Secret prompt (artist-only) ───────────────────────────────────────────────
// The round's prompt choices + chosen answer live in a SEPARATE doc whose
// Firestore rule allows read only by the current Artist — so the Guesser's
// device literally cannot fetch the prompt (it's never in the shared match doc
// they read). This is how "the Guesser never sees the prompt" is guaranteed.
export type SketchSecretChoice = { text: string; category: string };
export type SketchSecret = { choices: SketchSecretChoice[]; prompt: string | null; category: string | null };

// Per-ROUND secret doc so each new round's Artist starts clean (empty → gets
// fresh choices). Rule allows read only by that round's current Artist.
export function secretRef(matchId: string, round: number) {
  return doc(db, SKETCH_GUESS_COLLECTION, matchId, "secret", `round_${round}`);
}

// The Artist offers themselves the round's choices (only if none exist yet).
export async function prepareSketchChoices(matchId: string, round: number, choices: SketchSecretChoice[]): Promise<void> {
  await setDoc(secretRef(matchId, round), { choices, prompt: null, category: null }, { merge: true });
}

// Assign the round's prompt and start drawing. The PROMPT (the answer) goes ONLY
// to the artist-only secret doc, so the Guesser can never fetch it. The CATEGORY
// is written to the PUBLIC match doc so BOTH players see "Category: X" — a fair
// hint, never the answer. Called automatically by the artist's device each round
// with a random prompt drawn from the game's selected categories.
export async function chooseSketchPrompt(matchId: string, round: number, choice: SketchSecretChoice): Promise<void> {
  // The answer is per-round + artist-only; write it first (idempotent merge).
  await setDoc(secretRef(matchId, round), { prompt: choice.text, category: choice.category }, { merge: true });
  // Start drawing ONLY while the doc is still "choosing" for THIS exact round, in
  // a transaction. This starts the shared timer (roundStartedAt) once per turn and
  // makes a stale/duplicate assign (older round, re-render, reconnect) a no-op, so
  // it can never overwrite a newer turn or restart the clock.
  const ref = matchRef(matchId);
  await runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const m = snap.data() as SketchGuessMatch;
    if (m.status !== "choosing" || m.round !== round) { sgLog("prompt assign ignored — stale", { liveRound: m.round, status: m.status, forRound: round }); return; }
    sgLog("drawing start", { round, drawer: m.artistCode, guesser: m.participants.find(p => p !== m.artistCode) ?? null, reason: "prompt-assigned" });
    tx.update(ref, {
      status: "drawing", category: choice.category, strokes: [], liveStroke: null, guesses: [], solvedAt: null,
      roundStartedAt: new Date().toISOString(), finalGuessStartedAt: null, updatedAt: new Date().toISOString(),
    });
  }).catch(() => {});
}

// Live listener on the round's secret doc — only attach when `isArtist` (the
// Guesser's read is denied by rules, so we never attach it for them).
export function useSketchSecret(matchId: string | null, round: number, isArtist: boolean): { secret: SketchSecret | null; loading: boolean } {
  const [secret, setSecret] = useState<SketchSecret | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!matchId || !isArtist) { setSecret(null); setLoading(false); return; }
    setLoading(true);
    let unsub: (() => void) | undefined;
    try {
      unsub = onSnapshot(
        secretRef(matchId, round),
        snap => { setSecret(snap.exists() ? (snap.data() as SketchSecret) : { choices: [], prompt: null, category: null }); setLoading(false); },
        () => setLoading(false),
      );
    } catch { setLoading(false); }
    return () => unsub?.();
  }, [matchId, round, isArtist]);
  return { secret, loading };
}

// ── Persistent shared gallery ─────────────────────────────────────────────────
// Finished drawings are copied into a durable per-couple subcollection so they
// survive "Play Again" (which reuses the match doc) and can be revisited later.
// Covered by the existing couples/{coupleId}/{**} member rule — no new rule.
export type SketchGalleryEntry = {
  id: string; matchId: string; round: number; prompt: string;
  category?: string | null; solved: boolean; points: number;
  strokes: SGStroke[]; createdAt: string;
};

export async function saveSketchGallery(coupleId: string, match: SketchGuessMatch): Promise<void> {
  const now = new Date().toISOString();
  for (const r of match.results ?? []) {
    if (!r.strokes?.length) continue;                 // skip blank rounds
    const id = `${match.id}_r${r.round}`;             // deterministic → idempotent
    await setDoc(doc(db, "couples", coupleId, "sketchGallery", id), {
      id, matchId: match.id, round: r.round, prompt: r.prompt, category: r.category ?? null,
      solved: r.solved, points: r.points, strokes: r.strokes, createdAt: match.createdAt ?? now,
    }, { merge: true }).catch(() => {});
  }
}

// Live list of this user's non-completed Sketch & Guess matches — used only to
// badge Play Together with games waiting on the user. Read-only (no mechanics
// touched); covered by the existing participants-based match read rule.
export function usePendingSketchMatches(myCode: string | null): SketchGuessMatch[] {
  const [matches, setMatches] = useState<SketchGuessMatch[]>([]);
  useEffect(() => {
    if (!myCode) { setMatches([]); return; }
    let unsub: (() => void) | undefined;
    try {
      const q = query(collection(db, SKETCH_GUESS_COLLECTION), where("participants", "array-contains", myCode));
      unsub = onSnapshot(q,
        snap => setMatches(snap.docs.map(d => d.data() as SketchGuessMatch).filter(m => m.status !== "completed")),
        () => {},
      );
    } catch { /* ignore */ }
    return () => unsub?.();
  }, [myCode]);
  return matches;
}

export function useSketchGallery(coupleId: string | null): { entries: SketchGalleryEntry[]; loading: boolean } {
  const [entries, setEntries] = useState<SketchGalleryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!coupleId) { setEntries([]); setLoading(false); return; }
    setLoading(true);
    let unsub: (() => void) | undefined;
    try {
      unsub = onSnapshot(
        collection(db, "couples", coupleId, "sketchGallery"),
        snap => {
          const list = snap.docs.map(d => d.data() as SketchGalleryEntry).sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
          setEntries(list); setLoading(false);
        },
        () => setLoading(false),
      );
    } catch { setLoading(false); }
    return () => unsub?.();
  }, [coupleId]);
  return { entries, loading };
}

// Live listener on a single match doc.
export function useSketchGuessMatch(matchId: string | null): { match: SketchGuessMatch | null; loading: boolean } {
  const [match, setMatch] = useState<SketchGuessMatch | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!matchId) { setMatch(null); setLoading(false); return; }
    setLoading(true);
    let unsub: (() => void) | undefined;
    try {
      unsub = onSnapshot(
        matchRef(matchId),
        snap => { setMatch(snap.exists() ? (snap.data() as SketchGuessMatch) : null); setLoading(false); },
        () => setLoading(false),
      );
    } catch { setLoading(false); }
    return () => unsub?.();
  }, [matchId]);
  return { match, loading };
}
