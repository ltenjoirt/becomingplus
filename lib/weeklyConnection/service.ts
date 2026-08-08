import { collection, doc, getDoc, getDocs, onSnapshot, runTransaction, setDoc, updateDoc, type Unsubscribe } from "../trackedListeners";
import { db } from "../firebase";
import {
  WeeklyConnectionRecord, WeeklyConnectionSettings, WeeklyConnectionStep, PrayerRequest,
  newStartedRecord, normalizeSettings, reflectionOf, buildConnectionMemory, connectionMemoryId,
} from "./model";

// ── Weekly Connection — Firestore service ─────────────────────────────────────
// ONE shared record per couple + week at
//   couples/{coupleId}/weeklyConnection/{weekKey}
// (covered by the existing couples/{coupleId}/** wildcard rule — no new rule).
// Writes go through transactions so both partners can progress together without
// creating conflicting/duplicate records. Failure-safe: swallowed + dev-logged;
// a technical Firebase error is never surfaced to the user.
// ──────────────────────────────────────────────────────────────────────────────

const log = (...a: any[]) => { if (__DEV__) console.log("[WeeklyConnection]", ...a); };

export function connectionRef(coupleId: string, weekKey: string) {
  return doc(db, "couples", coupleId, "weeklyConnection", weekKey);
}

// Couple-shared Weekly Connection settings (day + time).
export function settingsRef(coupleId: string) {
  return doc(db, "couples", coupleId, "settings", "weeklyConnection");
}

export type WeeklyConnectionResult = { ok: boolean; reason?: string };

// Live listener on the couple's settings. `configured` is false until the couple
// has explicitly saved (doc absent) → the app uses defaults and can prompt setup.
export function listenToSettings(
  coupleId: string, cb: (settings: WeeklyConnectionSettings | null, configured: boolean) => void,
): Unsubscribe {
  return onSnapshot(
    settingsRef(coupleId),
    snap => cb(snap.exists() ? normalizeSettings(snap.data()) : null, snap.exists()),
    err => { log("settings listen error", err); cb(null, false); },
  );
}

// Save the couple's settings (merge). Simple last-write-wins — both partners see
// the update via the listener. Never throws.
export async function saveSettings(
  coupleId: string, settings: WeeklyConnectionSettings, updatedBy: string | null, nowIso: string,
): Promise<WeeklyConnectionResult> {
  try {
    await setDoc(settingsRef(coupleId), { ...settings, updatedBy, updatedAt: nowIso }, { merge: true });
    log("saveSettings", { coupleId, settings });
    return { ok: true };
  } catch (e) { log("saveSettings failed", e); return { ok: false, reason: "error" }; }
}

export function listenToConnection(
  coupleId: string, weekKey: string, cb: (record: WeeklyConnectionRecord | null) => void,
): Unsubscribe {
  return onSnapshot(
    connectionRef(coupleId, weekKey),
    snap => cb(snap.exists() ? (snap.data() as WeeklyConnectionRecord) : null),
    err => { log("listen error", err); cb(null); },
  );
}

// Begin this week's connection → In Progress. Transaction-guarded + idempotent:
// if it already exists past "not_started" it's a no-op, so a duplicate tap or a
// race between both partners can never overwrite progress or create a 2nd record.
export async function startConnection(
  coupleId: string, weekKey: string, day: number, updatedBy: string | null, nowIso: string,
): Promise<WeeklyConnectionResult> {
  try {
    let result: WeeklyConnectionResult = { ok: false, reason: "unknown" };
    await runTransaction(db, async tx => {
      const ref = connectionRef(coupleId, weekKey);
      const snap = await tx.get(ref);
      if (snap.exists()) {
        const cur = snap.data() as WeeklyConnectionRecord;
        if (cur.status && cur.status !== "not_started") { result = { ok: true, reason: "already_started" }; return; }
        tx.update(ref, { status: "in_progress", startedAt: cur.startedAt ?? nowIso, lastUpdatedAt: nowIso, updatedBy });
      } else {
        tx.set(ref, newStartedRecord(weekKey, day, nowIso, updatedBy));
      }
      result = { ok: true };
    });
    log("startConnection", { weekKey, result });
    return result;
  } catch (e) { log("startConnection failed", e); return { ok: false, reason: "error" }; }
}

// ── Phase 3 — Date step ───────────────────────────────────────────────────────
// Persist the chosen date idea (shuffled or confirmed) so both partners see the
// SAME idea in real time. Simple merge write (record already exists in progress).
export async function setDateIdea(
  coupleId: string, weekKey: string, dateIdeaId: string, updatedBy: string | null, nowIso: string,
): Promise<WeeklyConnectionResult> {
  try {
    await updateDoc(connectionRef(coupleId, weekKey), { dateIdeaId, lastUpdatedAt: nowIso, updatedBy });
    return { ok: true };
  } catch (e) { log("setDateIdea failed", e); return { ok: false, reason: "error" }; }
}

