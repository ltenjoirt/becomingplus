import fs from "fs";
import path from "path";
import {
  withEveningReflection, canFinishReflection, DID_LIVE_IT_OPTIONS, DID_LIVE_IT_LABEL,
  advance, withScripture, withTruth, withIdentity, withLived, REFLECTION_MAX_LENGTH,
  EVENING_PROMPTS, ASKED_PROMPTS, reflectionSummaryRows, reopenReflection,
  type TodayState, type EveningAnswers,
} from "../lib/todayFlow";
import { reflectionSections, buildShareText, PRIVATE_FIELDS } from "../lib/dayRecap";

// ─────────────────────────────────────────────────────────────────────────────
// The evening reflection.
//
// The bug: `reflect_write` was a real step with NO render branch, so the screen
// mounted, drew its header, and left the body empty. What is protected here is
// that the branch exists, that it can never be empty again, and that what the
// user writes lands on the SAME day record the calendar archive reads.
// ─────────────────────────────────────────────────────────────────────────────

const read = (rel: string) => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");
const code = (rel: string) =>
  read(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const lived = (): TodayState => {
  let s: TodayState = { date: "2026-08-12", step: "receive" };
  s = advance(withScripture(s, "p1", "Proverbs 11:14"));
  s = advance(withTruth(s, "Do the hard thing first."));
  s = advance(withIdentity(s, "Present"));
  return withLived(s, new Date(2026, 7, 12));
};

describe("the destination renders", () => {
  const today = () => code("app/today.tsx");

  it("has a branch for the step that used to render nothing", () => {
    expect(today()).toMatch(/step === "reflect_write" \? \(/);
    expect(today()).toContain("<EveningReflection");
  });

  it("fixes it as a branch rather than another route", () => {
    // A new route would have left the dead step behind and masked the cause.
    expect(today()).not.toMatch(/router\.push\([^)]*reflection/i);
    expect(fs.existsSync(path.join(__dirname, "..", "app/evening-reflection.tsx"))).toBe(false);
  });

  it("can never be blank again", () => {
    const s = today();
    expect(s).toContain("Loading your reflection…");
    expect(s).toContain("We couldn't load today's reflection.");
    expect(s).toContain("TRY AGAIN");
    expect(s).toContain("BACK TO TODAY");
    // The loading flag the store already exposed, which the screen never used.
    expect(s).toMatch(/loading \? \(/);
  });

  it("leaves no unused reflection plumbing behind", () => {
    const s = read("app/today.tsx");
    for (const dead of ["reflectionQuestions", "ReflectionFieldId", "setAnswer"]) {
      expect({ dead, present: s.includes(dead) }).toEqual({ dead, present: false });
    }
  });

  it("draws one header, not two", () => {
    // The reflection brings its own, so it replaces the screen rather than
    // nesting inside the formation chrome.
    const s = code("app/today.tsx");
    expect((s.match(/\{Header\}/g) ?? []).length).toBe(1);
  });
});

describe("one screen, not five", () => {
  const src = () => code("components/EveningReflection.tsx");

  it("shows the day the user built, in the order they built it", () => {
    const s = src();
    const order = ["YOU'RE BECOMING", "YOU CARRIED", "TODAY'S ACTION"]
      .map(l => s.indexOf(`"${l}"`));
    expect(order.every(i => i > 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    // Read from the day's own record, so a past day shows what THAT day was.
    expect(s).toContain("state.identity");
    expect(s).toContain("state.truth");
    expect(s).toContain("actionById(state.actionId)");
  });

  it("asks one required question and one optional one, and nothing else", () => {
    const s = src();
    expect(ASKED_PROMPTS.map(p => p.question)).toEqual([
      "How did you live this today?",
      "What do you want to remember from today?",
    ]);
    expect(s).toContain('promptFor("didLiveItAnswer")');
    expect(s).toContain('promptFor("memorableMoment")');
    // The generic questions are no longer asked in the daily flow.
    for (const gone of ["didLiveItNotes", "carryIntoTomorrow"]) {
      expect({ gone, asked: s.includes(`promptFor("${gone}")`) })
        .toEqual({ gone, asked: false });
    }
    // Exactly one text field on the screen.
    expect((s.match(/<Field/g) ?? []).length).toBe(1);
  });

  it("has no pager left — no pages, dots, swipe or summary step", () => {
    const s = src();
    for (const gone of ["const PAGES", "SUMMARY_IDX", "setIdx", "goTo(", "Gesture.Pan",
                        "Animated.spring", "SAVE REFLECTION", "REVIEW MY REFLECTION"]) {
      expect({ gone, present: s.includes(gone) }).toEqual({ gone, present: false });
    }
  });

  it("closes the day with one button, gated on the one required answer", () => {
    const s = src();
    expect(s).toContain('label={editing ? "SAVE CHANGES" : "CLOSE THE DAY"}');
    expect(s).toContain("disabled={!canFinishReflection(answers)}");
    expect((s.match(/onFinish\(answers\)/g) ?? []).length).toBe(1);
  });

  it("never asks twice whether the action was done", () => {
    // The three answers already say. A separate checkbox would be the same
    // question in different words.
    const s = src();
    expect(s).not.toMatch(/actionCompleted/);
    expect(code("app/today.tsx")).not.toMatch(/onToggleAction|withActionDone/);
  });

  it("adds no emoji and no gradient", () => {
    const s = read("components/EveningReflection.tsx");
    expect(s).not.toMatch(/LinearGradient/);
    expect(s).not.toMatch(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
  });

  it("uses theme tokens, so both modes work", () => {
    expect(read("components/EveningReflection.tsx").match(/#[0-9A-Fa-f]{6}/g)).toBeNull();
  });
});

describe("it is the end of the day, not part of the morning", () => {
  it("is never opened by finishing LIVE", () => {
    // `living` is where the day rests: completing the last formation step
    // leaves it there, and only enterReflection moves on.
    let s: TodayState = { date: "2026-08-12", step: "live" };
    s = advance(withLived(s, new Date(2026, 7, 12)));
    expect(s.step).toBe("living");
    expect(advance(s).step).toBe("living");

    const flow = code("lib/todayFlow.ts");
    expect(flow).toMatch(/export function enterReflection/);
    // Reaching it is a deliberate call, made from Home, the notification, or
    // the archive — never from advancing the formation.
    expect(code("app/today.tsx")).toMatch(/enterReflection\(state\)/);
  });

  it("keeps the reflection steps outside the formation order", () => {
    const flow = code("lib/todayFlow.ts");
    const order = flow.slice(flow.indexOf("STEP_ORDER"), flow.indexOf("STEP_ORDER") + 200);
    expect(order).not.toMatch(/reflect/);
  });
});

describe("answers carry the wording the screen uses", () => {
  it("relabels the options without changing what is stored", () => {
    // Stored ids are untouched: every reflection already written keeps meaning
    // the same thing. Only the words on the buttons changed.
    expect(DID_LIVE_IT_OPTIONS.map(o => o.id)).toEqual(["yes", "mostly", "not_really"]);
    expect(DID_LIVE_IT_OPTIONS.map(o => o.label)).toEqual(["I lived it", "I tried", "I missed it"]);
    expect(DID_LIVE_IT_LABEL.not_really).toBe("I missed it");
  });
});

describe("what gets stored", () => {
  it("writes every field the archive needs", () => {
    const a: EveningAnswers = {
      didLiveItAnswer: "mostly",
      didLiveItNotes: "Held it together until about four.",
      memorableMoment: "A colleague covered for me.",
      carryIntoTomorrow: "Do the hard message first.",
    };
    const s = withEveningReflection(lived(), a, new Date(2026, 7, 12, 21, 30));
    const r = s.reflection!;
    expect(r.didLiveItAnswer).toBe("mostly");
    expect(r.didLiveItNotes).toBe(a.didLiveItNotes);
    expect(r.memorableMoment).toBe(a.memorableMoment);
    expect(r.carryIntoTomorrow).toBe(a.carryIntoTomorrow);
    expect(r.reflectionCompleted).toBe(true);
    expect(Date.parse(r.completedAt)).not.toBeNaN();
    // The date is the record's own — there is no second reflection store.
    expect(s.date).toBe("2026-08-12");
    expect(s.step).toBe("complete");
  });

  it("stores no undefined and no blank strings", () => {
    const s = withEveningReflection(lived(), { didLiveItAnswer: "yes", memorableMoment: "   " });
    const r = s.reflection!;
    expect(Object.values(r).every(v => v !== undefined)).toBe(true);
    expect("memorableMoment" in r).toBe(false);
  });

  it("requires only the first answer", () => {
    expect(canFinishReflection({})).toBe(false);
    expect(canFinishReflection({ memorableMoment: "something" })).toBe(false);
    expect(canFinishReflection({ didLiveItAnswer: "not_really" })).toBe(true);
  });

  it("caps very long answers", () => {
    const long = "x".repeat(REFLECTION_MAX_LENGTH + 500);
    const r = withEveningReflection(lived(), { didLiveItAnswer: "yes", didLiveItNotes: long }).reflection!;
    expect(r.didLiveItNotes!.length).toBe(REFLECTION_MAX_LENGTH);
  });

  it("records whether the action was practised, from the answer", () => {
    // Replaces the checkbox the screen no longer shows. "I lived it" and
    // "I tried" both count as engaging with it; "I missed it" does not.
    const done = withEveningReflection(lived(), { didLiveItAnswer: "yes" });
    expect(done.actionCompleted).toBe(true);
    expect(Date.parse(done.actionCompletedAt!)).not.toBeNaN();

    expect(withEveningReflection(lived(), { didLiveItAnswer: "mostly" }).actionCompleted).toBe(true);

    const missed = withEveningReflection(lived(), { didLiveItAnswer: "not_really" });
    expect(missed.actionCompleted).toBe(false);
    expect(missed.actionCompletedAt).toBeUndefined();
  });
});

describe("it reaches the calendar archive", () => {
  it("shows up when that date is opened", () => {
    const s = withEveningReflection(lived(), {
      didLiveItAnswer: "yes",
      didLiveItNotes: "Went better than expected.",
      memorableMoment: "Said the hard thing kindly.",
      carryIntoTomorrow: "Keep starting with the worst task.",
    }, new Date(2026, 7, 12, 21, 30));

    const rows = reflectionSections(s);
    expect(rows.map(r => r.label)).toEqual(["LIVED IT", "WHY", "STOOD OUT", "CARRYING"]);
    expect(rows[0].value).toBe("I lived it");
  });

  it("still renders days written under the old model", () => {
    const legacy: TodayState = {
      ...lived(), step: "complete",
      reflection: { grateful: "Rest", better: "Patience", completedAt: "2026-08-12T21:00:00.000Z" },
    };
    expect(reflectionSections(legacy).map(r => r.label)).toEqual(["GRATEFUL FOR", "WHERE TO GROW"]);
  });

  it("keeps every reflection field out of a shared card", () => {
    const s = withEveningReflection(lived(), {
      didLiveItAnswer: "mostly",
      didLiveItNotes: "A private note about my day.",
      memorableMoment: "Something personal.",
      carryIntoTomorrow: "An intention I would not post.",
    });
    const text = buildShareText(s, "2026-08-12");
    for (const secret of ["A private note about my day.", "Something personal.",
                          "An intention I would not post.", "mostly"]) {
      expect(text).not.toContain(secret);
    }
    for (const field of PRIVATE_FIELDS) expect(text).not.toContain(field);
  });

  it("writes to the day record, not a separate store", () => {
    const s = code("components/EveningReflection.tsx");
    expect(s).not.toMatch(/setDoc|collection\(|AsyncStorage/);
    // It reports upward; /today owns the save.
    expect(s).toMatch(/onFinish\(answers\)/);
    // The completed record is built first, then saved — so the reminder
    // question can be offered without delaying or repeating the write.
    expect(code("app/today.tsx")).toMatch(/const completed = withEveningReflection\(state, answers, now\)/);
    expect(code("app/today.tsx")).toMatch(/save\(completed\)/);
    // And the archive saves the same way, to the day it is showing.
    expect(code("app/daily-recap.tsx"))
      .toMatch(/save\(withEveningReflection\(record, answers, new Date\(\)\)\)/);
  });
});


// ─────────────────────────────────────────────────────────────────────────────
// What is stored, and what is read back.
//
// The summary PAGE is gone — one screen shows the day and asks about it, so
// there is nothing to review before saving. `reflectionSummaryRows` stayed:
// it is how the archive reads a reflection back as question and answer, and it
// still covers the questions the daily flow no longer asks, because days
// written under the old flow answered them.
// ─────────────────────────────────────────────────────────────────────────────

describe("reading a reflection back", () => {
  const answered: EveningAnswers = {
    didLiveItAnswer:   "mostly",
    didLiveItNotes:    "I stayed calm when I normally would've gotten frustrated.",
    memorableMoment:   "I got impatient with my kids before dinner.",
    carryIntoTomorrow: "Pause before I respond.",
  };

  it("keeps a row for every question, asked or not", () => {
    const rows = reflectionSummaryRows(answered);
    expect(rows.map(r => r.question)).toEqual(EVENING_PROMPTS.map(p => p.question));
    expect(rows.map(r => r.answer)).toEqual([
      "I tried",                   // the label they tapped, not the stored id
      answered.didLiveItNotes,
      answered.memorableMoment,
      answered.carryIntoTomorrow,
    ]);
    // Retired prompts keep their original position, so an old reflection reads
    // back in the order it was written.
    expect(rows.map(r => r.id)).toEqual(EVENING_PROMPTS.map(p => p.id));
    expect(rows.every(r => r.answered)).toBe(true);
    // The rows say which of them the daily flow still asks, so nothing has to
    // infer it from the wording.
    expect(rows.filter(r => r.asked).map(r => r.id))
      .toEqual(["didLiveItAnswer", "memorableMoment"]);
  });

  it("displays the answer verbatim — never rewritten or shortened", () => {
    const messy: EveningAnswers = {
      didLiveItAnswer: "not_really",
      didLiveItNotes: "  i lost my temper. AGAIN!!  and i knew it as it happened  ",
      memorableMoment: "nothing much tbh",
      carryIntoTomorrow: "",
    };
    const rows = reflectionSummaryRows(messy);
    // Character for character, including the casing, the spacing and the typo.
    expect(rows[1].answer).toBe(messy.didLiveItNotes);
    expect(rows[2].answer).toBe(messy.memorableMoment);
    expect(rows.map(r => r.answer).join("")).not.toContain("I lost my temper.");
  });

  it("generates nothing — the rows only copy what is there", () => {
    const flow = code("lib/todayFlow.ts");
    const fn = flow.slice(flow.indexOf("export function reflectionSummaryRows"));
    for (const forbidden of ["fetch(", "anthropic", "claude", "openai", "Math.random"]) {
      expect({ forbidden, present: fn.toLowerCase().includes(forbidden) })
        .toEqual({ forbidden, present: false });
    }
    expect(code("components/EveningReflection.tsx").toLowerCase())
      .not.toMatch(/anthropic|claude|openai|fetch\(/);
  });

  it("says nothing at all when an optional question was left blank", () => {
    const partial: EveningAnswers = { didLiveItAnswer: "yes" };
    const rows = reflectionSummaryRows(partial);
    expect(rows).toHaveLength(4);
    expect(rows[0]).toMatchObject({ answer: "I lived it", answered: true });
    for (const r of rows.slice(1)) {
      expect({ id: r.id, answer: r.answer, answered: r.answered })
        .toEqual({ id: r.id, answer: "", answered: false });
    }
    // And the archive simply leaves those rows out rather than inventing one.
    expect(reflectionSections(withEveningReflection(lived(), partial)).map(s => s.label))
      .toEqual(["LIVED IT"]);
  });

  it("still requires only the one answer it always did", () => {
    expect(canFinishReflection({ didLiveItAnswer: "yes" })).toBe(true);
    expect(canFinishReflection({})).toBe(false);
    expect(EVENING_PROMPTS.filter(p => p.required)).toHaveLength(1);
    expect(EVENING_PROMPTS[0].required).toBe(true);
  });

  it("saves what the screen showed", () => {
    const saved = withEveningReflection(lived(), answered, new Date(2026, 7, 12));
    expect(saved.reflection).toMatchObject({
      didLiveItAnswer: "mostly",
      didLiveItNotes: answered.didLiveItNotes,
      memorableMoment: answered.memorableMoment,
      carryIntoTomorrow: answered.carryIntoTomorrow,
      reflectionCompleted: true,
    });
    expect(saved.step).toBe("complete");
  });

  it("reads a past reflection back as question and answer", () => {
    const saved = withEveningReflection(lived(), answered, new Date(2026, 7, 12));
    const sections = reflectionSections(saved);
    expect(sections.map(s => s.question)).toEqual([
      "How did you live this today?",
      "Why?",
      "What do you want to remember from today?",
      "What do you want to carry into tomorrow?",
    ]);
    expect(sections.map(s => s.value)).toEqual([
      "I tried", answered.didLiveItNotes, answered.memorableMoment, answered.carryIntoTomorrow,
    ]);
    // And the archive screen renders the question when there is one.
    const recap = code("app/daily-recap.tsx");
    expect(recap).toContain("section.question");
  });

  it("never regenerates a stored answer", () => {
    const saved = withEveningReflection(lived(), answered, new Date(2026, 7, 12));
    const first  = reflectionSections(saved).map(s => s.value);
    const second = reflectionSections(saved).map(s => s.value);
    expect(second).toEqual(first);
    expect(first[1]).toBe(saved.reflection!.didLiveItNotes);
  });

  it("keeps records written before the redesign readable", () => {
    // A day answered under the old five-page flow, including the two questions
    // the daily flow no longer asks and the legacy gratitude fields.
    const legacy: TodayState = {
      date: "2026-06-01", step: "complete",
      reflection: {
        completedAt: "2026-06-01T21:00:00.000Z",
        didLiveItAnswer: "yes", didLiveItNotes: "A good day.",
        carryIntoTomorrow: "Start earlier.",
        grateful: "My family.", better: "Less phone.", sawGod: "In the quiet.",
      },
    };
    const sections = reflectionSections(legacy);
    expect(sections.map(s => s.label)).toEqual([
      "LIVED IT", "WHY", "CARRYING", "GRATEFUL FOR", "WHERE TO GROW", "SAW GOD",
    ]);
    expect(sections.find(s => s.label === "GRATEFUL FOR")!.value).toBe("My family.");
    expect(sections.find(s => s.label === "GRATEFUL FOR")!.question).toBeUndefined();
    expect(sections.find(s => s.label === "WHY")!.question).toBe("Why?");
    // The relabelled option reads back with the new wording — the id is what
    // was stored, and the id has not changed.
    expect(sections[0].value).toBe("I lived it");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Changing an answer afterwards.
// ─────────────────────────────────────────────────────────────────────────────

describe("reopening a finished reflection", () => {
  const answered: EveningAnswers = {
    didLiveItAnswer: "not_really", memorableMoment: "A hard afternoon.",
  };

  it("puts a closed day back into the writing step without losing it", () => {
    const closed = withEveningReflection(lived(), answered, new Date(2026, 7, 12));
    expect(closed.step).toBe("complete");

    const open = reopenReflection(closed);
    expect(open.step).toBe("reflect_write");
    // Everything else survives, including what was already written.
    expect(open.reflection).toEqual(closed.reflection);
    expect(open.identity).toBe(closed.identity);
    expect(open.date).toBe(closed.date);
  });

  it("seeds the screen from what is stored, so nothing looks blank", () => {
    const s = code("components/EveningReflection.tsx");
    expect(s).toMatch(/state\.reflection\?\.didLiveItAnswer/);
    expect(s).toMatch(/state\.reflection\?\.memorableMoment/);
    // And it knows it is an edit rather than a first pass.
    expect(s).toContain("const editing = !!state.reflection?.reflectionCompleted");
    expect(s).toContain('"Edit your reflection"');
  });

  it("overwrites in place rather than adding a second reflection", () => {
    const closed = withEveningReflection(lived(), answered, new Date(2026, 7, 12));
    const edited = withEveningReflection(
      reopenReflection(closed),
      { didLiveItAnswer: "mostly", memorableMoment: "It turned around." },
      new Date(2026, 7, 13, 9),
    );
    expect(edited.date).toBe(closed.date);
    expect(edited.step).toBe("complete");
    expect(edited.reflection!.didLiveItAnswer).toBe("mostly");
    expect(edited.reflection!.memorableMoment).toBe("It turned around.");
    // The derived fact follows the new answer too.
    expect(closed.actionCompleted).toBe(false);
    expect(edited.actionCompleted).toBe(true);
    expect(reflectionSections(edited).map(s => s.value))
      .toEqual(["I tried", "It turned around."]);
  });
});
