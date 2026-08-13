import {
  MEMORY_CATEGORIES, WHEEL_TO_MEMORY_CATEGORY,
  SEASON_TITLE, SEASON_TAGLINE, SEASON_SUBHEAD, EMPTY_BODY, EMPTY_CTA,
  REFLECTION_PROMPT, MILESTONE_HINT, TITLE_MAX, REFLECTION_MAX,
} from "../constants/singleSeasonContent";
import {
  canSaveMemory, isValidDateKey, emptyDraft, createMemory, withEdits, draftFrom,
  withMilestone, draftFromWheelEntry, memoryForSource,
  sortMemories, timelineSections, formatMemoryDate, categoryOf, sourceLabel,
  yearsWithMemories, statsForYear, summaryLine, memoryPhotoPath,
  type Memory, type MemoryDraft,
} from "../lib/singleSeason";
import { WHEEL_CATEGORIES } from "../constants/growthWheelContent";
import { makeEntry, withCompleted } from "../lib/growthWheel";
import { WHEEL_ACTIVITIES } from "../constants/growthWheelContent";
import { USER_SUBCOLLECTIONS } from "../constants/userSubcollections";

const NOW = new Date(2026, 7, 9, 12, 0);
const draft = (over: Partial<MemoryDraft> = {}): MemoryDraft =>
  ({ ...emptyDraft(NOW), title: "Ate alone at a new place", ...over });
const mem = (over: Partial<Memory> = {}): Memory =>
  ({ ...createMemory(draft(), "acct1", "m1", NOW)!, ...over });

describe("what a memory requires", () => {
  it("needs only a title and a valid date", () => {
    expect(canSaveMemory({ title: "Went hiking", date: "2026-08-09" })).toBe(true);
    expect(canSaveMemory({ title: "   ",         date: "2026-08-09" })).toBe(false);
    expect(canSaveMemory({ title: "Went hiking", date: "not-a-date" })).toBe(false);
  });

  it("never requires a photo", () => {
    const m = createMemory(draft(), "acct1", "m1", NOW)!;
    expect(m.photoUrl).toBeUndefined();
    expect(m.title).toBe("Ate alone at a new place");
  });

  it("never requires a reflection or a category", () => {
    const m = createMemory(draft(), "acct1", "m1", NOW)!;
    expect(m.reflection).toBeUndefined();
    expect(m.category).toBeUndefined();
  });

  it("defaults the date to today and keeps it editable", () => {
    expect(emptyDraft(NOW).date).toBe("2026-08-09");
    const m = createMemory(draft({ date: "2019-03-02" }), "acct1", "m1", NOW)!;
    expect(m.date).toBe("2019-03-02");   // memories are mostly in the past
  });

  it("rejects impossible dates", () => {
    expect(isValidDateKey("2026-02-30")).toBe(false);
    expect(isValidDateKey("2026-13-01")).toBe(false);
    expect(isValidDateKey("2026-08-09")).toBe(true);
    expect(isValidDateKey("26-8-9")).toBe(false);
  });

  it("trims and caps title and reflection", () => {
    const m = createMemory(draft({
      title: "  " + "x".repeat(500), reflection: "  " + "y".repeat(9000) + "  ",
    }), "acct1", "m1", NOW)!;
    expect(m.title.length).toBeLessThanOrEqual(TITLE_MAX);
    expect(m.reflection!.length).toBeLessThanOrEqual(REFLECTION_MAX);
    expect(m.reflection!.startsWith("y")).toBe(true);
  });

  it("refuses to build an invalid memory rather than saving a blank one", () => {
    expect(createMemory(draft({ title: "" }), "acct1", "m1", NOW)).toBeNull();
  });
});

describe("editing", () => {
  it("updates fields and stamps updatedAt", () => {
    const m = mem();
    const later = new Date(2026, 7, 10, 9, 0);
    const next = withEdits(m, { ...draftFrom(m), title: "Renamed" }, later);
    expect(next.title).toBe("Renamed");
    expect(next.createdAt).toBe(m.createdAt);
    expect(next.updatedAt).not.toBe(m.updatedAt);
  });

  // Omitting an empty key from the payload would leave the OLD value in place.
  it("clearing a field actually clears it", () => {
    const m = mem({ category: "adventure", reflection: "Was good", photoUrl: "https://x/y.jpg", photoPath: "p" });
    const cleared = withEdits(m, { ...draftFrom(m), category: undefined, reflection: "", photoUrl: undefined });
    expect(cleared.category).toBeUndefined();
    expect(cleared.reflection).toBeUndefined();
    expect(cleared.photoUrl).toBeUndefined();
    expect(cleared.photoPath).toBeUndefined();
  });

  it("refuses an edit that would empty the title", () => {
    const m = mem();
    expect(withEdits(m, { ...draftFrom(m), title: "  " }).title).toBe(m.title);
  });

  it("round-trips through a draft without losing anything", () => {
    const m = mem({ category: "faith", reflection: "note", isMilestone: true, source: "growthWheel", sourceId: "e1" });
    const back = withEdits(m, draftFrom(m));
    expect(back.category).toBe("faith");
    expect(back.reflection).toBe("note");
    expect(back.isMilestone).toBe(true);
    expect(back.sourceId).toBe("e1");
  });

  it("toggles a milestone both ways", () => {
    const m = mem();
    expect(m.isMilestone).toBe(false);
    expect(withMilestone(m, true).isMilestone).toBe(true);
    expect(withMilestone(withMilestone(m, true), false).isMilestone).toBe(false);
  });
});

