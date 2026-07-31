import { useEffect, useState } from "react";
import { doc, setDoc, onSnapshot, collection } from "./trackedListeners";
import { getDocs, query, where, runTransaction, updateDoc } from "firebase/firestore";
import { db } from "./firebase";
import {
  buildPartnerQuizSet, getPartnerQuizQuestion,
  PartnerQuizCategory,
} from "../constants/partnerQuizQuestions";

// ── How Well Do You Know Your Partner? — match model + Firestore layer ─────────
// A BRAND-NEW, self-contained multiplayer game (Phase 8). Its own collection
// (`partnerQuizMatches/{id}`), its own match/state model, its own live listener.
// No existing game (gameSessions, Sketch & Guess, …) is imported or modified.
//
// SYNC MODEL (reusable): each round BOTH partners submit exactly one pick, and
// the round is only revealed once both are in — the classic "answer separately,
// reveal together" barrier. Role alternates per round: one partner answers
// honestly about themselves (the "subject"), the other guesses them (the
// "guesser"). Because storage is symmetric (each writes one option index),
// this same waiting-for-partner barrier + the reusable `useMatchPresence`
// heartbeat (lib/matchPresence.ts) can back any future turn-in-lockstep game.
// ──────────────────────────────────────────────────────────────────────────────

export const PARTNER_QUIZ_COLLECTION = "partnerQuizMatches";
export const PQ_TOTAL_QUESTIONS = 10;

export type PartnerQuizStatus =
  | "playing"     // answering questions round by round
  | "completed";  // all questions done → results

// answers[roundIndex][inviteCode] = chosen option index for that round.
export type PQAnswers = Record<string, Record<string, number>>;

export type PartnerQuizMatch = {
  id:           string;
  coupleId:     string;
  participants: string[];   // SORTED invite codes — deterministic role alternation
  createdBy:    string;
  status:       PartnerQuizStatus;
  questionIds:  string[];   // fixed at creation; both partners answer this exact set/order
  index:        number;     // 0-based current round
  answers:      PQAnswers;
  presence:     Record<string, string>; // inviteCode → last-seen ISO (reconnect handling)
  createdAt:    string;
  updatedAt:    string;
};

export function matchRef(matchId: string) {
  return doc(db, PARTNER_QUIZ_COLLECTION, matchId);
}

// The "subject" (the one answering honestly about themselves) for a round —
// roles strictly alternate, so over 10 rounds each partner is the subject ~5×
// and the guesser ~5×. Deterministic because participants are stored sorted.
export function subjectForRound(participants: string[], index: number): string {
  const p = [...participants].sort();
  return p[index % 2] ?? p[0];
}
export function guesserForRound(participants: string[], index: number): string {
  const p = [...participants].sort();
  const subject = subjectForRound(p, index);
  return p.find(c => c !== subject) ?? subject;
}

