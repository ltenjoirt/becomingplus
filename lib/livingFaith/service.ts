import { useEffect, useState } from "react";
import { doc, collection, onSnapshot, runTransaction, type Unsubscribe } from "../trackedListeners";
import { db } from "../firebase";
import {
  LivingFaithRecord, MissionDraft, MemoryNames, newStartedRecord,
  draftPatch, completePatch, hasRequiredForComplete,
  buildMemoryDoc, memoryEditPatch, memoryIdFor,
} from "./model";
import { Mission } from "./missions";

// ── Living Your Faith — Firestore service ─────────────────────────────────────
// ONE shared record per couple + month, stored at
//   couples/{accountId}/livingFaith/{monthKey}
// (covered by the existing couples/{accountId}/** wildcard rule — no new rule
// needed). Writes go through a transaction so two devices can never create
// conflicting records or double-start a mission. Failures are swallowed and
// logged in dev only; a technical Firebase error is never surfaced to the user.
// ──────────────────────────────────────────────────────────────────────────────

const log = (...a: any[]) => { if (__DEV__) console.log("[LivingFaith]", ...a); };

export function missionRef(accountId: string, monthKey: string) {
  return doc(db, "users", accountId, "livingFaith", monthKey);
}

// The ONE shared Memory for a completed mission (deterministic id → never a dupe).
export function memoryRef(accountId: string, monthKey: string) {
  return doc(db, "coupleMemories", memoryIdFor(accountId, monthKey));
}

export type LivingFaithResult = { ok: boolean; reason?: string };

// Live listener on the current month's shared record. Calls back with the record
// (or null if the mission hasn't been started yet). Returns an unsubscribe fn.
export function listenToMission(
  accountId: string, monthKey: string, cb: (record: LivingFaithRecord | null) => void,
): Unsubscribe {
  return onSnapshot(
    missionRef(accountId, monthKey),
    snap => cb(snap.exists() ? (snap.data() as LivingFaithRecord) : null),
    err => { log("listen error", err); cb(null); },
  );
}

// Live listener on ALL of the couple's mission records (for the badge
// collection). The subcollection holds at most a handful of docs per year, so
// reading the whole thing is cheap. Failure-safe: [] on any error.
export function listenToAllMissions(accountId: string, cb: (records: LivingFaithRecord[]) => void): Unsubscribe {
  return onSnapshot(
    collection(db, "users", accountId, "livingFaith"),
    (snap: any) => cb(snap.docs.map((d: any) => d.data() as LivingFaithRecord)),
    (err: any) => { log("listenAll error", err); cb([]); },
  );
}

// Hook wrapper for screens (e.g. the badge collection).
export function useCoupleMissions(accountId: string | null): { records: LivingFaithRecord[]; loading: boolean } {
  const [records, setRecords] = useState<LivingFaithRecord[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!accountId) { setRecords([]); setLoading(false); return; }
    setLoading(true);
    const unsub = listenToAllMissions(accountId, r => { setRecords(r); setLoading(false); });
    return () => unsub();
  }, [accountId]);
  return { records, loading };
}

// Start the current month's mission → In Progress. Transaction-guarded and
// idempotent: if the record already exists past "not_started" it's a no-op, so a
// duplicate tap or a race between both partners can never overwrite progress or
// create a second record.
export async function startMission(
  accountId: string, monthKey: string, mission: Mission, updatedBy: string | null, nowIso: string,
): Promise<LivingFaithResult> {
  try {
    let result: LivingFaithResult = { ok: false, reason: "unknown" };
    await runTransaction(db, async tx => {
      const ref = missionRef(accountId, monthKey);
      const snap = await tx.get(ref);
      if (snap.exists()) {
        const cur = snap.data() as LivingFaithRecord;
        if (cur.status && cur.status !== "not_started") { result = { ok: true, reason: "already_started" }; return; }
        tx.update(ref, { status: "in_progress", startedAt: cur.startedAt ?? nowIso, lastUpdatedAt: nowIso, updatedBy });
      } else {
        tx.set(ref, newStartedRecord(monthKey, mission, nowIso, updatedBy));
      }
      result = { ok: true };
    });
    log("startMission", { monthKey, result });
    return result;
  } catch (e) { log("startMission failed", e); return { ok: false, reason: "error" }; }
}

