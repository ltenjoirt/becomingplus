/**
 * Sketch & Guess — round-ending flow: drawing → final_guess → reveal. Verifies
 * the pure expiry checks and the transactional phase transitions (begin final
 * guess, force-timeout deadlock breaker) including race safety.
 */
jest.mock("../lib/firebase", () => ({ db: {} }));
jest.mock("../lib/trackedListeners", () => ({
  doc: (_db: any, col: string, id: string) => ({ path: `${col}/${id}` }),
  setDoc: jest.fn(), onSnapshot: jest.fn(), collection: jest.fn(),
}));
jest.mock("firebase/firestore", () => {
  const store = new Map<string, any>();
  const versions = new Map<string, number>();
  const clone = (v: any) => JSON.parse(JSON.stringify(v));
  return {
    __store: store,
    __reset: () => { store.clear(); versions.clear(); },
    getDocs: jest.fn(), query: jest.fn(), where: jest.fn(), updateDoc: jest.fn(), arrayUnion: jest.fn(),
    runTransaction: async (_db: any, fn: (tx: any) => Promise<void>) => {
      for (let attempt = 0; attempt < 8; attempt++) {
        const reads = new Map<string, number>(); const writes: [string, any][] = [];
        const tx = {
          get: async (ref: any) => {
            reads.set(ref.path, versions.get(ref.path) || 0);
            return { exists: () => store.has(ref.path), data: () => clone(store.get(ref.path)) };
          },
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
  isSketchRoundExpired, isFinalGuessExpired, beginFinalGuess, forceTimeoutSketchRound,
  confirmSketchCategories, beginSketchGuessMatch, advanceSketchRound, artistForRound,
  isValidSketchMatch, isExpiredSketchMatch, isResumableSketchMatch, triageSketchMatches, SG_STALE_MS,
  SG_ROUND_SECONDS, SG_FINAL_GUESS_SECONDS, SKETCH_GUESS_COLLECTION,
} from "../lib/sketchGuess";
const ff = require("firebase/firestore");

const path = (id: string) => `${SKETCH_GUESS_COLLECTION}/${id}`;
const secsAgo = (s: number) => new Date(Date.now() - s * 1000).toISOString();
const drawExpired = () => secsAgo(SG_ROUND_SECONDS + 5);
const finalExpired = () => secsAgo(SG_FINAL_GUESS_SECONDS + 2);

beforeEach(() => ff.__reset());

describe("expiry helpers", () => {
  it("isSketchRoundExpired: only drawing + clock run out", () => {
    expect(isSketchRoundExpired({ status: "drawing", roundStartedAt: drawExpired() })).toBe(true);
    expect(isSketchRoundExpired({ status: "drawing", roundStartedAt: new Date().toISOString() })).toBe(false);
    expect(isSketchRoundExpired({ status: "final_guess", roundStartedAt: drawExpired() })).toBe(false);
  });
  it("isFinalGuessExpired: only final_guess + window run out", () => {
    expect(isFinalGuessExpired({ status: "final_guess", finalGuessStartedAt: finalExpired() })).toBe(true);
    expect(isFinalGuessExpired({ status: "final_guess", finalGuessStartedAt: new Date().toISOString() })).toBe(false);
    expect(isFinalGuessExpired({ status: "drawing", finalGuessStartedAt: finalExpired() })).toBe(false);
  });
});

describe("confirmSketchCategories (HOST-only, single locking write)", () => {
  const HOST = "AAAA", PARTNER = "BBBB";
  const seedChoosing = (over: Partial<any> = {}) => ff.__store.set(path("m1"), {
    id: "m1", status: "category_select", hostUserId: HOST, createdBy: HOST,
    participants: [HOST, PARTNER], categories: [], categoriesLocked: false,
    firstArtist: HOST, artistCode: HOST, round: 0, ...over,
  });

  it("host confirms ≥1 category → locks + advances to lobby", async () => {
    seedChoosing();
    const res = await confirmSketchCategories("m1", HOST, ["animals", "food"]);
    expect(res.ok).toBe(true);
    const m = ff.__store.get(path("m1"));
    expect(m.categories).toEqual(["animals", "food"]);
    expect(m.categoriesLocked).toBe(true);
    expect(m.status).toBe("lobby");
  });

  it("partner cannot confirm categories (not_host) — no write", async () => {
    seedChoosing();
    const res = await confirmSketchCategories("m1", PARTNER, ["animals"]);
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("not_host");
    const m = ff.__store.get(path("m1"));
    expect(m.categoriesLocked).toBe(false);
    expect(m.status).toBe("category_select");
  });

  it("rejects an empty selection", async () => {
    seedChoosing();
    const res = await confirmSketchCategories("m1", HOST, []);
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("empty");
    expect(ff.__store.get(path("m1")).categoriesLocked).toBe(false);
  });

  it("rejects a duplicate confirmation once locked (double-tap guard)", async () => {
    seedChoosing();
    await confirmSketchCategories("m1", HOST, ["animals"]);
    const res = await confirmSketchCategories("m1", HOST, ["food"]);
    expect(res.ok).toBe(false); // already locked + advanced past category_select
    expect(["locked", "bad_status"]).toContain(res.reason);
    expect(ff.__store.get(path("m1")).categories).toEqual(["animals"]); // unchanged
  });

  it("rejects if locked but somehow still choosing (defensive)", async () => {
    seedChoosing({ categoriesLocked: true });
    const res = await confirmSketchCategories("m1", HOST, ["food"]);
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("locked");
  });

  it("two simultaneous host confirms → locked exactly once", async () => {
    seedChoosing();
    const [a, b] = await Promise.all([
      confirmSketchCategories("m1", HOST, ["animals"]),
      confirmSketchCategories("m1", HOST, ["food"]),
    ]);
    expect([a.ok, b.ok].filter(Boolean)).toHaveLength(1); // exactly one wins
    const m = ff.__store.get(path("m1"));
    expect(m.categoriesLocked).toBe(true);
    expect(m.status).toBe("lobby");
  });
});

describe("beginSketchGuessMatch (never starts before categories are locked)", () => {
  const HOST = "AAAA", PARTNER = "BBBB";
  const seedLobby = (over: Partial<any> = {}) => ff.__store.set(path("m1"), {
    id: "m1", status: "lobby", hostUserId: HOST, participants: [HOST, PARTNER],
    categories: ["animals"], categoriesLocked: true, firstArtist: HOST, artistCode: HOST, round: 0, ...over,
  });

  it("locked lobby → round 1 (choosing)", async () => {
    seedLobby();
    await beginSketchGuessMatch("m1");
    const m = ff.__store.get(path("m1"));
    expect(m.status).toBe("choosing");
    expect(m.round).toBe(1);
  });

  it("no-op if categories are not locked", async () => {
    seedLobby({ categoriesLocked: false });
    await beginSketchGuessMatch("m1");
    expect(ff.__store.get(path("m1")).status).toBe("lobby");
  });

  it("two simultaneous begins → exactly one round 1", async () => {
    seedLobby();
    await Promise.all([beginSketchGuessMatch("m1"), beginSketchGuessMatch("m1")]);
    const m = ff.__store.get(path("m1"));
    expect(m.status).toBe("choosing");
    expect(m.round).toBe(1);
  });
});

describe("recovery / Continue-your-game validation (no ghost games)", () => {
  const A = "AAAA", B = "BBBB";
  const NOW = 1_800_000_000_000; // fixed clock for deterministic expiry
  const iso = (ms: number) => new Date(ms).toISOString();
  const drawing = (over: Partial<any> = {}) => ({
    id: "m1", coupleId: "C", participants: [A, B], status: "drawing", totalRounds: 6, round: 2,
    artistCode: A, strokes: [], results: [], guesses: [], roundStartedAt: iso(NOW - 1000),
    finalGuessStartedAt: null, createdAt: iso(NOW - 5000), updatedAt: iso(NOW - 1000), ...over,
  });
  const categorySelect = (over: Partial<any> = {}) => ({
    id: "s1", coupleId: "C", participants: [A, B], status: "category_select", totalRounds: 6, round: 0,
    artistCode: A, strokes: [], results: [], guesses: [], roundStartedAt: null, finalGuessStartedAt: null,
    createdAt: iso(NOW - 2000), updatedAt: iso(NOW - 2000), ...over,
  });

  describe("isValidSketchMatch", () => {
    it("accepts a structurally sound in-progress match", () => {
      expect(isValidSketchMatch(drawing())).toBe(true);
      expect(isValidSketchMatch(categorySelect())).toBe(true);
    });
    it("rejects missing/incomplete/corrupt data", () => {
      expect(isValidSketchMatch(null)).toBe(false);
      expect(isValidSketchMatch({})).toBe(false);
      expect(isValidSketchMatch(drawing({ participants: [A] }))).toBe(false);       // needs both players
      expect(isValidSketchMatch(drawing({ status: "completed" }))).toBe(false);     // terminal
      expect(isValidSketchMatch(drawing({ status: "weird" }))).toBe(false);         // unknown status
      expect(isValidSketchMatch(drawing({ totalRounds: 0 }))).toBe(false);
      expect(isValidSketchMatch(drawing({ artistCode: null }))).toBe(false);        // no current turn
      expect(isValidSketchMatch(drawing({ roundStartedAt: null }))).toBe(false);    // no timer state
      expect(isValidSketchMatch(drawing({ strokes: undefined }))).toBe(false);      // no drawing state
      expect(isValidSketchMatch({ ...drawing(), status: "round_result", results: [] })).toBe(false); // round not saved
    });
  });

  describe("isExpiredSketchMatch (24h)", () => {
    it("fresh → not expired; ≥24h or no timestamp → expired", () => {
      expect(isExpiredSketchMatch(drawing(), NOW)).toBe(false);
      expect(isExpiredSketchMatch(drawing({ updatedAt: iso(NOW - SG_STALE_MS - 1000) }), NOW)).toBe(true);
      expect(isExpiredSketchMatch({ ...drawing(), updatedAt: undefined, createdAt: undefined }, NOW)).toBe(true);
    });
  });

  describe("isResumableSketchMatch (what shows the modal)", () => {
    it("only a valid, recent, in-progress round resumes", () => {
      expect(isResumableSketchMatch(drawing(), NOW)).toBe(true);
      expect(isResumableSketchMatch(categorySelect(), NOW)).toBe(false);            // setup, not in-progress
      expect(isResumableSketchMatch(drawing({ updatedAt: iso(NOW - SG_STALE_MS - 1) }), NOW)).toBe(false); // expired
      expect(isResumableSketchMatch(drawing({ participants: [A] }), NOW)).toBe(false); // invalid
    });
  });

  describe("triageSketchMatches", () => {
    it("resumes the in-progress game, reuses newest valid, cleans stale/expired/corrupt", () => {
      const completed = drawing({ id: "done", status: "completed" });
      const setup = categorySelect({ id: "setup", createdAt: iso(NOW - 3000) });
      const play = drawing({ id: "play", createdAt: iso(NOW - 1000) });
      const corrupt = { id: "bad", coupleId: "C", status: "drawing" };
      const expired = drawing({ id: "old", updatedAt: iso(NOW - SG_STALE_MS - 5000), createdAt: iso(NOW - SG_STALE_MS - 5000) });
      const { resume, reuse, staleIds } = triageSketchMatches([completed, setup, play, corrupt, expired] as any, NOW);
      expect(resume?.id).toBe("play");          // the only in-progress, valid, recent game
      expect(reuse?.id).toBe("play");           // newest valid (any phase)
      expect(staleIds.sort()).toEqual(["bad", "old"]); // corrupt + expired cleaned; completed left alone
    });

    it("a category-select-only match never resumes (no ghost) but is reused (no duplicate)", () => {
      const { resume, reuse, staleIds } = triageSketchMatches([categorySelect({ id: "setup" })] as any, NOW);
      expect(resume).toBeNull();                // → no Continue modal
      expect(reuse?.id).toBe("setup");          // → Start Game reuses it instead of creating a duplicate
      expect(staleIds).toEqual([]);             // valid + recent → not cleaned
    });
  });
});

describe("advanceSketchRound (stale-safe turn order — never skips a drawer)", () => {
  const A = "AAAA", B = "BBBB";
  // A round_result doc for `round`, with this round's result already saved.
  const seedResult = (round: number, over: Partial<any> = {}) => ff.__store.set(path("m1"), {
    id: "m1", status: "round_result", round, firstArtist: A,
    artistCode: artistForRound({ firstArtist: A, participants: [A, B] }, round),
    participants: [A, B], totalRounds: 6, prompt: "x", strokes: [], guesses: [],
    results: [{ round, artist: "", guesser: "", prompt: "x", solved: false, points: 0, strokes: [] }],
    ...over,
  });

  it("advances to the next round and alternates the drawer", async () => {
    seedResult(1);
    expect(ff.__store.get(path("m1")).artistCode).toBe(A); // round 1 → firstArtist
    await advanceSketchRound("m1", 1, "test");
    const m = ff.__store.get(path("m1"));
    expect(m.status).toBe("choosing");
    expect(m.round).toBe(2);
    expect(m.artistCode).toBe(B);                          // round 2 → the other player
  });

  it("ignores a STALE advance scheduled for an older round (the skip bug)", async () => {
    seedResult(2);                                         // game is already on round 2
    await advanceSketchRound("m1", 1, "stale-timer");      // a late timer from round 1 fires
    const m = ff.__store.get(path("m1"));
    expect(m.status).toBe("round_result");                 // unchanged — no skip to round 3
    expect(m.round).toBe(2);
  });

  it("two duplicate advances from the same round → advances exactly once", async () => {
    seedResult(3);
    await Promise.all([advanceSketchRound("m1", 3, "timer"), advanceSketchRound("m1", 3, "button")]);
    const m = ff.__store.get(path("m1"));
    expect(m.round).toBe(4);
    expect(m.status).toBe("choosing");
  });

  it("re-advancing after it already moved on is a no-op (not round_result)", async () => {
    seedResult(3);
    await advanceSketchRound("m1", 3, "first");            // → choosing round 4
    await advanceSketchRound("m1", 3, "again");            // stale duplicate
    expect(ff.__store.get(path("m1")).round).toBe(4);
  });

  it("won't advance until the completed turn is saved", async () => {
    seedResult(1, { results: [] });                        // result not written yet
    await advanceSketchRound("m1", 1, "test");
    expect(ff.__store.get(path("m1")).round).toBe(1);
    expect(ff.__store.get(path("m1")).status).toBe("round_result");
  });

  it("completes after the final round", async () => {
    seedResult(6);
    await advanceSketchRound("m1", 6, "test");
    expect(ff.__store.get(path("m1")).status).toBe("completed");
  });

  it("full 6-round game: each player draws exactly 3 times, in strict alternation", async () => {
    seedResult(1);
    const drawers: string[] = [];
    for (let r = 1; r <= 6; r++) {
      drawers.push(ff.__store.get(path("m1")).artistCode);  // drawer for this round_result
      await advanceSketchRound("m1", r, "auto");
      if (r < 6) {
        // simulate the newly-started round playing out to its round_result
        const m = ff.__store.get(path("m1"));
        m.status = "round_result";
        m.results = [...(m.results ?? []), { round: m.round, artist: "", guesser: "", prompt: "x", solved: true, points: 1, strokes: [] }];
        ff.__store.set(path("m1"), m);
      }
    }
    expect(drawers).toEqual([A, B, A, B, A, B]);            // no skips, strict alternation
    expect(drawers.filter(d => d === A)).toHaveLength(3);
    expect(drawers.filter(d => d === B)).toHaveLength(3);
    expect(ff.__store.get(path("m1")).status).toBe("completed");
  });
});

describe("beginFinalGuess (drawing → final_guess, no secret needed)", () => {
  const seedDrawing = (over: Partial<any> = {}) => ff.__store.set(path("m1"), {
    id: "m1", status: "drawing", round: 2, artistCode: "AAAA", participants: ["AAAA", "BBBB"],
    prompt: null, category: "animals", strokes: [], guesses: [], results: [],
    roundStartedAt: drawExpired(), finalGuessStartedAt: null, ...over,
  });

  it("opens the final-guess window when the drawing timer has run out", async () => {
    seedDrawing();
    await beginFinalGuess("m1");
    const m = ff.__store.get(path("m1"));
    expect(m.status).toBe("final_guess");
    expect(typeof m.finalGuessStartedAt).toBe("string");
  });

  it("no-ops if the drawing timer hasn't run out yet", async () => {
    seedDrawing({ roundStartedAt: new Date().toISOString() });
    await beginFinalGuess("m1");
    expect(ff.__store.get(path("m1")).status).toBe("drawing");
  });

  it("two simultaneous calls → exactly one transition", async () => {
    seedDrawing();
    await Promise.all([beginFinalGuess("m1"), beginFinalGuess("m1")]);
    const m = ff.__store.get(path("m1"));
    expect(m.status).toBe("final_guess");
  });
});

describe("forceTimeoutSketchRound (final_guess → reveal, deadlock breaker)", () => {
  const seedFinal = (over: Partial<any> = {}) => ff.__store.set(path("m1"), {
    id: "m1", status: "final_guess", round: 2, artistCode: "AAAA", participants: ["AAAA", "BBBB"],
    prompt: null, category: "animals", strokes: [], guesses: [], results: [],
    roundStartedAt: drawExpired(), finalGuessStartedAt: finalExpired(), ...over,
  });

  it("reveals an expired final-guess window (no answer needed)", async () => {
    seedFinal();
    await forceTimeoutSketchRound("m1");
    const m = ff.__store.get(path("m1"));
    expect(m.status).toBe("round_result");
    expect(m.results).toHaveLength(1);
    expect(m.results[0].solved).toBe(false);
  });

  it("no-ops before the final window expires", async () => {
    seedFinal({ finalGuessStartedAt: new Date().toISOString() });
    await forceTimeoutSketchRound("m1");
    expect(ff.__store.get(path("m1")).status).toBe("final_guess");
  });

  it("no-ops while still drawing (must go through final_guess first)", async () => {
    seedFinal({ status: "drawing" });
    await forceTimeoutSketchRound("m1");
    expect(ff.__store.get(path("m1")).status).toBe("drawing");
  });

  it("two simultaneous force calls → exactly one round result", async () => {
    seedFinal();
    await Promise.all([forceTimeoutSketchRound("m1"), forceTimeoutSketchRound("m1")]);
    expect(ff.__store.get(path("m1")).results).toHaveLength(1);
  });
});
