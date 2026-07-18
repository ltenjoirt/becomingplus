// ─────────────────────────────────────────────────────────────────────────────
// Developer Test Partner — core engine (DEVELOPMENT BUILDS ONLY)
// ─────────────────────────────────────────────────────────────────────────────
// A simulated partner that acts by writing to the SAME Firestore documents a
// real partner's device would write to. Because the whole app is Firestore-
// listener-driven, every action here syncs to the logged-in user's device
// instantly — no special client wiring needed.
//
// SAFETY: every exported action is hard-gated behind `IS_DEV_BUILD` (__DEV__).
// __DEV__ is false in production AND TestFlight/release builds, so none of this
// is reachable — or even meaningfully callable — outside a debug/dev build.
// ─────────────────────────────────────────────────────────────────────────────

import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  collection, query, where, getDocs, getDoc, doc,
  setDoc, updateDoc, deleteDoc, arrayUnion,
} from "firebase/firestore";
import { db } from "./firebase";
import { PairingService } from "./pairingService";
import { localDateKey } from "./dailyCycle";

// __DEV__ is a global injected by Metro: true only in development/debug builds,
// false in production and TestFlight. This is the single guard for the whole
// feature.
export const IS_DEV_BUILD: boolean = typeof __DEV__ !== "undefined" && __DEV__;

// ── Behavior modes ────────────────────────────────────────────────────────────
// instant → the sim partner reacts to the user's actions immediately.
// random  → reacts after a random 30s–3min delay (feels like a real person).
// manual  → never reacts on its own; only the Developer Menu buttons act.
export type PartnerBehaviorMode = "instant" | "random" | "manual";

export const RANDOM_DELAY_MIN_MS = 30_000;   // 30 seconds
export const RANDOM_DELAY_MAX_MS = 180_000;  // 3 minutes

export function randomBehaviorDelayMs(): number {
  return RANDOM_DELAY_MIN_MS + Math.floor(Math.random() * (RANDOM_DELAY_MAX_MS - RANDOM_DELAY_MIN_MS));
}

/** Delay (ms) for a given mode. `manual` returns -1 (caller should not act). */
export function delayForMode(mode: PartnerBehaviorMode): number {
  if (mode === "instant") return 0;
  if (mode === "random")  return randomBehaviorDelayMs();
  return -1;
}

// ── Persistence ───────────────────────────────────────────────────────────────
const K_ENABLED  = "dev_testpartner_enabled_v1";
const K_MODE     = "dev_testpartner_mode_v1";
const K_IDENTITY = "dev_testpartner_identity_v1";

export type TestPartnerIdentity = { code: string; name: string };

export type TestPartnerState = {
  enabled:  boolean;
  mode:     PartnerBehaviorMode;
  identity: TestPartnerIdentity | null;
};

export async function loadTestPartnerState(): Promise<TestPartnerState> {
  if (!IS_DEV_BUILD) return { enabled: false, mode: "instant", identity: null };
  try {
    const [enabled, mode, identityRaw] = await Promise.all([
      AsyncStorage.getItem(K_ENABLED),
      AsyncStorage.getItem(K_MODE),
      AsyncStorage.getItem(K_IDENTITY),
    ]);
    return {
      enabled:  enabled === "true",
      mode:     (mode as PartnerBehaviorMode) ?? "instant",
      identity: identityRaw ? (JSON.parse(identityRaw) as TestPartnerIdentity) : null,
    };
  } catch {
    return { enabled: false, mode: "instant", identity: null };
  }
}

