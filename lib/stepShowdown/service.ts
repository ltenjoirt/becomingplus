import { useEffect, useState } from "react";
import { doc, collection, onSnapshot, runTransaction, setDoc, deleteDoc, query, where, orderBy, limit, serverTimestamp, type Unsubscribe } from "../trackedListeners";
import { db } from "../firebase";
import {
  StepChallenge, StepParticipant, StepMode, StepChallengeKind, StepDurationPreset, StepWinnerRule,
  computeEndMs, bothAccepted, isLiveStatus, resolveStepWinner, shouldFinalize,
  modeMeta, modeDurationMs, modeDurationPreset,
} from "./model";

// ── Step Showdown — Firestore service ─────────────────────────────────────────
// One shared doc per challenge at stepChallenges/{id}. Creator auto-accepts;
// tracking only begins once BOTH partners accept — at which point ONE shared
// window (startAtMs/endAtMs) is written a single time and read identically by
// both. All mutations are transaction-guarded + idempotent. Never throws.
// ──────────────────────────────────────────────────────────────────────────────

const log = (...a: any[]) => { if (__DEV__) console.log("[StepShowdown]", ...a); };

export function challengeRef(id: string) {
  return doc(db, "stepChallenges", id);
}

export type StepChallengeResult = { ok: boolean; id?: string; reason?: string };

export type CreateStepChallengeInput = {
  coupleId: string; createdBy: string; partnerCode: string;
  mode: StepMode; name: string;
  stepGoal: number | null;                 // versus: per-person goal; coop: combined goal
  customDurationMs?: number | null;        // Walk Together custom duration
  fixedStartMs?: number | null;            // Weekend / custom-date window
  fixedEndMs?: number | null;
  reward: string | null; consequence: string | null; wager: string | null;
};

// Create a pending challenge (creator auto-accepts). Tracking does NOT begin yet.
// Mode drives kind, winner rule, window semantics and whether the window is fixed
// (Weekend) or begins when both accept.
export async function createStepChallenge(input: CreateStepChallengeInput): Promise<StepChallengeResult> {
  try {
    const meta = modeMeta(input.mode);
    const fixed = meta.fixedWindow;
    const ref = doc(collection(db, "stepChallenges"));
    const data: StepChallenge & { createdAt: any } = {
      id: ref.id,
      coupleId: input.coupleId,
      createdBy: input.createdBy,
      participantIds: [input.createdBy, input.partnerCode],
      acceptedBy: [input.createdBy],                // creator auto-accepts
      name: input.name.trim() || meta.label,
      mode: input.mode,
      kind: meta.kind,
      fixedWindow: fixed,
      durationPreset: modeDurationPreset(input.mode),
      durationMs: modeDurationMs(input.mode, input.customDurationMs ?? undefined),
      stepGoal: input.stepGoal ?? null,
      winnerRule: meta.winnerRule,
      reward: input.reward || null,
      consequence: input.consequence || null,
      wager: input.wager || null,
      status: "pending",
      // Fixed-window modes carry their window from creation; others set it on activation.
      startAtMs: fixed ? (input.fixedStartMs ?? null) : null,
      endAtMs: fixed ? (input.fixedEndMs ?? null) : null,
      winnerId: null,
      createdAt: serverTimestamp(),
    };
    await setDoc(ref, data);
    log("created", ref.id, input.mode);
    return { ok: true, id: ref.id };
  } catch (e) { log("create failed", e); return { ok: false, reason: "error" }; }
}

