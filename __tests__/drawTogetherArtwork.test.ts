/**
 * Draw Together — completed-artwork persistence: the durable gallery doc, the
 * shared Play History entry (deterministic id → no duplicates), and once-only
 * stats recording via the transactional completion claim.
 */
jest.mock("../lib/firebase", () => ({ db: {} }));

jest.mock("../lib/playTogetherStatsService", () => ({ recordPlayTogetherCompletion: jest.fn(async () => {}) }));

jest.mock("../lib/trackedListeners", () => {
  const store = new Map<string, any>();
  const versions = new Map<string, number>();
  const clone = (v: any) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const snapOf = (path: string) => ({ exists: () => store.has(path), data: () => clone(store.get(path)), id: path });
  const join = (parts: any[]) => parts.join("/");
  return {
    __store: store,
    __reset: () => { store.clear(); versions.clear(); },
    doc: (_db: any, ...parts: string[]) => ({ path: join(parts) }),
    collection: (_db: any, ...parts: string[]) => ({ path: join(parts) }),
    getDoc: async (ref: any) => snapOf(ref.path),
    setDoc: async (ref: any, val: any) => { store.set(ref.path, clone(val)); versions.set(ref.path, (versions.get(ref.path) || 0) + 1); },
    updateDoc: async (ref: any, patch: any) => { store.set(ref.path, { ...(store.get(ref.path) || {}), ...clone(patch) }); versions.set(ref.path, (versions.get(ref.path) || 0) + 1); },
    onSnapshot: () => () => {},
    query: (...a: any[]) => a, orderBy: () => ({}), limit: () => ({}),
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
        for (const [p, patch] of writes) {
          const cur = store.get(p) || {};
          const next = { ...cur };
          for (const [k, val] of Object.entries(patch)) {
            if (k.includes(".")) { // dotted path (e.g. "drawTogether.completionRecorded")
              const segs = k.split("."); let o = next;
              for (let i = 0; i < segs.length - 1; i++) { o[segs[i]] = { ...(o[segs[i]] || {}) }; o = o[segs[i]]; }
              o[segs[segs.length - 1]] = clone(val);
            } else next[k] = clone(val);
          }
          store.set(p, next); versions.set(p, (versions.get(p) || 0) + 1);
        }
        return;
      }
    },
  };
});

import { buildDrawingArtwork, saveDrawingToGallery, finalizeDrawTogether } from "../lib/drawTogether/service";
const tl = require("../lib/trackedListeners");
const mockRecordStats = require("../lib/playTogetherStatsService").recordPlayTogetherCompletion as jest.Mock;

const A = "AAAA", B = "BBBB", COUPLE = "AAAA_BBBB", SID = "gs_draw_1";

const strokesA = [{ id: "s1", color: "#1E1E1E", size: 10, points: [{ x: 0.1, y: 0.1 }], by: A }];
const strokesB = [{ id: "s2", color: "#EC4899", size: 6, points: [{ x: 0.5, y: 0.5 }], by: B }];

const completedSession = (over: any = {}) => ({
  id: SID, gameType: "draw_together", title: "Draw Together", coupleId: COUPLE,
  createdBy: A, participantIds: [A, B], status: "completed", createdAt: "2026-01-01T00:00:00.000Z",
  completedAt: "2026-01-01T00:05:00.000Z",
  drawTogether: {
    category: "Fantasy", modifier: null, status: "completed",
    totalRounds: 2, currentRound: 2, turnInRound: 2, activePlayerId: A, playerIds: [A, B], readyBy: [A, B],
    turnStartedAt: null, liveStroke: null, startedAt: "2026-01-01T00:00:00.000Z", reactions: {}, favorites: [],
    rounds: [{ prompt: "A dragon", strokes: strokesA }, { prompt: "A castle", strokes: strokesB }],
  },
  ...over,
});

beforeEach(() => { tl.__reset(); mockRecordStats.mockClear(); });

describe("buildDrawingArtwork (one doc per drawing)", () => {
  it("captures each drawing's prompt, strokes, and authorship", () => {
    const a = buildDrawingArtwork(completedSession() as any, 0, "2026-01-01T00:06:00.000Z")!;
    expect(a.id).toBe(`${SID}_r1`);
    expect(a.roundNumber).toBe(1);
    expect(a.prompt).toBe("A dragon");
    expect(a.category).toBe("Fantasy");
    expect(a.strokes).toHaveLength(1);
    expect(a.strokes[0].by).toBe(A);

    const b = buildDrawingArtwork(completedSession() as any, 1, "2026-01-01T00:06:00.000Z")!;
    expect(b.id).toBe(`${SID}_r2`);
    expect(b.prompt).toBe("A castle");
    expect(b.strokes[0].by).toBe(B);
  });
});

describe("saveDrawingToGallery (durable, deterministic, idempotent)", () => {
  it("writes one doc per saved drawing, keyed by session+round", async () => {
    expect(await saveDrawingToGallery(completedSession() as any, 0)).toBe(true);
    expect(await saveDrawingToGallery(completedSession() as any, 1)).toBe(true);
    const docs = [...tl.__store.keys()].filter(k => k.startsWith(`couples/${COUPLE}/drawTogetherGallery/`)).sort();
    expect(docs).toEqual([`couples/${COUPLE}/drawTogetherGallery/${SID}_r1`, `couples/${COUPLE}/drawTogetherGallery/${SID}_r2`]);
  });
  it("re-saving the same drawing never duplicates", async () => {
    await saveDrawingToGallery(completedSession() as any, 0);
    await saveDrawingToGallery(completedSession() as any, 0);
    const docs = [...tl.__store.keys()].filter(k => k.startsWith(`couples/${COUPLE}/drawTogetherGallery/`));
    expect(docs).toEqual([`couples/${COUPLE}/drawTogetherGallery/${SID}_r1`]);
  });
});

describe("finalizeDrawTogether (history + once-only stats)", () => {
  it("writes a deterministic history card and records stats once", async () => {
    tl.__store.set(`gameSessions/${SID}`, completedSession());
    const res = await finalizeDrawTogether(completedSession() as any, { p1Name: "Al", p2Name: "Bo" });
    expect(res.ok).toBe(true);
    expect(tl.__store.has(`couples/${COUPLE}/gameHistory/draw_together_${SID}`)).toBe(true);
    expect(tl.__store.get(`gameSessions/${SID}`).drawTogether.completionRecorded).toBe(true);
    expect(mockRecordStats).toHaveBeenCalledTimes(1);
  });

  it("running twice (both devices) → one history card, stats recorded once", async () => {
    tl.__store.set(`gameSessions/${SID}`, completedSession());
    await finalizeDrawTogether(completedSession() as any, { p1Name: "Al", p2Name: "Bo" });
    await finalizeDrawTogether(tl.__store.get(`gameSessions/${SID}`) as any, { p1Name: "Al", p2Name: "Bo" });
    const historyDocs = [...tl.__store.keys()].filter(k => k.startsWith(`couples/${COUPLE}/gameHistory/`));
    expect(historyDocs).toHaveLength(1);
    expect(mockRecordStats).toHaveBeenCalledTimes(1); // claim prevents the second stats increment
  });

  it("two simultaneous finalizes → stats still recorded once", async () => {
    tl.__store.set(`gameSessions/${SID}`, completedSession());
    await Promise.all([
      finalizeDrawTogether(completedSession() as any, { p1Name: "Al", p2Name: "Bo" }),
      finalizeDrawTogether(completedSession() as any, { p1Name: "Al", p2Name: "Bo" }),
    ]);
    expect(mockRecordStats).toHaveBeenCalledTimes(1);
  });
});