export async function saveEnabled(enabled: boolean): Promise<void> {
  if (!IS_DEV_BUILD) return;
  await AsyncStorage.setItem(K_ENABLED, enabled ? "true" : "false").catch(() => {});
}
export async function saveMode(mode: PartnerBehaviorMode): Promise<void> {
  if (!IS_DEV_BUILD) return;
  await AsyncStorage.setItem(K_MODE, mode).catch(() => {});
}
export async function saveIdentity(identity: TestPartnerIdentity | null): Promise<void> {
  if (!IS_DEV_BUILD) return;
  if (identity) await AsyncStorage.setItem(K_IDENTITY, JSON.stringify(identity)).catch(() => {});
  else await AsyncStorage.removeItem(K_IDENTITY).catch(() => {});
}

// ── Shared context passed to every action ─────────────────────────────────────
export type TestPartnerCtx = {
  coupleId:    string;
  userCode:    string;
  userName:    string;
  partnerCode: string;   // the simulated partner's inviteCode
  partnerName: string;
};

const FAKE_NAMES = ["Alex", "Riley", "Sam", "Jordan", "Taylor", "Casey", "Morgan", "Quinn"];

// ── Create the simulated partner's account ────────────────────────────────────
// Registers a real `users/{code}` doc (so the normal pairing flow accepts it)
// and tags it `isTestPartner` for later cleanup. Does NOT pair — the caller
// pairs via UserContext.pairWithPartner so local state updates too.
export async function createTestPartner(): Promise<TestPartnerIdentity | null> {
  if (!IS_DEV_BUILD) return null;
  const code = await PairingService.generateInviteCode();
  const name = `${FAKE_NAMES[Math.floor(Math.random() * FAKE_NAMES.length)]} (Test)`;
  await PairingService.registerUser(code, name);
  // Tag as a test account + give it a placeholder push token field (no real
  // token — pushes are sent TO the real user, never to this account).
  await setDoc(doc(db, "users", code), { isTestPartner: true, createdByTestPartnerMode: true }, { merge: true }).catch(() => {});
  const identity = { code, name };
  await saveIdentity(identity);
  return identity;
}

// ─────────────────────────────────────────────────────────────────────────────
// ACTIONS — each writes exactly what a real partner's device would write.
// All are safe no-ops outside a dev build or without a paired test partner.
// ─────────────────────────────────────────────────────────────────────────────

function guard(ctx: TestPartnerCtx | null): ctx is TestPartnerCtx {
  return IS_DEV_BUILD && !!ctx && !!ctx.coupleId && !!ctx.partnerCode;
}

// ── Tasks ─────────────────────────────────────────────────────────────────────
export async function completeAllTasks(ctx: TestPartnerCtx): Promise<number> {
  if (!guard(ctx)) return 0;
  const now = new Date().toISOString();
  const snap = await getDocs(query(collection(db, "workloadTasks"), where("coupleId", "==", ctx.coupleId)));
  const incomplete = snap.docs.filter(d => !(d.data() as any).completed);
  const touchedChallenges = new Set<string>();
  for (const d of incomplete) {
    const t = d.data() as any;
    await updateDoc(doc(db, "workloadTasks", d.id), {
      completed: true, completedByUserId: ctx.partnerCode, completedAt: now, updatedAt: now,
    }).catch(() => {});
    if (t.source === "choreChallenge" && t.challengeId) touchedChallenges.add(t.challengeId);
  }
  for (const cid of touchedChallenges) await mirrorChoreChallenge(cid).catch(() => {});
  return incomplete.length;
}

// Completes ONLY the tasks assigned to the simulated partner (what a real
// partner would actually do — used by the auto-responder). Returns count.
export async function completePartnerTasks(ctx: TestPartnerCtx): Promise<number> {
  if (!guard(ctx)) return 0;
  const now = new Date().toISOString();
  const snap = await getDocs(query(collection(db, "workloadTasks"), where("coupleId", "==", ctx.coupleId)));
  const mine = snap.docs.filter(d => {
    const t = d.data() as any;
    return t.assignedToUserId === ctx.partnerCode && !t.completed;
  });
  const touchedChallenges = new Set<string>();
  for (const d of mine) {
    const t = d.data() as any;
    await updateDoc(doc(db, "workloadTasks", d.id), {
      completed: true, completedByUserId: ctx.partnerCode, completedAt: now, updatedAt: now,
    }).catch(() => {});
    if (t.source === "choreChallenge" && t.challengeId) touchedChallenges.add(t.challengeId);
  }
  for (const cid of touchedChallenges) await mirrorChoreChallenge(cid).catch(() => {});
  return mine.length;
}

