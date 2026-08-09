import { effectiveRelStatus, relContentFor, RELATIONSHIP_CONTENT } from "../lib/relationshipContent";

describe("effectiveRelStatus", () => {
  it("passes through the three personalized statuses", () => {
    expect(effectiveRelStatus("single")).toBe("single");
    expect(effectiveRelStatus("dating")).toBe("dating");
    expect(effectiveRelStatus("engaged")).toBe("engaged");
  });
  it("defaults broad and missing types to single", () => {
    for (const t of ["solo", "other", undefined, null] as any[]) {
      expect(effectiveRelStatus(t)).toBe("single");
    }
  });
  it("never resolves to a married track — Before+ is not for married users", () => {
    for (const t of ["single", "dating", "engaged", "solo", "other", undefined, null] as any[]) {
      expect(effectiveRelStatus(t)).not.toBe("married");
    }
  });
});

describe("relContentFor flagship journey", () => {
  it("Single → Becoming Ready", () => {
    const c = relContentFor("single");
    expect(c.flagship.title).toBe("Becoming Ready");
    expect(c.relationshipTopics).toContain("Becoming Ready");
  });
  it("Dating → Preparing for Marriage", () => {
    const c = relContentFor("dating");
    expect(c.flagship.title).toBe("Preparing for Marriage");
    expect(c.relationshipTopics).toContain("Preparing for Marriage");
  });
  it("Engaged → Marriage Preparation", () => {
    expect(relContentFor("engaged").flagship.title).toBe("Marriage Preparation");
  });
});

describe("faith emphasis personalization", () => {
  it("Single faith emphasizes identity and preparation", () => {
    expect(RELATIONSHIP_CONTENT.single.faithEmphasis).toEqual(
      expect.arrayContaining(["Identity in Christ", "Becoming the Right Person"]),
    );
  });
  it("Dating faith emphasizes Christ-centered dating and purity", () => {
    expect(RELATIONSHIP_CONTENT.dating.faithEmphasis).toEqual(
      expect.arrayContaining(["Christ-Centered Dating", "Purity", "Preparing for Marriage"]),
    );
  });
});