// Create a fresh game with a fixed, shared question set. Participants are stored
// sorted so both devices compute identical subject/guesser roles every round.
export async function createPartnerQuizMatch(
  coupleId: string, participants: string[], createdBy: string,
): Promise<string> {
  const id = `pq_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();
  const match: PartnerQuizMatch = {
    id, coupleId,
    participants: [...participants].sort(),
    createdBy,
    status: "playing",
    questionIds: buildPartnerQuizSet(PQ_TOTAL_QUESTIONS),
    index: 0,
    answers: {},
    presence: {},
    createdAt: now, updatedAt: now,
  };
  await setDoc(matchRef(id), match);
  return id;
}

// The couple's most recent unfinished game, if any (duplicate-match guard so the
// second partner joins the SAME game instead of starting a new one).
export async function findActivePartnerQuizMatch(coupleId: string): Promise<PartnerQuizMatch | null> {
  const snap = await getDocs(query(collection(db, PARTNER_QUIZ_COLLECTION), where("coupleId", "==", coupleId))).catch(() => null);
  if (!snap) return null;
  const active = snap.docs
    .map(d => d.data() as PartnerQuizMatch)
    .filter(m => m.status !== "completed")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return active[0] ?? null;
}

// Submit my single pick for the current round. Guarded to the live round so a
// stray write from a stale screen can't land on the wrong question.
export async function submitPartnerAnswer(
  matchId: string, roundIndex: number, code: string, optionIndex: number,
): Promise<void> {
  const ref = matchRef(matchId);
  await runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const m = snap.data() as PartnerQuizMatch;
    if (m.status !== "playing" || m.index !== roundIndex) return;
    if (m.answers?.[roundIndex]?.[code] != null) return;  // already locked in
    tx.update(ref, {
      [`answers.${roundIndex}.${code}`]: optionIndex,
      updatedAt: new Date().toISOString(),
    });
  }).catch(() => {});
}

// Both partners have locked in this round?
export function bothAnswered(m: PartnerQuizMatch, roundIndex: number): boolean {
  const r = m.answers?.[roundIndex] ?? {};
  return m.participants.every(c => r[c] != null);
}

// Advance to the next round (or finish). Guarded to `fromIndex` so if both
// devices tap "Next" the round only advances once.
export async function advancePartnerQuiz(matchId: string, fromIndex: number): Promise<void> {
  const ref = matchRef(matchId);
  await runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const m = snap.data() as PartnerQuizMatch;
    if (m.status !== "playing" || m.index !== fromIndex) return;
    const next = fromIndex + 1;
    if (next >= m.questionIds.length) {
      tx.update(ref, { status: "completed", updatedAt: new Date().toISOString() });
    } else {
      tx.update(ref, { index: next, updatedAt: new Date().toISOString() });
    }
  }).catch(() => {});
}

// Reset the SAME doc for a rematch (fresh question set) — no new doc, so the
// couple keeps one active match. Mirrors the Sketch & Guess rematch pattern.
export async function rematchPartnerQuiz(matchId: string): Promise<void> {
  const ref = matchRef(matchId);
  await runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    tx.update(ref, {
      status: "playing",
      questionIds: buildPartnerQuizSet(PQ_TOTAL_QUESTIONS),
      index: 0, answers: {},
      updatedAt: new Date().toISOString(),
    });
  }).catch(() => {});
}

// ── Scoring (Phase 6) — computed from the match, never stored/historized ──────
export type PQRoundOutcome = {
  index:    number;
  category: PartnerQuizCategory;
  subject:  string;
  guesser:  string;
  subjectPick: number | null;  // option index the subject actually chose
  guessPick:   number | null;  // option index the guesser predicted
  correct:  boolean;
};

export type PQResults = {
  correct:    number;
  total:      number;
  percent:    number;             // 0–100, rounded
  byCategory: { category: PartnerQuizCategory; label: string; correct: number; total: number; percent: number }[];
  rounds:     PQRoundOutcome[];
};

export function outcomeForRound(m: PartnerQuizMatch, index: number): PQRoundOutcome | null {
  const qid = m.questionIds[index];
  const q = getPartnerQuizQuestion(qid);
  if (!q) return null;
  const subject = subjectForRound(m.participants, index);
  const guesser = guesserForRound(m.participants, index);
  const r = m.answers?.[index] ?? {};
  const subjectPick = r[subject] ?? null;
  const guessPick = r[guesser] ?? null;
  const correct = subjectPick != null && guessPick != null && subjectPick === guessPick;
  return { index, category: q.category, subject, guesser, subjectPick, guessPick, correct };
}

export function computeResults(m: PartnerQuizMatch): PQResults {
  const rounds: PQRoundOutcome[] = [];
  for (let i = 0; i < m.questionIds.length; i++) {
    const o = outcomeForRound(m, i);
    if (o) rounds.push(o);
  }
  const correct = rounds.filter(r => r.correct).length;
  const total = rounds.length;
  const catMap = new Map<PartnerQuizCategory, { correct: number; total: number }>();
  for (const r of rounds) {
    const c = catMap.get(r.category) ?? { correct: 0, total: 0 };
    c.total += 1; if (r.correct) c.correct += 1;
    catMap.set(r.category, c);
  }
  const byCategory = Array.from(catMap.entries())
    .map(([category, v]) => ({
      category,
      label: category === "Deep" ? "Deep" : category,
      correct: v.correct, total: v.total,
      percent: v.total ? Math.round((v.correct / v.total) * 100) : 0,
    }))
    .sort((a, b) => b.percent - a.percent);
  return {
    correct, total,
    percent: total ? Math.round((correct / total) * 100) : 0,
    byCategory, rounds,
  };
}

// ── Live match hook ───────────────────────────────────────────────────────────
export function usePartnerQuizMatch(matchId: string | null): { match: PartnerQuizMatch | null; loading: boolean } {
  const [match, setMatch] = useState<PartnerQuizMatch | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!matchId) { setMatch(null); setLoading(false); return; }
    setLoading(true);
    const unsub = onSnapshot(
      matchRef(matchId),
      snap => { setMatch(snap.exists() ? (snap.data() as PartnerQuizMatch) : null); setLoading(false); },
      () => setLoading(false),
    );
    return () => unsub();
  }, [matchId]);
  return { match, loading };
}