// ── Today's Check-in (couple daily reflection) ────────────────────────────────
export async function completeCheckIn(ctx: TestPartnerCtx): Promise<void> {
  if (!guard(ctx)) return;
  const today = localDateKey();
  const ref = doc(db, "couples", ctx.coupleId, "dailyReflections", today);
  const response = {
    userId:          ctx.partnerCode,
    displayName:     ctx.partnerName,
    coupleMood:      "good",
    connectionLevel: "connected",
    intimacyStatus:  "neutral",
    optionalNote:    null,
    wantsSupport:    false,
    submittedAt:     new Date().toISOString(),
    date:            today,
  };
  const ok = await updateDoc(ref, { [`responses.${ctx.partnerCode}`]: response })
    .then(() => true).catch(() => false);
  if (!ok) {
    await setDoc(ref, {
      coupleId: ctx.coupleId, date: today, dailyQuestion: null,
      responses: { [ctx.partnerCode]: response }, viewedBy: {},
    }).catch(() => {});
  }
}

// ── Intimacy check-in (separate "vibe check") ─────────────────────────────────
export async function completeIntimacyCheckIn(ctx: TestPartnerCtx): Promise<void> {
  if (!guard(ctx)) return;
  const today = localDateKey();
  const [pA, pB] = [ctx.userCode, ctx.partnerCode].sort();
  const isPartnerA = pA === ctx.partnerCode;
  const now = new Date().toISOString();
  const patch: Record<string, unknown> = {
    coupleId: ctx.coupleId, date: today,
    partnerAUserId: pA, partnerBUserId: pB,
  };
  if (isPartnerA) { patch.partnerAStatus = "open_to_affection"; patch.partnerACheckedInAt = now; }
  else            { patch.partnerBStatus = "open_to_affection"; patch.partnerBCheckedInAt = now; }
  await setDoc(doc(db, "couples", ctx.coupleId, "intimacyCheckIns", today), patch, { merge: true }).catch(() => {});
}

// ── Devotional ────────────────────────────────────────────────────────────────
// Returns "ok" | "not_generated" (today's devotional hasn't been created yet).
export async function completeDevotional(ctx: TestPartnerCtx): Promise<"ok" | "not_generated"> {
  if (!guard(ctx)) return "not_generated";
  const today = localDateKey();
  const ref = doc(db, "devotionals", `${ctx.coupleId}_${today}`);
  const snap = await getDoc(ref).catch(() => null);
  if (!snap || !snap.exists()) return "not_generated";
  // Devotional uses lexicographic inviteCode ordering (NOT createdBy) for p1/p2.
  const player = ctx.partnerCode <= ctx.userCode ? "p1" : "p2";
  await updateDoc(ref, {
    [`${player}Progress.verse`]:            true,
    [`${player}Progress.reflection`]:       true,
    [`${player}Progress.prayer`]:           true,
    [`${player}Progress.conversation`]:     true,
    [`${player}Progress.challenge`]:        true,
    [`${player}Progress.closing_prayer`]:   true,
    [`${player}Response`]:                  "This really spoke to me today. Grateful we're doing this together. 🙏",
  }).catch(() => {});
  return "ok";
}

// ── Play Together games ───────────────────────────────────────────────────────
const COMPARISON_GAMES = new Set(["would_you_rather", "this_or_that", "never_have_i_ever", "most_likely"]);

