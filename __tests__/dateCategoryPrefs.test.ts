import {
  deriveWheelCategoriesFromActivities,
  computeCoupleInterests,
  combineInterestCategories,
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

describe("computeCoupleInterests", () => {
  it("splits into shared (both) vs partner-only (one) with a union", () => {
    // A: coffee, hiking ; B: coffee, bowling → shared coffee; partner-only hiking+bowling
    const { combined, shared, partnerOnly } = computeCoupleInterests({
      A: ["coffee", "hiking"],
      B: ["coffee", "bowling"],
    });
    expect(shared).toEqual(["coffee"]);
    expect(partnerOnly.sort()).toEqual(["bowling", "hiking"]);
    expect(combined.sort()).toEqual(["bowling", "coffee", "hiking"]);
  });

  it("treats solo picks as one-sided (no partner to share with)", () => {
    const { shared, partnerOnly, combined } = computeCoupleInterests({ A: ["coffee", "hiking"] });
    expect(shared).toEqual([]);
    expect(partnerOnly.sort()).toEqual(["coffee", "hiking"]);
    expect(combined.sort()).toEqual(["coffee", "hiking"]);
  });

  it("returns empty profile for no interests", () => {
    expect(computeCoupleInterests({})).toEqual({ combined: [], shared: [], partnerOnly: [] });
  });
});

describe("combineInterestCategories", () => {
  it("weights shared-interest categories above partner-only ones", () => {
    // coffee → food (shared, weight 2) ; hiking → outdoors (partner-only, weight 1)
    const weighted = combineInterestCategories(["coffee"], ["hiking"]);
    expect(weighted).toEqual([
      { category: "food", weight: 2 },
      { category: "outdoors", weight: 1 },
    ]);
  });

  it("keeps the higher weight when a category is in both buckets", () => {
    // pizza (shared) and coffee (partner-only) both → food; food should stay weight 2
    const weighted = combineInterestCategories(["pizza"], ["coffee"]);
    expect(weighted).toEqual([{ category: "food", weight: 2 }]);
  });

  it("returns [] when there are no interests", () => {
    expect(combineInterestCategories([], [])).toEqual([]);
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