// Advance the ritual to a given step (optionally persisting fields on the way,
// e.g. the confirmed date idea). Both partners move together via the listener.
export async function advanceStep(
  coupleId: string, weekKey: string, step: WeeklyConnectionStep, updatedBy: string | null, nowIso: string,
  extra: Record<string, any> = {},
): Promise<WeeklyConnectionResult> {
  try {
    await updateDoc(connectionRef(coupleId, weekKey), { step, ...extra, lastUpdatedAt: nowIso, updatedBy });
    return { ok: true };
  } catch (e) { log("advanceStep failed", e); return { ok: false, reason: "error" }; }
}

// ── Phase 4 — Guided conversation ─────────────────────────────────────────────
// Save one partner's answer. Transaction-based read-modify-write so two partners
// answering at once never clobber each other (the loser retries and re-merges).
export async function saveConversationAnswer(
  coupleId: string, weekKey: string, questionId: string, code: string, text: string, updatedBy: string | null, nowIso: string,
): Promise<WeeklyConnectionResult> {
  try {
    await runTransaction(db, async tx => {
      const ref = connectionRef(coupleId, weekKey);
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const cur = snap.data() as WeeklyConnectionRecord;
      const conv = cur.conversation ?? { index: 0, answers: {} };
      const answers = { ...conv.answers, [questionId]: { ...(conv.answers?.[questionId] ?? {}), [code]: text } };
      tx.update(ref, { conversation: { ...conv, answers }, lastUpdatedAt: nowIso, updatedBy });
    });
    return { ok: true };
  } catch (e) { log("saveConversationAnswer failed", e); return { ok: false, reason: "error" }; }
}

// Move the shared conversation to a question index (both partners move together).
export async function setConversationIndex(
  coupleId: string, weekKey: string, index: number, updatedBy: string | null, nowIso: string,
): Promise<WeeklyConnectionResult> {
  try {
    await runTransaction(db, async tx => {
      const ref = connectionRef(coupleId, weekKey);
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const cur = snap.data() as WeeklyConnectionRecord;
      const conv = cur.conversation ?? { index: 0, answers: {} };
      tx.update(ref, { conversation: { ...conv, index }, lastUpdatedAt: nowIso, updatedBy });
    });
    return { ok: true };
  } catch (e) { log("setConversationIndex failed", e); return { ok: false, reason: "error" }; }
}

// ── Phase 5 — Pray together ───────────────────────────────────────────────────
// Save prayer requests onto the record AND (best-effort) into the couple's shared
// prayer list. Navigation is LOCAL per partner now, so this NO LONGER writes the
// shared `step` (that used to move both partners' screens); the caller advances its
// own screen. Prayer requests are shared data and still sync to both partners.
export async function savePrayer(
  coupleId: string, weekKey: string, requests: PrayerRequest[], updatedBy: string | null, nowIso: string,
): Promise<WeeklyConnectionResult> {
  try {
    await updateDoc(connectionRef(coupleId, weekKey), {
      prayer: { requests, savedAt: nowIso }, lastUpdatedAt: nowIso, updatedBy,
    });
    // Persist to the couple's running prayer list (for a future Prayer section).
    for (const r of requests) {
      if (!r.text.trim()) continue;
      await setDoc(doc(db, "couples", coupleId, "prayerRequests", r.id),
        { ...r, source: "weekly_connection", weekKey, createdAt: nowIso }, { merge: true }).catch(() => {});
    }
    return { ok: true };
  } catch (e) { log("savePrayer failed", e); return { ok: false, reason: "error" }; }
}

export async function skipPrayer(
  coupleId: string, weekKey: string, updatedBy: string | null, nowIso: string,
): Promise<WeeklyConnectionResult> {
  return advanceStep(coupleId, weekKey, "reflection", updatedBy, nowIso);
}

// ── Phase 6 — Weekly reflection ───────────────────────────────────────────────
// Save one partner's reflection field (connection rating and/or favorite text).
// Transaction read-modify-write so partners never clobber each other.
export async function saveReflectionField(
  coupleId: string, weekKey: string, code: string,
  patch: { connection?: number; favorite?: string }, updatedBy: string | null, nowIso: string,
): Promise<WeeklyConnectionResult> {
  try {
    await runTransaction(db, async tx => {
      const ref = connectionRef(coupleId, weekKey);
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const cur = snap.data() as WeeklyConnectionRecord;
      const refl = reflectionOf(cur);
      const connection = patch.connection != null ? { ...refl.connection, [code]: patch.connection } : refl.connection;
      const favorite = patch.favorite != null ? { ...refl.favorite, [code]: patch.favorite } : refl.favorite;
      tx.update(ref, { reflection: { connection, favorite }, lastUpdatedAt: nowIso, updatedBy });
    });
    return { ok: true };
  } catch (e) { log("saveReflectionField failed", e); return { ok: false, reason: "error" }; }
}

