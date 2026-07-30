import { doc, getDoc, setDoc } from "firebase/firestore";
import { db, auth } from "./firebase";
import { registerUser, writePartnerRecord, makeCoupleId } from "./pairingService";
import type { FirestoreUser } from "./pairingService";
import { isDeletionResetActive } from "./deletionState";

// ── First-run database seeding / self-heal ─────────────────────────────────────
//
// WHY THIS IS SMALL BY DESIGN — Us+ creates data lazily and keeps defaults in
// code, not in Firestore:
//   • users/{code} is created idempotently by registerUser; couples/{coupleId}
//     + partners/* by pairByCodes.
//   • Devotionals generate on demand when today's doc is missing; usScore writes
//     today's doc on demand; playTogetherStats returns defaults when absent.
//   • Chore *templates* live in code (choreLibrary.SUGGESTED_CHORES) — the
//     choreTemplates collection only holds chores a couple has ADDED, so an
//     empty collection is a valid state, not a broken one.
//   • Every couple-scoped content collection (challenges, goals, workloadTasks,
//     plannedDates, devotionals, …) is queried by where("coupleId","==",…) and
//     renders an empty state at count 0.
//
// Therefore we DO NOT pre-create content collections: doing so would manufacture
// orphaned/garbage documents that corrupt those coupleId queries and show
// phantom rows — the opposite of "seed only default data, no duplicates". What
// an empty-database reset actually needs is the STRUCTURAL documents to exist,
// which is exactly what this service ensures — idempotently, recreating only
// what is missing.
//
// MODULARITY: DEFAULT_COUPLE_SEEDS is the extension point. To add real default
// content later (e.g. a starter set of chore templates), push an idempotent,
// create-only-if-missing ensurer there — no call sites change.

export type SeedOutcome = "created" | "exists" | "failed";
export type SeedStep    = { key: string; outcome: SeedOutcome; error?: string };
export type SeedSummary = { created: string[]; existed: string[]; failed: string[] };

// Each ensurer must be idempotent (create-only-if-missing) and never throw for a
// "missing" case. Intentionally EMPTY today — see the module header.
export type CoupleSeedDef = {
  key:    string;
  ensure: (coupleId: string) => Promise<SeedOutcome>;
};
export const DEFAULT_COUPLE_SEEDS: CoupleSeedDef[] = [
  // Example (future): { key: "choreTemplates", ensure: seedDefaultChoreTemplates },
];

// ── User-scoped: users/{code} (+ userCodes index) ─────────────────────────────
// Delegates to the canonical, idempotent registerUser (which awaits auth and
// writes both the user doc and the reverse index) so the seed path and the
// normal boot path can never drift in document shape.
export async function ensureUserSeed(code: string, name: string): Promise<SeedStep> {
  try {
    await registerUser(code, name);
    return { key: "users", outcome: "exists" };
  } catch (e: any) {
    return { key: "users", outcome: "failed", error: e?.code ?? e?.message ?? "failed" };
  }
}

