import {
  WHEEL_ACTIVITIES, WHEEL_CATEGORIES, NO_FILTERS, WHEEL_TAGLINE,
  TIME_OPTIONS, COST_OPTIONS, LOCATION_OPTIONS, ENERGY_OPTIONS,
} from "../constants/growthWheelContent";
import {
  RECENT_MEMORY, activityById, categoryById, visibleCategories, visibleActivities,
  matchesFilters, filterActivities, activeFilterCount, hasActiveFilters,
  clearFilters, toggleFilter, landableCategories, canSpin,
  pickCategory, pickActivity, spin, pushRecent, withoutRecent,
  makeEntry, withCompleted, entryId, isSaved, savedEntries, completedEntries,
  sortEntries, countByCategory, recentIdsFrom,
  type WheelFilters, type WheelEntry,
} from "../lib/growthWheel";
import { USER_SUBCOLLECTIONS } from "../constants/userSubcollections";

const filters = (over: Partial<WheelFilters> = {}): WheelFilters => ({ ...NO_FILTERS, ...over });
/** Deterministic rng: always the first element of whatever pool it's handed. */
const first = () => 0;
const last  = () => 0.999999;

describe("the activity library", () => {
  it("has at least 75 activities", () => {
    expect(WHEEL_ACTIVITIES.length).toBeGreaterThanOrEqual(75);
  });

  it("has exactly the twelve briefed categories", () => {
    expect(WHEEL_CATEGORIES).toHaveLength(12);
    expect(WHEEL_CATEGORIES.map(c => c.label)).toEqual([
      "Solo Adventure", "Try Something New", "Faith", "Build a Skill",
      "Relationships", "Serve", "Money", "Health",
      "Rest & Reset", "Courage Zone", "Create", "Just For Fun",
    ]);
  });

  it("gives every category enough activities to survive a filter", () => {
    for (const cat of WHEEL_CATEGORIES) {
      const n = WHEEL_ACTIVITIES.filter(a => a.category === cat.id).length;
      expect(n).toBeGreaterThanOrEqual(7);
    }
  });

  it("uses unique ids", () => {
    expect(new Set(WHEEL_ACTIVITIES.map(a => a.id)).size).toBe(WHEEL_ACTIVITIES.length);
  });

  it("uses distinct wheel colors so segments stay tellable apart", () => {
    expect(new Set(WHEEL_CATEGORIES.map(c => c.color)).size).toBe(WHEEL_CATEGORIES.length);
  });

  it("bands every activity on all four filter axes", () => {
    const times  = TIME_OPTIONS.map(o => o.id);
    const costs  = COST_OPTIONS.map(o => o.id);
    const places = [...LOCATION_OPTIONS.map(o => o.id), "either"];
    const energy = ENERGY_OPTIONS.map(o => o.id);
    for (const a of WHEEL_ACTIVITIES) {
      expect(times).toContain(a.time);
      expect(costs).toContain(a.cost);
      expect(places).toContain(a.location);
      expect(energy).toContain(a.energy);
      expect(a.title.length).toBeGreaterThan(0);
      expect(a.detail.length).toBeGreaterThan(0);
    }
  });

  it("resolves activities and categories by id", () => {
    expect(activityById(WHEEL_ACTIVITIES[0].id)!.title).toBe(WHEEL_ACTIVITIES[0].title);
    expect(activityById("nope")).toBeNull();
    expect(categoryById("faith")!.label).toBe("Faith");
  });
});

// The single rule that separates Before+ from a couples app: this season is not
// a waiting room. Nothing in the library may frame it as one.
describe("solo framing", () => {
  const corpus = [
    ...WHEEL_ACTIVITIES.flatMap(a => [a.title, a.detail]),
    ...WHEEL_CATEGORIES.flatMap(c => [c.label, c.blurb]),
    WHEEL_TAGLINE,
  ].join(" ").toLowerCase();

  it("never mentions a partner, spouse, or couple", () => {
    for (const banned of ["your partner", "your spouse", "your future wife", "your future husband",
                          "couple", "boyfriend", "girlfriend", "date night"]) {
      expect(corpus).not.toContain(banned);
    }
  });

  it("never frames the season as waiting or preparation for marriage", () => {
    for (const banned of ["while you wait", "until you meet", "when you're married",
                          "before you're married", "for your future marriage", "someday you'll"]) {
      expect(corpus).not.toContain(banned);
    }
  });

  it("says this season is the point", () => {
    expect(WHEEL_TAGLINE).toBe("Your life is happening now. Go live it.");
  });

  it("carries no partner, couple, or shared field on an entry", () => {
    const json = JSON.stringify(makeEntry(WHEEL_ACTIVITIES[0], "saved")).toLowerCase();
    for (const banned of ["partner", "couple", "shared", "partneruid", "coupleid", "invite"]) {
      expect(json).not.toContain(banned);
    }
  });
});

