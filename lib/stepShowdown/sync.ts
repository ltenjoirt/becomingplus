import { AppState, type AppStateStatus } from "react-native";
import { doc, collection, onSnapshot, runTransaction, serverTimestamp, type Unsubscribe } from "../trackedListeners";
import { db } from "../firebase";
import { getStepsForDateRange } from "../stepService";
import {
  StepChallenge, StepParticipant, StepSource,
  sanitizeStepTotal, nextStepTotal, shouldSyncNow, isSyncableStatus,
  STEP_SYNC_MIN_INTERVAL_MS, STEP_SYNC_POLL_INTERVAL_MS,
} from "./model";

// ── Step Showdown — participant step sync (Phase 7) ───────────────────────────
// Each device reads step counts from ITS OWN local Health source (Apple Health /
// Health Connect) over the challenge's shared window, then writes ONLY its own
// participant doc at stepChallenges/{id}/participants/{userId}. A device never
// reads its partner's Health account — it only reads the partner's already-
// written numeric total from Firestore. Rules enforce own-doc-only + monotonic.
//
// Invariants honored here:
//   • Never trust a client-submitted total — the health path recomputes from the
//     device's Health source; the manual path clamps + is monotonic.
//   • Totals never decrease (nextStepTotal keeps the max).
//   • Unknown / no-permission / unavailable / offline reads are NOT written
//     (never fabricate a 0).
//   • Writes are throttled per challenge.
//   • Only syncs while the challenge is syncable (active / awaiting final sync).
// ──────────────────────────────────────────────────────────────────────────────

const log = (...a: any[]) => { if (__DEV__) console.log("[StepSync]", ...a); };

export function participantRef(challengeId: string, userId: string) {
  return doc(db, "stepChallenges", challengeId, "participants", userId);
}
export function participantsCol(challengeId: string) {
  return collection(db, "stepChallenges", challengeId, "participants");
}

// Per-challenge last-write clock (throttle state). In-memory only.
const lastSyncByChallenge = new Map<string, number>();

export type StepSyncResult =
  | { ok: true; steps: number; skipped?: false }
  | { ok: true; skipped: true; reason: string }   // intentionally didn't write
  | { ok: false; reason: string };

// Write a total to this user's participant doc, monotonically, in a transaction.
async function writeMyTotal(
  challenge: StepChallenge, myCode: string, measured: number, source: StepSource,
): Promise<StepSyncResult> {
  const ref = participantRef(challenge.id, myCode);
  let finalSteps = measured;
  await runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    const prev = snap.exists() ? (snap.data() as StepParticipant).steps : null;
    finalSteps = nextStepTotal(prev, measured);
    const data: StepParticipant = {
      userId: myCode,
      coupleId: challenge.coupleId,
      challengeId: challenge.id,
      steps: finalSteps,
      source,
      windowStartMs: challenge.startAtMs as number,
      windowEndMs: challenge.endAtMs as number,
      lastSyncAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    tx.set(ref, data, { merge: true });
  });
  return { ok: true, steps: finalSteps };
}