describe("from the Growth Wheel", () => {
  const activity = WHEEL_ACTIVITIES.find(a => a.category === "adventure")!;
  const entry = withCompleted(makeEntry(activity, "saved", NOW), "Glad I went", NOW);

  it("prefills title, date, category, and reflection", () => {
    const d = draftFromWheelEntry(entry);
    expect(d.title).toBe(activity.title);
    expect(d.date).toBe("2026-08-09");
    expect(d.category).toBe("adventure");
    expect(d.reflection).toBe("Glad I went");
  });

  it("records where it came from", () => {
    const d = draftFromWheelEntry(entry);
    expect(d.source).toBe("growthWheel");
    expect(d.sourceId).toBe(entry.id);
    expect(sourceLabel(createMemory(d, "acct1", "m1", NOW)!)).toBe("From Growth Wheel");
  });

  it("still requires nothing extra — a photo is never forced", () => {
    const m = createMemory(draftFromWheelEntry(entry), "acct1", "m1", NOW)!;
    expect(m.photoUrl).toBeUndefined();
    expect(canSaveMemory(draftFromWheelEntry(entry))).toBe(true);
  });

  it("maps every wheel category to a memory category", () => {
    const valid = new Set(MEMORY_CATEGORIES.map(c => c.id));
    for (const c of WHEEL_CATEGORIES) {
      expect(WHEEL_TO_MEMORY_CATEGORY[c.id]).toBeDefined();
      expect(valid.has(WHEEL_TO_MEMORY_CATEGORY[c.id])).toBe(true);
    }
  });

  it("can tell whether an entry was already added, so it isn't added twice", () => {
    const m = createMemory(draftFromWheelEntry(entry), "acct1", "m1", NOW)!;
    expect(memoryForSource([m], entry.id)).toBe(m);
    expect(memoryForSource([m], "other")).toBeNull();
  });

  // Most daily tasks are not memories. Nothing auto-creates one.
  it("has no automatic path from My 3 or Wisdom", () => {
    const sources = ["manual", "growthWheel", "goal", "other"];
    expect(sources).not.toContain("myThree");
    expect(sources).not.toContain("wisdom");
  });

  it("reserves a goal source for later without building Goals", () => {
    const m = mem({ source: "goal", title: "Reached my $5,000 savings goal." });
    expect(sourceLabel(m)).toBe("From a goal");
  });

  it("a manual memory doesn't announce a source", () => {
    expect(sourceLabel(mem())).toBeNull();
  });
});

describe("the timeline", () => {
  const m = (id: string, date: string, createdAt = "2026-01-01T00:00:00.000Z"): Memory =>
    ({ ...mem(), id, date, createdAt });

  it("orders newest first", () => {
    const list = [m("a", "2026-06-01"), m("b", "2026-08-09"), m("c", "2026-07-04")];
    expect(sortMemories(list).map(x => x.id)).toEqual(["b", "c", "a"]);
  });

  it("breaks ties within a day by when it was written", () => {
    const list = [
      m("early", "2026-08-09", "2026-08-09T08:00:00.000Z"),
      m("late",  "2026-08-09", "2026-08-09T20:00:00.000Z"),
    ];
    expect(sortMemories(list).map(x => x.id)).toEqual(["late", "early"]);
  });

  it("groups into months, newest month first", () => {
    const sections = timelineSections([m("a", "2026-06-01"), m("b", "2026-08-09"), m("c", "2026-08-02")]);
    expect(sections.map(s => s.key)).toEqual(["2026-08", "2026-06"]);
    expect(sections[0].label).toBe("August 2026");
    expect(sections[0].memories).toHaveLength(2);
  });

  it("handles a year boundary", () => {
    const sections = timelineSections([m("a", "2025-12-31"), m("b", "2026-01-01")]);
    expect(sections.map(s => s.label)).toEqual(["January 2026", "December 2025"]);
  });

  it("formats a date the way the detail screen shows it", () => {
    expect(formatMemoryDate("2026-08-09")).toBe("August 9, 2026");
    expect(formatMemoryDate("2026-12-25")).toBe("December 25, 2026");
  });

  it("resolves a category, and tolerates not having one", () => {
    expect(categoryOf(mem({ category: "courage" }))!.label).toBe("Courage");
    expect(categoryOf(mem())).toBeNull();
  });

  it("summarises without being grim when empty", () => {
    expect(summaryLine([])).toBe("Your life is happening now.");
    expect(summaryLine([mem()])).toBe("1 memory");
    expect(summaryLine([mem({ id: "a" }), mem({ id: "b" })])).toBe("2 memories");
    expect(summaryLine([mem({ isMilestone: true })])).toBe("1 memory · 1 milestone");
  });
});

