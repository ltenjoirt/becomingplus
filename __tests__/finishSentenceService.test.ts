/**
 * Finish the Sentence — Firestore service (Phase 3) integration tests.
 * Runs the real service against an in-memory Firestore fake that models
 * optimistic concurrency (per-doc version + transaction retry), so we can verify
 * the full two-player turn flow, rule guards, RACE safety (two devices acting at
 * once), restart, delete, subscribe, and lazy init — without a device.
 */

jest.mock("../lib/firebase", () => ({ db: {} }));

jest.mock("../lib/trackedListeners", () => {
  const store = new Map<string, any>();
  const versions = new Map<string, number>();
  const listeners = new Map<string, Set<(snap: any) => void>>();
  const clone = (v: any) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const snapOf = (path: string) => ({
    exists: () => store.has(path),
    data: () => clone(store.get(path)),
    id: path,
  });
  const emit = (path: string) => listeners.get(path)?.forEach(cb => cb(snapOf(path)));
  return {
    __reset: () => { store.clear(); versions.clear(); listeners.clear(); },
    __store: store,
    doc: (_db: any, col: string, id: string) => ({ path: `${col}/${id}` }),
    getDoc: async (ref: any) => snapOf(ref.path),
    setDoc: async (ref: any, val: any) => {
      store.set(ref.path, clone(val)); versions.set(ref.path, (versions.get(ref.path) || 0) + 1); emit(ref.path);
    },
    updateDoc: async (ref: any, patch: any) => {
      store.set(ref.path, { ...(store.get(ref.path) || {}), ...clone(patch) });
      versions.set(ref.path, (versions.get(ref.path) || 0) + 1); emit(ref.path);
    },
    onSnapshot: (ref: any, next: (snap: any) => void) => {
      const path = ref.path;
      if (!listeners.has(path)) listeners.set(path, new Set());
      listeners.get(path)!.add(next);
      next(snapOf(path));
      return () => listeners.get(path)?.delete(next);
    },
    runTransaction: async (_db: any, fn: (tx: any) => Promise<void>) => {
      for (let attempt = 0; attempt < 8; attempt++) {
        const reads = new Map<string, number>();
        const writes: [string, any, boolean?][] = [];
        const tx = {
          get: async (ref: any) => { reads.set(ref.path, versions.get(ref.path) || 0); return snapOf(ref.path); },
          update: (ref: any, patch: any) => writes.push([ref.path, patch, false]),
          set: (ref: any, val: any) => writes.push([ref.path, val, true]),
        };
        await fn(tx);
        let conflict = false;
        for (const [p, v] of reads) if ((versions.get(p) || 0) !== v) { conflict = true; break; }
        if (conflict) continue;
        for (const [p, patch, isSet] of writes) {
          store.set(p, isSet ? clone(patch) : { ...(store.get(p) || {}), ...clone(patch) });
          versions.set(p, (versions.get(p) || 0) + 1);
        }
        writes.forEach(([p]) => emit(p));
        return;
      }
      throw new Error("tx-conflict");
    },
  };
});

import {
  createFinishSentenceSession, drawFinishSentenceCard, chooseFinishSentencePrompt,
  submitFinishSentenceResponse, advanceFinishSentenceTurn, reactToFinishSentenceRound,
  restartFinishSentenceSession, deleteFinishSentenceSession,
  subscribeToFinishSentenceSession, ensureFinishSentenceInitialized, restoreFinishSentenceSession,
} from "../lib/finishSentence/service";
import { getCurrentRound, isGameOver, deriveView } from "../lib/finishSentence/model";

const tl = require("../lib/trackedListeners");
const A = "AAAA", B = "BBBB", COUPLE = "AAAA_BBBB";

function readState(sessionId: string) {
  return tl.__store.get(`gameSessions/${sessionId}`).finishSentence;
}

beforeEach(() => tl.__reset());

async function newGame(): Promise<string> {
  const id = await createFinishSentenceSession({ myCode: A, partnerCode: B, coupleId: COUPLE });
  return id!;
}

// Play one full round; returns the chosen prompt id + response.
async function playRound(id: string, selector: string, responder: string, answer: string) {
  await drawFinishSentenceCard(id, selector);
  const opt = getCurrentRound(readState(id))!.promptOptions[0];
  await chooseFinishSentencePrompt(id, selector, opt.id);
  await submitFinishSentenceResponse(id, responder, answer);
  return opt.id;
}

