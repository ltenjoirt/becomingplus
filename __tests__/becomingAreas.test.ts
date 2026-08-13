import {
  BECOMING_AREAS, BECOMING_AREA_IDS, becomingArea, isBecomingAreaId,
  CORE_AREA_TO_BECOMING, WHEEL_CATEGORY_TO_BECOMING, WHEEL_ACTIVITY_AREA_OVERRIDES,
  GROW_TODAY_CATEGORY_TO_BECOMING, QUESTION_TOPIC_TO_BECOMING,
  MEMORY_CATEGORY_TO_BECOMING,
  becomingAreaForActivity, coreAreasFor, wheelCategoriesFor,
  growTodayCategoriesFor, questionTopicsFor,
  WHEEL_ACTIVITY_COUNT_BY_AREA, AREAS_WITHOUT_WHEEL_ACTIONS,
  AREAS_NEEDING_MORE_ACTIONS, MIN_ACTIONS_PER_AREA,
  migrateGrowthAreas, areasInOrder,
  type BecomingAreaId,
} from "../constants/becomingAreas";
import { CORE_AREA_IDS } from "../constants/coreAreas";
import { WHEEL_CATEGORIES, WHEEL_ACTIVITIES } from "../constants/growthWheelContent";
import { GROW_TODAY_ITEMS } from "../constants/growTodayContent";
import { DATING_QUESTIONS } from "../constants/datingQuestions";
import { MEMORY_CATEGORIES } from "../constants/singleSeasonContent";

// ── The vocabulary itself ────────────────────────────────────────────────────