// ── Couple-scoped structural docs: couples/{coupleId} + partners/{code} ───────
// Create-only-if-missing so it NEVER clobbers the authoritative doc pairByCodes
// writes. This is the self-heal for an empty Firebase reset where local pairing
// state survived but the couple document is gone.
export async function ensureCoupleSeed(input: {
  myCode:          string;
  myName:          string;
  myPhotoUrl?:     string | null;
  partnerCode:     string;
  partnerName:     string;
  partnerPhotoUrl?: string | null;
}): Promise<SeedStep[]> {
  const { myCode, myName, myPhotoUrl, partnerCode, partnerName, partnerPhotoUrl } = input;
  const coupleId = makeCoupleId(myCode, partnerCode);
  const steps: SeedStep[] = [];

  // 1. couples/{coupleId} — create only if missing.
  try {
    const cSnap = await getDoc(doc(db, "couples", coupleId));
    if (!cSnap.exists()) {
      const memberCodes = [myCode, partnerCode].sort();
      // Best-effort member uids: mine from the live session, partner's from
      // their user doc's ownerUid if present. Absent uids are simply omitted.
      const myUid = auth.currentUser?.uid ?? null;
      let partnerUid: string | null = null;
      try {
        const pDoc = await getDoc(doc(db, "users", partnerCode));
        if (pDoc.exists()) partnerUid = (pDoc.data() as FirestoreUser).ownerUid ?? null;
      } catch { /* best-effort */ }
      const memberUids = [myUid, partnerUid].filter((u): u is string => !!u);
      const now = new Date().toISOString();
      await setDoc(doc(db, "couples", coupleId), {
        userAId:        memberCodes[0],
        userBId:        memberCodes[1],
        coupleId,
        memberCodes,
        memberUids,
        pairedAt:       now,
        connectedSince: now.split("T")[0],
        status:         "active",
        appMode:        "couple",
      });
      steps.push({ key: "couples", outcome: "created" });
    } else {
      steps.push({ key: "couples", outcome: "exists" });
    }
  } catch (e: any) {
    steps.push({ key: "couples", outcome: "failed", error: e?.code ?? e?.message ?? "failed" });
  }

  // 2. partners/{code} for both members — create only if missing.
  const members: Array<[string, string, string | null]> = [
    [myCode,      myName,      myPhotoUrl ?? null],
    [partnerCode, partnerName, partnerPhotoUrl ?? null],
  ];
  for (const [code, name, photo] of members) {
    try {
      const pSnap = await getDoc(doc(db, "couples", coupleId, "partners", code));
      if (!pSnap.exists()) {
        await writePartnerRecord(coupleId, code, name, photo);
        steps.push({ key: `partners/${code}`, outcome: "created" });
      } else {
        steps.push({ key: `partners/${code}`, outcome: "exists" });
      }
    } catch (e: any) {
      steps.push({ key: `partners/${code}`, outcome: "failed", error: e?.code ?? e?.message ?? "failed" });
    }
  }

  // 3. Modular default content seeds (currently none). Each is idempotent.
  for (const def of DEFAULT_COUPLE_SEEDS) {
    try {
      steps.push({ key: def.key, outcome: await def.ensure(coupleId) });
    } catch (e: any) {
      steps.push({ key: def.key, outcome: "failed", error: e?.code ?? e?.message ?? "failed" });
    }
  }

  return steps;
}

// ── Orchestrator: ensure everything a (possibly empty) DB requires ─────────────
// Idempotent and NON-throwing — a failure of any single step is reported in the
// summary but never rejects, so it can never block app boot.
export async function ensureFirstRunSeed(input: {
  myCode:           string;
  myName:           string;
  myPhotoUrl?:      string | null;
  partnerCode?:     string | null;
  partnerName?:     string | null;
  partnerPhotoUrl?: string | null;
}): Promise<SeedSummary> {
  const steps: SeedStep[] = [];

  // Phase 2 deletion-reset guard: do not recreate any user/couple data after an
  // account deletion. Return an empty summary while the guard is active.
  if (isDeletionResetActive()) {
    return { created: [], existed: [], failed: [] };
  }

  steps.push(await ensureUserSeed(input.myCode, input.myName));

  if (input.partnerCode && input.partnerName) {
    steps.push(...await ensureCoupleSeed({
      myCode:          input.myCode,
      myName:          input.myName,
      myPhotoUrl:      input.myPhotoUrl ?? null,
      partnerCode:     input.partnerCode,
      partnerName:     input.partnerName,
      partnerPhotoUrl: input.partnerPhotoUrl ?? null,
    }));
  }

  const summary: SeedSummary = { created: [], existed: [], failed: [] };
  for (const s of steps) {
    if (s.outcome === "created")      summary.created.push(s.key);
    else if (s.outcome === "exists")  summary.existed.push(s.key);
    else                              summary.failed.push(`${s.key}:${s.error ?? "failed"}`);
  }
  if (__DEV__ && (summary.created.length > 0 || summary.failed.length > 0)) {
    console.log("[Seed] first-run ensure —", summary);
  }
  return summary;
}
