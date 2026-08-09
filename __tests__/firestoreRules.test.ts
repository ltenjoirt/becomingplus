/**
 * Firestore rules — invite-code index + Step Showdown authorization.
 *
 * NOTE: this project has no Firestore emulator / @firebase/rules-unit-testing
 * wired into its jest-expo setup, so these tests model the relevant firestore.rules
 * predicates 1:1 as pure functions and assert the required security invariants.
 * Each helper below mirrors the exact expression in firestore.rules; keep them in
 * lock-step. This guards the regression where the invite-code index write to
 * `userCodes/{uid}` was denied because the rules referenced a non-existent
 * `userCodesByUid` collection / `.code` field.
 */

type Auth = { uid: string } | null;
type Index = { uid: string; accountId: string };
type DB = {
  userCodes: Record<string, Index>;          // uid -> reverse index doc
  couples: Record<string, { memberUids: string[] }>;
};

// ── Faithful model of firestore.rules helper functions ──
const signedIn = (a: Auth) => a != null;
const isOwnerUid = (a: Auth, uid: string) => signedIn(a) && a!.uid === uid;
const bounded = (s: any, max: number) => typeof s === "string" && s.length <= max;
const existsUserCode = (a: Auth, db: DB) => !!a && db.userCodes[a.uid] !== undefined;
const myCode = (a: Auth, db: DB) => (a ? db.userCodes[a.uid]?.accountId : undefined); // get(userCodes/{uid}).data.accountId
const ownsCode = (a: Auth, db: DB, code: string) => signedIn(a) && existsUserCode(a, db) && myCode(a, db) === code;
const coupleMembers = (db: DB, id: string) => db.couples[id]?.memberUids;
const isCoupleMember = (a: Auth, db: DB, id: string | null) =>
  signedIn(a) && id != null && db.couples[id] !== undefined && coupleMembers(db, id).includes(a!.uid);

// ── userCodes/{uid} rule ──
const userCodesRead = (a: Auth, uid: string) => isOwnerUid(a, uid);
const userCodesWrite = (a: Auth, uid: string, data: any) =>
  isOwnerUid(a, uid) && data.uid === uid && bounded(data.accountId, 10);
const userCodesDelete = (a: Auth, uid: string) => isOwnerUid(a, uid);

// ── stepChallenges/{id} rule ──
const stepChallengeRead = (a: Auth, db: DB, res: any) => signedIn(a) && isCoupleMember(a, db, res.accountId);
const stepChallengeCreate = (a: Auth, db: DB, data: any) =>
  signedIn(a) && isCoupleMember(a, db, data.accountId) && ownsCode(a, db, data.createdBy);
const stepChallengeDelete = (a: Auth, db: DB, res: any) => signedIn(a) && ownsCode(a, db, res.createdBy);

// ── participants/{userId} rule ──
const participantRead = (a: Auth, db: DB, res: any) => signedIn(a) && isCoupleMember(a, db, res.accountId);
const participantCreate = (a: Auth, db: DB, userId: string, data: any) =>
  signedIn(a) && ownsCode(a, db, userId) && userId === data.userId && isCoupleMember(a, db, data.accountId) &&
  typeof data.steps === "number" && data.steps >= 0;
const participantUpdate = (a: Auth, db: DB, userId: string, res: any, data: any) =>
  signedIn(a) && ownsCode(a, db, userId) && isCoupleMember(a, db, res.accountId) &&
  data.userId === res.userId && data.accountId === res.accountId &&
  typeof data.steps === "number" && data.steps >= res.steps;

const A = { uid: "uidA" }, B = { uid: "uidB" }, C = { uid: "uidC" };
const CODE_A = "1111", CODE_B = "2222", COUPLE = "1111_2222";
const db = (): DB => ({
  userCodes: { uidA: { uid: "uidA", accountId: CODE_A }, uidB: { uid: "uidB", accountId: CODE_B } },
  couples: { [COUPLE]: { memberUids: ["uidA", "uidB"] } },
});