// Sync THIS user's step total from their local Health source. Never throws.
// opts.force bypasses the throttle (use for explicit manual refresh).
// opts.nowMs is injectable for tests (defaults to wall clock).
export async function syncMyStepTotal(
  challenge: StepChallenge | null | undefined,
  myCode: string,
  opts: { force?: boolean; nowMs?: number } = {},
): Promise<StepSyncResult> {
  try {
    if (!challenge || !myCode) return { ok: true, skipped: true, reason: "no_challenge" };
    if (!isSyncableStatus(challenge.status)) return { ok: true, skipped: true, reason: "not_syncable" };
    if (challenge.startAtMs == null || challenge.endAtMs == null) return { ok: true, skipped: true, reason: "no_window" };
    if (!challenge.participantIds.includes(myCode)) return { ok: false, reason: "not_participant" };

    const nowMs = opts.nowMs ?? Date.now();
    const last = lastSyncByChallenge.get(challenge.id);
    if (!opts.force && !shouldSyncNow(last, nowMs, STEP_SYNC_MIN_INTERVAL_MS)) {
      return { ok: true, skipped: true, reason: "throttled" };
    }

    // Read from the device's OWN Health source over the shared window.
    const res = await getStepsForDateRange(new Date(challenge.startAtMs), new Date(challenge.endAtMs));
    if (!res.ok) {
      // No permission / unavailable / offline / no data → do NOT write (never 0).
      log("read not ok", res.reason);
      return { ok: true, skipped: true, reason: res.reason };
    }
    const clean = sanitizeStepTotal(res.steps);
    if (clean == null) return { ok: true, skipped: true, reason: "invalid_total" };

    // Record throttle time up-front so concurrent triggers don't stampede.
    lastSyncByChallenge.set(challenge.id, nowMs);
    const out = await writeMyTotal(challenge, myCode, clean, "health");
    log("synced", { id: challenge.id, myCode, steps: out.ok && !("skipped" in out) ? (out as any).steps : undefined });
    return out;
  } catch (e) {
    log("sync failed", e);
    return { ok: false, reason: "error" };
  }
}

// Manual fallback total (fallback only — Health is the primary path). The value
// is clamped + monotonic; an arbitrary UI number can never lower the stored total.
export async function submitManualStepTotal(
  challenge: StepChallenge | null | undefined,
  myCode: string,
  rawSteps: number,
): Promise<StepSyncResult> {
  try {
    if (!challenge || !myCode) return { ok: false, reason: "no_challenge" };
    if (!isSyncableStatus(challenge.status)) return { ok: false, reason: "not_syncable" };
    if (challenge.startAtMs == null || challenge.endAtMs == null) return { ok: false, reason: "no_window" };
    if (!challenge.participantIds.includes(myCode)) return { ok: false, reason: "not_participant" };
    const clean = sanitizeStepTotal(rawSteps);
    if (clean == null) return { ok: false, reason: "invalid_total" };
    return await writeMyTotal(challenge, myCode, clean, "manual");
  } catch (e) {
    log("manual submit failed", e);
    return { ok: false, reason: "error" };
  }
}

// Live listener for BOTH participant docs. Each partner can read both (rules),
// so the live screen can show side-by-side progress.
export function listenToParticipants(
  challengeId: string, cb: (byUser: Record<string, StepParticipant>) => void,
): Unsubscribe {
  return onSnapshot(
    participantsCol(challengeId),
    (snap: any) => {
      const byUser: Record<string, StepParticipant> = {};
      snap.docs.forEach((d: any) => { const p = d.data() as StepParticipant; byUser[p.userId] = p; });
      cb(byUser);
    },
    err => { log("participants listen error", err); cb({}); },
  );
}

// Background sync engine: syncs now, then on foreground + on an interval, until
// stopped. `getChallenge` is polled each tick so it always uses the latest
// window/status (and stops writing once the challenge is no longer syncable).
// The live screen (Phase 8) will own the lifecycle; nothing mounts this yet.
export function startStepSyncEngine(
  getChallenge: () => StepChallenge | null | undefined,
  myCode: string,
  opts: { intervalMs?: number; onResult?: (r: StepSyncResult) => void } = {},
): () => void {
  const intervalMs = opts.intervalMs ?? STEP_SYNC_POLL_INTERVAL_MS;
  let stopped = false;
  const tick = (force = false) => {
    if (stopped) return;
    void syncMyStepTotal(getChallenge(), myCode, { force }).then(r => { if (!stopped) opts.onResult?.(r); });
  };

  tick(true); // sync on start (app open)
  const interval = setInterval(() => tick(false), intervalMs);
  const onAppState = (s: AppStateStatus) => { if (s === "active") tick(false); };
  const sub = AppState.addEventListener("change", onAppState);

  return () => {
    stopped = true;
    clearInterval(interval);
    // @ts-ignore RN returns a subscription with remove()
    sub?.remove?.();
  };
}

// Test-only: reset the in-memory throttle clock.
export function __resetStepSyncThrottle() { lastSyncByChallenge.clear(); }
