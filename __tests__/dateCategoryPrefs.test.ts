import {
  deriveWheelCategoriesFromActivities,
  combineCoupleCategories,
  poolCategoriesFor,
  LANDING_COLLAPSE,
  LANDABLE_CATEGORIES,
  PICKABLE_WHEEL_CATEGORIES,
} from "../lib/dateCategoryPrefs";

describe("deriveWheelCategoriesFromActivities", () => {
  it("maps activities to their wheel categories (deduped, PICKABLE order)", () => {
    // coffee → Food → food ; hiking → Outdoors → outdoors
    expect(deriveWheelCategoriesFromActivities(["hiking", "coffee"])).toEqual(["food", "outdoors"]);
  });

  it("dedupes categories from multiple same-category activities", () => {
    expect(deriveWheelCategoriesFromActivities(["coffee", "ice_cream", "pizza"])).toEqual(["food"]);
  });

  it("ignores custom and unknown activity ids", () => {
    expect(deriveWheelCategoriesFromActivities(["custom:Pottery class", "zzz_nope", "coffee"])).toEqual(["food"]);
  });

  it("returns [] for empty / nullish input", () => {
    expect(deriveWheelCategoriesFromActivities([])).toEqual([]);
    // @ts-expect-error runtime guard
    expect(deriveWheelCategoriesFromActivities(undefined)).toEqual([]);
  });
});

describe("combineCoupleCategories", () => {
  it("prioritizes categories both partners chose, still includes one-sided picks", () => {
    const combined = combineCoupleCategories({
      A: ["food", "outdoors"],
      B: ["food", "fun"],
    });
    // food is shared → weight 2 and ranked first; outdoors/fun one-sided → weight 1
    expect(combined).toEqual([
      { category: "food", weight: 2 },
      { category: "outdoors", weight: 1 },
      { category: "fun", weight: 1 },
    ]);
  });

  it("counts a category once per partner even if they list it twice", () => {
    expect(combineCoupleCategories({ A: ["food", "food"] })).toEqual([{ category: "food", weight: 1 }]);
  });

  it("degrades to all weight-1 when solo (one partner)", () => {
    const combined = combineCoupleCategories({ A: ["food", "fun"] });
    expect(combined.every(c => c.weight === 1)).toBe(true);
    expect(combined.map(c => c.category).sort()).toEqual(["food", "fun"]);
  });

  it("ignores invalid category ids and missing slots", () => {
    expect(combineCoupleCategories({ A: ["food", "not_a_cat"], B: undefined })).toEqual([
      { category: "food", weight: 1 },
    ]);
  });

  it("returns [] for an empty map", () => {
    expect(combineCoupleCategories({})).toEqual([]);
  });
});

describe("poolCategoriesFor", () => {
  it("includes the landed segment plus preferred categories that collapse into it", () => {
    // romantic & faith both collapse to "home"; food does not
    expect(poolCategoriesFor("home", ["romantic", "faith", "food"])).toEqual(["home", "romantic", "faith"]);
  });

  it("surfaces outdoors under the adventure segment", () => {
    expect(poolCategoriesFor("adventure", ["outdoors"])).toEqual(["adventure", "outdoors"]);
  });

  it("returns just the segment when no preferred category collapses into it", () => {
    expect(poolCategoriesFor("creative", ["food", "fun"])).toEqual(["creative"]);
  });
});

describe("taxonomy integrity", () => {
  it("every pickable category has a landing collapse target that is landable", () => {
    for (const { id } of PICKABLE_WHEEL_CATEGORIES) {
      const target = LANDING_COLLAPSE[id];
      expect(target).toBeDefined();
      expect(LANDABLE_CATEGORIES).toContain(target);
    }
  });
});
