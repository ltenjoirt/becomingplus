import {
  RELATIONSHIP_STAGES, BEFORE_PLUS_REASONS, GROWTH_AREA_OPTIONS,
  FUTURE_MARRIAGE_VALUES, MAX_MARRIAGE_VALUES, READINESS_SCALE, FAITH_OPTIONS,
  ONBOARDING_COPY, faithEnabled, faithProminent, relationshipTypeForStage,
  FIRST_NAME_MAX, firstNameFromDisplayName,
} from "../constants/onboardingContent";
import { effectiveRelStatus } from "../lib/relationshipContent";
import { CORE_AREA_IDS } from "../constants/coreAreas";

describe("onboarding content", () => {
  it("offers every relationship stage from the brief, including an opt-out", () => {
    expect(RELATIONSHIP_STAGES.map(s => s.id)).toEqual(
      ["single", "dating", "serious", "engaged", "prefer_not_to_say"],
    );
  });

  it("offers all eight reasons and all twelve marriage values", () => {
    expect(BEFORE_PLUS_REASONS).toHaveLength(8);
    expect(FUTURE_MARRIAGE_VALUES).toHaveLength(12);
  });

  it("caps future-marriage values at three", () => {
    expect(MAX_MARRIAGE_VALUES).toBe(3);
  });

  it("uses a 1-5 readiness scale anchored at both ends", () => {
    expect(READINESS_SCALE.map(r => r.value)).toEqual([1, 2, 3, 4, 5]);
    expect(READINESS_SCALE[0].label).toBe("Not prepared yet");
    expect(READINESS_SCALE[4].label).toBe("Very prepared");
  });

  // The tie between what a user says they want and how content is later
  // attributed: growth-area ids ARE core-area ids, so nothing needs mapping.
  it("growth areas are exactly the nine core areas", () => {
    expect(GROWTH_AREA_OPTIONS).toHaveLength(9);
    expect(GROWTH_AREA_OPTIONS.map(o => o.id).sort()).toEqual([...CORE_AREA_IDS].sort());
  });

  it("faith question offers three options and never asks denomination", () => {
    expect(FAITH_OPTIONS.map(o => o.id)).toEqual(["yes", "sometimes", "no"]);
    const text = JSON.stringify(FAITH_OPTIONS) + ONBOARDING_COPY.faith.question;
    for (const word of ["denomination", "church", "Catholic", "Baptist", "Protestant"]) {
      expect(text.toLowerCase()).not.toContain(word.toLowerCase());
    }
  });

  it("faith gating: yes and sometimes enable content, only yes is prominent", () => {
    expect(faithEnabled("yes")).toBe(true);
    expect(faithEnabled("sometimes")).toBe(true);
    expect(faithEnabled("no")).toBe(false);
    expect(faithEnabled(undefined)).toBe(false);

    expect(faithProminent("yes")).toBe(true);
    expect(faithProminent("sometimes")).toBe(false);
    expect(faithProminent("no")).toBe(false);
  });
});

describe("onboarding copy is solo-only", () => {
  // The product rule, enforced: no copy may imply the user ALREADY has someone.
  //
  // "spouse" on its own is deliberately allowed — "What kind of spouse am I
  // becoming?" and "become a better future spouse" are the product's own
  // language about a FUTURE marriage, which is the whole point. What's banned
  // is present-tense possession of a partner.
  const BANNED = [
    "your partner", "a partner", "your spouse", "husband", "wife",
    "boyfriend", "girlfriend", "fiancé", "fiancee",
    "your relationship", "both of you", "pair with", "couple",
  ];

  const allCopy = JSON.stringify([
    ONBOARDING_COPY, RELATIONSHIP_STAGES, BEFORE_PLUS_REASONS,
    GROWTH_AREA_OPTIONS, FUTURE_MARRIAGE_VALUES, READINESS_SCALE, FAITH_OPTIONS,
  ]).toLowerCase();

  it.each(BANNED)("never says %s", (word) => {
    expect(allCopy).not.toContain(word.toLowerCase());
  });

  it("keeps the product's central question verbatim", () => {
    expect(ONBOARDING_COPY.commitment.question).toBe("What kind of spouse am I becoming?");
  });

  it("welcome screen carries the brief's headline and CTA", () => {
    expect(ONBOARDING_COPY.welcome.headline).toBe("Prepare for marriage before marriage.");
    expect(ONBOARDING_COPY.welcome.cta).toBe("Get Started");
    expect(ONBOARDING_COPY.commitment.cta).toBe("Start My Journey");
  });
});

