import {
  isJourneyActivity,
  isActivePersonalJourney,
  findActivePersonalJourney,
  JOURNEY_EXEMPT_ACTIVITIES,
} from "../lib/journeys";

// Minimal Challenge-shaped factory — only the fields the classifier reads.
const ch = (over: any = {}): any => ({
  id: "c1", mode: "grow_together", status: "active", archived: false,
  growActivity: "book", title: "Trust", ...over,
});

describe("isJourneyActivity", () => {
  it("counts focused journey activities", () => {
    for (const a of ["book", "datenight", "home", "custom_gt", "adventure", "volunteer", "family"]) {
      expect(isJourneyActivity(a)).toBe(true);
    }
  });
  it("exempts daily habits and fitness", () => {
    for (const a of JOURNEY_EXEMPT_ACTIVITIES) expect(isJourneyActivity(a)).toBe(false);
    expect(isJourneyActivity("devotional")).toBe(false);
    expect(isJourneyActivity("gratitude")).toBe(false);
    expect(isJourneyActivity("walk")).toBe(false);
  });
  it("is false for missing activity", () => {
    expect(isJourneyActivity(undefined)).toBe(false);
    expect(isJourneyActivity(null)).toBe(false);
    expect(isJourneyActivity("")).toBe(false);
  });
});

describe("isActivePersonalJourney", () => {
  it("true for an active, non-archived grow_together journey", () => {
    expect(isActivePersonalJourney(ch())).toBe(true);
  });
  it("false when archived, not active, wrong mode, or exempt activity", () => {
    expect(isActivePersonalJourney(ch({ archived: true }))).toBe(false);
    expect(isActivePersonalJourney(ch({ status: "completed" }))).toBe(false);
    expect(isActivePersonalJourney(ch({ mode: "compete" }))).toBe(false);
    expect(isActivePersonalJourney(ch({ growActivity: "gratitude" }))).toBe(false);
    expect(isActivePersonalJourney(ch({ growActivity: "walk" }))).toBe(false);
  });
});

describe("findActivePersonalJourney", () => {
  it("returns the one focused journey, ignoring exempt/inactive ones", () => {
    const list = [
      ch({ id: "dev", growActivity: "devotional" }),
      ch({ id: "walk", growActivity: "walk" }),
      ch({ id: "arch", growActivity: "home", archived: true }),
      ch({ id: "book", growActivity: "book", title: "Communication" }),
    ];
    expect(findActivePersonalJourney(list)?.id).toBe("book");
  });
  it("returns null when only exempt journeys are active", () => {
    const list = [ch({ growActivity: "devotional" }), ch({ growActivity: "gratitude" })];
    expect(findActivePersonalJourney(list)).toBeNull();
  });
});