describe("the twelve areas", () => {
  it("is exactly the twelve the brief names, in order", () => {
    expect(BECOMING_AREA_IDS).toEqual([
      "faith", "character", "family", "friendship", "health", "discipline",
      "work", "learning", "finances", "relationships", "future_marriage", "purpose",
    ]);
  });

  it("has no duplicate ids", () => {
    expect(new Set(BECOMING_AREA_IDS).size).toBe(BECOMING_AREAS.length);
  });

  it("gives every area a title, blurb, question, icon, tint and covers", () => {
    for (const a of BECOMING_AREAS) {
      expect(a.title.length).toBeGreaterThan(0);
      expect(a.blurb.length).toBeGreaterThan(0);
      expect(a.question.endsWith("?")).toBe(true);
      expect(a.icon).toMatch(/-outline$/);
      expect(a.tint).toMatch(/^#[0-9A-F]{6}$/i);
      expect(a.covers.length).toBeGreaterThan(0);
    }
  });

  it("looks areas up by id and rejects anything else", () => {
    expect(becomingArea("faith")?.title).toBe("Faith");
    expect(isBecomingAreaId("purpose")).toBe(true);
    expect(isBecomingAreaId("know_yourself")).toBe(false);
    expect(isBecomingAreaId("toString")).toBe(false); // prototype keys aren't ids
  });

  it("returns chosen areas in canonical order, not the order asked for", () => {
    expect(areasInOrder(["purpose", "faith"]).map(a => a.id)).toEqual(["faith", "purpose"]);
  });
});

// ── Fewer choices on the surface, depth underneath ───────────────────────────

describe("narrow words stay underneath, never on the surface", () => {
  // The explicit product instruction: do not create user-facing categories just
  // because existing content uses these words.
  const NARROW = ["communication", "conflict", "intimacy", "know yourself", "boundaries"];

  it("promotes none of them to an area", () => {
    for (const word of NARROW) {
      expect(BECOMING_AREA_IDS).not.toContain(word.replace(/ /g, "_"));
      expect(BECOMING_AREAS.map(a => a.title.toLowerCase())).not.toContain(word);
    }
  });

  it("still covers every one of them underneath some area", () => {
    const allCovers = BECOMING_AREAS.flatMap(a => a.covers);
    for (const word of NARROW) expect(allCovers).toContain(word);
  });
});

describe("the marriage-terminal framing is gone", () => {
  it("makes Future Marriage one area among twelve", () => {
    expect(BECOMING_AREA_IDS).toContain("future_marriage");
    expect(BECOMING_AREAS.length).toBe(12);
  });

  it("never describes this season as waiting", () => {
    const corpus = BECOMING_AREAS
      .flatMap(a => [a.title, a.blurb, a.question, ...a.covers])
      .join(" ").toLowerCase();
    for (const banned of [
      "while you wait", "until you meet", "your spouse",
      "your partner", "readiness score", "before you're married",
    ]) {
      expect(corpus).not.toContain(banned);
    }
    // "waiting room" is deliberately NOT banned — Purpose names it in order to
    // reject it ("rather than treating it as a waiting room"), which is the
    // philosophy stated, not violated.
    expect(becomingArea("purpose")!.blurb).toContain("rather than treating it as a waiting room");
  });
});

// ── Every legacy vocabulary resolves ─────────────────────────────────────────

describe("tag maps are total and land on real areas", () => {
  const totality = (name: string, keys: string[], map: Record<string, BecomingAreaId | null>) => {
    it(`${name}: every key has an entry`, () => {
      for (const k of keys) expect(Object.keys(map)).toContain(k);
      expect(Object.keys(map).sort()).toEqual([...keys].sort());
    });
    it(`${name}: every value is a real area (or a deliberate null)`, () => {
      for (const v of Object.values(map)) {
        if (v !== null) expect(BECOMING_AREA_IDS).toContain(v);
      }
    });
  };

  totality("core areas", [...CORE_AREA_IDS], CORE_AREA_TO_BECOMING);
  totality("wheel categories", WHEEL_CATEGORIES.map(c => c.id), WHEEL_CATEGORY_TO_BECOMING);
  totality("memory categories", MEMORY_CATEGORIES.map(c => c.id), MEMORY_CATEGORY_TO_BECOMING);

  it("grow today: covers every category the corpus actually uses", () => {
    for (const item of GROW_TODAY_ITEMS) {
      expect(GROW_TODAY_CATEGORY_TO_BECOMING[item.category]).toBeDefined();
    }
  });

  it("dating toolkit: covers every topic the question library actually uses", () => {
    for (const q of DATING_QUESTIONS) {
      for (const t of q.topics) expect(QUESTION_TOPIC_TO_BECOMING[t]).toBeDefined();
    }
  });

  it("only `other` memories resolve to nothing", () => {
    const nulls = Object.entries(MEMORY_CATEGORY_TO_BECOMING)
      .filter(([, v]) => v === null).map(([k]) => k);
    expect(nulls).toEqual(["other"]);
  });
});

describe("every one of the 96 wheel activities resolves to exactly one area", () => {
  it("resolves all of them", () => {
    for (const a of WHEEL_ACTIVITIES) {
      expect(BECOMING_AREA_IDS).toContain(becomingAreaForActivity(a.id, a.category));
    }
  });

  it("counts add back up to the full library", () => {
    const total = Object.values(WHEEL_ACTIVITY_COUNT_BY_AREA).reduce((s, n) => s + n, 0);
    expect(total).toBe(WHEEL_ACTIVITIES.length);
  });

  it("lets an activity override its category when its own text says otherwise", () => {
    // "relationships" is the category; the activity is plainly about a parent.
    expect(WHEEL_CATEGORY_TO_BECOMING.relationships).toBe("relationships");
    expect(becomingAreaForActivity("rel_parent", "relationships")).toBe("family");
    expect(becomingAreaForActivity("rel_friend_meal", "relationships")).toBe("friendship");
  });

  it("only overrides activities that really exist", () => {
    const ids = new Set(WHEEL_ACTIVITIES.map(a => a.id));
    for (const id of Object.keys(WHEEL_ACTIVITY_AREA_OVERRIDES)) expect(ids.has(id)).toBe(true);
  });
});

// ── Reverse lookups ──────────────────────────────────────────────────────────

describe("reverse lookups", () => {
  it("round-trips every core area", () => {
    for (const id of CORE_AREA_IDS) {
      expect(coreAreasFor(CORE_AREA_TO_BECOMING[id])).toContain(id);
    }
  });

  it("collapses know_yourself and becoming onto character together", () => {
    expect(coreAreasFor("character").sort()).toEqual(["becoming", "know_yourself"]);
  });

  it("returns an empty list — not undefined — for an area no legacy vocabulary had", () => {
    expect(coreAreasFor("friendship")).toEqual([]);
    expect(coreAreasFor("work")).toEqual([]);
    expect(wheelCategoriesFor("work")).toEqual([]);
  });

  it("finds the content that does exist", () => {
    expect(wheelCategoriesFor("health")).toEqual(expect.arrayContaining(["health", "rest"]));
    expect(growTodayCategoriesFor("discipline")).toEqual(expect.arrayContaining(["discipline", "habits"]));
    expect(questionTopicsFor("work")).toEqual(["career"]);
  });
});

// ── The coverage gap this phase exists to surface ────────────────────────────

describe("Becoming Action coverage", () => {
  // These assertions are deliberately exact. If a later phase adds content for
  // one of these areas the test fails, the constant is updated, and the gap is
  // acknowledged rather than quietly closed.

  it("has no action library at all for discipline, work, or future marriage", () => {
    expect([...AREAS_WITHOUT_WHEEL_ACTIONS].sort())
      .toEqual(["discipline", "future_marriage", "work"]);
  });

  it("cannot yet carry a week of focus for five of the twelve areas", () => {
    expect([...AREAS_NEEDING_MORE_ACTIONS].sort())
      .toEqual(["discipline", "family", "friendship", "future_marriage", "work"]);
  });

  it("puts relationships exactly on the threshold, not above it", () => {
    // Four actions clears the bar by one activity. Worth knowing before B4
    // treats it as comfortably covered.
    expect(WHEEL_ACTIVITY_COUNT_BY_AREA.relationships).toBe(MIN_ACTIONS_PER_AREA);
  });

  it("records where the library's mass actually sits", () => {
    // The wheel was written as a solo-activity library, not an area library.
    expect(WHEEL_ACTIVITY_COUNT_BY_AREA).toEqual({
      health: 24, character: 16, learning: 16, purpose: 16,
      faith: 8, finances: 8, relationships: 4, friendship: 3, family: 1,
      discipline: 0, work: 0, future_marriage: 0,
    });
  });

  it("is thinnest in exactly the areas the brief's own examples use", () => {
    // "Call one of your parents today" (FAMILY) and "Encourage a friend"
    // (FRIENDSHIP) are the brief's worked examples. Both are near-empty.
    expect(WHEEL_ACTIVITY_COUNT_BY_AREA.family).toBeLessThan(MIN_ACTIONS_PER_AREA);
    expect(WHEEL_ACTIVITY_COUNT_BY_AREA.friendship).toBeLessThan(MIN_ACTIONS_PER_AREA);
  });
});

// ── Migration ────────────────────────────────────────────────────────────────

describe("migrating a stored growthAreas value", () => {
  it("translates the old vocabulary", () => {
    expect(migrateGrowthAreas(["faith", "money", "family_background"]))
      .toEqual(["faith", "finances", "family"]);
  });

  it("passes through values already in the new vocabulary", () => {
    expect(migrateGrowthAreas(["friendship", "work"])).toEqual(["friendship", "work"]);
  });

  it("handles a mixed array from a partial rollout", () => {
    expect(migrateGrowthAreas(["know_yourself", "health", "money"]))
      .toEqual(["character", "health", "finances"]);
  });

  it("dedupes the two core areas that collapse together", () => {
    expect(migrateGrowthAreas(["know_yourself", "becoming"])).toEqual(["character"]);
  });

  it("preserves the order the user chose", () => {
    expect(migrateGrowthAreas(["future", "faith"])).toEqual(["purpose", "faith"]);
  });

  it("drops unknown values instead of guessing", () => {
    expect(migrateGrowthAreas(["faith", "datenight", ""])).toEqual(["faith"]);
  });

  it("survives null, undefined and empty", () => {
    expect(migrateGrowthAreas(null)).toEqual([]);
    expect(migrateGrowthAreas(undefined)).toEqual([]);
    expect(migrateGrowthAreas([])).toEqual([]);
  });

  it("maps every possible onboarding answer to something", () => {
    expect(migrateGrowthAreas(CORE_AREA_IDS).length).toBeGreaterThan(0);
    for (const id of CORE_AREA_IDS) expect(migrateGrowthAreas([id])).toHaveLength(1);
  });
});
