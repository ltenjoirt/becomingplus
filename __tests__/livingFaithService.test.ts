/**
 * Living Your Faith — Firestore service. Verifies the shared record is created
 * once (transaction-guarded), that starting is idempotent (duplicate taps / a
 * race between both partners never overwrite progress or create a second record),
 * and that the doc path is the couple-scoped month record.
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
    runTransaction: async (_db: any, fn: (tx: any) => Promise<void>) => {
      for (let attempt = 0; attempt < 8; attempt++) {
        const reads = new Map<string, number>(); const writes: [string, any, boolean][] = [];
        const tx = {
          get: async (ref: any) => { reads.set(ref.path, versions.get(ref.path) || 0); return snapOf(ref.path); },
          // {merge:true} behaves like update (shallow-merge) in this mock.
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

import { startMission, saveDraft, completeMission, updateCompletedDocumentation, missionRef } from "../lib/livingFaith/service";
import { missionForMonth } from "../lib/livingFaith/missions";
import { MissionDraft } from "../lib/livingFaith/model";
const tl = require("../lib/trackedListeners");

const COUPLE = "AAAA_BBBB", MK = "2026-08", NOW = "2026-08-02T10:00:00.000Z";
const mission = missionForMonth(8);
const NAMES = { p1Name: "Al", p2Name: "Bo" };
const path = `couples/${COUPLE}/livingFaith/${MK}`;
const memPath = `coupleMemories/lyf_${COUPLE}_${MK}`;
const rec = () => tl.__store.get(path);
const mem = () => tl.__store.get(memPath);

const draft = (over: Partial<MissionDraft> = {}): MissionDraft => ({
  reflection: "We blessed a family", location: "", lesson: "", prayer: "", photoRefs: [], completionDate: "2026-08-10", ...over,
});

beforeEach(() => tl.__reset());

describe("missionRef", () => {
  it("targets the couple-scoped month record", () => {
    expect((missionRef(COUPLE, MK) as any).path).toBe(path);
  });
});

describe("startMission", () => {
  it("creates one In Progress record", async () => {
    const r = await startMission(COUPLE, MK, mission, "AAAA", NOW);
    expect(r.ok).toBe(true);
    expect(rec()).toMatchObject({ status: "in_progress", missionId: "lyf-08", monthKey: MK, month: 8, year: 2026, startedAt: NOW, updatedBy: "AAAA" });
  });

  it("is idempotent — a second start does not overwrite progress or duplicate the record", async () => {
    await startMission(COUPLE, MK, mission, "AAAA", NOW);
    const startedAt = rec().startedAt;
    const r2 = await startMission(COUPLE, MK, mission, "BBBB", "2026-08-05T00:00:00.000Z");
    expect(r2.ok).toBe(true);
    expect(r2.reason).toBe("already_started");
    expect(rec().startedAt).toBe(startedAt);   // original start preserved
    expect(rec().updatedBy).toBe("AAAA");      // not overwritten by the second partner
  });

  it("does not clobber a further-along status (e.g. completed)", async () => {
    tl.__store.set(path, { missionId: "lyf-08", monthKey: MK, month: 8, year: 2026, status: "completed", startedAt: NOW, completedAt: NOW, lastUpdatedAt: NOW, updatedBy: "AAAA" });
    const r = await startMission(COUPLE, MK, mission, "BBBB", "2026-08-09T00:00:00.000Z");
    expect(r.ok).toBe(true);
    expect(rec().status).toBe("completed");
  });

  it("two partners starting at once → exactly one record, one started state", async () => {
    const [a, b] = await Promise.all([
      startMission(COUPLE, MK, mission, "AAAA", NOW),
      startMission(COUPLE, MK, mission, "BBBB", NOW),
    ]);
    expect(a.ok && b.ok).toBe(true);
    expect(rec().status).toBe("in_progress");
    // only one doc exists for this couple+month
    expect([...tl.__store.keys()].filter(k => k === path)).toHaveLength(1);
  });
});

describe("saveDraft", () => {
  it("creates the record if missing and syncs the draft to both partners (one doc)", async () => {
    const r = await saveDraft(COUPLE, MK, mission, draft(), "AAAA", NOW);
    expect(r.ok).toBe(true);
    expect(rec()).toMatchObject({ status: "ready_to_complete", reflection: "We blessed a family", completionDate: "2026-08-10", updatedBy: "AAAA" });
    expect([...tl.__store.keys()]).toHaveLength(1);
  });

  it("an empty draft stays In Progress; a draft with content is Ready to Complete", async () => {
    await startMission(COUPLE, MK, mission, "AAAA", NOW);
    await saveDraft(COUPLE, MK, mission, draft({ reflection: "" }), "AAAA", NOW);
    expect(rec().status).toBe("in_progress");
    await saveDraft(COUPLE, MK, mission, draft({ reflection: "did it" }), "BBBB", NOW);
    expect(rec().status).toBe("ready_to_complete");
  });

  it("does not downgrade a completed mission", async () => {
    await completeMission(COUPLE, MK, mission, draft(), NAMES, "AAAA", NOW);
    const r = await saveDraft(COUPLE, MK, mission, draft({ reflection: "edit" }), "BBBB", NOW);
    expect(r.reason).toBe("already_completed");
    expect(rec().status).toBe("completed");
  });
});

describe("completeMission", () => {
  it("requires a reflection", async () => {
    const r = await completeMission(COUPLE, MK, mission, draft({ reflection: "  " }), NAMES, "AAAA", NOW);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("incomplete");
    expect(rec()).toBeUndefined(); // nothing written
  });

  it("completes once with all fields + badge, creating the record if needed", async () => {
    const r = await completeMission(COUPLE, MK, mission, draft({ location: "Shelter", lesson: "Joy" }), NAMES, "AAAA", "2026-08-10T12:00:00.000Z");
    expect(r.ok).toBe(true);
    expect(rec()).toMatchObject({
      status: "completed", reflection: "We blessed a family", location: "Shelter", lesson: "Joy",
      completedAt: "2026-08-10T12:00:00.000Z", completionDate: "2026-08-10", badgeId: mission.badgeId, updatedBy: "AAAA",
    });
  });

  it("is idempotent — a duplicate tap / second partner does not create a second completion", async () => {
    await completeMission(COUPLE, MK, mission, draft(), NAMES, "AAAA", "2026-08-10T12:00:00.000Z");
    const completedAt = rec().completedAt;
    const r2 = await completeMission(COUPLE, MK, mission, draft({ reflection: "changed" }), NAMES, "BBBB", "2026-08-11T00:00:00.000Z");
    expect(r2.ok).toBe(true);
    expect(r2.reason).toBe("already_completed");
    expect(rec().completedAt).toBe(completedAt);   // original completion preserved
    expect(rec().reflection).toBe("We blessed a family");
    // exactly one mission record + one Memory (no dupes)
    expect([...tl.__store.keys()].filter(k => k === memPath)).toHaveLength(1);
    expect([...tl.__store.keys()]).toHaveLength(2);
  });

  it("two partners completing at once → exactly one completion + one Memory", async () => {
    const [a, b] = await Promise.all([
      completeMission(COUPLE, MK, mission, draft(), NAMES, "AAAA", NOW),
      completeMission(COUPLE, MK, mission, draft(), NAMES, "BBBB", NOW),
    ]);
    expect(a.ok && b.ok).toBe(true);
    expect(rec().status).toBe("completed");
    expect([...tl.__store.keys()].filter(k => k === memPath)).toHaveLength(1);
    expect([...tl.__store.keys()]).toHaveLength(2);
  });
});

describe("Memory integration (Phase 3)", () => {
  it("completing creates ONE shared Memory with the full self-contained content", async () => {
    await completeMission(COUPLE, MK, mission, draft({ location: "Shelter", lesson: "Joy", prayer: "Thanks" }), NAMES, "AAAA", "2026-08-10T12:00:00.000Z");
    expect(mem()).toMatchObject({
      id: `lyf_${COUPLE}_${MK}`, coupleId: COUPLE, source: "living_faith", category: "living_faith",
      title: mission.title, note: "We blessed a family", reflection: "We blessed a family",
      location: "Shelter", lesson: "Joy", prayer: "Thanks",
      date: "2026-08-10", monthLabel: "August", year: 2026,
      scriptureRef: mission.scripture.reference, badgeName: mission.badgeName,
      partnerNames: ["Al", "Bo"],
    });
    // the mission record links to that memory
    expect(rec().memoryId).toBe(`lyf_${COUPLE}_${MK}`);
  });

  it("editing later updates both the record and the Memory, preserving the original completion date", async () => {
    await completeMission(COUPLE, MK, mission, draft(), NAMES, "AAAA", "2026-08-10T12:00:00.000Z");
    const origCompletedAt = rec().completedAt;
    const r = await updateCompletedDocumentation(
      COUPLE, MK, mission, draft({ reflection: "Edited reflection", photoRefs: ["p1"] }), NAMES, "BBBB", "2026-09-01T00:00:00.000Z",
    );
    expect(r.ok).toBe(true);
    expect(rec().reflection).toBe("Edited reflection");
    expect(mem().reflection).toBe("Edited reflection");     // no drift between the two
    expect(mem().note).toBe("Edited reflection");
    expect(mem().photoUrls).toEqual(["p1"]);
    expect(rec().completedAt).toBe(origCompletedAt);         // completion timestamp preserved
    expect(rec().completionDate).toBe("2026-08-10");         // original completion date preserved
    expect(mem().date).toBe("2026-08-10");
    expect([...tl.__store.keys()]).toHaveLength(2);          // still one record + one Memory
  });

  it("editing a mission that isn't completed is rejected (no Memory to edit)", async () => {
    await startMission(COUPLE, MK, mission, "AAAA", NOW);
    const r = await updateCompletedDocumentation(COUPLE, MK, mission, draft({ reflection: "x" }), NAMES, "AAAA", NOW);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("not_completed");
    expect(mem()).toBeUndefined();
  });
});
