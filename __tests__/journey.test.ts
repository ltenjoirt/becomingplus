import {
  JOURNEY_MODULES, MODULE_WHO_I_AM, modulesForArea, moduleById, lessonById,
  areasWithContent, stepsFor, learnBlocksFor, ALL_STEPS, STEP_LABEL,
  PRODUCT_PROMISE, NOT_A_DIAGNOSIS, PRIVATE_NOTE,
  JOURNEY_HEADER, JOURNEY_SUBHEADER,
  BECOMING_STATEMENT_COPY, BECOMING_STATEMENT_MAX,
  type Lesson, type LearnBlock,
} from "../constants/journeyContent";
import {
  withLessonSaved, isLessonComplete, savedAnswers, savedTakeaway,
  engagementForArea, journeyEngagement, totalLessonsInArea,
  nextLesson, isModuleComplete, inProgressModules,
  makeStatement, withStatementEdited, speakLifeCandidates,
  type JourneyProgress,
} from "../lib/journey";
import { BECOMING_AREA_IDS, isBecomingAreaId } from "../constants/becomingAreas";
import { USER_SUBCOLLECTIONS } from "../constants/userSubcollections";

const T  = new Date("2026-08-09T10:00:00");
const T2 = new Date("2026-09-01T10:00:00");
const L  = MODULE_WHO_I_AM.lessons;
const base = (lessonId: string) =>
  ({ areaId: "character" as const, moduleId: MODULE_WHO_I_AM.id, lessonId });

// ── Structure ────────────────────────────────────────────────────────────────