export async function answerAllGames(ctx: TestPartnerCtx): Promise<number> {
  if (!guard(ctx)) return 0;
  const snap = await getDocs(query(
    collection(db, "gameSessions"),
    where("participantIds", "array-contains", ctx.partnerCode),
  ));
  let played = 0;
  for (const d of snap.docs) {
    const s = d.data() as any;
    if (s.status === "completed") continue;
    if ((s.completedBy ?? []).includes(ctx.partnerCode)) continue;
    if (!COMPARISON_GAMES.has(s.gameType)) continue; // Truth or Dare has no structured answers to submit
    const questionIds: string[] = s.questionIds ?? [];
    for (const qid of questionIds) {
      const answer = Math.random() < 0.5 ? "left" : "right";
      await setDoc(doc(collection(db, "gameSessions", d.id, "answers"), `${ctx.partnerCode}_${qid}`), {
        sessionId: d.id, userId: ctx.partnerCode, questionId: qid, answer, answeredAt: new Date().toISOString(),
      }).catch(() => {});
    }
    // Mark the partner complete + advance status (replicates markParticipantComplete).
    const completedBy: string[] = Array.from(new Set([...(s.completedBy ?? []), ctx.partnerCode]));
    const allDone = (s.participantIds ?? []).every((id: string) => completedBy.includes(id));
    await updateDoc(doc(db, "gameSessions", d.id), {
      completedBy: arrayUnion(ctx.partnerCode),
      status: allDone ? "ready_to_compare" : "waiting_for_partner_answers",
    }).catch(() => {});
    played++;
  }
  return played;
}

// ── Challenges: accept / decline ──────────────────────────────────────────────
export async function acceptPendingChallenges(ctx: TestPartnerCtx): Promise<number> {
  if (!guard(ctx)) return 0;
  const snap = await getDocs(query(collection(db, "challenges"), where("coupleId", "==", ctx.coupleId)));
  let accepted = 0;
  for (const d of snap.docs) {
    const c = d.data() as any;
    if (c.status !== "pending") continue;
    const acceptedBy: string[] = c.acceptedBy ?? [];
    if (acceptedBy.includes(ctx.partnerCode)) continue;
    const next = [...acceptedBy, ctx.partnerCode];
    const updates: Record<string, unknown> = { acceptedBy: next };
    if (next.length >= 2) {
      updates.status = "active";
      updates.acceptedAt = new Date().toISOString();
      updates.startedAt = new Date().toISOString();
      updates.startAnimationAt = Date.now() + 1800;
    }
    await updateDoc(doc(db, "challenges", d.id), updates as any).catch(() => {});
    accepted++;
  }
  return accepted;
}

export async function declinePendingChallenges(ctx: TestPartnerCtx): Promise<number> {
  if (!guard(ctx)) return 0;
  const snap = await getDocs(query(collection(db, "challenges"), where("coupleId", "==", ctx.coupleId)));
  let declined = 0;
  for (const d of snap.docs) {
    const c = d.data() as any;
    if (c.status !== "pending") continue;
    await updateDoc(doc(db, "challenges", d.id), { status: "declined" }).catch(() => {});
    declined++;
  }
  return declined;
}

