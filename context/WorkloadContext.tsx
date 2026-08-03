import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  collection, query, where, onSnapshot,
  addDoc, updateDoc, deleteDoc, doc, getDoc, writeBatch,
} from "../lib/trackedListeners";
import type { Unsubscribe } from "../lib/trackedListeners";
import { db } from "../lib/firebase";
import { useUser } from "./UserContext";
import { assignChoresByTime } from "../lib/choreLibrary";

// ── Types ─────────────────────────────────────────────────────────────────────

export type TaskPriority = "low" | "medium" | "high";

// Where an active task came from — lets Shared Workload distinguish a chore a
// couple added by hand from one a Chore Challenge assigned, without needing a
// separate collection for each. "recurring" is reserved for future
// auto-generated repeats; nothing writes it yet.
export type TaskSource = "manual" | "recurring" | "choreChallenge";

export type Task = {
  id:                string;
  title:             string;
  description:       string | null;
  assignedToUserId:  string;        // inviteCode of assigned person, or "both"
  assignedToName:    string;        // denormalized display name
  completed:         boolean;
  completedByUserId: string | null;
  completedAt:       string | null;
  recurringSchedule: string | null;
  dueDate:           string | null;
  taskType:          string | null;
  reminder:          string | null;
  priority:          TaskPriority | null;
  photoVerificationRequired: boolean;
  coupleId:          string;
  createdByUserId:   string;
  createdAt:         string;
  updatedAt:         string;
  // ── Chore-library / Chore-Challenge linkage ──────────────────────────────
  // The active task record is the single source of truth for completion; a
  // Chore Challenge is just a game layer that creates and reads these tasks.
  source:            TaskSource;
  challengeId:       string | null;  // set only when source === "choreChallenge"
  choreTemplateId:   string | null;  // link back to the reusable Household Chore Library entry
  archived:          boolean;        // "Archive Completed" filed it away — hidden from the board, kept in Firestore
};

// ── Household Chore Library ─────────────────────────────────────────────────
// The couple's shared, reusable chore templates — the single source of truth
// for reusable chores. Added from either Shared Workload or Chore Challenge
// setup; both read the exact same list. A template is NOT a task: it's the
// blueprint an active task instance is stamped from.
export type ChoreTemplate = {
  id:               string;
  coupleId:         string;
  name:             string;
  estimatedMinutes: number | null;
  category:         string | null;
  enabled:          boolean;
  createdAt:        string;
  createdByUserId:  string;
  lastAssignedAt:   string | null;
  assignmentCount:  number;
};

export type NewChoreTemplateInput = {
  name:              string;
  estimatedMinutes?: number | null;
  category?:         string | null;
  enabled?:          boolean;
};

// New-task creation payload. Grouped as an options object (rather than a long
// positional argument list) so future fields — fairness weighting, recurring
// routine linkage, etc. — can be added without another signature change.
export type NewTaskInput = {
  title:                      string;
  assignedToUserId:           string;
  assignedToName:             string;
  description?:               string | null;
  recurringSchedule?:         string | null;
  dueDate?:                   string | null;
  taskType?:                  string | null;
  reminder?:                  string | null;
  priority?:                  TaskPriority | null;
  photoVerificationRequired?: boolean;
  source?:                    TaskSource;
  challengeId?:               string | null;
  choreTemplateId?:           string | null;
};

export type WorkloadProgress = {
  userRate:        number;
  partnerRate:     number;
  overallProgress: number;
  userDone:        number;
  userTotal:       number;
  partnerDone:     number;
  partnerTotal:    number;
  sharedDone:      number;
  sharedTotal:     number;
  leader:          "user" | "partner" | "tie";
  userSharePct:    number;
  partnerSharePct: number;
};

export type TaskPatch = Partial<Pick<Task, "title" | "assignedToUserId" | "assignedToName" | "recurringSchedule" | "dueDate" | "taskType">>;

export type WorkloadAnalytics = {
  userCompletedCount:    number;   // total tasks completed by the user (all-time)
  partnerCompletedCount: number;   // total tasks completed by the partner (all-time)
  userCompletedPct:      number;   // user's share of all completions (drives ring)
  partnerCompletedPct:   number;   // partner's share of all completions (drives ring)
  fairness:              "balanced" | "uneven";
  carrier:               "user" | "partner" | "balanced";
};

// Payload for atomically starting a Chore Challenge (see startChoreChallenge).
// The caller (the Challenges tab) supplies the picked library templates and
// the game's reward/consequence; the assignment split + all writes happen here.
export type StartChoreChallengeInput = {
  templates:   ChoreTemplate[];  // the library entries the couple picked for this challenge
  title:       string;
  reward:      string;
  consequence: string;
};