describe("the content model", () => {
  it("supports the five steps", () => {
    expect(ALL_STEPS).toEqual(["learn", "reflect", "apply", "check", "takeaway"]);
    for (const s of ALL_STEPS) expect(STEP_LABEL[s].length).toBeGreaterThan(0);
  });

  it("derives only the steps a lesson actually declares", () => {
    // Lesson 1 has no APPLY and no CHECK — neither should be rendered.
    expect(stepsFor(L[0])).toEqual(["learn", "reflect", "takeaway"]);
    expect(stepsFor(L[1])).toEqual(["learn", "reflect", "check", "takeaway"]);
    expect(stepsFor(L[2])).toEqual(["learn", "reflect", "apply", "takeaway"]);
  });

  it("always includes LEARN", () => {
    for (const m of JOURNEY_MODULES) for (const l of m.lessons) {
      expect(stepsFor(l)[0]).toBe("learn");
      expect(l.learn.length).toBeGreaterThan(0);
    }
  });

  it("files every module under a real Becoming area", () => {
    for (const m of JOURNEY_MODULES) expect(isBecomingAreaId(m.areaId)).toBe(true);
  });

  it("gives every lesson a unique id, a summary and an honest length", () => {
    const ids = JOURNEY_MODULES.flatMap(m => m.lessons.map(l => l.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const m of JOURNEY_MODULES) for (const l of m.lessons) {
      expect(l.summary.length).toBeGreaterThan(5);
      expect(l.minutes).toBeGreaterThanOrEqual(3);
      expect(l.minutes).toBeLessThanOrEqual(7);
    }
  });

  it("looks modules and lessons up by id", () => {
    expect(moduleById("char_m1")?.title).toBe("Who I Am → Who I'm Becoming");
    expect(lessonById(L[1].id)?.module.id).toBe("char_m1");
    expect(lessonById("nope")).toBeUndefined();
  });

  it("still builds exactly one AREA — Formation added modules, not areas", () => {
    expect(areasWithContent()).toEqual(["character"]);
    expect(modulesForArea("finances")).toHaveLength(0);
  });

  it("carries the first module plus the three Formation modules", () => {
    expect(modulesForArea("character").map(m => m.id))
      .toEqual(["char_m1", "char_m2", "char_m3", "char_m4"]);
  });
});

describe("the first module", () => {
  it("is Who I Am → Who I'm Becoming, with three lessons", () => {
    expect(MODULE_WHO_I_AM.lessons).toHaveLength(3);
    expect(L.map(l => l.title)).toEqual([
      "The Person You Are Today", "Notice the Pattern", "Choose Who You're Becoming",
    ]);
  });

  it("opens with the briefed intro", () => {
    expect(MODULE_WHO_I_AM.intro).toBe(
      "You can't intentionally become someone different if you never stop to understand who you are today.");
  });

  it("ends in the Becoming Statement", () => {
    expect(MODULE_WHO_I_AM.capstone).toBe("becoming_statement");
  });

  it("asks lesson 1's two reflection questions", () => {
    const qs = L[0].reflect!.map(r => r.question);
    expect(qs[0]).toBe("What are three qualities you genuinely appreciate about yourself?");
    expect(qs[1]).toBe("What are three areas where you know you need to grow?");
  });

  it("asks lesson 2's two reflection questions", () => {
    const qs = L[1].reflect!.map(r => r.question);
    expect(qs[0]).toBe("When things don't go your way, what pattern tends to show up?");
    expect(qs[1]).toBe("Where do you think that pattern came from?");
  });

  it("teaches the central concept of lesson 1", () => {
    const principles = L[0].learn.filter(b => b.kind === "principle") as any[];
    expect(principles.some(p => /repeatedly practiced/i.test(p.body))).toBe(true);
  });

  it("covers every influence on identity the brief listed", () => {
    const corpus = JSON.stringify(L[0].learn).toLowerCase();
    for (const t of ["believe", "habit", "environment", "experience",
                     "relationship", "choice", "tell yourself"]) {
      expect(corpus).toContain(t);
    }
  });

  it("names both costly and healthy patterns in lesson 2", () => {
    const corpus = JSON.stringify(L[1].learn).toLowerCase();
    for (const t of ["avoiding", "putting off", "spending", "defensive", "approval",
                     "motivation runs out", "keeping a commitment", "patient", "following through"]) {
      expect(corpus).toContain(t);
    }
  });

  it("walks lesson 3 through the life areas rather than a new set", () => {
    const corpus = JSON.stringify(L[2].learn).toLowerCase();
    for (const t of ["faith", "character", "family", "friends", "health",
                     "discipline", "work", "learning", "money", "relationships", "purpose"]) {
      expect(corpus).toContain(t);
    }
  });

  it("asks lesson 3's consistency question", () => {
    expect(L[2].reflect!.some(r =>
      r.question.includes("consistently that you don't do consistently today"))).toBe(true);
  });
});

// ── The product rules ────────────────────────────────────────────────────────

describe("nothing is presented as fixed", () => {
  it("never says a person's character or personality is settled", () => {
    const corpus = JSON.stringify(JOURNEY_MODULES).toLowerCase();
    for (const banned of ["personality type", "you are just", "that's who you are",
                          "hardwired", "you'll always be", "some people are simply"]) {
      expect(corpus).not.toContain(banned);
    }
    // "can't change" appears only in "you can't change something you haven't
    // noticed" — the opposite claim. Ban the fixed-person form specifically.
    expect(corpus).not.toMatch(/can't change (who you|your ?self|your nature|your personality)/);
  });

  it("never claims that thinking positively changes a life", () => {
    const corpus = JSON.stringify(JOURNEY_MODULES).toLowerCase();
    for (const banned of ["think positive", "positive thinking", "manifest",
                          "believe it and", "law of attraction", "just believe"]) {
      expect(corpus).not.toContain(banned);
    }
  });
});

describe("it never diagnoses", () => {
  it("names no condition and asserts nothing about the user's past", () => {
    // The disclaimer itself contains "diagnosis" — remove it before checking,
    // then assert separately that it's present.
    const corpus = JSON.stringify(JOURNEY_MODULES).toLowerCase()
      .split(NOT_A_DIAGNOSIS.toLowerCase()).join("");
    for (const banned of ["trauma", "anxiety disorder", "depression", "adhd",
                          "attachment style", "narcissist", "disorder", "diagnos"]) {
      expect(corpus).not.toContain(banned);
    }
    expect(JSON.stringify(JOURNEY_MODULES)).toContain(NOT_A_DIAGNOSIS);
  });

  it("softens the one question that asks where a pattern came from", () => {
    const origin = L[1].reflect!.find(r => r.id === "origin")!;
    expect(origin.note).toBe(NOT_A_DIAGNOSIS);
    expect(NOT_A_DIAGNOSIS).toContain("isn't a diagnosis");
  });
});

describe("growth is stewardship, not repair", () => {
  it("states the promise the product must communicate", () => {
    expect(PRODUCT_PROMISE).toBe("You can intentionally participate in who you're becoming.");
  });

  it("never tells the user they aren't enough", () => {
    const corpus = JSON.stringify(JOURNEY_MODULES).toLowerCase();
    for (const banned of ["aren't enough", "not enough until", "fix yourself",
                          "broken", "you should be ashamed", "failure as a person",
                          "better version of you than you are now"]) {
      expect(corpus).not.toContain(banned);
    }
  });

  it("says answers are private wherever it asks for them", () => {
    expect(PRIVATE_NOTE.toLowerCase()).toContain("only you");
  });
});

// ── Faith and research stay separate ─────────────────────────────────────────

describe("faith", () => {
  it("keeps Scripture verbatim, referenced and translation-credited", () => {
    const all = JOURNEY_MODULES.flatMap(m => m.lessons.flatMap(l =>
      [...(l.learn ?? []), ...(l.faithBlocks ?? [])]));
    const scripture = all.filter(b => b.kind === "scripture") as any[];
    expect(scripture.length).toBeGreaterThan(0);
    for (const s of scripture) {
      expect(s.reference).toMatch(/^[1-3]?\s?[A-Z][a-z]+ \d+:\d+/);
      expect(s.translation.length).toBeGreaterThan(0);
      expect(s.text.length).toBeGreaterThan(10);
    }
  });

  it("never presents Becoming+'s own words as Scripture", () => {
    const all = JOURNEY_MODULES.flatMap(m => m.lessons.flatMap(l => l.faithBlocks ?? []));
    const perspectives = all.filter(b => b.kind === "faithPerspective") as any[];
    for (const p of perspectives) {
      expect(p).not.toHaveProperty("reference");
      expect(p.body).not.toMatch(/^["“]/);      // not dressed up as a quotation
    }
  });

  it("hides faith blocks entirely when faith content is off", () => {
    for (const m of JOURNEY_MODULES) for (const l of m.lessons) {
      const off = learnBlocksFor(l, false);
      const on  = learnBlocksFor(l, true);
      expect(off).toEqual(l.learn);
      expect(off.some(b => b.kind === "scripture")).toBe(false);
      expect(off.some(b => b.kind === "faithPerspective")).toBe(false);
      expect(on.length).toBeGreaterThanOrEqual(off.length);
    }
  });
});

describe("research is its own kind of block", () => {
  it("never blends research into a Scripture block", () => {
    const all = JOURNEY_MODULES.flatMap(m => m.lessons.flatMap(l =>
      [...l.learn, ...(l.faithBlocks ?? [])]));
    const kinds = new Set(all.map(b => b.kind));
    expect(kinds.has("research")).toBe(true);
    // A block is one kind or the other; the union type makes blending impossible.
    for (const b of all as any[]) {
      if (b.kind === "research") expect(b).not.toHaveProperty("reference");
    }
  });

  it("makes no unsupported numeric claim", () => {
    const research = JOURNEY_MODULES.flatMap(m => m.lessons.flatMap(l =>
      [...l.learn, ...(l.faithBlocks ?? [])])).filter(b => b.kind === "research") as any[];
    for (const r of research) {
      expect(r.body).not.toMatch(/\d+\s?%/);          // no invented percentages
      expect(r.body).not.toMatch(/\b\d+ (days|weeks) to form a habit\b/i);
    }
  });
});

// ── Progress ─────────────────────────────────────────────────────────────────

describe("saving a lesson", () => {
  it("records completion with a timestamp", () => {
    const p = withLessonSaved({}, { ...base(L[0].id), completed: true }, T);
    expect(isLessonComplete(p, L[0].id)).toBe(true);
    expect(p[L[0].id].completedAt).toBe(T.toISOString());
    expect(p[L[0].id].areaId).toBe("character");
  });

  it("saves reflection answers and a takeaway", () => {
    const p = withLessonSaved({}, {
      ...base(L[0].id), completed: true,
      reflectionResponses: { appreciate: "patient", grow: "money" },
      takeaway: "Practice, not intention.",
    }, T);
    expect(savedAnswers(p, L[0].id)).toEqual({ appreciate: "patient", grow: "money" });
    expect(savedTakeaway(p, L[0].id)).toBe("Practice, not intention.");
  });

  it("merges partial saves rather than replacing them", () => {
    let p = withLessonSaved({}, { ...base(L[0].id), reflectionResponses: { appreciate: "a" } }, T);
    p = withLessonSaved(p, { ...base(L[0].id), takeaway: "t" }, T);
    expect(savedAnswers(p, L[0].id)).toEqual({ appreciate: "a" });
    expect(savedTakeaway(p, L[0].id)).toBe("t");
  });

  it("trims answers and drops emptied ones", () => {
    let p = withLessonSaved({}, { ...base(L[0].id), reflectionResponses: { appreciate: "  a  " } }, T);
    expect(savedAnswers(p, L[0].id).appreciate).toBe("a");
    p = withLessonSaved(p, { ...base(L[0].id), reflectionResponses: { appreciate: "   " } }, T);
    expect(savedAnswers(p, L[0].id).appreciate).toBeUndefined();
  });

  it("keeps a completed lesson reviewable, and never moves the original date", () => {
    let p = withLessonSaved({}, { ...base(L[0].id), completed: true, takeaway: "first" }, T);
    p = withLessonSaved(p, { ...base(L[0].id), takeaway: "revised" }, T2);   // revisit
    expect(isLessonComplete(p, L[0].id)).toBe(true);      // still complete
    expect(p[L[0].id].completedAt).toBe(T.toISOString()); // original date preserved
    expect(savedTakeaway(p, L[0].id)).toBe("revised");    // answers updated
    expect(p[L[0].id].updatedAt).toBe(T2.toISOString());
  });

  it("never mutates the progress it was given", () => {
    const p: JourneyProgress = {};
    const snapshot = JSON.stringify(p);
    withLessonSaved(p, { ...base(L[0].id), completed: true }, T);
    expect(JSON.stringify(p)).toBe(snapshot);
  });

  it("stores nothing about a second person", () => {
    const p = withLessonSaved({}, { ...base(L[0].id), completed: true, takeaway: "x" }, T);
    for (const banned of ["partnerUid", "coupleId", "sharedWith", "partner",
                          "visibility", "isPublic"]) {
      expect(Object.keys(p[L[0].id])).not.toContain(banned);
    }
  });
});

describe("progress describes engagement, never the person", () => {
  it("exposes no function that could produce a score", () => {
    const mod = require("../lib/journey");
    for (const name of Object.keys(mod)) {
      if (typeof mod[name] !== "function") continue;
      expect(name.toLowerCase()).not.toMatch(/score|grade|rank|percent|rating|level|streak|xp/);
    }
  });

  it("counts lessons, modules and areas — three plain facts", () => {
    let p = withLessonSaved({}, { ...base(L[0].id), completed: true }, T);
    p = withLessonSaved(p, { ...base(L[1].id), completed: true }, T);
    expect(journeyEngagement(p)).toEqual({
      lessonsCompleted: 2, modulesStarted: 1, areasExplored: 1,
    });
  });

  it("returns no ratio or percentage anywhere", () => {
    const p = withLessonSaved({}, { ...base(L[0].id), completed: true }, T);
    const keys = [
      ...Object.keys(journeyEngagement(p)),
      ...Object.keys(engagementForArea(p, "character")),
    ];
    for (const banned of ["percent", "percentage", "ratio", "score", "grade", "rank"]) {
      expect(keys).not.toContain(banned);
    }
  });

  it("reports an area with no content as zero rather than inventing progress", () => {
    const e = engagementForArea({}, "finances");
    expect(e.totalLessons).toBe(0);
    expect(e.started).toBe(false);
    expect(totalLessonsInArea("finances")).toBe(0);
  });

  it("knows an area is untouched until something is actually done", () => {
    expect(engagementForArea({}, "character").started).toBe(false);
    const p = withLessonSaved({}, { ...base(L[0].id) }, T);
    expect(engagementForArea(p, "character").started).toBe(true);
    expect(engagementForArea(p, "character").lessonsCompleted).toBe(0);
  });

  it("counts only this area's lessons", () => {
    const p = withLessonSaved({}, { ...base(L[0].id), completed: true }, T);
    expect(engagementForArea(p, "character").lessonsCompleted).toBe(1);
    expect(engagementForArea(p, "faith").lessonsCompleted).toBe(0);
  });
});

describe("moving through a module", () => {
  it("offers the first unfinished lesson", () => {
    expect(nextLesson({}, MODULE_WHO_I_AM)!.id).toBe(L[0].id);
    const p = withLessonSaved({}, { ...base(L[0].id), completed: true }, T);
    expect(nextLesson(p, MODULE_WHO_I_AM)!.id).toBe(L[1].id);
  });

  it("knows when a module is finished", () => {
    let p: JourneyProgress = {};
    expect(isModuleComplete(p, MODULE_WHO_I_AM)).toBe(false);
    for (const l of L) p = withLessonSaved(p, { ...base(l.id), completed: true }, T);
    expect(isModuleComplete(p, MODULE_WHO_I_AM)).toBe(true);
    expect(nextLesson(p, MODULE_WHO_I_AM)).toBeNull();
  });

  it("lists modules begun but not finished", () => {
    const p = withLessonSaved({}, { ...base(L[0].id), completed: true }, T);
    expect(inProgressModules(p).map(m => m.id)).toEqual(["char_m1"]);
  });
});

// ── The Becoming Statement ───────────────────────────────────────────────────

describe("the Becoming Statement", () => {
  it("is the user's own words — nothing generates it", () => {
    const mod = require("../lib/journey");
    for (const name of Object.keys(mod)) {
      expect(name.toLowerCase()).not.toMatch(/generate|suggest|autofill|compose/);
    }
    // The examples exist as examples and are never the field's value.
    expect(BECOMING_STATEMENT_COPY.examples).toHaveLength(2);
    expect(BECOMING_STATEMENT_COPY.placeholder).toBe("I am becoming someone who…");
  });

  it("saves and trims", () => {
    expect(makeStatement("  I am becoming patient  ", T)!.text).toBe("I am becoming patient");
    expect(makeStatement("   ", T)).toBeNull();
  });

  it("edits in place, preserving when it was first written", () => {
    const first  = makeStatement("I am becoming patient", T)!;
    const edited = withStatementEdited(first, "I am becoming patient and honest", T2)!;
    expect(edited.createdAt).toBe(first.createdAt);
    expect(edited.updatedAt).toBe(T2.toISOString());
    expect(edited.text).toBe("I am becoming patient and honest");
  });

  it("ignores an empty edit rather than wiping the statement", () => {
    const first = makeStatement("I am becoming patient", T)!;
    expect(withStatementEdited(first, "   ", T2)).toBe(first);
  });

  it("is capped, so it stays a statement rather than an essay", () => {
    expect(BECOMING_STATEMENT_MAX).toBeLessThanOrEqual(300);
  });
});

describe("the Speak Life handoff", () => {
  it("returns candidates only — it adds nothing", () => {
    const lines = speakLifeCandidates(
      "I am becoming a disciplined man. I keep my word; I lead with patience.");
    expect(lines.length).toBeGreaterThan(1);
    expect(lines[0]).toContain("disciplined");
  });

  it("drops fragments too short to be an affirmation", () => {
    expect(speakLifeCandidates("I am becoming patient. Yes. Ok.")).toEqual(["I am becoming patient"]);
  });

  it("caps how many are offered", () => {
    expect(speakLifeCandidates("a much longer line here. ".repeat(20)).length).toBeLessThanOrEqual(6);
  });

  it("handles an empty statement", () => {
    expect(speakLifeCandidates("")).toEqual([]);
  });
});

// ── Landing copy and data registration ───────────────────────────────────────

describe("the Journey tab", () => {
  it("carries the briefed header and supporting copy", () => {
    expect(JOURNEY_HEADER).toBe("Your Journey");
    expect(JOURNEY_SUBHEADER).toBe(
      "Growth doesn't happen all at once. Build yourself one area at a time.");
  });

  it("uses the twelve Becoming areas, not a conflicting set", () => {
    expect(BECOMING_AREA_IDS).toHaveLength(12);
    for (const m of JOURNEY_MODULES) expect(BECOMING_AREA_IDS).toContain(m.areaId);
  });

  it("registers both Journey collections so account deletion sweeps them", () => {
    expect(USER_SUBCOLLECTIONS).toContain("journeyProgress");
    expect(USER_SUBCOLLECTIONS).toContain("journey");
  });
});

// ── Formation (built on the same model, deliberately not a second system) ────

describe("Formation", () => {
  const ids = ["char_m2", "char_m3", "char_m4"];
  const mods = () => ids.map(id => moduleById(id)!);

  it("adds the three briefed modules", () => {
    expect(mods().map(m => m.title)).toEqual([
      "The Machine Underneath", "The Four Debts", "Identity Reconstruction",
    ]);
  });

  it("breaks The Machine Underneath into its five briefed parts", () => {
    expect(moduleById("char_m2")!.lessons.map(l => l.title)).toEqual([
      "The Signal", "The Reflex", "The Withdrawal", "The Interpretation", "The Return",
    ]);
  });

  it("breaks The Four Debts into its four briefed parts", () => {
    expect(moduleById("char_m3")!.lessons.map(l => l.title)).toEqual([
      "Income", "Intimacy", "Authenticity", "Body",
    ]);
  });

  it("breaks Identity Reconstruction into its three briefed parts", () => {
    expect(moduleById("char_m4")!.lessons.map(l => l.title)).toEqual([
      "Unwriting", "Reforging", "Occupation",
    ]);
  });

  it("is interactive — every lesson asks something back", () => {
    for (const m of mods()) for (const l of m.lessons) {
      expect(l.reflect?.length ?? 0).toBeGreaterThan(0);
      expect(stepsFor(l).length).toBeGreaterThanOrEqual(3);
    }
  });

  it("reuses the existing model rather than adding a second one", () => {
    // Formation modules are indistinguishable in shape from module 1, which is
    // what lets journey-lesson.tsx and JourneyContext drive them unchanged.
    for (const m of mods()) {
      expect(m.areaId).toBe("character");
      for (const l of m.lessons) {
        expect(Array.isArray(l.learn)).toBe(true);
        expect(l.minutes).toBeGreaterThanOrEqual(3);
        expect(l.minutes).toBeLessThanOrEqual(7);
      }
    }
  });

  it("keeps every lesson id globally unique", () => {
    const all = JOURNEY_MODULES.flatMap(m => m.lessons.map(l => l.id));
    expect(new Set(all).size).toBe(all.length);
    expect(all).toHaveLength(15);   // 3 + 5 + 4 + 3
  });
});