// Accept a challenge. When BOTH participants have accepted, activate it and fix
// the ONE shared window (startAtMs = now, endAtMs = computed) — written once so
// both partners read the identical window. Idempotent + transaction-guarded.
export async function acceptStepChallenge(id: string, code: string, nowMs: number): Promise<StepChallengeResult> {
  try {
    let result: StepChallengeResult = { ok: false, reason: "unknown" };
    await runTransaction(db, async tx => {
      const ref = challengeRef(id);
      const snap = await tx.get(ref);
      if (!snap.exists()) { result = { ok: false, reason: "missing" }; return; }
      const c = snap.data() as StepChallenge;
      if (!c.participantIds.includes(code)) { result = { ok: false, reason: "not_participant" }; return; }
      if (c.status === "declined") { result = { ok: false, reason: "declined" }; return; }
      if (c.status !== "pending") { result = { ok: true, reason: "already_active" }; return; } // idempotent
      const acceptedBy = c.acceptedBy.includes(code) ? c.acceptedBy : [...c.acceptedBy, code];
      const patch: any = { acceptedBy };
      if (bothAccepted({ participantIds: c.participantIds, acceptedBy })) {
        patch.status = "active";
        patch.startedAt = serverTimestamp();
        // Fixed-window modes (e.g. Weekend) keep the window chosen at creation;
        // every other mode's window begins the moment both partners accept.
        if (!c.fixedWindow) {
          patch.startAtMs = nowMs;
          patch.endAtMs = computeEndMs(nowMs, c.durationPreset, c.durationMs);
        }
      }
      tx.update(ref, patch);
      result = { ok: true };
    });
    log("accept", { id, code, result });
    return result;
  } catch (e) { log("accept failed", e); return { ok: false, reason: "error" }; }
}

// Decline a pending challenge (either participant). Keeps the record.
export async function declineStepChallenge(id: string, code: string): Promise<StepChallengeResult> {
  try {
    await runTransaction(db, async tx => {
      const ref = challengeRef(id);
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const c = snap.data() as StepChallenge;
      if (!c.participantIds.includes(code) || c.status !== "pending") return;
      tx.update(ref, { status: "declined" });
    });
    return { ok: true };
  } catch (e) { log("decline failed", e); return { ok: false, reason: "error" }; }
}

// Creator cancels a still-pending challenge → remove it entirely.
export async function cancelStepChallenge(id: string, code: string): Promise<StepChallengeResult> {
  try {
    let ok = false;
    await runTransaction(db, async tx => {
      const ref = challengeRef(id);
      const snap = await tx.get(ref);
      if (!snap.exists()) { ok = true; return; }
      const c = snap.data() as StepChallenge;
      if (c.createdBy !== code || c.status !== "pending") return;
      tx.delete(ref);
      ok = true;
    });
    return { ok };
  } catch (e) { log("cancel failed", e); return { ok: false, reason: "error" }; }
}

// Listen to ONE specific challenge doc through its whole lifecycle (active →
// completed), so the live screen can observe finalize + winnerId even though the
// "current challenge" listener drops completed challenges.
export function listenToStepChallenge(id: string, cb: (c: StepChallenge | null) => void): Unsubscribe {
  return onSnapshot(
    challengeRef(id),
    (snap: any) => cb(snap.exists() ? (snap.data() as StepChallenge) : null),
    err => { log("challenge listen error", err); cb(null); },
  );
}

function participantRef(challengeId: string, code: string) {
  return doc(db, "stepChallenges", challengeId, "participants", code);
}

export type StepShowdownHistoryEntry = {
  id: string; coupleId: string; name: string;
  mode: StepMode; kind: StepChallengeKind;
  winnerId: string | null;               // versus: inviteCode | "tie"; coop: null
  teamComplete?: boolean;                 // coop: did the couple reach the shared goal
  winnerRule: StepWinnerRule; stepGoal: number | null;
  durationPreset: StepDurationPreset; startAtMs: number | null; endAtMs: number | null;
  totals: Record<string, number>; combinedTotal: number; participantIds: string[];
  reward: string | null; consequence: string | null; wager: string | null;
  status: "completed"; completedAtMs: number; completedAt?: any;
};

