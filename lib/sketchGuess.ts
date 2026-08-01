import { useEffect, useState } from "react";
import { doc, setDoc, onSnapshot, collection } from "./trackedListeners";
import { getDocs, query, where, runTransaction, updateDoc, arrayUnion } from "firebase/firestore";
import { db } from "./firebase";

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

export type SketchGuessStatus =
  | "lobby"           // created; waiting for both partners to be present
  | "category_select" // both here → choosing which categories to play (game-level)
  | "choosing"        // per round: the round's prompt is being assigned to the artist
  | "drawing"         // artist draws; guesser guesses live
  | "round_result"    // round solved / timed out; showing the outcome
  | "completed";      // all rounds done → results

// A single freehand stroke. Points are normalized 0..1 so any canvas size
// renders identically on both devices.
export type SGPoint  = { x: number; y: number };
export type SGStroke = { id: string; color: string; size: number; points: SGPoint[] };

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
  // ["random"] → any category. Chosen on the Category Selection screen.
  categories:    string[];
  // Current round (secret prompt is only meaningful to the artist / server):
  promptChoices: string[];   // the three options offered to the artist
  prompt:        string | null;
  category:      string | null;
  strokes:       SGStroke[]; // committed strokes for the current round
  liveStroke:    SGStroke | null; // the Artist's in-progress stroke (throttled live)
  guesses:       SGGuess[];  // guesses for the current round
  roundStartedAt: string | null;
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

// Create a fresh match in the lobby. Roles/prompts are assigned in later phases.
export async function createSketchGuessMatch(
  coupleId: string, participants: string[], createdBy: string,
): Promise<string> {
  const id = `sg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();
  const match: SketchGuessMatch = {
    id, coupleId, participants, createdBy,
    status: "lobby", totalRounds: SG_TOTAL_ROUNDS, round: 0, firstArtist: null, artistCode: null, presence: {}, ready: {}, categories: [],
    promptChoices: [], prompt: null, category: null, strokes: [], liveStroke: null, guesses: [],
    roundStartedAt: null, solvedAt: null, scoreTotal: 0, results: [], createdAt: now, updatedAt: now,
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

// Both partners present → begin the match: pick the first Artist at random and
// enter round 1's prompt-choosing state. Race-safe (only the first caller past
// the lobby gate assigns roles), so both devices can call it at countdown end.
export async function beginSketchGuessMatch(matchId: string): Promise<void> {
  const ref = matchRef(matchId);
  await runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const m = snap.data() as SketchGuessMatch;
    if (m.status !== "lobby") return;                    // already started elsewhere
    const first = m.participants[Math.random() < 0.5 ? 0 : 1] ?? m.participants[0];
    // Both partners ready → pick categories together before round 1.
    tx.update(ref, { status: "category_select", round: 0, firstArtist: first, artistCode: first, updatedAt: new Date().toISOString() });
  }).catch(() => {});
}

// Category Selection (game-level, synced). Either partner toggles; both see the
// same live selection. Empty / ["random"] = any category.
export async function setSketchCategories(matchId: string, categories: string[]): Promise<void> {
  await updateDoc(matchRef(matchId), { categories, updatedAt: new Date().toISOString() }).catch(() => {});
}

// Confirm the categories and start round 1 (→ the artist is auto-assigned a
// prompt from the selection). Race-safe so either partner can tap "Start".
export async function startSketchRounds(matchId: string, categories: string[]): Promise<void> {
  const ref = matchRef(matchId);
  await runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const m = snap.data() as SketchGuessMatch;
    if (m.status !== "category_select") return;
    tx.update(ref, { status: "choosing", round: 1, categories, category: null, updatedAt: new Date().toISOString() });
  }).catch(() => {});
}

// Rematch WITHOUT creating a new doc — reset the same match to a fresh lobby
// (participants/coupleId preserved). A new doc is only made if none exists.
export async function rematchSketchGuess(matchId: string): Promise<void> {
  const ref = matchRef(matchId);
  await runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    tx.update(ref, {
      status: "lobby", round: 0, firstArtist: null, artistCode: null, ready: {},
      promptChoices: [], prompt: null, category: null, strokes: [], guesses: [],
      roundStartedAt: null, scoreTotal: 0, results: [], updatedAt: new Date().toISOString(),
    });
  }).catch(() => {});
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

// The couple's most recent unfinished match, if any (duplicate-match guard).
export async function findActiveSketchGuessMatch(coupleId: string): Promise<SketchGuessMatch | null> {
  const snap = await getDocs(query(collection(db, SKETCH_GUESS_COLLECTION), where("coupleId", "==", coupleId))).catch(() => null);
  if (!snap) return null;
  const active = snap.docs
    .map(d => d.data() as SketchGuessMatch)
    .filter(m => m.status !== "completed")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return active[0] ?? null;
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
    if (m.status !== "drawing") return;   // already resolved (guess vs timeout race)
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

// Timer ran out with no correct guess — reveal the answer, record a 0-point
// round, no score change. Called by the Artist's device (holds the answer).
export async function timeoutSketchRound(matchId: string, prompt: string, category?: string): Promise<void> {
  const ref = matchRef(matchId);
  await runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const m = snap.data() as SketchGuessMatch;
    if (m.status !== "drawing") return;
    const now = new Date().toISOString();
    const guesser = m.participants.find(p => p !== m.artistCode) ?? "";
    const result: SGRoundResult = {
      round: m.round, artist: m.artistCode ?? "", guesser, prompt, category, solved: false,
      points: 0, timeMs: null, strokes: m.strokes ?? [],
    };
    tx.update(ref, { status: "round_result", prompt, liveStroke: null, solvedAt: null, results: [...(m.results ?? []), result], updatedAt: now });
  }).catch(() => {});
}

// Advance from a round result to the next round (roles alternate), or finish
// the match after the last round. Race-safe; either device may call it.
export async function advanceSketchRound(matchId: string): Promise<void> {
  const ref = matchRef(matchId);
  await runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const m = snap.data() as SketchGuessMatch;
    if (m.status !== "round_result") return;   // already advanced elsewhere
    const now = new Date().toISOString();
    if (m.round >= m.totalRounds) {
      tx.update(ref, { status: "completed", liveStroke: null, updatedAt: now });
      return;
    }
    const next = m.round + 1;
    tx.update(ref, {
      status: "choosing", round: next, artistCode: artistForRound(m, next),
      prompt: null, category: null, strokes: [], liveStroke: null, guesses: [],
      roundStartedAt: null, solvedAt: null, updatedAt: now,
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
  await setDoc(secretRef(matchId, round), { prompt: choice.text, category: choice.category }, { merge: true });
  await updateDoc(matchRef(matchId), {
    status: "drawing", category: choice.category, strokes: [], liveStroke: null, guesses: [], solvedAt: null,
    roundStartedAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  });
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
