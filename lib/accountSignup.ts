import { auth } from "./firebase";
import { registerUser } from "./accountService";
import { getInstallationId, adoptInstallationId } from "./installationId";

// ─────────────────────────────────────────────────────────────────────────────
// Signup support — the two things that happen after "Create Account" is tapped,
// kept apart so a failure in the second can never be reported as a failure of
// the first.
//
//   STAGE_AUTH     createUserWithEmailAndPassword — creates the Firebase Auth
//                  user. This is the only irreversible step: once it succeeds
//                  the email is taken, so it must never be retried blindly.
//   STAGE_PROFILE  the Firestore records that make the new uid usable —
//                  users/{accountId} and the userCodes/{uid} reverse index.
//                  Idempotent, so retrying costs nothing.
//
// Why the profile step exists at all: signup CHANGES the uid. Before it the
// device is on an anonymous session; after it, a brand-new one. Every
// owner-scoped rule resolves ownership through userCodes/{request.auth.uid},
// and the new uid has no entry — so without this step the account is created
// but the session cannot write its own data. registerUser() writes both
// documents and is safe to call repeatedly.
// ─────────────────────────────────────────────────────────────────────────────

export type SignupStage = "auth" | "profile" | "navigate";

/** Everything worth knowing about a failure, flattened for a single log line. */
export type SignupDiagnostics = {
  stage:   SignupStage;
  code:    string;
  message: string;
  name:    string;
};

export function signupDiagnostics(stage: SignupStage, err: any): SignupDiagnostics {
  return {
    stage,
    code:    err?.code    ?? "unknown",
    message: err?.message ?? String(err ?? "unknown error"),
    name:    err?.name    ?? "Error",
  };
}

/**
 * TEMPORARY — diagnostic logging for the TestFlight signup failure.
 *
 * Deliberately NOT gated on __DEV__: the failure only reproduces in a release
 * build, where a __DEV__-gated log prints nothing. Logs the complete error
 * object alongside the stage that produced it, so a device log names both what
 * broke and where. Remove once the flow is confirmed in TestFlight.
 */
export function logSignupFailure(stage: SignupStage, err: any): SignupDiagnostics {
  const d = signupDiagnostics(stage, err);
  console.error(
    `[Signup] FAILED at stage "${d.stage}" — code: ${d.code} | name: ${d.name} | message: ${d.message}`,
  );
  console.error("[Signup] complete error object:", err);
  try {
    console.error("[Signup] serialized:", JSON.stringify(err, Object.getOwnPropertyNames(err ?? {})));
  } catch {
    // A circular/exotic error still logged fine above — never let logging throw.
  }
  return d;
}

/**
 * The account this device has ALREADY created for this email, if any.
 *
 * This is what makes a half-finished signup recoverable. If Auth succeeded and
 * only the profile write failed, the session is still signed in as that new
 * user — so a second tap must resume at the profile step rather than call
 * createUserWithEmailAndPassword again (which could only ever return
 * auth/email-already-in-use, turning a repairable state into a dead end).
 *
 * Matching on email is what keeps this honest: an unrelated real session (a
 * different signed-in account) is not treated as this signup's result.
 */
export function existingAccountFor(email: string) {
  const current = auth.currentUser;
  if (!current || current.isAnonymous) return null;
  const a = (current.email ?? "").trim().toLowerCase();
  return a && a === email.trim().toLowerCase() ? current : null;
}

/**
 * Create (or repair) the Firestore records the newly authenticated uid needs.
 *
 * Idempotent by construction — registerUser creates what is missing and backfills
 * what is stale — so this is safe to call on a retry, on a later launch, or on an
 * account that is already complete.
 *
 * The accountId is NOT derived from the uid: progress is keyed by the local
 * installation id, and signing up must not rekey it, or the guest's existing
 * history would be orphaned. An id passed by the caller (the live one from
 * UserContext) wins and is adopted; otherwise the stored local id is used.
 *
 * accountProfiles/{uid} is intentionally not written here — UserContext's
 * post-sign-in resolve/mirror owns that document, and writing a partial snapshot
 * from this screen could overwrite a completed profile with an empty one.
 */
export async function ensureAccountProfile(input: {
  accountId?: string | null;
  name?:      string | null;
}): Promise<{ uid: string; accountId: string }> {
  const current = auth.currentUser;
  if (!current || current.isAnonymous) {
    throw new Error("ensureAccountProfile: no authenticated (non-anonymous) user");
  }

  let accountId = input.accountId ?? null;
  if (accountId) await adoptInstallationId(accountId);
  else accountId = await getInstallationId();

  await registerUser(accountId, (input.name ?? "").trim());
  return { uid: current.uid, accountId };
}