describe("create + full happy-path round", () => {
  it("creates a turn-based session with A drawing first", async () => {
    const id = await newGame();
    const st = readState(id);
    expect(st.activePlayerId).toBe(A);
    expect(getCurrentRound(st)!.selectorUserId).toBe(A);
    expect(getCurrentRound(st)!.responderUserId).toBe(B);
    expect(getCurrentRound(st)!.status).toBe("waiting_to_draw");
  });

  it("draw → choose → submit → advance swaps roles", async () => {
    const id = await newGame();
    const chosenId = await playRound(id, A, B, "everything you do.");
    let st = readState(id);
    let r = getCurrentRound(st)!;
    expect(r.status).toBe("round_reveal");
    expect(r.selectedPromptId).toBe(chosenId);
    expect(r.response).toBe("everything you do.");
    expect(st.usedPromptIds).toContain(chosenId);

    const adv = await advanceFinishSentenceTurn(id, B); // responder advances
    expect(adv.ok).toBe(true);
    st = readState(id);
    expect(st.activePlayerId).toBe(B);
    r = getCurrentRound(st)!;
    expect(r.roundNumber).toBe(2);
    expect(r.selectorUserId).toBe(B);
    expect(r.responderUserId).toBe(A);
    expect(r.status).toBe("waiting_to_draw");
  });

  it("never reuses a prompt across many rounds", async () => {
    const id = await newGame();
    const chosen: string[] = [];
    let selector = A, responder = B;
    for (let i = 0; i < 6; i++) {
      chosen.push(await playRound(id, selector, responder, `answer ${i}`));
      await advanceFinishSentenceTurn(id, responder);
      [selector, responder] = [responder, selector];
    }
    expect(new Set(chosen).size).toBe(chosen.length);
  });
});

describe("fixed game length (6 rounds)", () => {
  it("auto-completes after 6 rounds and blocks further play", async () => {
    const id = await newGame();
    let selector = A, responder = B;
    for (let r = 1; r <= 6; r++) {
      await playRound(id, selector, responder, `answer ${r}`);
      const adv = await advanceFinishSentenceTurn(id, responder);
      expect(adv.ok).toBe(true);
      [selector, responder] = [responder, selector];
    }
    const doc = tl.__store.get(`gameSessions/${id}`);
    expect(doc.status).toBe("completed");                 // dropped from Continue Playing
    expect(isGameOver(doc.finishSentence)).toBe(true);
    expect(deriveView(doc.finishSentence, A).state).toBe("completed");
    expect(deriveView(doc.finishSentence, B).state).toBe("completed");
    // No 7th round can begin.
    expect((await drawFinishSentenceCard(id, selector)).ok).toBe(false);
    // Exactly 6 rounds recorded.
    expect(doc.finishSentence.rounds.length).toBe(6);
    expect(doc.finishSentence.currentRoundNumber).toBe(6);
  });
});

describe("rule guards", () => {
  it("only the selector can draw / choose; only the responder can answer / advance", async () => {
    const id = await newGame();
    expect((await drawFinishSentenceCard(id, B)).ok).toBe(false);   // B is not selector
    expect((await drawFinishSentenceCard(id, A)).ok).toBe(true);
    const opt = getCurrentRound(readState(id))!.promptOptions[0];
    expect((await chooseFinishSentencePrompt(id, B, opt.id)).ok).toBe(false); // B can't choose
    expect((await submitFinishSentenceResponse(id, B, "hi")).ok).toBe(false); // not chosen yet
    expect((await chooseFinishSentencePrompt(id, A, opt.id)).ok).toBe(true);
    expect((await submitFinishSentenceResponse(id, A, "no")).ok).toBe(false); // A is not responder
    expect((await submitFinishSentenceResponse(id, B, "")).ok).toBe(false);   // empty rejected
    expect((await submitFinishSentenceResponse(id, B, "yes")).ok).toBe(true);
    expect((await advanceFinishSentenceTurn(id, A)).ok).toBe(false);          // only responder advances
    expect((await advanceFinishSentenceTurn(id, B)).ok).toBe(true);
  });

  it("a locked prompt cannot be changed", async () => {
    const id = await newGame();
    await drawFinishSentenceCard(id, A);
    const [o1, o2] = getCurrentRound(readState(id))!.promptOptions;
    await chooseFinishSentencePrompt(id, A, o1.id);
    const second = await chooseFinishSentencePrompt(id, A, o2.id); // already locked
    expect(second.ok).toBe(false);
    expect(getCurrentRound(readState(id))!.selectedPromptId).toBe(o1.id);
  });
});

