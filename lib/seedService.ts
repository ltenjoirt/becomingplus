import { registerUser, updateUserPhotoUrl } from "./accountService";
import { isDeletionResetActive } from "./deletionState";

// ── First-run database seeding / self-heal ─────────────────────────────────────
//
// WHY THIS IS SMALL BY DESIGN — Before+ creates data lazily and keeps defaults in
// code, not in Firestore:
//   • users/{accountId} is created idempotently by registerUser.
//   • Devotionals generate on demand when today's doc is missing; usScore writes
//     today's doc on demand; stats return defaults when absent.
//   • Chore *templates* live in code (choreLibrary.SUGGESTED_CHORES) — the
//     choreTemplates collection only holds ones the user has ADDED, so an empty
//     collection is a valid state, not a broken one.
//   • Every user-scoped content collection (challenges, goals, workloadTasks,
//     devotionals, …) is queried by owner and renders an empty state at count 0.
//
// Therefore we DO NOT pre-create content collections: doing so would manufacture
// orphaned/garbage documents that corrupt those owner queries and show phantom
// rows — the opposite of "seed only default data, no duplicates". What an
// empty-database reset actually needs is the STRUCTURAL document to exist, which
// is exactly what this service ensures — idempotently, recreating only what is
// missing.
//
// MODULARITY: DEFAULT_USER_SEEDS is the extension point. To add real default
// content later (e.g. a starter set of chore templates), push an idempotent,
// create-only-if-missing ensurer there — no call sites change.

export type SeedOutcome = "created" | "exists" | "failed";
export type SeedStep    = { key: string; outcome: SeedOutcome; error?: string };
export type SeedSummary = { created: string[]; existed: string[]; failed: string[] };

// Each ensurer must be idempotent (create-only-if-missing) and never throw for a
// "missing" case. Intentionally EMPTY today — see the module header.
export type UserSeedDef = {
  key:    string;
  ensure: (accountId: string) => Promise<SeedOutcome>;
};
export const DEFAULT_USER_SEEDS: UserSeedDef[] = [
  // Example (future): { key: "choreTemplates", ensure: seedDefaultChoreTemplates },
];

// ── User-scoped: users/{accountId} (+ userCodes index) ────────────────────────
// Delegates to the canonical, idempotent registerUser (which awaits auth and
// writes both the user doc and the reverse index) so the seed path and the
// normal boot path can never drift in document shape.
export async function ensureUserSeed(accountId: string, name: string): Promise<SeedStep> {
  try {
    await registerUser(accountId, name);
    return { key: "users", outcome: "exists" };
  } catch (e: any) {
    return { key: "users", outcome: "failed", error: e?.code ?? e?.message ?? "failed" };
  }
}

// ── Orchestrator: ensure everything a (possibly empty) DB requires ─────────────
// Idempotent and NON-throwing — a failure of any single step is reported in the
// summary but never rejects, so it can never block app boot.
export async function ensureFirstRunSeed(input: {
  accountId: string;
  name:      string;
  photoUrl?: string | null;
}): Promise<SeedSummary> {
  const steps: SeedStep[] = [];

  // Deletion-reset guard: do not recreate any user data after an account
  // deletion. Return an empty summary while the guard is active.
  if (isDeletionResetActive()) {
    return { created: [], existed: [], failed: [] };
  }

  steps.push(await ensureUserSeed(input.accountId, input.name));

  // Re-assert the locally known photo URL if the user doc lost it (empty-DB
  // reset with local state intact). Best-effort and never blocks boot.
  if (input.photoUrl && !input.photoUrl.startsWith("data:")) {
    await updateUserPhotoUrl(input.accountId, input.photoUrl).catch(() => {});
  }

  for (const def of DEFAULT_USER_SEEDS) {
    try {
      steps.push({ key: def.key, outcome: await def.ensure(input.accountId) });
    } catch (e: any) {
      steps.push({ key: def.key, outcome: "failed", error: e?.code ?? e?.message ?? "failed" });
    }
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