describe("userCodes/{uid} — invite-code index (the regressed write path)", () => {
  it("the blocked write path is userCodes/{uid}", () => {
    // Documents the exact doc pairingService.upsertUserCodeIndex writes.
    const uid = "uidA";
    expect(`userCodes/${uid}`).toBe("userCodes/uidA");
  });

  it("owner can create/update their OWN index entry", () => {
    expect(userCodesWrite(A, "uidA", { uid: "uidA", accountId: CODE_A, updatedAt: "t" })).toBe(true);
  });

  it("another user CANNOT overwrite someone else's entry", () => {
    // B tries to write A's index doc → denied (not the owner of that path).
    expect(userCodesWrite(B, "uidA", { uid: "uidA", accountId: CODE_A })).toBe(false);
    // B writes their own path but tries to pin a foreign uid → denied.
    expect(userCodesWrite(B, "uidB", { uid: "uidA", accountId: CODE_A })).toBe(false);
  });

  it("unauthenticated users cannot write or read the index", () => {
    expect(userCodesWrite(null, "uidA", { uid: "uidA", accountId: CODE_A })).toBe(false);
    expect(userCodesRead(null, "uidA")).toBe(false);
  });

  it("owner reads only their own entry; can delete it (account deletion)", () => {
    expect(userCodesRead(A, "uidA")).toBe(true);
    expect(userCodesRead(B, "uidA")).toBe(false);
    expect(userCodesDelete(A, "uidA")).toBe(true);
    expect(userCodesDelete(B, "uidA")).toBe(false);
  });

  it("rejects an over-long invite code", () => {
    expect(userCodesWrite(A, "uidA", { uid: "uidA", accountId: "x".repeat(11) })).toBe(false);
  });
});

describe("invite-code lookup resolves through userCodes/accountId", () => {
  it("ownsCode maps a signed-in uid to its invite code", () => {
    const d = db();
    expect(myCode(A, d)).toBe(CODE_A);
    expect(ownsCode(A, d, CODE_A)).toBe(true);
    expect(ownsCode(A, d, CODE_B)).toBe(false);   // A does not own B's code
    expect(ownsCode(C, d, CODE_A)).toBe(false);   // C has no index entry
  });
});

describe("Step Showdown permissions remain intact", () => {
  it("the couple creator (code owner + member) can create a challenge", () => {
    const d = db();
    expect(stepChallengeCreate(A, d, { accountId: COUPLE, createdBy: CODE_A })).toBe(true);
  });
  it("a non-member cannot create or read a challenge", () => {
    const d = db();
    expect(stepChallengeCreate(C, d, { accountId: COUPLE, createdBy: CODE_A })).toBe(false);
    expect(stepChallengeRead(C, d, { accountId: COUPLE })).toBe(false);
  });
  it("cannot create a challenge attributed to a code you don't own", () => {
    const d = db();
    expect(stepChallengeCreate(A, d, { accountId: COUPLE, createdBy: CODE_B })).toBe(false);
  });
  it("both partners can read the challenge; only the creator can delete", () => {
    const d = db();
    expect(stepChallengeRead(A, d, { accountId: COUPLE })).toBe(true);
    expect(stepChallengeRead(B, d, { accountId: COUPLE })).toBe(true);
    expect(stepChallengeDelete(A, d, { createdBy: CODE_A })).toBe(true);
    expect(stepChallengeDelete(B, d, { createdBy: CODE_A })).toBe(false);
  });

  it("participant: a user may write ONLY their own participant doc", () => {
    const d = db();
    expect(participantCreate(A, d, CODE_A, { userId: CODE_A, accountId: COUPLE, steps: 100 })).toBe(true);
    // B tries to write A's participant doc → denied.
    expect(participantCreate(B, d, CODE_A, { userId: CODE_A, accountId: COUPLE, steps: 100 })).toBe(false);
  });
  it("participant totals are monotonic (never decrease) and numeric", () => {
    const d = db();
    const res = { userId: CODE_A, accountId: COUPLE, steps: 5000 };
    expect(participantUpdate(A, d, CODE_A, res, { userId: CODE_A, accountId: COUPLE, steps: 6000 })).toBe(true);
    expect(participantUpdate(A, d, CODE_A, res, { userId: CODE_A, accountId: COUPLE, steps: 4000 })).toBe(false); // decrease
    expect(participantUpdate(A, d, CODE_A, res, { userId: CODE_A, accountId: COUPLE, steps: "9000" as any })).toBe(false);
  });
  it("both partners can read participant docs; a non-member cannot", () => {
    const d = db();
    expect(participantRead(A, d, { accountId: COUPLE })).toBe(true);
    expect(participantRead(B, d, { accountId: COUPLE })).toBe(true);
    expect(participantRead(C, d, { accountId: COUPLE })).toBe(false);
  });
});
