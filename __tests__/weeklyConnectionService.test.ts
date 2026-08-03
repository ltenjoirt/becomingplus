/**
 * Weekly Connection — Firestore service: shared record created once
 * (transaction-guarded), start/complete idempotent (duplicate taps / both
 * partners racing never duplicate or overwrite), correct couple-scoped path.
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
    doc: (_db: any, ...parts: string[]) => ({ path: parts.join("/") }),
    onSnapshot: () => () => {},
    setDoc: async (ref: any, val: any, opts?: any) => {
      store.set(ref.path, opts?.merge ? { ...(store.get(ref.path) || {}), ...clone(val) } : clone(val));
      versions.set(ref.path, (versions.get(ref.path) || 0) + 1);
    },
    updateDoc: async (ref: any, patch: any) => {
      store.set(ref.path, { ...(store.get(ref.path) || {}), ...clone(patch) });
      versions.set(ref.path, (versions.get(ref.path) || 0) + 1);
    },
    runTransaction: async (_db: any, fn: (tx: any) => Promise<void>) => {
      for (let attempt = 0; attempt < 8; attempt++) {
        const reads = new Map<string, number>(); const writes: [string, any, boolean][] = [];
        const tx = {
          get: async (ref: any) => { reads.set(ref.path, versions.get(ref.path) || 0); return snapOf(ref.path); },
          set: (ref: any, val: any, opts?: any) => writes.push([ref.path, val, !!opts?.merge]),
          update: (ref: any, patch: any) => writes.push([ref.path, patch, true]),
        };
        await fn(tx);
        let conflict = false;
        for (const [p, v] of reads) if ((versions.get(p) || 0) !== v) { conflict = true; break; }
        if (conflict) continue;
        for (const [p, val, isPatch] of writes) {
          store.set(p, isPatch ? { ...(store.get(p) || {}), ...clone(val) } : clone(val));
          versions.set(p, (versions.get(p) || 0) + 1);
        }
        return;
      }
    },
  };
});

import { startConnection, completeConnection, connectionRef, settingsRef, saveSettings, setDateIdea, advanceStep, saveConversationAnswer, setConversationIndex, savePrayer, skipPrayer, saveReflectionField, finishConnection } from "../lib/weeklyConnection/service";
const tl = require("../lib/trackedListeners");

const COUPLE = "AAAA_BBBB", WK = "2026-08-07", DAY = 5, NOW = "2026-08-07T18:00:00.000Z";
const path = `couples/${COUPLE}/weeklyConnection/${WK}`;
const settingsPath = `couples/${COUPLE}/settings/weeklyConnection`;
const rec = () => tl.__store.get(path);
const settings = () => tl.__store.get(settingsPath);

beforeEach(() => tl.__reset());

describe("connectionRef", () => {
  it("targets the couple-scoped week record", () => {
    expect((connectionRef(COUPLE, WK) as any).path).toBe(path);
  });
});

describe("startConnection", () => {
  it("creates one In Progress record", async () => {
    const r = await startConnection(COUPLE, WK, DAY, "AAAA", NOW);
    expect(r.ok).toBe(true);
    expect(rec()).toMatchObject({ status: "in_progress", weekKey: WK, day: DAY, startedAt: NOW, updatedBy: "AAAA" });
  });

  it("is idempotent — a second start preserves progress and the single record", async () => {
    await startConnection(COUPLE, WK, DAY, "AAAA", NOW);
    const r2 = await startConnection(COUPLE, WK, DAY, "BBBB", "2026-08-07T19:00:00.000Z");
    expect(r2.reason).toBe("already_started");
    expect(rec().startedAt).toBe(NOW);
    expect(rec().updatedBy).toBe("AAAA");
    expect([...tl.__store.keys()]).toHaveLength(1);
  });

  it("both partners starting at once → exactly one record", async () => {
    const [a, b] = await Promise.all([
      startConnection(COUPLE, WK, DAY, "AAAA", NOW),
      startConnection(COUPLE, WK, DAY, "BBBB", NOW),
    ]);
    expect(a.ok && b.ok).toBe(true);
    expect(rec().status).toBe("in_progress");
    expect([...tl.__store.keys()]).toHaveLength(1);
  });
});

describe("completeConnection", () => {
  it("completes once, creating the record if needed", async () => {
    const r = await completeConnection(COUPLE, WK, DAY, "AAAA", NOW);
    expect(r.ok).toBe(true);
    expect(rec()).toMatchObject({ status: "completed", completedAt: NOW, weekKey: WK, day: DAY });
  });

  it("is idempotent — a duplicate / second-partner completion doesn't overwrite", async () => {
    await completeConnection(COUPLE, WK, DAY, "AAAA", NOW);
    const r2 = await completeConnection(COUPLE, WK, DAY, "BBBB", "2026-08-08T00:00:00.000Z");
    expect(r2.reason).toBe("already_completed");
    expect(rec().completedAt).toBe(NOW);
    expect([...tl.__store.keys()]).toHaveLength(1);
  });

  it("start then complete transitions the same record", async () => {
    await startConnection(COUPLE, WK, DAY, "AAAA", NOW);
    await completeConnection(COUPLE, WK, DAY, "BBBB", "2026-08-07T20:00:00.000Z");
    expect(rec().status).toBe("completed");
    expect(rec().startedAt).toBe(NOW);          // original start preserved
    expect([...tl.__store.keys()]).toHaveLength(1);
  });
});

describe("date step (Phase 3)", () => {
  it("setDateIdea persists the shared idea (both partners see the same)", async () => {
    await startConnection(COUPLE, WK, DAY, "AAAA", NOW);
    const r = await setDateIdea(COUPLE, WK, "picnic", "BBBB", "2026-08-07T19:00:00.000Z");
    expect(r.ok).toBe(true);
    expect(rec().dateIdeaId).toBe("picnic");
    expect(rec().status).toBe("in_progress"); // unchanged
  });

  it("advanceStep moves the ritual forward and can persist fields on the way", async () => {
    await startConnection(COUPLE, WK, DAY, "AAAA", NOW);
    const r = await advanceStep(COUPLE, WK, "conversation", "AAAA", NOW, { dateIdeaId: "movie-night" });
    expect(r.ok).toBe(true);
    expect(rec().step).toBe("conversation");
    expect(rec().dateIdeaId).toBe("movie-night");
    expect(rec().startedAt).toBe(NOW); // preserved
  });
});

describe("guided conversation (Phase 4)", () => {
  it("saves a partner's answer under question → code", async () => {
    await startConnection(COUPLE, WK, DAY, "AAAA", NOW);
    await saveConversationAnswer(COUPLE, WK, "mar-1", "AAAA", "I felt loved when...", "AAAA", NOW);
    expect(rec().conversation.answers["mar-1"].AAAA).toBe("I felt loved when...");
    expect(rec().conversation.index).toBe(0);
  });

  it("both partners answering the same question don't clobber each other (even concurrently)", async () => {
    await startConnection(COUPLE, WK, DAY, "AAAA", NOW);
    await Promise.all([
      saveConversationAnswer(COUPLE, WK, "mar-1", "AAAA", "Aaa", "AAAA", NOW),
      saveConversationAnswer(COUPLE, WK, "mar-1", "BBBB", "Bbb", "BBBB", NOW),
    ]);
    expect(rec().conversation.answers["mar-1"]).toEqual({ AAAA: "Aaa", BBBB: "Bbb" });
  });

  it("answering different questions accumulates", async () => {
    await startConnection(COUPLE, WK, DAY, "AAAA", NOW);
    await saveConversationAnswer(COUPLE, WK, "mar-1", "AAAA", "one", "AAAA", NOW);
    await saveConversationAnswer(COUPLE, WK, "fai-1", "AAAA", "two", "AAAA", NOW);
    expect(Object.keys(rec().conversation.answers)).toEqual(["mar-1", "fai-1"]);
  });

  it("setConversationIndex advances the shared question, preserving answers", async () => {
    await startConnection(COUPLE, WK, DAY, "AAAA", NOW);
    await saveConversationAnswer(COUPLE, WK, "mar-1", "AAAA", "keep me", "AAAA", NOW);
    await setConversationIndex(COUPLE, WK, 2, "BBBB", NOW);
    expect(rec().conversation.index).toBe(2);
    expect(rec().conversation.answers["mar-1"].AAAA).toBe("keep me");
  });
});

describe("pray together (Phase 5)", () => {
  const reqs = [
    { id: "p1", text: "For safe travels", by: "AAAA" },
    { id: "p2", text: "For patience", by: "BBBB" },
  ];

  it("savePrayer stores requests on the record, advances to reflection, and persists to the prayer list", async () => {
    await startConnection(COUPLE, WK, DAY, "AAAA", NOW);
    const r = await savePrayer(COUPLE, WK, reqs, "AAAA", NOW);
    expect(r.ok).toBe(true);
    expect(rec().prayer.requests).toEqual(reqs);
    expect(rec().step).toBe("reflection");
    // each request also written to the couple's shared prayer list
    expect(tl.__store.get(`couples/${COUPLE}/prayerRequests/p1`)).toMatchObject({ text: "For safe travels", source: "weekly_connection", weekKey: WK });
    expect(tl.__store.get(`couples/${COUPLE}/prayerRequests/p2`)).toBeTruthy();
  });

  it("skipPrayer advances to reflection without saving any requests", async () => {
    await startConnection(COUPLE, WK, DAY, "AAAA", NOW);
    const r = await skipPrayer(COUPLE, WK, "AAAA", NOW);
    expect(r.ok).toBe(true);
    expect(rec().step).toBe("reflection");
    expect(rec().prayer).toBeUndefined();
    expect(tl.__store.get(`couples/${COUPLE}/prayerRequests/p1`)).toBeUndefined();
  });
});

describe("weekly reflection (Phase 6)", () => {
  const memPath = `coupleMemories/wc_${COUPLE}_${WK}`;
  const NAMES = { p1Name: "Al", p2Name: "Bo" };

  it("saveReflectionField saves per-partner without clobber (rating + favorite)", async () => {
    await startConnection(COUPLE, WK, DAY, "AAAA", NOW);
    await Promise.all([
      saveReflectionField(COUPLE, WK, "AAAA", { connection: 5 }, "AAAA", NOW),
      saveReflectionField(COUPLE, WK, "BBBB", { connection: 4 }, "BBBB", NOW),
    ]);
    await saveReflectionField(COUPLE, WK, "AAAA", { favorite: "The walk" }, "AAAA", NOW);
    expect(rec().reflection.connection).toEqual({ AAAA: 5, BBBB: 4 });
    expect(rec().reflection.favorite.AAAA).toBe("The walk");
  });

  it("finishConnection creates ONE Memory, marks completed + links memoryId", async () => {
    await startConnection(COUPLE, WK, DAY, "AAAA", NOW);
    await saveReflectionField(COUPLE, WK, "AAAA", { connection: 5, favorite: "Loved it" }, "AAAA", NOW);
    const r = await finishConnection(COUPLE, WK, "Picnic", NAMES, "AAAA", "2026-08-07T20:00:00.000Z");
    expect(r.ok).toBe(true);
    expect(rec().status).toBe("completed");
    expect(rec().memoryId).toBe(`wc_${COUPLE}_${WK}`);
    const mem = tl.__store.get(memPath);
    expect(mem).toMatchObject({ source: "weekly_connection", title: "Weekly Connection", dateIdeaTitle: "Picnic" });
    expect(mem.connectionRatings.AAAA).toBe(5);
  });

  it("finishConnection is idempotent — no duplicate Memory / completion", async () => {
    await startConnection(COUPLE, WK, DAY, "AAAA", NOW);
    await finishConnection(COUPLE, WK, "Picnic", NAMES, "AAAA", "2026-08-07T20:00:00.000Z");
    const completedAt = rec().completedAt;
    const r2 = await finishConnection(COUPLE, WK, "Picnic", NAMES, "BBBB", "2026-08-08T00:00:00.000Z");
    expect(r2.reason).toBe("already_completed");
    expect(rec().completedAt).toBe(completedAt);
    expect([...tl.__store.keys()].filter(k => k === memPath)).toHaveLength(1);
  });
});

describe("settings (Phase 2)", () => {
  it("settingsRef targets the couple-scoped settings doc", () => {
    expect((settingsRef(COUPLE) as any).path).toBe(settingsPath);
  });

  it("saveSettings writes the shared day+time (both partners read the same doc)", async () => {
    const r = await saveSettings(COUPLE, { day: 3, hour: 20, minute: 30 }, "AAAA", NOW);
    expect(r.ok).toBe(true);
    expect(settings()).toMatchObject({ day: 3, hour: 20, minute: 30, updatedBy: "AAAA" });
  });

  it("saveSettings merges (a later day change keeps the time)", async () => {
    await saveSettings(COUPLE, { day: 3, hour: 20, minute: 30 }, "AAAA", NOW);
    await saveSettings(COUPLE, { day: 6, hour: 20, minute: 30 }, "BBBB", "2026-08-08T00:00:00.000Z");
    expect(settings()).toMatchObject({ day: 6, hour: 20, minute: 30 });
    expect([...tl.__store.keys()].filter(k => k === settingsPath)).toHaveLength(1);
  });
});
