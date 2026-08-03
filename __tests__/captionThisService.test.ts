/**
 * Caption This — Firestore service: host-only category, secret picks + reveal,
 * round-guarded (stale-safe) advance, and once-only completion recording.
 */
jest.mock("../lib/firebase", () => ({ db: {} }));
jest.mock("../lib/playTogetherStatsService", () => ({ recordPlayTogetherCompletion: jest.fn(async () => {}) }));

// Remote image loading (Firestore/AsyncStorage/FileSystem) is exercised elsewhere;
// here the service uses the bundled pack only and the cache calls are no-ops.
jest.mock("../lib/captionThis/imageService", () => {
  const { CAPTION_BUNDLED_IMAGES } = require("../lib/captionThis/images");
  return {
    loadCaptionImagePool: jest.fn(async () => CAPTION_BUNDLED_IMAGES),
    loadRecentImageKeys: jest.fn(async () => []),
    rememberImageKeys: jest.fn(async () => {}),
    prefetchCaptionImage: jest.fn(async () => {}),
  };
});

jest.mock("../lib/trackedListeners", () => {
  const store = new Map<string, any>();
  const versions = new Map<string, number>();
  const clone = (v: any) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const snapOf = (path: string) => ({ exists: () => store.has(path), data: () => clone(store.get(path)), id: path });
  return {
    __store: store,
    __reset: () => { store.clear(); versions.clear(); },
    doc: (_db: any, ...parts: string[]) => ({ path: parts.join("/") }),
    collection: (_db: any, ...parts: string[]) => ({ path: parts.join("/") }),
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
        for (const [p, patch] of writes) { store.set(p, { ...(store.get(p) || {}), ...clone(patch) }); versions.set(p, (versions.get(p) || 0) + 1); }
        return;
      }
    },
  };
});

import { chooseCaptionCategory, pickCaption, nextCaptionRound, finalizeCaptionThis } from "../lib/captionThis/service";
import { createCaptionThisState, chooseCategoryState, buildCaptionRounds } from "../lib/captionThis/model";
import { CAPTION_BUNDLED_IMAGES } from "../lib/captionThis/images";
const tl = require("../lib/trackedListeners");
const mockStats = require("../lib/playTogetherStatsService").recordPlayTogetherCompletion as jest.Mock;

const A = "AAAA", B = "BBBB", COUPLE = "AAAA_BBBB", NOW = "2026-01-01T00:00:00.000Z";
const SID = "s1";
const ct = () => tl.__store.get(`gameSessions/${SID}`).captionThis;

const seed = (captionThis: any, over: any = {}) => tl.__store.set(`gameSessions/${SID}`, {
  id: SID, gameType: "caption_this", title: "Caption This", coupleId: COUPLE, createdBy: A,
  participantIds: [A, B], status: "in_progress", createdAt: NOW, captionThis, ...over,
});
const playingState = () => chooseCategoryState(createCaptionThisState([A, B], A, NOW), "pets", buildCaptionRounds(CAPTION_BUNDLED_IMAGES, "pets", [], () => 0))!;

beforeEach(() => { tl.__reset(); mockStats.mockClear(); });

describe("chooseCaptionCategory (host only)", () => {
  it("only the host can choose the category", async () => {
    seed(createCaptionThisState([A, B], A, NOW));
    expect((await chooseCaptionCategory(SID, B, "pets")).ok).toBe(false);  // partner blocked
    expect(ct().status).toBe("category_select");
    expect((await chooseCaptionCategory(SID, A, "pets")).ok).toBe(true);   // host allowed
    expect(ct().status).toBe("playing");
    expect(ct().category).toBe("pets");
    expect(ct().currentRound).toBe(1);
    expect(ct().rounds.length).toBeGreaterThan(0);
  });

  it("a duplicate category choice is a no-op (already playing)", async () => {
    seed(playingState());
    expect((await chooseCaptionCategory(SID, A, "food")).ok).toBe(false);
    expect(ct().category).toBe("pets");
  });
});

describe("secret picks + stale-safe advance", () => {
  it("reveals after both pick, advances once, and ignores a stale advance", async () => {
    seed(playingState());
    expect((await pickCaption(SID, A, 1, 0)).ok).toBe(true);
    expect((await nextCaptionRound(SID, 1, "early")).ok).toBe(false);      // can't advance pre-reveal
    expect((await pickCaption(SID, B, 1, 1)).ok).toBe(true);               // both picked → reveal
    expect((await nextCaptionRound(SID, 1, "next")).ok).toBe(true);
    expect(ct().currentRound).toBe(2);
    expect((await nextCaptionRound(SID, 1, "stale-timer")).ok).toBe(false); // stale → no skip
    expect(ct().currentRound).toBe(2);
  });

  it("two duplicate advances from the same round → advances exactly once", async () => {
    seed(playingState());
    await pickCaption(SID, A, 1, 0);
    await pickCaption(SID, B, 1, 1);
    const [r1, r2] = await Promise.all([nextCaptionRound(SID, 1, "a"), nextCaptionRound(SID, 1, "b")]);
    expect([r1.ok, r2.ok].filter(Boolean)).toHaveLength(1);
    expect(ct().currentRound).toBe(2);
  });
});

describe("finalizeCaptionThis (once-only history + stats)", () => {
  it("writes one deterministic history card and records stats once", async () => {
    const s = { ...playingState(), status: "summary" as const };
    seed(s, { status: "completed", completedAt: NOW });
    const session = tl.__store.get(`gameSessions/${SID}`);

    const r1 = await finalizeCaptionThis(session, { p1Name: "Al", p2Name: "Bo" });
    expect(r1.ok).toBe(true);
    expect(tl.__store.has(`couples/${COUPLE}/gameHistory/caption_this_${SID}`)).toBe(true);
    expect(ct().completionRecorded).toBe(true);
    expect(mockStats).toHaveBeenCalledTimes(1);

    // running again (both devices) → no duplicate card, stats not re-incremented
    await finalizeCaptionThis(tl.__store.get(`gameSessions/${SID}`), { p1Name: "Al", p2Name: "Bo" });
    const cards = [...tl.__store.keys()].filter(k => k.startsWith(`couples/${COUPLE}/gameHistory/`));
    expect(cards).toHaveLength(1);
    expect(mockStats).toHaveBeenCalledTimes(1);
  });
});