describe("race safety", () => {
  it("two simultaneous draws → exactly one succeeds", async () => {
    const id = await newGame();
    const [r1, r2] = await Promise.all([
      drawFinishSentenceCard(id, A),
      drawFinishSentenceCard(id, A),
    ]);
    expect([r1.ok, r2.ok].filter(Boolean)).toHaveLength(1);
    expect(getCurrentRound(readState(id))!.status).toBe("choosing_prompt");
  });

  it("two simultaneous advances → exactly one succeeds, one round created", async () => {
    const id = await newGame();
    await playRound(id, A, B, "hi");
    const [r1, r2] = await Promise.all([
      advanceFinishSentenceTurn(id, B),
      advanceFinishSentenceTurn(id, B),
    ]);
    expect([r1.ok, r2.ok].filter(Boolean)).toHaveLength(1);
    expect(readState(id).currentRoundNumber).toBe(2);
  });
});

describe("reactions + subscribe", () => {
  it("either partner can react on the reveal and clear it", async () => {
    const id = await newGame();
    await playRound(id, A, B, "hi");
    expect((await reactToFinishSentenceRound(id, A, "love")).ok).toBe(true);
    expect(getCurrentRound(readState(id))!.reactions[A]).toBe("love");
    await reactToFinishSentenceRound(id, A, null);
    expect(getCurrentRound(readState(id))!.reactions[A]).toBeUndefined();
  });

  it("subscribe emits the latest state on every change", async () => {
    const id = await newGame();
    const seen: string[] = [];
    const unsub = subscribeToFinishSentenceSession(id, s => {
      const r = s?.finishSentence ? getCurrentRound(s.finishSentence) : null;
      if (r) seen.push(r.status);
    });
    await drawFinishSentenceCard(id, A);
    unsub();
    expect(seen[0]).toBe("waiting_to_draw");
    expect(seen[seen.length - 1]).toBe("choosing_prompt");
  });
});

describe("restart + delete prevent the old session from acting", () => {
  it("restart abandons the old session, links replacedBy, and creates one fresh", async () => {
    const oldId = await newGame();
    await playRound(oldId, A, B, "hi");
    const newId = await restartFinishSentenceSession(oldId, { myCode: A, partnerCode: B, coupleId: COUPLE });
    expect(newId).toBeTruthy();
    expect(newId).not.toBe(oldId);
    const oldDoc = tl.__store.get(`gameSessions/${oldId}`);
    expect(oldDoc.status).toBe("completed");
    expect(oldDoc.abandoned).toBe(true);
    expect(oldDoc.replacedBy).toBe(newId);
    // The old session can no longer be acted on.
    expect((await drawFinishSentenceCard(oldId, A)).ok).toBe(false);
    // The new one is a clean round 1.
    expect(readState(newId!).currentRoundNumber).toBe(1);
    expect((await drawFinishSentenceCard(newId!, A)).ok).toBe(true);
  });

  it("delete soft-terminates and blocks further actions, no replacement", async () => {
    const id = await newGame();
    expect(await deleteFinishSentenceSession(id)).toBe(true);
    const d = tl.__store.get(`gameSessions/${id}`);
    expect(d.status).toBe("completed");
    expect(d.abandoned).toBe(true);
    expect(d.replacedBy).toBeNull();
    expect((await drawFinishSentenceCard(id, A)).ok).toBe(false);
  });
});

describe("lazy init / restore for legacy sessions", () => {
  it("initializes finishSentence on a session that lacks it", async () => {
    // Simulate a legacy reveal-model doc (no finishSentence).
    tl.__store.set(`gameSessions/legacy1`, {
      id: "legacy1", gameType: "finish_sentence", title: "Finish the Sentence",
      coupleId: COUPLE, createdBy: A, participantIds: [A, B],
      completedBy: [], status: "in_progress", createdAt: "t", questionIds: [], totalRounds: 0,
    });
    await ensureFinishSentenceInitialized("legacy1");
    const restored = await restoreFinishSentenceSession("legacy1");
    expect(restored?.finishSentence).toBeTruthy();
    expect(restored!.finishSentence!.activePlayerId).toBe(A);
    expect(getCurrentRound(restored!.finishSentence!)!.status).toBe("waiting_to_draw");
  });
});