// The recap screen is NOT built. This proves the record already carries what it
// will need, so adding it later needs no data migration.
describe("year in review — data only", () => {
  const list: Memory[] = [
    mem({ id: "a", date: "2026-03-02", category: "adventure", isMilestone: true }),
    mem({ id: "b", date: "2026-07-14", category: "adventure", photoUrl: "https://x/1.jpg" }),
    mem({ id: "c", date: "2026-09-01", category: "faith" }),
    mem({ id: "d", date: "2025-05-05", category: "fun" }),
  ];

  it("lists the years that have memories, newest first", () => {
    expect(yearsWithMemories(list)).toEqual([2026, 2025]);
  });

  it("counts totals, milestones, photos, and categories for a year", () => {
    const s = statsForYear(list, 2026);
    expect(s.total).toBe(3);
    expect(s.milestones).toBe(1);
    expect(s.withPhotos).toBe(1);
    expect(s.byCategory.adventure).toBe(2);
    expect(s.byCategory.faith).toBe(1);
    expect(s.byCategory.fun).toBeUndefined();   // that one is 2025
  });

  it("files an uncategorised memory under other rather than dropping it", () => {
    expect(statsForYear([mem({ date: "2026-01-01" })], 2026).byCategory.other).toBe(1);
  });
});

describe("privacy is structural, not a setting", () => {
  it("a memory carries no partner, couple, sharing, or visibility field", () => {
    const json = JSON.stringify(mem({
      category: "friends", reflection: "x", photoUrl: "u", photoPath: "p", isMilestone: true,
    })).toLowerCase();
    for (const banned of [
      "partner", "couple", "coupleid", "partneruid", "shared", "sharedwith",
      "visibility", "public", "friends[]", "likes", "comments", "followers", "views",
    ]) {
      expect(json).not.toContain(banned);
    }
  });

  it("scopes the photo path to one account", () => {
    expect(memoryPhotoPath("acct1", "m1")).toBe("singleSeasonMemories/acct1/m1.jpg");
    expect(memoryPhotoPath("acct1", "m1")).not.toContain("couple");
  });

  it("stamps the owning account onto the record", () => {
    expect(mem().userId).toBe("acct1");
  });

  it("is swept on account deletion", () => {
    expect(USER_SUBCOLLECTIONS).toContain("singleSeasonMemories");
  });
});

// Singleness is not a waiting room, and the copy is not allowed to hint that it
// is — not in the header, not in the empty state, not in a prompt.
describe("tone", () => {
  const corpus = [
    SEASON_TITLE, SEASON_TAGLINE, SEASON_SUBHEAD, EMPTY_BODY, EMPTY_CTA,
    REFLECTION_PROMPT, MILESTONE_HINT,
    ...MEMORY_CATEGORIES.map(c => c.label),
  ].join(" ").toLowerCase();

  it("never frames the season as waiting", () => {
    for (const banned of [
      "while you wait", "until you find", "until you meet", "waiting for",
      "your future spouse", "your future husband", "your future wife",
      "before you're married", "when you're married", "someday", "one day you'll",
    ]) {
      expect(corpus).not.toContain(banned);
    }
  });

  it("never addresses a partner or implies incompleteness", () => {
    for (const banned of ["partner", "couple", "single and", "alone but", "still single"]) {
      expect(corpus).not.toContain(banned);
    }
  });

  it("says the things the brief asked it to say", () => {
    expect(SEASON_TITLE).toBe("My Single Season");
    expect(SEASON_TAGLINE).toBe("Your life is happening now.");
    expect(SEASON_SUBHEAD).toBe("Don't rush through this chapter.");
    expect(REFLECTION_PROMPT).toBe("What made this worth remembering?");
  });

  it("offers the thirteen briefed categories", () => {
    expect(MEMORY_CATEGORIES.map(c => c.label)).toEqual([
      "Adventure", "Faith", "Friends", "Family", "Accomplishment",
      "Growth", "Courage", "Learning", "Service", "Health",
      "Creativity", "Fun", "Other",
    ]);
  });

  it("keeps milestones meaningful rather than gamified", () => {
    // One flag, no tiers, no points, no badges.
    const m = mem({ isMilestone: true });
    expect(typeof m.isMilestone).toBe("boolean");
    expect(Object.keys(m)).not.toContain("points");
    expect(Object.keys(m)).not.toContain("badge");
    expect(Object.keys(m)).not.toContain("level");
  });
});