describe("faith preference", () => {
  it("removes the Faith segment entirely when faith is off", () => {
    expect(visibleCategories(true)).toHaveLength(12);
    expect(visibleCategories(false)).toHaveLength(11);
    expect(visibleCategories(false).map(c => c.id)).not.toContain("faith");
  });

  it("removes faith activities from the pool, not just the segment", () => {
    expect(visibleActivities(false).some(a => a.category === "faith")).toBe(false);
    expect(visibleActivities(true).some(a => a.category === "faith")).toBe(true);
  });

  it("can never land on Faith when it's off", () => {
    for (let i = 0; i < 50; i++) {
      const r = spin(filters(), false, [], null, () => i / 50);
      expect(r!.category).not.toBe("faith");
    }
  });
});

describe("filters", () => {
  it("an empty axis restricts nothing", () => {
    expect(filterActivities(filters(), true)).toHaveLength(WHEEL_ACTIVITIES.length);
    expect(hasActiveFilters(filters())).toBe(false);
  });

  it("ANDs across axes and ORs within one", () => {
    const free = filterActivities(filters({ cost: ["free"] }), true);
    expect(free.every(a => a.cost === "free")).toBe(true);

    const freeOrLow = filterActivities(filters({ cost: ["free", "low"] }), true);
    expect(freeOrLow.length).toBeGreaterThan(free.length);

    const both = filterActivities(filters({ cost: ["free"], energy: ["low"] }), true);
    expect(both.every(a => a.cost === "free" && a.energy === "low")).toBe(true);
    expect(both.length).toBeLessThanOrEqual(free.length);
  });

  // Otherwise "at home" would hide every activity that works fine either way.
  it("treats `either` as matching whichever location was asked for", () => {
    const both = WHEEL_ACTIVITIES.find(a => a.location === "either")!;
    expect(matchesFilters(both, filters({ location: ["home"] }))).toBe(true);
    expect(matchesFilters(both, filters({ location: ["out"] }))).toBe(true);
  });

  it("counts and clears", () => {
    const f = filters({ time: ["quick"], cost: ["free", "low"] });
    expect(activeFilterCount(f)).toBe(3);
    expect(activeFilterCount(clearFilters())).toBe(0);
  });

  it("toggling twice deselects", () => {
    let f = filters();
    f = toggleFilter(f, "time", "quick");
    expect(f.time).toEqual(["quick"]);
    f = toggleFilter(f, "time", "quick");
    expect(f.time).toEqual([]);
  });

  it("leaves other axes untouched when one changes", () => {
    const f = toggleFilter(filters({ cost: ["free"] }), "energy", "low");
    expect(f.cost).toEqual(["free"]);
    expect(f.energy).toEqual(["low"]);
  });

  it("stays spinnable under every single-option filter", () => {
    const axes = [
      ...TIME_OPTIONS.map(o => filters({ time: [o.id] })),
      ...COST_OPTIONS.map(o => filters({ cost: [o.id] })),
      ...LOCATION_OPTIONS.map(o => filters({ location: [o.id] })),
      ...ENERGY_OPTIONS.map(o => filters({ energy: [o.id] })),
    ];
    for (const f of axes) expect(canSpin(f, true)).toBe(true);
  });

  it("reports honestly when a combination matches nothing", () => {
    // Find a genuinely empty combination rather than assuming one exists.
    const empty = filters({ time: ["full_day"], cost: ["moderate"], energy: ["high"], location: ["home"] });
    if (filterActivities(empty, true).length === 0) {
      expect(canSpin(empty, true)).toBe(false);
      expect(spin(empty, true, [], null)).toBeNull();
    }
  });
});