// Mark THIS partner as finished with the reflection (the "Continue Together" gate).
// Transaction read-modify-write so partners never clobber each other's flag.
export async function markReflectionDone(
  coupleId: string, weekKey: string, code: string, updatedBy: string | null, nowIso: string,
): Promise<WeeklyConnectionResult> {
  try {
    await runTransaction(db, async tx => {
      const ref = connectionRef(coupleId, weekKey);
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const cur = snap.data() as WeeklyConnectionRecord;
      const refl = reflectionOf(cur);
      const done = { ...(refl.done ?? {}), [code]: true };
      tx.update(ref, { reflection: { connection: refl.connection, favorite: refl.favorite, done }, lastUpdatedAt: nowIso, updatedBy });
    });
    return { ok: true };
  } catch (e) { log("markReflectionDone failed", e); return { ok: false, reason: "error" }; }
}

// ── Recap / History reads ─────────────────────────────────────────────────────
// One-shot fetch of a single week's record (used by the read-only recap screen for
// any past week — the doc is keyed by weekKey and never overwritten).
export async function getConnection(
  coupleId: string, weekKey: string,
): Promise<WeeklyConnectionRecord | null> {
  try {
    const snap = await getDoc(connectionRef(coupleId, weekKey));
    return snap.exists() ? (snap.data() as WeeklyConnectionRecord) : null;
  } catch (e) { log("getConnection failed", e); return null; }
}

// All completed weekly connections for a couple, newest first. Each week is its own
// doc (keyed by weekKey), so history is simply the subcollection — no migration.
export async function listCompletedConnections(
  coupleId: string,
): Promise<WeeklyConnectionRecord[]> {
  try {
    const snap = await getDocs(collection(db, "couples", coupleId, "weeklyConnection"));
    return snap.docs
      .map(d => d.data() as WeeklyConnectionRecord)
      .filter(r => r.status === "completed")
      .sort((a, b) => (a.weekKey < b.weekKey ? 1 : a.weekKey > b.weekKey ? -1 : 0));
  } catch (e) { log("listCompletedConnections failed", e); return []; }
}

// Finish the connection: create the ONE shared Memory and mark completed, in a
// single transaction. Idempotent — a duplicate/second-partner finish is a no-op,
// so there's never a duplicate Memory or completion.
export async function finishConnection(
  coupleId: string, weekKey: string, dateIdeaTitle: string, names: { p1Name: string; p2Name: string },
  updatedBy: string | null, nowIso: string,
): Promise<WeeklyConnectionResult> {
  try {
    let result: WeeklyConnectionResult = { ok: false, reason: "unknown" };
    await runTransaction(db, async tx => {
      const ref = connectionRef(coupleId, weekKey);
      const memRef = doc(db, "coupleMemories", connectionMemoryId(coupleId, weekKey));
      const snap = await tx.get(ref);
      if (snap.exists() && (snap.data() as WeeklyConnectionRecord).status === "completed") {
        result = { ok: true, reason: "already_completed" }; return;
      }
      const cur = (snap.exists() ? snap.data() : {}) as WeeklyConnectionRecord;
      const memory = buildConnectionMemory({
        coupleId, weekKey, dateIdeaTitle, reflection: reflectionOf(cur), names, createdBy: updatedBy, nowIso,
      });
      const patch = { status: "completed", completedAt: nowIso, step: "summary", memoryId: memory.id, lastUpdatedAt: nowIso, updatedBy };
      if (snap.exists()) tx.update(ref, patch);
      else tx.set(ref, { ...newStartedRecord(weekKey, 0, nowIso, updatedBy), ...patch });
      tx.set(memRef, memory);
      result = { ok: true };
    });
    log("finishConnection", { weekKey, result });
    return result;
  } catch (e) { log("finishConnection failed", e); return { ok: false, reason: "error" }; }
}

// Mark this week's connection Completed. Transaction-guarded + idempotent (a
// second completion is a no-op). Creates the record first if it somehow doesn't
// exist yet.
export async function completeConnection(
  coupleId: string, weekKey: string, day: number, updatedBy: string | null, nowIso: string,
): Promise<WeeklyConnectionResult> {
  try {
    let result: WeeklyConnectionResult = { ok: false, reason: "unknown" };
    await runTransaction(db, async tx => {
      const ref = connectionRef(coupleId, weekKey);
      const snap = await tx.get(ref);
      if (snap.exists() && (snap.data() as WeeklyConnectionRecord).status === "completed") {
        result = { ok: true, reason: "already_completed" }; return;
      }
      const patch = { status: "completed", completedAt: nowIso, lastUpdatedAt: nowIso, updatedBy };
      if (snap.exists()) tx.update(ref, patch);
      else tx.set(ref, { ...newStartedRecord(weekKey, day, nowIso, updatedBy), ...patch });
      result = { ok: true };
    });
    log("completeConnection", { weekKey, result });
    return result;
  } catch (e) { log("completeConnection failed", e); return { ok: false, reason: "error" }; }
}