// ── The routing gate ─────────────────────────────────────────────────────────
// Mirrors app/_layout.tsx's `beforePlusOnboardingDone`. Both conditions are
// required, which is what migrates users forward from the old build.
const gate = (onboardingComplete: boolean, user: { onboardingCompleted?: boolean } | null) =>
  onboardingComplete && user?.onboardingCompleted === true;

describe("onboarding gate", () => {
  it("brand-new user sees onboarding", () => {
    expect(gate(false, null)).toBe(false);
  });

  it("user who finished Before+ onboarding does NOT see it again", () => {
    expect(gate(true, { onboardingCompleted: true })).toBe(true);
  });

  it("user migrating from the old build DOES see the new onboarding once", () => {
    // Finished the legacy Us+ wizard: local flag set, Before+ flag absent.
    expect(gate(true, {})).toBe(false);
  });

  it("a completed profile without the session flag still re-runs onboarding", () => {
    expect(gate(false, { onboardingCompleted: true })).toBe(false);
  });
});

describe("stage → content personalization", () => {
  it("maps each stage onto a content set without granting partner features", () => {
    expect(relationshipTypeForStage("single")).toBe("single");
    expect(relationshipTypeForStage("dating")).toBe("dating");
    expect(relationshipTypeForStage("serious")).toBe("dating");
    expect(relationshipTypeForStage("engaged")).toBe("engaged");
    expect(relationshipTypeForStage("prefer_not_to_say")).toBe("solo");
    expect(relationshipTypeForStage(null)).toBe("solo");
  });

  it("never yields a married content set — Before+ is pre-marriage", () => {
    for (const s of RELATIONSHIP_STAGES) {
      expect(relationshipTypeForStage(s.id)).not.toBe("married");
    }
  });

  it("every mapped value resolves to a real content track", () => {
    for (const s of RELATIONSHIP_STAGES) {
      const t = relationshipTypeForStage(s.id);
      expect(["single", "dating", "engaged"]).toContain(effectiveRelStatus(t));
    }
  });
});

describe("first name", () => {
  it("asks only for a first name — nothing else", () => {
    const copy = JSON.stringify(ONBOARDING_COPY.name).toLowerCase();
    for (const field of ["last name", "surname", "birthday", "date of birth",
                         "address", "phone", "gender"]) {
      expect(copy).not.toContain(field);
    }
    expect(ONBOARDING_COPY.name.question).toBe("What should we call you?");
    expect(ONBOARDING_COPY.name.placeholder).toBe("First name");
  });

  it("prefills from an account display name by taking only the first token", () => {
    expect(firstNameFromDisplayName("Andrew McKenzie")).toBe("Andrew");
    expect(firstNameFromDisplayName("  Andrew  ")).toBe("Andrew");
    expect(firstNameFromDisplayName("Mary Jane Watson")).toBe("Mary");
  });

  it("prefill is empty when the account has no usable name", () => {
    expect(firstNameFromDisplayName(undefined)).toBe("");
    expect(firstNameFromDisplayName(null)).toBe("");
    expect(firstNameFromDisplayName("   ")).toBe("");
  });

  it("caps an absurdly long display name", () => {
    expect(firstNameFromDisplayName("x".repeat(200)).length).toBe(FIRST_NAME_MAX);
  });
});

// Mirrors normalizeProfile / userDisplayName in context/UserContext.
const displayName = (u: { firstName?: string; name?: string } | null) =>
  u?.firstName?.trim() || u?.name?.trim() || "You";

describe("visible name", () => {
  it("uses the first name once one exists", () => {
    expect(displayName({ firstName: "Andrew", name: "" })).toBe("Andrew");
    expect(displayName({ firstName: "Andrew", name: "Stale" })).toBe("Andrew");
  });

  it("falls back to You only when there is genuinely no name", () => {
    expect(displayName({ name: "" })).toBe("You");
    expect(displayName({})).toBe("You");
    expect(displayName(null)).toBe("You");
  });

  it("an empty legacy name never renders blank", () => {
    // `name ?? "You"` would yield "" here; the helper must not.
    expect(displayName({ name: "" })).not.toBe("");
  });
});