// Finalize a completed challenge. Reads the VERIFIED participant totals INSIDE the
// transaction (never a UI number), confirms a real completion condition via
// shouldFinalize (time up, First-to-Goal reached, or Walk-Together combined goal
// reached), then flips status → completed (which also stops all further syncing),
// snapshots the totals, and writes the couple's challenge history in the SAME
// transaction. Deterministic + idempotent: a premature call (condition not met)
// no-ops, and a second call after completion preserves the result. Never throws.
export async function finalizeStepChallenge(challenge: StepChallenge, nowMs: number): Promise<{ ok: boolean; winnerId?: string | null; reason?: string }> {
  try {
    if (challenge.endAtMs == null && !challenge.stepGoal) return { ok: false, reason: "no_window" };
    let winnerId: string | null = null;
    let acted = false;
    await runTransaction(db, async tx => {
      const ref = challengeRef(challenge.id);
      const cSnap = await tx.get(ref);
      if (!cSnap.exists()) return;
      const c = cSnap.data() as StepChallenge;
      if (c.status !== "active") { winnerId = c.winnerId ?? null; return; } // idempotent
      const [codeA, codeB] = c.participantIds;
      const aSnap = await tx.get(participantRef(c.id, codeA));
      const bSnap = await tx.get(participantRef(c.id, codeB));
      const tA = aSnap.exists() ? (aSnap.data() as StepParticipant).steps : 0;
      const tB = bSnap.exists() ? (bSnap.data() as StepParticipant).steps : 0;
      const totalsByCode = { [codeA]: tA, [codeB]: tB };
      if (!shouldFinalize(c, totalsByCode, nowMs)) return;                    // no real completion yet

      const combinedTotal = tA + tB;
      const isCoop = c.kind === "coop";
      winnerId = isCoop ? null : resolveStepWinner({ id: codeA, total: tA }, { id: codeB, total: tB }, c.winnerRule, c.stepGoal);
      const teamComplete = isCoop && c.stepGoal != null && combinedTotal >= c.stepGoal;

      tx.update(ref, { status: "completed", winnerId, finalTotals: totalsByCode, completedAt: serverTimestamp() });
      const hist: StepShowdownHistoryEntry = {
        id: c.id, coupleId: c.coupleId, name: c.name, mode: c.mode, kind: c.kind,
        winnerId, ...(isCoop ? { teamComplete } : {}),
        winnerRule: c.winnerRule, stepGoal: c.stepGoal ?? null,
        durationPreset: c.durationPreset, startAtMs: c.startAtMs, endAtMs: c.endAtMs,
        totals: totalsByCode, combinedTotal, participantIds: c.participantIds,
        reward: c.reward ?? null, consequence: c.consequence ?? null, wager: c.wager ?? null,
        status: "completed", completedAtMs: nowMs, completedAt: serverTimestamp(),
      };
      tx.set(doc(db, "couples", c.coupleId, "stepShowdownHistory", c.id), hist);
      acted = true;
    });
    log("finalized", { id: challenge.id, winnerId, acted });
    return { ok: true, winnerId };
  } catch (e) { log("finalize failed", e); return { ok: false, reason: "error" }; }
}

// Couple's completed Step Showdowns, newest first.
export function useStepShowdownHistory(coupleId: string | null, cap = 25) {
  const [history, setHistory] = useState<StepShowdownHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!coupleId) { setHistory([]); setLoading(false); return; }
    setLoading(true);
    let unsub: (() => void) | undefined;
    try {
      unsub = onSnapshot(
        query(collection(db, "couples", coupleId, "stepShowdownHistory"), orderBy("completedAtMs", "desc"), limit(cap)),
        (snap: any) => { setHistory(snap.docs.map((d: any) => d.data() as StepShowdownHistoryEntry)); setLoading(false); },
        (err: any) => { log("history listen error", err?.message); setLoading(false); },
      );
    } catch (e) { log("history attach failed", e); setLoading(false); }
    return () => unsub?.();
  }, [coupleId, cap]);
  return { history, loading };
}

// Live listener → the couple's current (non-terminal) step challenge, or null.
export function listenToCurrentStepChallenge(coupleId: string, cb: (c: StepChallenge | null) => void): Unsubscribe {
  return onSnapshot(
    query(collection(db, "stepChallenges"), where("coupleId", "==", coupleId)),
    (snap: any) => {
      const live: StepChallenge[] = snap.docs.map((d: any) => d.data() as StepChallenge).filter((c: StepChallenge) => isLiveStatus(c.status));
      // At most one should be live; if more, prefer the most recently started/created.
      live.sort((a, b) => (b.startAtMs ?? 0) - (a.startAtMs ?? 0));
      cb(live[0] ?? null);
    },
    err => { log("listen error", err); cb(null); },
  );
}
