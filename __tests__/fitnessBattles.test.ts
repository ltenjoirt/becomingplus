/**
 * Fitness battle catalog — the single source of truth for the category-first
 * Fitness flow. Verifies the spec'd categories/challenges, their exact order,
 * the Head-to-Head footnote, that the Step Challenge is NOT duplicated under
 * Cardio, and the structural contract that keeps the catalog expandable.
 */
import { FITNESS_CATEGORIES, fitnessCategory, fitnessChallenge } from "../constants/fitnessBattles";

describe("category order + copy (Phase 1)", () => {
  it("lists the six battle types in the exact spec order", () => {
    expect(FITNESS_CATEGORIES.map(c => c.title)).toEqual([
      "Fitness Challenge",
      "Personal Best",
      "Head-to-Head",
      "Endurance",
      "Cardio",
      "Strength",
    ]);
  });

  it("each category has an icon, a one-line description, and a detail title", () => {
    for (const c of FITNESS_CATEGORIES) {
      expect(typeof c.icon).toBe("string");
      expect(c.icon.length).toBeGreaterThan(0);
      expect(c.description.length).toBeGreaterThan(0);
      expect(c.detailTitle).toBe("Choose Your Challenge");
      expect(c.challenges.length).toBeGreaterThan(0);
    }
  });

  it("descriptions match the spec", () => {
    const byId = (id: string) => fitnessCategory(id)!;
    expect(byId("fitness_challenge").description).toBe("Complete the same fitness goal together.");
    expect(byId("personal_best").description).toBe("Beat your own previous record.");
    expect(byId("head_to_head").description).toBe("Compete directly against your partner.");
    expect(byId("endurance").description).toBe("See who can last the longest.");
    expect(byId("cardio").description).toBe("Walking, running, biking, and more.");
    expect(byId("strength").description).toBe("Weightlifting and gym-based challenges.");
  });
});

describe("category detail contents (Phase 2)", () => {
  const names = (id: string) => fitnessCategory(id)!.challenges.map(c => c.name);

  it("Fitness Challenge is a co-op goal list", () => {
    const cat = fitnessCategory("fitness_challenge")!;
    expect(cat.kind).toBe("coop");
    expect(names("fitness_challenge")).toEqual([
      "Complete 3 workouts this week",
      "Exercise 5 days in a row",
      "Stretch together for 10 minutes",
      "Complete a home workout together",
    ]);
  });

  it("Personal Best lists the six bodyweight exercises and is personal-best kind", () => {
    expect(fitnessCategory("personal_best")!.kind).toBe("personal_best");
    expect(names("personal_best")).toEqual(["Push-ups", "Squats", "Sit-ups", "Burpees", "Plank", "Jumping Jacks"]);
  });

  it("Head-to-Head lists the same exercises, is versus, and carries the subtle note", () => {
    const cat = fitnessCategory("head_to_head")!;
    expect(cat.kind).toBe("versus");
    expect(names("head_to_head")).toEqual(["Push-ups", "Squats", "Sit-ups", "Burpees", "Plank", "Jumping Jacks"]);
    expect(cat.footnote).toBe("Best for couples with similar fitness levels.");
  });

  it("only Head-to-Head has a footnote", () => {
    const withNote = FITNESS_CATEGORIES.filter(c => c.footnote);
    expect(withNote.map(c => c.id)).toEqual(["head_to_head"]);
  });

  it("Endurance is time-based holds", () => {
    const cat = fitnessCategory("endurance")!;
    expect(cat.kind).toBe("endurance");
    expect(names("endurance")).toEqual(["Plank", "Wall Sit", "Dead Hang", "Balance Hold"]);
    expect(cat.challenges.every(c => c.entry === "time")).toBe(true);
  });

  it("Cardio lists distance/time activities and does NOT include the Step Challenge", () => {
    expect(names("cardio")).toEqual(["Walk", "Run", "Bike", "Swim", "Hike"]);
    const mentionsSteps = fitnessCategory("cardio")!.challenges.some(c => /step/i.test(c.name) || /step/i.test(c.id));
    expect(mentionsSteps).toBe(false);
  });

  it("Strength lists gym lifts with manual weight+reps entry", () => {
    const cat = fitnessCategory("strength")!;
    expect(names("strength")).toEqual(["Bench Press", "Squat", "Deadlift", "Shoulder Press", "Dumbbell Curl"]);
    expect(cat.challenges.every(c => c.entry === "weight_reps")).toBe(true);
  });
});

describe("structural integrity (expandability contract)", () => {
  it("category ids are unique", () => {
    const ids = FITNESS_CATEGORIES.map(c => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("challenge ids are unique WITHIN each category", () => {
    for (const c of FITNESS_CATEGORIES) {
      const ids = c.challenges.map(ch => ch.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("every challenge has a name, icon, unit, entry type, and at least one positive goal", () => {
    for (const c of FITNESS_CATEGORIES) {
      for (const ch of c.challenges) {
        expect(ch.name.length).toBeGreaterThan(0);
        expect(ch.icon.length).toBeGreaterThan(0);
        expect(ch.unit.length).toBeGreaterThan(0);
        expect(["reps", "time", "distance", "weight_reps", "goal"]).toContain(ch.entry);
        expect(ch.goals.length).toBeGreaterThan(0);
        expect(ch.goals.every(g => g.value > 0 && g.label.length > 0)).toBe(true);
      }
    }
  });

  it("Personal Best and Head-to-Head share the SAME exercise ids (shared baseline/record)", () => {
    const pb = fitnessCategory("personal_best")!.challenges.map(c => c.id);
    const h2h = fitnessCategory("head_to_head")!.challenges.map(c => c.id);
    expect(pb).toEqual(h2h);
    expect(pb).toContain("gym_pushups"); // preserves existing baseline keys
  });

  it("lookups resolve categories and challenges", () => {
    expect(fitnessCategory("cardio")!.title).toBe("Cardio");
    expect(fitnessCategory("nope")).toBeUndefined();
    expect(fitnessChallenge("str_deadlift")!.name).toBe("Deadlift");
    expect(fitnessChallenge("nope")).toBeUndefined();
  });
});