// The wheel visibly stops on a segment. If it could stop on a category with no
// matching activity, the pointer would be lying about what it just handed over.
describe("honest landing", () => {
  it("only lands on categories that still have a match", () => {
    const f = filters({ cost: ["moderate"] });
    const landable = landableCategories(f, true);
    for (const id of landable) {
      expect(filterActivities(f, true).some(a => a.category === id)).toBe(true);
    }
    for (let i = 0; i < 60; i++) {
      const r = spin(f, true, [], null, () => i / 60);
      expect(landable).toContain(r!.category);
      expect(r!.activity.category).toBe(r!.category);
    }
  });

  it("always hands back an activity from the category it landed on", () => {
    for (let i = 0; i < 40; i++) {
      const r = spin(filters(), true, [], null, () => i / 40)!;
      expect(r.activity.category).toBe(r.category);
    }
  });

  it("returns null rather than guessing when nothing matches", () => {
    expect(pickCategory([], null)).toBeNull();
    expect(pickActivity("faith", filters(), false, [])).toBeNull();
  });
});

describe("avoiding repeats", () => {
  it("does not land on the same category twice in a row", () => {
    const eligible = landableCategories(filters(), true);
    for (const lastCat of eligible) {
      for (let i = 0; i < 20; i++) {
        expect(pickCategory(eligible, lastCat, () => i / 20)).not.toBe(lastCat);
      }
    }
  });

  it("will repeat a category when it is the only one left", () => {
    expect(pickCategory(["money"], "money", first)).toBe("money");
  });

  it("skips recently seen activities", () => {
    const pool = WHEEL_ACTIVITIES.filter(a => a.category === "money");
    const recent = pool.slice(0, 3).map(a => a.id);
    const fresh = withoutRecent(pool, recent);
    expect(fresh.every(a => !recent.includes(a.id))).toBe(true);
  });

  it("would rather repeat than hand back nothing", () => {
    const pool = WHEEL_ACTIVITIES.filter(a => a.category === "money");
    const allSeen = pool.map(a => a.id);
    const out = withoutRecent(pool, allSeen);
    expect(out.length).toBeGreaterThan(0);
    // The single most recent is still avoided if anything else is available.
    expect(out.map(a => a.id)).not.toContain(allSeen[0]);
  });

  it("remembers a bounded window, most recent first", () => {
    let recent: string[] = [];
    for (const a of WHEEL_ACTIVITIES.slice(0, 30)) recent = pushRecent(recent, a.id);
    expect(recent).toHaveLength(RECENT_MEMORY);
    expect(recent[0]).toBe(WHEEL_ACTIVITIES[29].id);
  });

  it("does not duplicate an id already in the window", () => {
    let recent = pushRecent(pushRecent([], "a"), "b");
    recent = pushRecent(recent, "a");
    expect(recent).toEqual(["a", "b"]);
  });

  it("honours the recent list during a real spin", () => {
    const money = WHEEL_ACTIVITIES.filter(a => a.category === "money");
    const recent = money.slice(1).map(a => a.id);   // everything but the first
    const picked = pickActivity("money", filters(), true, recent, first);
    expect(picked!.id).toBe(money[0].id);
  });

  it("picks across the pool rather than always the same item", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 8; i++) {
      seen.add(pickActivity("health", filters(), true, [], () => i / 8)!.id);
    }
    expect(seen.size).toBeGreaterThan(1);
  });
});

