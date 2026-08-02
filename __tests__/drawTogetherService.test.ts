/**
 * Draw Together — Firestore service: turn transitions, ownership, race safety,
 * auto-advance on expiry, full 6-turn completion, and rating.
 */
jest.mock("../lib/firebase", () => ({ db: {} }));
jest.mock("../lib/trackedListeners", () => {
  const store = new Map<string, any>();
  const versions = new Map<string, number>();
  const clone = (v: any) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const snapOf = (path: string) => ({ exists: () => store.has(path), data: () => clone(store.get(path)), id: path });
  return {
    __store: store,
    __reset: () => { store.clear(); versions.clear(); },
    doc: (_db: any, col: string, id: string) => ({ path: `${col}/${id}` }),
    getDoc: async (ref: any) => snapOf(ref.path),
    setDoc: async (ref: any, val: any) => { store.set(ref.path, clone(val)); versions.set(ref.path, (versions.get(ref.path) || 0) + 1); },
    updateDoc: async (ref: any, patch: any) => { store.set(ref.path, { ...(store.get(ref.path) || {}), ...clone(patch) }); versions.set(ref.path, (versions.get(ref.path) || 0) + 1); },
    onSnapshot: () => () => {},
    runTransaction: async (_db: any, fn: (tx: any) => Promise<void>) => {
      for (let attempt = 0; attempt < 8; attempt++) {
        const reads = new Map<string, number>(); const writes: [string, any][] = [];
        const tx = {
          get: async (ref: any) => { reads.set(ref.path, versions.get(ref.path) || 0); return snapOf(ref.path); },
          update: (ref: any, patch: any) => writes.push([ref.path, patch]),
        };
        await fn(tx);
        let conflict = false;
        for (const [p, v] of reads) if ((versions.get(p) || 0) !== v) { conflict = true; break; }
        if (conflict) continue;
        for (const [p, patch] of writes) { store.set(p, { ...(store.get(p) || {}), ...clone(patch) }); versions.set(p, (versions.get(p) || 0) + 1); }
        return;
      }
    },
  };
});

import {
  createDrawTogetherSession, setDrawReady, beginDrawTurn, endDrawTurn, chooseDrawTopic,
  reactToDrawing, toggleDrawFavorite,
} from "../lib/drawTogether/service";
import { DT_TOTAL_TURNS, DT_TURN_SECONDS } from "../lib/drawTogether/model";

const tl = require("../lib/trackedListeners");
const A = "AAAA", B = "BBBB", COUPLE = "AAAA_BBBB";
const dt = (id: string) => tl.__store.get(`gameSessions/${id}`).drawTogether;
const expire = (id: string) => { const d = tl.__store.get(`gameSessions/${id}`); d.drawTogether.turnStartedAt = new Date(Date.now() - (DT_TURN_SECONDS + 5) * 1000).toISOString(); tl.__store.set(`gameSessions/${id}`, d); };

beforeEach(() => tl.__reset());
const newGame = async () => (await createDrawTogetherSession({ myCode: A, partnerCode: B, coupleId: COUPLE }))!;
// Host (A) picks a category (id) + round-1 topic → the ready gate ("intro").
const pickTopic = (id: string) => chooseDrawTopic(id, A, "animals", "Dog");
// Topic chosen + both ready → round-1 turn-1 countdown → clock started.
const toTurn1 = async (id: string) => { await pickTopic(id); await setDrawReady(id, A); await setDrawReady(id, B); await beginDrawTurn(id); };
// Play the whole game out via early-Done on whoever's active.
const playOut = async (id: string) => {
  for (let i = 0; i < DT_TOTAL_TURNS; i++) {
    await endDrawTurn(id, dt(id).activePlayerId, { force: true });
    if (dt(id).status !== "completed") await beginDrawTurn(id);
  }
};