// ── Challenges: complete objectives (partner's side) ──────────────────────────
export async function completeActiveChallenges(ctx: TestPartnerCtx): Promise<number> {
  if (!guard(ctx)) return 0;
  const snap = await getDocs(query(collection(db, "challenges"), where("coupleId", "==", ctx.coupleId)));
  let completed = 0;
  for (const d of snap.docs) {
    const c = d.data() as any;
    if (c.status !== "active") continue;

    if (c.gameType === "chore" && c.choreAssigned) {
      // Complete the partner's assigned chore tasks, then mirror onto the challenge.
      const tsnap = await getDocs(query(collection(db, "workloadTasks"), where("challengeId", "==", d.id)));
      const now = new Date().toISOString();
      for (const t of tsnap.docs) {
        const td = t.data() as any;
        if (td.assignedToUserId === ctx.partnerCode && !td.completed) {
          await updateDoc(doc(db, "workloadTasks", t.id), {
            completed: true, completedByUserId: ctx.partnerCode, completedAt: now, updatedAt: now,
          }).catch(() => {});
        }
      }
      await mirrorChoreChallenge(d.id).catch(() => {});
      completed++;
      continue;
    }

    if (c.mode === "grow_together") {
      await updateDoc(doc(db, "challenges", d.id), {
        sharedProgress: c.total ?? 0, status: "completed", winner: "both",
        completedAt: new Date().toISOString(), growCelebAckedBy: [],
      }).catch(() => {});
      completed++;
      continue;
    }

    // Generic compete challenge: partner reaches their target → resolve winner.
    const partnerIsP1 = c.createdBy === ctx.partnerCode;
    const myField     = partnerIsP1 ? "p1Progress" : "p2Progress";
    const myTarget    = (partnerIsP1 ? c.p1Target : c.p2Target) ?? c.total ?? 1;
    const otherScore  = partnerIsP1 ? (c.p2Progress ?? 0) : (c.p1Progress ?? 0);
    const otherTarget = (partnerIsP1 ? c.p2Target : c.p1Target) ?? c.total ?? 1;
    const otherDone   = otherTarget > 0 && otherScore >= otherTarget;
    const winner: "p1" | "p2" | "tie" = otherDone ? "tie" : (partnerIsP1 ? "p1" : "p2");
    const p1Code = c.createdBy;
    const p2Code = (c.participants ?? []).find((x: string) => x !== p1Code) ?? ctx.userCode;
    const winnerId = winner === "tie" ? null : winner === "p1" ? p1Code : p2Code;
    const loserId  = winner === "tie" ? null : winner === "p1" ? p2Code : p1Code;
    await updateDoc(doc(db, "challenges", d.id), {
      [myField]: myTarget, status: "completed", winner, winnerId, loserId,
      completedAt: new Date().toISOString(),
    }).catch(() => {});
    completed++;
  }
  return completed;
}

// Recompute chore-challenge progress from its task records and finalize the
// winner — mirrors WorkloadContext.syncChoreChallengeFromTask.
async function mirrorChoreChallenge(challengeId: string): Promise<void> {
  const ref = doc(db, "challenges", challengeId);
  const snap = await getDoc(ref).catch(() => null);
  if (!snap || !snap.exists()) return;
  const ch = snap.data() as any;
  if (ch.gameType !== "chore") return;
  const tsnap = await getDocs(query(collection(db, "workloadTasks"), where("challengeId", "==", challengeId)));
  const tasks = tsnap.docs.map(t => t.data() as any);
  const p1Code = ch.createdBy;
  const p1Done = tasks.filter(t => t.assignedToUserId === p1Code && t.completed).length;
  const p2Done = tasks.filter(t => t.assignedToUserId !== p1Code && t.completed).length;
  const updates: Record<string, unknown> = { p1Progress: p1Done, p2Progress: p2Done };
  if (ch.status === "active") {
    const p1Target = ch.p1Target ?? ch.total ?? 0;
    const p2Target = ch.p2Target ?? ch.total ?? 0;
    const p1Fin = p1Target > 0 && p1Done >= p1Target;
    const p2Fin = p2Target > 0 && p2Done >= p2Target;
    if (p1Fin || p2Fin) {
      const winner = p1Fin && p2Fin ? "tie" : p1Fin ? "p1" : "p2";
      const p2Code = (ch.participants ?? []).find((x: string) => x !== p1Code) ?? null;
      updates.status = "completed";
      updates.winner = winner;
      updates.winnerId = winner === "tie" ? null : winner === "p1" ? p1Code : p2Code;
      updates.loserId  = winner === "tie" ? null : winner === "p1" ? p2Code : p1Code;
      updates.completedAt = new Date().toISOString();
    }
  }
  await updateDoc(ref, updates as any).catch(() => {});
}