describe("saving and completing", () => {
  const now = new Date(2026, 7, 9, 14, 30);
  const activity = WHEEL_ACTIVITIES[0];

  it("keys an entry by activity and local day", () => {
    const e = makeEntry(activity, "saved", now);
    expect(e.id).toBe(entryId(activity.id, "2026-08-09"));
  });

  // A future Memories timeline reads these entries. If the library were edited
  // later, a reference-only entry would silently rewrite what someone did.
  it("snapshots the activity rather than referencing it", () => {
    const e = makeEntry(activity, "saved", now);
    expect(e.title).toBe(activity.title);
    expect(e.detail).toBe(activity.detail);
    expect(e.time).toBe(activity.time);
    expect(e.cost).toBe(activity.cost);
    expect(e.category).toBe(activity.category);
    expect(e.activityId).toBe(activity.id);
  });

  it("saving is idempotent within a day, and distinct across days", () => {
    const a1 = makeEntry(activity, "saved", now);
    const a2 = makeEntry(activity, "saved", new Date(2026, 7, 9, 22, 0));
    const b  = makeEntry(activity, "saved", new Date(2026, 7, 10, 9, 0));
    expect(a1.id).toBe(a2.id);
    expect(b.id).not.toBe(a1.id);
  });

  it("stamps completion time only when completed", () => {
    expect(makeEntry(activity, "saved", now).completedAt).toBeUndefined();
    expect(makeEntry(activity, "completed", now).completedAt).toBeTruthy();
  });

  it("completing a saved entry keeps when they first decided to do it", () => {
    const saved = makeEntry(activity, "saved", now);
    const done  = withCompleted(saved, undefined, new Date(2026, 7, 9, 20, 0));
    expect(done.status).toBe("completed");
    expect(done.savedAt).toBe(saved.savedAt);
    expect(done.completedAt).toBeTruthy();
  });

  it("stores an optional reflection, trimmed and capped", () => {
    const e = makeEntry(activity, "completed", now);
    expect(withCompleted(e, "  Better than expected  ").reflection).toBe("Better than expected");
    expect(withCompleted(e, "   ").reflection).toBeUndefined();
    expect(withCompleted(e).reflection).toBeUndefined();
    expect(withCompleted(e, "x".repeat(900)).reflection!.length).toBeLessThanOrEqual(400);
  });

  it("knows what is saved today", () => {
    const entries = [makeEntry(activity, "saved", now)];
    expect(isSaved(entries, activity.id, now)).toBe(true);
    expect(isSaved(entries, "other_id", now)).toBe(false);
    // Yesterday's save is not today's save.
    expect(isSaved(entries, activity.id, new Date(2026, 7, 10))).toBe(false);
  });

  it("a completed entry no longer counts as saved", () => {
    const entries = [withCompleted(makeEntry(activity, "saved", now))];
    expect(isSaved(entries, activity.id, now)).toBe(false);
    expect(savedEntries(entries)).toHaveLength(0);
    expect(completedEntries(entries)).toHaveLength(1);
  });
});

describe("history", () => {
  const mk = (i: number, status: "saved" | "completed", iso: string): WheelEntry => ({
    ...makeEntry(WHEEL_ACTIVITIES[i], status),
    id: `e${i}`, savedAt: iso, ...(status === "completed" ? { completedAt: iso } : {}),
  });

  it("orders newest first", () => {
    const list = [
      mk(0, "completed", "2026-08-01T10:00:00.000Z"),
      mk(1, "completed", "2026-08-09T10:00:00.000Z"),
      mk(2, "completed", "2026-08-05T10:00:00.000Z"),
    ];
    expect(sortEntries(list).map(e => e.id)).toEqual(["e1", "e2", "e0"]);
  });

  it("counts completed activities per category, ignoring merely saved ones", () => {
    const money = WHEEL_ACTIVITIES.findIndex(a => a.category === "money");
    const list = [
      { ...mk(money, "completed", "2026-08-01T10:00:00.000Z"), category: "money" as const },
      { ...mk(money + 1, "completed", "2026-08-02T10:00:00.000Z"), category: "money" as const },
      { ...mk(money + 2, "saved", "2026-08-03T10:00:00.000Z"), category: "money" as const },
    ];
    expect(countByCategory(list).money).toBe(2);
  });

  it("seeds the no-repeat memory from real history", () => {
    const list = WHEEL_ACTIVITIES.slice(0, 20).map((a, i) => {
      const at = `2026-08-${String(i + 1).padStart(2, "0")}T10:00:00.000Z`;
      return { ...makeEntry(a, "completed"), id: `e${i}`, savedAt: at, completedAt: at };
    });
    const ids = recentIdsFrom(list);
    expect(ids).toHaveLength(RECENT_MEMORY);
    expect(ids[0]).toBe(WHEEL_ACTIVITIES[19].id);   // newest first
  });

  it("is swept on account deletion", () => {
    expect(USER_SUBCOLLECTIONS).toContain("growthWheel");
  });
});