// Save the documentation draft (partial allowed). Transaction-guarded so a draft
// saved on one device merges safely with the shared record and syncs to both
// partners. Never downgrades a completed mission. Creates the record first if the
// couple somehow saves a draft before the record exists.
export async function saveDraft(
  accountId: string, monthKey: string, mission: Mission, draft: MissionDraft, updatedBy: string | null, nowIso: string,
): Promise<LivingFaithResult> {
  try {
    let result: LivingFaithResult = { ok: false, reason: "unknown" };
    await runTransaction(db, async tx => {
      const ref = missionRef(accountId, monthKey);
      const snap = await tx.get(ref);
      if (snap.exists()) {
        const cur = snap.data() as LivingFaithRecord;
        if (cur.status === "completed") { result = { ok: true, reason: "already_completed" }; return; }
        tx.update(ref, draftPatch(draft, updatedBy, nowIso));
      } else {
        tx.set(ref, { ...newStartedRecord(monthKey, mission, nowIso, updatedBy), ...draftPatch(draft, updatedBy, nowIso) });
      }
      result = { ok: true };
    });
    log("saveDraft", { monthKey, result });
    return result;
  } catch (e) { log("saveDraft failed", e); return { ok: false, reason: "error" }; }
}

// Complete the mission → status Completed, written exactly once, and create the
// ONE shared Memory in the SAME transaction (deterministic id). Idempotent: a
// duplicate tap or a second partner submitting finds it already completed and is
// a no-op, so there is never a duplicate completion, Memory, or badge.
// Requires the minimum fields; returns { ok:false, reason:"incomplete" } otherwise.
export async function completeMission(
  accountId: string, monthKey: string, mission: Mission, draft: MissionDraft, names: MemoryNames, updatedBy: string | null, nowIso: string,
): Promise<LivingFaithResult> {
  if (!hasRequiredForComplete(draft)) return { ok: false, reason: "incomplete" };
  try {
    let result: LivingFaithResult = { ok: false, reason: "unknown" };
    await runTransaction(db, async tx => {
      const ref = missionRef(accountId, monthKey);
      const memRef = memoryRef(accountId, monthKey);
      const snap = await tx.get(ref);
      if (snap.exists() && (snap.data() as LivingFaithRecord).status === "completed") {
        result = { ok: true, reason: "already_completed" }; return;   // no dup completion/Memory/badge
      }
      const memId = memoryIdFor(accountId, monthKey);
      const patch = { ...completePatch(draft, mission.badgeId, updatedBy, nowIso), memoryId: memId };
      if (snap.exists()) tx.update(ref, patch);
      else tx.set(ref, { ...newStartedRecord(monthKey, mission, nowIso, updatedBy), ...patch });
      tx.set(memRef, buildMemoryDoc(accountId, monthKey, mission, draft, names, updatedBy, nowIso));
      result = { ok: true };
    });
    log("completeMission", { monthKey, result });
    return result;
  } catch (e) { log("completeMission failed", e); return { ok: false, reason: "error" }; }
}

// Edit a completed mission's documentation (reflection / photos / other fields)
// later. Updates the mission record AND re-syncs the shared Memory in one
// transaction, so the two never drift and no duplicate Memory is created. The
// original completion date + completedAt are preserved.
export async function updateCompletedDocumentation(
  accountId: string, monthKey: string, mission: Mission, draft: MissionDraft, names: MemoryNames, updatedBy: string | null, nowIso: string,
): Promise<LivingFaithResult> {
  if (!hasRequiredForComplete(draft)) return { ok: false, reason: "incomplete" };
  try {
    let result: LivingFaithResult = { ok: false, reason: "unknown" };
    await runTransaction(db, async tx => {
      const ref = missionRef(accountId, monthKey);
      const memRef = memoryRef(accountId, monthKey);
      const snap = await tx.get(ref);
      if (!snap.exists() || (snap.data() as LivingFaithRecord).status !== "completed") {
        result = { ok: false, reason: "not_completed" }; return;      // only completed missions have a Memory to edit
      }
      // Documentation fields only — never touch status / startedAt / completedAt /
      // completionDate (preserve the original completion date).
      tx.update(ref, {
        reflection: draft.reflection.trim() || null,
        location:   draft.location.trim() || null,
        lesson:     draft.lesson.trim() || null,
        prayer:     draft.prayer.trim() || null,
        photoRefs:  draft.photoRefs,
        lastUpdatedAt: nowIso, updatedBy,
      });
      tx.set(memRef, { ...memoryEditPatch(draft), lastEditedAt: nowIso }, { merge: true });
      result = { ok: true };
    });
    log("updateCompletedDocumentation", { monthKey, result });
    return result;
  } catch (e) { log("updateCompletedDocumentation failed", e); return { ok: false, reason: "error" }; }
}