// ── Notifications ─────────────────────────────────────────────────────────────
// Sends a push FROM the simulated partner TO the real user (their device has a
// real Expo token). No-op if the user hasn't granted push / registered a token.
export async function triggerNotification(ctx: TestPartnerCtx, title?: string, body?: string): Promise<void> {
  if (!guard(ctx)) return;
  await PairingService.sendConnectionPush(
    ctx.userCode,
    title ?? `${ctx.partnerName} sent you something`,
    body ?? "Tap to see what your partner just did in Us+.",
    { type: "connection", source: "test_partner" },
  ).catch(() => {});
}

// ── Generate fake activity (a sampler across systems) ─────────────────────────
export async function generateFakeActivity(ctx: TestPartnerCtx): Promise<void> {
  if (!guard(ctx)) return;
  const now = new Date().toISOString();
  const mk = (title: string, completed: boolean, assignee: string, assigneeName: string) => ({
    title, description: null,
    assignedToUserId: assignee, assignedToName: assigneeName,
    completed, completedByUserId: completed ? ctx.partnerCode : null, completedAt: completed ? now : null,
    recurringSchedule: null, dueDate: null, taskType: "household", reminder: null, priority: null,
    photoVerificationRequired: false,
    coupleId: ctx.coupleId, createdByUserId: ctx.partnerCode, createdAt: now, updatedAt: now,
    source: "manual", challengeId: null, choreTemplateId: null,
    isTestData: true, // tag for Clear Test Data
  });
  await Promise.all([
    setDoc(doc(collection(db, "workloadTasks")), mk("Took out the trash", true, ctx.partnerCode, ctx.partnerName)),
    setDoc(doc(collection(db, "workloadTasks")), mk("Booked our date night", true, ctx.partnerCode, ctx.partnerName)),
    setDoc(doc(collection(db, "workloadTasks")), mk("Pick up groceries", false, ctx.userCode, ctx.userName)),
  ]).catch(() => {});
  await completeCheckIn(ctx).catch(() => {});
  await triggerNotification(ctx, `${ctx.partnerName} was busy!`, "They knocked out a few things around the house.").catch(() => {});
}

// ── Clear test data ───────────────────────────────────────────────────────────
// Removes only sim-created test docs; never touches real user content or history.
export async function clearTestData(ctx: TestPartnerCtx): Promise<number> {
  if (!guard(ctx)) return 0;
  let removed = 0;
  const snap = await getDocs(query(collection(db, "workloadTasks"), where("coupleId", "==", ctx.coupleId)));
  for (const d of snap.docs) {
    if ((d.data() as any).isTestData === true) {
      await deleteDoc(doc(db, "workloadTasks", d.id)).catch(() => {});
      removed++;
    }
  }
  return removed;
}

// Delete the simulated partner's user document (called during Reset Couple).
export async function deleteTestPartnerAccount(code: string): Promise<void> {
  if (!IS_DEV_BUILD || !code) return;
  const snap = await getDoc(doc(db, "users", code)).catch(() => null);
  // Only delete if it's actually a test account — never a real user.
  if (snap?.exists() && (snap.data() as any).isTestPartner === true) {
    await deleteDoc(doc(db, "users", code)).catch(() => {});
  }
  await saveIdentity(null);
}

// ── Refresh sync — force a round-trip so listeners re-settle ───────────────────
export async function refreshSync(ctx: TestPartnerCtx): Promise<void> {
  if (!guard(ctx)) return;
  await Promise.all([
    getDocs(query(collection(db, "workloadTasks"), where("coupleId", "==", ctx.coupleId))),
    getDocs(query(collection(db, "challenges"), where("coupleId", "==", ctx.coupleId))),
    getDoc(doc(db, "couples", ctx.coupleId)),
  ]).catch(() => {});
}