type CtxType = {
  tasks:         Task[];
  loading:       boolean;
  progress:      WorkloadProgress;
  analytics:     WorkloadAnalytics | null;
  addTask:       (input: NewTaskInput) => Promise<void>;
  toggleTask:    (task: Task) => Promise<void>;
  updateTask:    (taskId: string, patch: TaskPatch) => Promise<void>;
  requestDelete: (task: Task) => Promise<void>;
  undoDelete:    (taskId: string) => Promise<void>;
  // ── Bulk actions (overflow menu) ──
  deleteAllTasks:        () => Promise<void>;   // permanently remove every shared task for the couple
  deleteCompletedTasks:  () => Promise<void>;   // permanently remove completed tasks only
  archiveCompletedTasks: () => Promise<void>;   // file completed tasks away (hidden from the board, kept in Firestore)
  // ── Household Chore Library ──
  choreTemplates:      ChoreTemplate[];
  addChoreTemplate:    (input: NewChoreTemplateInput) => Promise<string | null>;
  addChoreTemplates:   (inputs: NewChoreTemplateInput[]) => Promise<string[]>;
  updateChoreTemplate: (id: string, patch: Partial<Pick<ChoreTemplate, "name" | "estimatedMinutes" | "category" | "enabled">>) => Promise<void>;
  deleteChoreTemplate: (id: string) => Promise<void>;
  // How many active (incomplete) Chore-Challenge tasks currently reference this
  // template — powers the "this chore is in an active challenge" delete guard.
  activeChallengeTaskCount: (templateId: string) => number;
  // Atomically create a Chore Challenge + its assigned tasks + template bumps.
  // Returns the new challengeId (or null). Guarded against double taps.
  startChoreChallenge: (input: StartChoreChallengeInput) => Promise<string | null>;
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function getCoupleId(a: string, b: string) {
  return [a, b].sort().join("_");
}

/**
 * Normalizes a Firestore document into a Task.
 * Converts legacy assignedTo: "user"|"partner"|"both" to absolute inviteCodes.
 */
function normalizeTask(
  id:          string,
  data:        Record<string, any>,
  userId:      string,
  partnerId:   string,
  userName:    string,
  partnerName: string,
): Task {
  if (data.assignedToUserId !== undefined) {
    return {
      id,
      title:             data.title             ?? "",
      description:       data.description        ?? null,
      assignedToUserId:  data.assignedToUserId,
      assignedToName:    data.assignedToName    ?? "",
      completed:         data.completed         ?? false,
      completedByUserId: data.completedByUserId ?? null,
      completedAt:       data.completedAt       ?? null,
      recurringSchedule: data.recurringSchedule ?? null,
      dueDate:           data.dueDate           ?? null,
      taskType:          data.taskType          ?? null,
      reminder:          data.reminder          ?? null,
      priority:          data.priority           ?? null,
      photoVerificationRequired: data.photoVerificationRequired ?? false,
      coupleId:          data.coupleId          ?? "",
      createdByUserId:   data.createdByUserId   ?? data.createdBy ?? userId,
      createdAt:         data.createdAt         ?? data.updatedAt ?? new Date().toISOString(),
      updatedAt:         data.updatedAt         ?? new Date().toISOString(),
      source:            data.source            ?? "manual",
      challengeId:       data.challengeId       ?? null,
      choreTemplateId:   data.choreTemplateId   ?? null,
      archived:          data.archived === true,
    };
  }

  // Legacy: "user" = creator, "partner" = the other person
  const creatorCode = data.createdBy ?? userId;
  let assignedToUserId: string;
  let assignedToName: string;

  if (data.assignedTo === "both") {
    assignedToUserId = "both";
    assignedToName   = "Both";
  } else if (data.assignedTo === "user" || data.assignedTo === undefined) {
    assignedToUserId = creatorCode;
    assignedToName   = creatorCode === userId ? userName : partnerName;
  } else {
    assignedToUserId = creatorCode === userId ? (partnerId || "both") : userId;
    assignedToName   = creatorCode === userId ? partnerName : userName;
  }

  return {
    id,
    title:             data.title             ?? "",
    description:       data.description        ?? null,
    assignedToUserId,
    assignedToName,
    completed:         data.completed         ?? false,
    completedByUserId: data.completedBy       ?? null,
    completedAt:       data.completedAt       ?? null,
    recurringSchedule: data.recurringSchedule ?? null,
    dueDate:           data.dueDate           ?? null,
    taskType:          data.taskType          ?? null,
    reminder:          data.reminder          ?? null,
    priority:          data.priority           ?? null,
    photoVerificationRequired: data.photoVerificationRequired ?? false,
    coupleId:          data.coupleId          ?? "",
    createdByUserId:   creatorCode,
    createdAt:         data.createdAt         ?? data.updatedAt ?? new Date().toISOString(),
    updatedAt:         data.updatedAt         ?? new Date().toISOString(),
    source:            data.source            ?? "manual",
    challengeId:       data.challengeId       ?? null,
    choreTemplateId:   data.choreTemplateId   ?? null,
    archived:          data.archived === true,
  };
}

async function persistMigration(
  tasks:       { id: string; raw: Record<string, any> }[],
  userId:      string,
  partnerId:   string,
  userName:    string,
  partnerName: string,
) {
  for (const { id, raw } of tasks) {
    const n = normalizeTask(id, raw, userId, partnerId, userName, partnerName);
    await updateDoc(doc(db, "workloadTasks", id), {
      assignedToUserId:  n.assignedToUserId,
      assignedToName:    n.assignedToName,
      createdByUserId:   n.createdByUserId,
      completedByUserId: n.completedByUserId,
    }).catch(() => {});
  }
}

// ── Progress / Analytics ──────────────────────────────────────────────────────

function computeProgress(
  tasks:     Task[],
  userId:    string,
  partnerId: string | null,
): WorkloadProgress {
  const userTasks    = tasks.filter(t => t.assignedToUserId === userId);
  const partnerTasks = tasks.filter(t => partnerId && t.assignedToUserId === partnerId);
  const sharedTasks  = tasks.filter(t => t.assignedToUserId === "both");

  const uDone = userTasks.filter(t => t.completed).length;
  const pDone = partnerTasks.filter(t => t.completed).length;
  const sDone = sharedTasks.filter(t => t.completed).length;

  const uTotal   = userTasks.length;
  const pTotal   = partnerTasks.length;
  const sTotal   = sharedTasks.length;
  const totalAll = uTotal + pTotal + sTotal;
  const doneAll  = uDone + pDone + sDone;

  const uRate   = uTotal === 0 ? 0 : Math.round((uDone / uTotal) * 100);
  const pRate   = pTotal === 0 ? 0 : Math.round((pDone / pTotal) * 100);
  const overall = totalAll === 0 ? 0 : Math.round((doneAll / totalAll) * 100);

  const leader: WorkloadProgress["leader"] =
    uRate > pRate ? "user" : pRate > uRate ? "partner" : "tie";

  const uUnits = uTotal + sTotal * 0.5;
  const pUnits = pTotal + sTotal * 0.5;
  const totalU = uUnits + pUnits;
  const uShare = totalU === 0 ? 50 : Math.round((uUnits / totalU) * 100);

  return {
    userRate: uRate, partnerRate: pRate, overallProgress: overall,
    userDone: uDone, userTotal: uTotal,
    partnerDone: pDone, partnerTotal: pTotal,
    sharedDone: sDone, sharedTotal: sTotal,
    leader, userSharePct: uShare, partnerSharePct: 100 - uShare,
  };
}

function getWeekStart(): string {
  const d = new Date();
  const day = d.getDay();
  d.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
  return d.toISOString().split("T")[0];
}

function computeAnalytics(
  tasks:     Task[],
  userId:    string,
  partnerId: string,
): WorkloadAnalytics {
  const ws = getWeekStart();

  // Use assignedToUserId (same source as the Mine/Partner/Ours section lists).
  // Only count tasks completed this week so the ring reflects recent effort.
  const userCompletedCount    = tasks.filter(t => t.completed && t.assignedToUserId === userId    && (t.completedAt ?? "") >= ws).length;
  const partnerCompletedCount = tasks.filter(t => t.completed && t.assignedToUserId === partnerId && (t.completedAt ?? "") >= ws).length;
  const total = userCompletedCount + partnerCompletedCount;

  // When there is no real data yet, default to 50/50 so the ring stays neutral.
  const userCompletedPct    = total === 0 ? 50 : Math.round((userCompletedCount / total) * 100);
  const partnerCompletedPct = total === 0 ? 50 : 100 - userCompletedPct;

  const diff = Math.abs(userCompletedPct - partnerCompletedPct);
  const fairness: WorkloadAnalytics["fairness"] = diff <= 10 ? "balanced" : "uneven";

  const carrier: WorkloadAnalytics["carrier"] =
    fairness === "balanced" ? "balanced"
    : userCompletedPct > partnerCompletedPct ? "user"
    : "partner";

  return { userCompletedCount, partnerCompletedCount, userCompletedPct, partnerCompletedPct, fairness, carrier };
}

// ── Context ───────────────────────────────────────────────────────────────────

const DEFAULT_PROGRESS: WorkloadProgress = {
  userRate: 0, partnerRate: 0, overallProgress: 0,
  userDone: 0, userTotal: 0, partnerDone: 0, partnerTotal: 0,
  sharedDone: 0, sharedTotal: 0,
  leader: "tie", userSharePct: 50, partnerSharePct: 50,
};

const Ctx = createContext<CtxType>({
  tasks: [], loading: true, progress: DEFAULT_PROGRESS, analytics: null,
  addTask:       async () => {},
  toggleTask:    async () => {},
  updateTask:    async () => {},
  requestDelete: async () => {},
  undoDelete:    async () => {},
  deleteAllTasks:        async () => {},
  deleteCompletedTasks:  async () => {},
  archiveCompletedTasks: async () => {},
  choreTemplates: [],
  addChoreTemplate:    async () => null,
  addChoreTemplates:   async () => [],
  updateChoreTemplate: async () => {},
  deleteChoreTemplate: async () => {},
  activeChallengeTaskCount: () => 0,
  startChoreChallenge: async () => null,
});

export function WorkloadProvider({ children }: { children: React.ReactNode }) {
  const { user, partner } = useUser();

  // ── Single source of truth: Firestore snapshot only ──────────────────────────
  // tasks = rawTasks with NO local filtering.
  // Every count, ring %, analytics value derives from this one array.
  const [rawTasks, setRawTasks] = useState<Task[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [choreTemplates, setChoreTemplates] = useState<ChoreTemplate[]>([]);

  // Guards so a rapid double-tap can't create two challenges / two library
  // entries for the same thing. Cleared on completion.
  const startingChoreRef = useRef(false);
  const addingTemplateRef = useRef(false);

  // Backup store for undo — holds the full Task object so it can be re-added.
  // Keys are the original Firestore doc ID (for display in the snackbar), values
  // are the task data needed to recreate the document.
  const deletedBackup = useRef<Map<string, Omit<Task, "id">>>(new Map());

  const userId    = user?.inviteCode    ?? "";
  const partnerId = partner?.inviteCode ?? "";

  // Use refs for display names so a name change never restarts the listener.
  const userNameRef    = useRef(user?.name    ?? "Me");
  const partnerNameRef = useRef(partner?.name ?? "Partner");
  useEffect(() => { userNameRef.current    = user?.name    ?? "Me";      }, [user?.name]);
  useEffect(() => { partnerNameRef.current = partner?.name ?? "Partner"; }, [partner?.name]);

  const coupleId = user && partner
    ? getCoupleId(userId, partnerId)
    : userId || null;

  // ── Firestore real-time listener ──────────────────────────────────────────────
  // Re-created only when the couple relationship changes (coupleId, userId, partnerId).
  // Name changes do NOT restart the listener — they update the refs above instead.
  useEffect(() => {
    if (!coupleId || !userId) { setRawTasks([]); setLoading(false); return; }
    setLoading(true);

    const migrationQueued = new Set<string>();
    let unsub: Unsubscribe | undefined;

    try {
      const q = query(collection(db, "workloadTasks"), where("coupleId", "==", coupleId));
      unsub = onSnapshot(
        q,
        snap => {
          const normalized: Task[] = [];
          const toLegacyMigrate: { id: string; raw: Record<string, any> }[] = [];

          for (const d of snap.docs) {
            const raw = d.data() as Record<string, any>;
            normalized.push(
              normalizeTask(d.id, raw, userId, partnerId, userNameRef.current, partnerNameRef.current)
            );
            if (raw.assignedToUserId === undefined && !migrationQueued.has(d.id)) {
              migrationQueued.add(d.id);
              toLegacyMigrate.push({ id: d.id, raw });
            }
          }

          // rawTasks is the ONLY source of truth — no local filtering applied here.
          setRawTasks(normalized);
          setLoading(false);

          if (toLegacyMigrate.length > 0) {
            persistMigration(
              toLegacyMigrate,
              userId, partnerId,
              userNameRef.current, partnerNameRef.current,
            );
          }
        },
        () => setLoading(false),
      );
    } catch {
      setLoading(false);
    }

    return () => { unsub?.(); };
  }, [coupleId, userId, partnerId]);
  // Note: userName/partnerName intentionally excluded — handled by refs above.

  // ── Household Chore Library real-time listener ────────────────────────────────
  // Same couple-scoped, top-level-collection pattern as workloadTasks so a
  // chore added on either device — from Shared Workload OR Chore Challenge
  // setup — appears in the shared library on both, instantly.
  useEffect(() => {
    if (!coupleId) { setChoreTemplates([]); return; }
    let unsub: Unsubscribe | undefined;
    try {
      const q = query(collection(db, "choreTemplates"), where("coupleId", "==", coupleId));
      unsub = onSnapshot(
        q,
        snap => {
          const list = snap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<ChoreTemplate, "id">) }));
          // Sort client-side (no orderBy → no composite index needed): least
          // recently/often used first so the setup screen naturally surfaces
          // chores that haven't been assigned in a while.
          list.sort((a, b) => {
            const ac = a.assignmentCount ?? 0, bc = b.assignmentCount ?? 0;
            if (ac !== bc) return ac - bc;
            return (a.createdAt ?? "").localeCompare(b.createdAt ?? "");
          });
          setChoreTemplates(list);
        },
        () => {},
      );
    } catch {}
    return () => { unsub?.(); };
  }, [coupleId]);

  // ── Derived state — all computed from the same rawTasks ──────────────────────
  const progress = useMemo(
    () => computeProgress(rawTasks, userId, partnerId || null),
    [rawTasks, userId, partnerId],
  );

  const analytics = useMemo((): WorkloadAnalytics | null => {
    if (!userId || !partnerId) return null;
    return computeAnalytics(rawTasks, userId, partnerId);
  }, [rawTasks, userId, partnerId]);

  // ── Mutations ─────────────────────────────────────────────────────────────────

  const addTask = async (input: NewTaskInput) => {
    if (!userId || !coupleId) return;
    await addDoc(collection(db, "workloadTasks"), {
      title:             input.title.trim(),
      description:       input.description?.trim() || null,
      assignedToUserId:  input.assignedToUserId,
      assignedToName:    input.assignedToName,
      completed:         false,
      completedByUserId: null,
      completedAt:       null,
      recurringSchedule: input.recurringSchedule?.trim() || null,
      dueDate:           input.dueDate                   ?? null,
      taskType:          input.taskType                  ?? null,
      reminder:          input.reminder                  ?? null,
      priority:          input.priority                  ?? null,
      photoVerificationRequired: input.photoVerificationRequired ?? false,
      coupleId,
      createdByUserId:   userId,
      createdAt:         new Date().toISOString(),
      updatedAt:         new Date().toISOString(),
      source:            input.source          ?? "manual",
      challengeId:       input.challengeId      ?? null,
      choreTemplateId:   input.choreTemplateId  ?? null,
    }).catch(() => {});
  };

  // Optimistic toggle for instant local feedback; Firestore listener confirms.
  // This is the ONE completion path for a task, whether the tap came from
  // Shared Workload or from inside the Chore Challenge game — so a chore is
  // never checked off twice and the two sections can't diverge.
  const toggleTask = async (task: Task) => {
    if (!userId) return;
    const now       = new Date().toISOString();
    const completed = !task.completed;
    setRawTasks(prev => prev.map(t =>
      t.id === task.id
        ? { ...t, completed, completedByUserId: completed ? userId : null, completedAt: completed ? now : null, updatedAt: now }
        : t
    ));
    const ok = await updateDoc(doc(db, "workloadTasks", task.id), {
      completed,
      completedByUserId: completed ? userId : null,
      completedAt:       completed ? now : null,
      updatedAt:         now,
    }).then(() => true).catch(() => {
      // Revert optimistic update on failure so local state stays accurate
      setRawTasks(prev => prev.map(t =>
        t.id === task.id ? { ...t, completed: task.completed, completedByUserId: task.completedByUserId, completedAt: task.completedAt } : t
      ));
      return false;
    });

    // Chore-Challenge task → mirror progress into the challenge and, if this
    // partner just cleared their whole assigned share, finalize the winner.
    if (ok && task.source === "choreChallenge" && task.challengeId) {
      await syncChoreChallengeFromTask(task, completed).catch(() => {});
    }
  };

  // Recomputes a Chore Challenge's per-partner progress from the authoritative
  // task records (the single source of truth for completion) and writes it back
  // to the challenge doc. Also resolves the winner the moment a partner
  // finishes every chore assigned to them. Reads the challenge fresh so it
  // never sets a winner on an already-completed challenge.
  const syncChoreChallengeFromTask = async (task: Task, nowCompleted: boolean) => {
    const challengeId = task.challengeId!;
    const ref  = doc(db, "challenges", challengeId);
    const snap = await getDoc(ref).catch(() => null);
    if (!snap?.exists()) return;
    const ch = snap.data() as Record<string, any>;
    if (ch.gameType !== "chore") return;

    const p1Code = ch.createdBy as string;
    // Count from local state with THIS toggle applied (the listener may not
    // have echoed it back yet), scoped to this challenge's tasks.
    const projected = rawTasks.map(t =>
      t.id === task.id ? { ...t, completed: nowCompleted } : t
    );
    const mine = projected.filter(t => t.challengeId === challengeId);
    const p1Done = mine.filter(t => t.assignedToUserId === p1Code && t.completed).length;
    const p2Done = mine.filter(t => t.assignedToUserId !== p1Code && t.completed).length;

    // Only ever advance/finalize while the challenge is still active — a
    // completed challenge stays settled even if a task is later un-checked.
    if (ch.status !== "active") {
      await updateDoc(ref, { p1Progress: p1Done, p2Progress: p2Done }).catch(() => {});
      return;
    }

    const p1Target = ch.p1Target ?? ch.total ?? 0;
    const p2Target = ch.p2Target ?? ch.total ?? 0;
    const updates: Record<string, unknown> = { p1Progress: p1Done, p2Progress: p2Done };

    const finished = nowCompleted && (
      (p1Done >= p1Target && p1Target > 0 && task.assignedToUserId === p1Code) ||
      (p2Done >= p2Target && p2Target > 0 && task.assignedToUserId !== p1Code)
    );
    if (finished) {
      const iAmP1  = task.assignedToUserId === p1Code;
      const otherDone   = iAmP1 ? p2Done : p1Done;
      const otherTarget = iAmP1 ? p2Target : p1Target;
      const otherAlreadyDone = otherTarget > 0 && otherDone >= otherTarget;
      const winner: "p1" | "p2" | "tie" = otherAlreadyDone ? "tie" : (iAmP1 ? "p1" : "p2");
      const p2Code = (ch.participants as string[] | undefined)?.find(c => c !== p1Code)
        ?? (partnerId && partnerId !== p1Code ? partnerId : null);
      const winnerId = winner === "tie" ? null : winner === "p1" ? p1Code : p2Code;
      const loserId  = winner === "tie" ? null : winner === "p1" ? p2Code : p1Code;
      updates.status      = "completed";
      updates.winner      = winner;
      updates.winnerId    = winnerId;
      updates.loserId     = loserId;
      updates.completedAt = new Date().toISOString();
    }
    await updateDoc(ref, updates as any).catch(() => {});
  };

  // Optimistic edit; Firestore listener confirms.
  const updateTask = async (taskId: string, patch: TaskPatch) => {
    const now = new Date().toISOString();
    setRawTasks(prev => prev.map(t => t.id === taskId ? { ...t, ...patch, updatedAt: now } : t));
    await updateDoc(doc(db, "workloadTasks", taskId), { ...patch, updatedAt: now }).catch(() => {});
  };

  /**
   * Deletes a task from Firestore IMMEDIATELY so the partner's device sees it
   * gone within seconds. The full task is saved to deletedBackup so undoDelete
   * can restore it via addDoc if the user taps Undo within the snackbar window.
   */
  const requestDelete = async (task: Task) => {
    // Save full task data for potential undo BEFORE deleting
    const { id, ...data } = task;
    deletedBackup.current.set(id, data);

    // Delete from Firestore now — both devices see it gone immediately
    await deleteDoc(doc(db, "workloadTasks", id)).catch(() => {});

    // Auto-purge the backup after 10 seconds (snackbar window is 5s)
    setTimeout(() => deletedBackup.current.delete(id), 10_000);
  };

  /**
   * Restores a previously deleted task by re-adding it to Firestore.
   * Both devices see it reappear within seconds via the onSnapshot listener.
   */
  const undoDelete = async (taskId: string) => {
    const data = deletedBackup.current.get(taskId);
    if (!data) return;
    deletedBackup.current.delete(taskId);
    await addDoc(collection(db, "workloadTasks"), data).catch(() => {});
  };

  // ── Bulk actions ──────────────────────────────────────────────────────────────
  // All operate over the couple's current tasks (rawTasks — the full shared set)
  // and commit in a single Firestore batch, so both partners' listeners refresh
  // at once. Batches cap at 500 ops; a couple's board is far under that.
  const batchOverTasks = async (
    predicate: (t: Task) => boolean,
    apply: (batch: ReturnType<typeof writeBatch>, id: string) => void,
  ) => {
    const targets = rawTasks.filter(predicate);
    if (targets.length === 0) return;
    const batch = writeBatch(db);
    for (const t of targets) apply(batch, t.id);
    await batch.commit().catch(() => {});
  };

  // Permanently remove EVERY shared task for the couple.
  const deleteAllTasks = async () => {
    await batchOverTasks(() => true, (batch, id) => batch.delete(doc(db, "workloadTasks", id)));
  };

  // Permanently remove completed tasks only.
  const deleteCompletedTasks = async () => {
    await batchOverTasks(t => t.completed, (batch, id) => batch.delete(doc(db, "workloadTasks", id)));
  };

  // File completed tasks away: hidden from the board, preserved in Firestore.
  const archiveCompletedTasks = async () => {
    const now = new Date().toISOString();
    await batchOverTasks(
      t => t.completed && !t.archived,
      (batch, id) => batch.update(doc(db, "workloadTasks", id), { archived: true, updatedAt: now }),
    );
  };

  // ── Household Chore Library CRUD ──────────────────────────────────────────────

  // Adds a reusable chore to the library. Case-insensitive de-dupe against
  // existing templates so adding "Dishes" twice (or from both features) reuses
  // the same entry instead of splitting the couple's list. Returns the id.
  const addChoreTemplate = async (input: NewChoreTemplateInput): Promise<string | null> => {
    if (!userId || !coupleId) return null;
    const name = input.name.trim();
    if (!name) return null;
    const existing = choreTemplates.find(t => t.name.trim().toLowerCase() === name.toLowerCase());
    if (existing) return existing.id;
    if (addingTemplateRef.current) return null;
    addingTemplateRef.current = true;
    try {
      const ref = await addDoc(collection(db, "choreTemplates"), {
        coupleId,
        name,
        estimatedMinutes: input.estimatedMinutes ?? null,
        category:         input.category         ?? null,
        enabled:          input.enabled          ?? true,
        createdAt:        new Date().toISOString(),
        createdByUserId:  userId,
        lastAssignedAt:   null,
        assignmentCount:  0,
      });
      return ref.id;
    } catch {
      return null;
    } finally {
      addingTemplateRef.current = false;
    }
  };

  // Bulk add (used by Chore Challenge quick-add). De-dupes against the existing
  // library AND within the batch, so "Dishes" typed twice yields one entry.
  const addChoreTemplates = async (inputs: NewChoreTemplateInput[]): Promise<string[]> => {
    if (!userId || !coupleId) return [];
    const batch = writeBatch(db);
    const ids: string[] = [];
    const seen = new Map<string, string>(); // lowercased name -> id
    for (const t of choreTemplates) seen.set(t.name.trim().toLowerCase(), t.id);
    for (const input of inputs) {
      const name = input.name.trim();
      if (!name) continue;
      const key = name.toLowerCase();
      const dupe = seen.get(key);
      if (dupe) { ids.push(dupe); continue; }
      const ref = doc(collection(db, "choreTemplates"));
      batch.set(ref, {
        coupleId, name,
        estimatedMinutes: input.estimatedMinutes ?? null,
        category:         input.category         ?? null,
        enabled:          input.enabled          ?? true,
        createdAt:        new Date().toISOString(),
        createdByUserId:  userId,
        lastAssignedAt:   null,
        assignmentCount:  0,
      });
      seen.set(key, ref.id);
      ids.push(ref.id);
    }
    await batch.commit().catch(() => {});
    return ids;
  };

  const updateChoreTemplate = async (
    id: string,
    patch: Partial<Pick<ChoreTemplate, "name" | "estimatedMinutes" | "category" | "enabled">>,
  ) => {
    const clean: Record<string, unknown> = { ...patch };
    if (typeof clean.name === "string") clean.name = (clean.name as string).trim();
    // Editing a template name only affects FUTURE tasks (new challenges stamp
    // the new name); already-created tasks keep their own denormalized title,
    // so historical/completed task names are never rewritten.
    await updateDoc(doc(db, "choreTemplates", id), clean as any).catch(() => {});
  };

  // Deletes the reusable template only. Existing tasks (active or completed)
  // keep their own copied title, so completed history is never erased and any
  // in-flight challenge assignment stays intact.
  const deleteChoreTemplate = async (id: string) => {
    await deleteDoc(doc(db, "choreTemplates", id)).catch(() => {});
  };

  const activeChallengeTaskCount = (templateId: string): number =>
    rawTasks.filter(t =>
      t.choreTemplateId === templateId && t.source === "choreChallenge" && !t.completed
    ).length;

  // ── Start a Chore Challenge (atomic) ──────────────────────────────────────────
  // One batched write creates: the challenge doc, one active workloadTask per
  // assigned chore (source: "choreChallenge"), and a lastAssignedAt/
  // assignmentCount bump on every template used. Everything lands together so
  // both partners' devices see the challenge and its tasks appear at once, and
  // a double tap can't create two challenges.
  const startChoreChallenge = async (input: StartChoreChallengeInput): Promise<string | null> => {
    if (!userId || !coupleId) return null;
    const usable = input.templates.filter(t => !!t);
    if (usable.length === 0) return null;
    if (startingChoreRef.current) return null;
    startingChoreRef.current = true;
    try {
      const p1Code = userId;                       // challenge creator = p1
      const p2Code = partnerId || null;            // solo → no p2
      const codes  = p2Code ? [p1Code, p2Code] : [p1Code];
      const byCode = assignChoresByTime(usable, codes);
      const templateById = new Map(usable.map(t => [t.id, t]));

      const nowIso   = new Date().toISOString();
      const createdAt = nowIso.split("T")[0];
      const batch = writeBatch(db);

      const challengeRef = doc(collection(db, "challenges"));
      const p1Count = (byCode[p1Code] ?? []).length;
      const p2Count = p2Code ? (byCode[p2Code] ?? []).length : 0;

      batch.set(challengeRef, {
        title:        input.title,
        category:     "Chores",
        mode:         "compete",
        reward:       input.reward,
        consequence:  input.consequence,
        revealMode:   "mystery",
        verification: "self_confirmed",
        dueDate:      null,
        gameType:     "chore",
        // New assigned-task chore challenge (vs. the legacy shared-checklist
        // relay). Progress is derived from the tasks, mirrored here for the
        // Challenges-tab card.
        choreAssigned:  true,
        choreTemplateIds: usable.map(t => t.id),
        p1Progress:   0,
        p2Progress:   0,
        p1Target:     p1Count,
        p2Target:     p2Count,
        total:        p1Count + p2Count,
        // Goes active immediately (no accept gate) so the assigned tasks show
        // up on both devices right away.
        status:       "active",
        winner:       null,
        createdAt,
        startedAt:    nowIso,
        coupleId,
        createdBy:    p1Code,
        participants: codes,
        acceptedBy:   codes,
      });

      for (const code of codes) {
        const nameForCode = code === p1Code
          ? userNameRef.current
          : partnerNameRef.current;
        for (const templateId of byCode[code] ?? []) {
          const tpl = templateById.get(templateId);
          if (!tpl) continue;
          const taskRef = doc(collection(db, "workloadTasks"));
          batch.set(taskRef, {
            title:             tpl.name,
            description:       null,
            assignedToUserId:  code,
            assignedToName:    nameForCode,
            completed:         false,
            completedByUserId: null,
            completedAt:       null,
            recurringSchedule: null,
            dueDate:           null,
            taskType:          "household",
            reminder:          null,
            priority:          null,
            photoVerificationRequired: false,
            coupleId,
            createdByUserId:   userId,
            createdAt:         nowIso,
            updatedAt:         nowIso,
            source:            "choreChallenge",
            challengeId:       challengeRef.id,
            choreTemplateId:   templateId,
          });
        }
      }

      // Bump usage stats so future challenges can spread chores around.
      for (const tpl of usable) {
        batch.update(doc(db, "choreTemplates", tpl.id), {
          lastAssignedAt:  nowIso,
          assignmentCount: (tpl.assignmentCount ?? 0) + 1,
        });
      }

      await batch.commit();
      return challengeRef.id;
    } catch (e) {
      console.error("[startChoreChallenge] batch failed:", e);
      return null;
    } finally {
      startingChoreRef.current = false;
    }
  };

  return (
    <Ctx.Provider value={{
      tasks: rawTasks,   // ← rawTasks exposed directly, no local filter
      loading,
      progress,
      analytics,
      addTask, toggleTask, updateTask, requestDelete, undoDelete,
      deleteAllTasks, deleteCompletedTasks, archiveCompletedTasks,
      choreTemplates,
      addChoreTemplate, addChoreTemplates, updateChoreTemplate, deleteChoreTemplate,
      activeChallengeTaskCount, startChoreChallenge,
    }}>
      {children}
    </Ctx.Provider>
  );
}

export function useWorkload() {
  return useContext(Ctx);
}