describe("host category + topic gate", () => {
  it("starts in category_select; the host is the creator; no rounds yet", async () => {
    const id = await newGame();
    expect(dt(id).status).toBe("category_select");
    expect(dt(id).hostId).toBe(A);
    expect(dt(id).rounds).toEqual([]);
  });

  it("only the host can choose — and it builds TWO drawings", async () => {
    const id = await newGame();
    expect((await chooseDrawTopic(id, B, "animals", "Dog")).ok).toBe(false); // partner can't
    expect(dt(id).status).toBe("category_select");
    expect((await chooseDrawTopic(id, A, "animals", "Dog")).ok).toBe(true);  // host can
    expect(dt(id).status).toBe("intro");
    expect(dt(id).category).toBe("Animals");            // name derived from the id
    expect(dt(id).rounds).toHaveLength(2);
    expect(dt(id).rounds[0].prompt).toBe("Dog");        // round 1 = host's topic
    expect(dt(id).rounds[1].prompt).toBeTruthy();       // round 2 = a fresh topic
    expect(dt(id).rounds[1].prompt).not.toBe("Dog");
  });

  it("rejects an empty topic, and a re-pick after locking", async () => {
    const id = await newGame();
    expect((await chooseDrawTopic(id, A, "animals", "")).ok).toBe(false);
    await chooseDrawTopic(id, A, "animals", "Dog");
    expect((await chooseDrawTopic(id, A, "food", "Pizza")).ok).toBe(false); // already past category_select
    expect(dt(id).rounds[0].prompt).toBe("Dog");
  });

  it("cannot ready up before a topic is chosen", async () => {
    const id = await newGame();
    expect((await setDrawReady(id, A)).ok).toBe(false); // still category_select
  });
});

describe("ready gate", () => {
  it("only begins once BOTH players are ready → round 1, P1 starts", async () => {
    const id = await newGame();
    await pickTopic(id);
    expect((await setDrawReady(id, A)).ok).toBe(true);
    expect(dt(id).status).toBe("intro");             // still waiting for B
    expect((await setDrawReady(id, A)).ok).toBe(false); // can't ready twice
    expect((await setDrawReady(id, B)).ok).toBe(true);
    expect(dt(id).status).toBe("drawing");
    expect(dt(id).currentRound).toBe(1);
    expect(dt(id).turnInRound).toBe(1);
    expect(dt(id).turnStartedAt).toBeNull();          // countdown
    expect((await beginDrawTurn(id)).ok).toBe(true);
    expect(dt(id).activePlayerId).toBe(A);            // P1 starts
    expect(typeof dt(id).turnStartedAt).toBe("string");
  });
});

describe("turn ownership + timers", () => {
  it("only the active player ends early; auto-end needs the clock to run out", async () => {
    const id = await newGame();
    await toTurn1(id);
    expect((await endDrawTurn(id, A)).ok).toBe(false);          // auto, not expired → rejected
    expect((await endDrawTurn(id, B, { force: true })).ok).toBe(false); // B isn't active → rejected
    expect((await endDrawTurn(id, A, { force: true })).ok).toBe(true);  // A ends early → hand to finisher
    expect(dt(id).currentRound).toBe(1);
    expect(dt(id).turnInRound).toBe(2);
    expect(dt(id).activePlayerId).toBe(B);
    expect(dt(id).turnStartedAt).toBeNull();                    // handoff
  });

  it("auto-advances once expired — from EITHER device (never stuck)", async () => {
    const id = await newGame();
    await toTurn1(id);
    expire(id);
    expect((await endDrawTurn(id, B)).ok).toBe(true);
    expect(dt(id).turnInRound).toBe(2);
  });
});

describe("full game: two drawings, P1→P2→P2→P1, then complete", () => {
  it("plays 4 turns in order and completes", async () => {
    const id = await newGame();
    await toTurn1(id);
    const drawers: string[] = [];
    for (let i = 0; i < DT_TOTAL_TURNS; i++) {
      drawers.push(dt(id).activePlayerId);
      await endDrawTurn(id, dt(id).activePlayerId, { force: true });
      if (dt(id).status !== "completed") await beginDrawTurn(id);
    }
    expect(drawers).toEqual([A, B, B, A]);
    expect(dt(id).status).toBe("completed");
    expect(tl.__store.get(`gameSessions/${id}`).status).toBe("completed"); // out of Continue Playing
  });

  it("react + save favorites work only on the completed reveal", async () => {
    const id = await newGame();
    await toTurn1(id);
    expect((await reactToDrawing(id, A, 1, "love")).ok).toBe(false); // not completed yet
    await playOut(id);
    expect(dt(id).status).toBe("completed");
    expect((await reactToDrawing(id, A, 1, "love")).ok).toBe(true);
    expect(dt(id).reactions["1"][A]).toBe("love");
    expect((await toggleDrawFavorite(id, 2)).ok).toBe(true);
    expect(dt(id).favorites).toContain("2");
    expect((await toggleDrawFavorite(id, 2)).ok).toBe(true);
    expect(dt(id).favorites).not.toContain("2");
  });
});
