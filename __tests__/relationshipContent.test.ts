import { effectiveRelStatus, relContentFor, RELATIONSHIP_CONTENT } from "../lib/relationshipContent";

describe("effectiveRelStatus", () => {
  it("passes through the three personalized statuses", () => {
    expect(effectiveRelStatus("dating")).toBe("dating");
    expect(effectiveRelStatus("engaged")).toBe("engaged");
    expect(effectiveRelStatus("married")).toBe("married");
  });
  it("defaults broad/committed and missing types to married", () => {
    for (const t of ["solo", "couple", "friends", "family", "other", undefined, null] as any[]) {
      expect(effectiveRelStatus(t)).toBe("married");
    }
  });
});

describe("relContentFor flagship journey", () => {
  it("Dating → Preparing for Marriage (never Marriage Foundations)", () => {
    const c = relContentFor("dating");
    expect(c.flagship.title).toBe("Preparing for Marriage");
    expect(c.relationshipTopics).toContain("Preparing for Marriage");
    expect(c.relationshipTopics).not.toContain("Marriage Foundations");
  });
  it("Engaged → Marriage Preparation", () => {
    expect(relContentFor("engaged").flagship.title).toBe("Marriage Preparation");
  });
  it("Married → Marriage Foundations (never Preparing for Marriage)", () => {
    const c = relContentFor("married");
    expect(c.flagship.title).toBe("Marriage Foundations");
    expect(c.relationshipTopics).toContain("Marriage Foundations");
    expect(c.relationshipTopics).not.toContain("Preparing for Marriage");
  });
});

describe("faith emphasis personalization", () => {
  it("Dating faith emphasizes Christ-centered dating and purity", () => {
    expect(RELATIONSHIP_CONTENT.dating.faithEmphasis).toEqual(
      expect.arrayContaining(["Christ-Centered Dating", "Purity", "Preparing for Marriage"]),
    );
  });
  it("Married faith emphasizes serving together", () => {
    expect(RELATIONSHIP_CONTENT.married.faithEmphasis).toContain("Serving Together");
  });
});
