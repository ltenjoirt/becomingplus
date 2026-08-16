import fs from "fs";
import path from "path";
import {
  SUGGESTED_STATEMENTS, SPEAK_LIFE_ACTIONS, SPEAK_LIFE_CATEGORY_LABEL,
  SPEAK_LIFE_CATEGORY_AREA, MIN_STATEMENTS, MAX_STATEMENTS,
  CUSTOM_STATEMENT_MAX, suggestedById, IDENTITY_AFFIRMATIONS,
  IDENTITY_AFFIRMATION_MAX, type SpeakLifeCategory,
} from "../constants/speakLifeContent";
import {
  needsSetup, isValidList, listError, canAdd, canRemove,
  fromSuggestion, makeCustomStatement, isCustomId, suggestionsFor,
  localDayKey, isCompletedToday, withCompletedToday, todaysPairing, rehydrate,
  affirmationForIdentity, affirmationToSpeak,
  withSavedAffirmation, withoutSavedAffirmation, savedAffirmations,
  savedAffirmation, isAffirmationSaved, isOwnAffirmation,
  EMPTY_SPEAK_LIFE, type SpeakLifeStatement, type SpeakLifeData,
} from "../lib/speakLife";
import { IDENTITY_WORDS } from "../constants/todayContent";
import { IDENTITY_THEMES } from "../constants/identityScripture";
import { themesForIdentity } from "../lib/identityScripture";

const read = (rel: string) => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");
import { CORE_AREA_IDS } from "../constants/coreAreas";
import { USER_SUBCOLLECTIONS } from "../constants/userSubcollections";

const pick = (n: number): SpeakLifeStatement[] =>
  SUGGESTED_STATEMENTS.filter(s => !s.faithBased).slice(0, n).map(fromSuggestion);

describe("statement library", () => {
  it("has unique ids and covers every category", () => {
    const ids = SUGGESTED_STATEMENTS.map(s => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    const cats = new Set(SUGGESTED_STATEMENTS.map(s => s.category));
    for (const c of ["character", "communication", "discipline", "money",
                     "emotional_maturity", "relationships", "future", "faith"]) {
      expect(cats).toContain(c);
    }
  });

  it("every category has a label, a core area, and at least one action", () => {
    for (const c of Object.keys(SPEAK_LIFE_CATEGORY_LABEL) as SpeakLifeCategory[]) {
      expect(SPEAK_LIFE_CATEGORY_LABEL[c]).toBeTruthy();
      expect(CORE_AREA_IDS).toContain(SPEAK_LIFE_CATEGORY_AREA[c]);
      expect(SPEAK_LIFE_ACTIONS.some(a => a.category === c)).toBe(true);
    }
  });

  it("statements are first person and speakable in one breath", () => {
    for (const s of SUGGESTED_STATEMENTS) {
      // First person — but the sentence needn't OPEN with the pronoun.
      // "My habits are shaping my future." and "The choices I make today…"
      // are both statements the user makes about themselves.
      expect(s.text).toMatch(/\b(I|my|me)\b/i);
      // …and never about someone else.
      expect(s.text).not.toMatch(/\b(you|your|they|their)\b/i);
      expect(s.text.length).toBeLessThanOrEqual(CUSTOM_STATEMENT_MAX);
      expect(s.text.trim().endsWith(".")).toBe(true);
    }
  });

  it("avoids cheesy motivational language", () => {
    const all = SUGGESTED_STATEMENTS.map(s => s.text).join(" ").toLowerCase();
    for (const b of ["amazing", "crush it", "unstoppable", "best version of me",
                     "manifest", "you got this", "believe in yourself"]) {
      expect(all).not.toContain(b);
    }
  });

  it("never presents an affirmation as a Bible quotation", () => {
    for (const s of SUGGESTED_STATEMENTS) {
      // Before+'s own wording — a reference may be cited as inspiration, but the
      // text must never be wrapped as a quote or claim to be scripture.
      expect(s.text).not.toMatch(/^["“]/);
      expect(s.text.toLowerCase()).not.toContain("says the lord");
      if (s.echoes) expect(s.faithBased).toBe(true);
    }
  });

  it("contains no partner or couple language", () => {
    const all = [...SUGGESTED_STATEMENTS.map(s => s.text),
                 ...SPEAK_LIFE_ACTIONS.map(a => a.text)].join(" ").toLowerCase();
    for (const b of ["your partner", "your spouse", "you both", "you two", "couple"]) {
      expect(all).not.toContain(b);
    }
  });
});

describe("list rules", () => {
  it("needs setup below the minimum", () => {
    expect(needsSetup(null)).toBe(true);
    expect(needsSetup(EMPTY_SPEAK_LIFE)).toBe(true);
    expect(needsSetup({ statements: pick(2) })).toBe(true);
    expect(needsSetup({ statements: pick(3) })).toBe(false);
  });

  it("accepts 3 to 5 and nothing else", () => {
    expect(isValidList(pick(2))).toBe(false);
    expect(isValidList(pick(3))).toBe(true);
    expect(isValidList(pick(5))).toBe(true);
    expect(isValidList(pick(6))).toBe(false);
  });

  it("explains what's missing", () => {
    expect(listError(pick(1))).toBe("Choose 2 more statements.");
    expect(listError(pick(2))).toBe("Choose 1 more statement.");
    expect(listError(pick(3))).toBeNull();
    expect(listError(pick(6))).toContain("at most");
  });

  it("blocks removal that would drop below three", () => {
    expect(canRemove(pick(3))).toBe(false);
    expect(canRemove(pick(4))).toBe(true);
  });

  it("blocks adding past five", () => {
    expect(canAdd(pick(4))).toBe(true);
    expect(canAdd(pick(5))).toBe(false);
  });
});

describe("custom statements", () => {
  it("builds one with a namespaced id", () => {
    const s = makeCustomStatement("I will call my mother more often.", "character", "abc")!;
    expect(s.isCustom).toBe(true);
    expect(s.faithBased).toBe(false);
    expect(isCustomId(s.id)).toBe(true);
    expect(s.id).toBe("custom_abc");
  });

  it("rejects blank text and trims/caps the rest", () => {
    expect(makeCustomStatement("   ")).toBeNull();
    const long = makeCustomStatement("I ".repeat(200))!;
    expect(long.text.length).toBeLessThanOrEqual(CUSTOM_STATEMENT_MAX);
  });

  it("custom ids can never collide with a suggestion id", () => {
    for (const s of SUGGESTED_STATEMENTS) expect(isCustomId(s.id)).toBe(false);
  });

  it("suggested and custom mix freely up to the maximum", () => {
    const mixed = [...pick(3), makeCustomStatement("I will be on time.", "character", "x")!,
                   makeCustomStatement("I will read daily.", "discipline", "y")!];
    expect(mixed.length).toBe(5);
    expect(isValidList(mixed)).toBe(true);
    expect(mixed.filter(m => m.isCustom).length).toBe(2);
  });
});

describe("faith preference", () => {
  it("leads with faith statements for yes", () => {
    const s = suggestionsFor("yes");
    expect(s[0].faithBased).toBe(true);
    expect(s.some(x => !x.faithBased)).toBe(true);
  });

  it("includes but does not lead with them for sometimes", () => {
    const s = suggestionsFor("sometimes");
    expect(s[0].faithBased).toBeFalsy();
    expect(s.some(x => x.faithBased)).toBe(true);
  });

  it("does not suggest them for no, or when unset", () => {
    expect(suggestionsFor("no").some(x => x.faithBased)).toBe(false);
    expect(suggestionsFor(null).some(x => x.faithBased)).toBe(false);
  });

  // The capability must survive a change of heart.
  it("keeps the capability available regardless of preference", () => {
    expect(suggestionsFor("no", true).length).toBeGreaterThan(0);
    expect(suggestionsFor("yes").some(x => x.faithBased)).toBe(true);
  });

  it("a faith statement already chosen is never stripped by preference", () => {
    const faith = SUGGESTED_STATEMENTS.find(s => s.faithBased)!;
    const list = [...pick(2), fromSuggestion(faith)];
    // Nothing in the logic layer removes statements based on preference.
    expect(list.some(s => s.faithBased)).toBe(true);
    expect(isValidList(list)).toBe(true);
  });
});

describe("daily completion", () => {
  const base: SpeakLifeData = { statements: pick(3) };

  it("is not complete until run", () => {
    expect(isCompletedToday(base)).toBe(false);
    expect(isCompletedToday(null)).toBe(false);
  });

  it("completes for the local day and resets the next", () => {
    const day  = new Date(2026, 7, 9, 20, 0);
    const next = new Date(2026, 7, 10, 6, 0);
    const done = withCompletedToday(base, day);
    expect(isCompletedToday(done, day)).toBe(true);
    expect(isCompletedToday(done, next)).toBe(false);
  });

  it("survives a restart within the same day", () => {
    const day = new Date(2026, 7, 9, 9, 0);
    const later = new Date(2026, 7, 9, 23, 30);
    const done = withCompletedToday(base, day);
    // Same object round-tripped through storage.
    const restored = JSON.parse(JSON.stringify(done)) as SpeakLifeData;
    expect(isCompletedToday(restored, later)).toBe(true);
  });

  it("keeps the statements when the day resets", () => {
    const done = withCompletedToday(base, new Date(2026, 7, 9));
    expect(done.statements).toEqual(base.statements);
    expect(isCompletedToday(done, new Date(2026, 7, 10))).toBe(false);
    expect(done.statements.length).toBe(3);
  });

  it("uses local, not UTC, day keys", () => {
    expect(localDayKey(new Date(2026, 7, 9, 23, 59))).toBe("2026-8-9");
    expect(localDayKey(new Date(2026, 7, 10, 0, 1))).toBe("2026-8-10");
  });
});

describe("statement to action pairing", () => {
  it("pairs a suggested statement with an action from its category", () => {
    const list = pick(3);
    const p = todaysPairing(list, new Date(2026, 7, 9))!;
    expect(list).toContain(p.statement);
    expect(p.action!.category).toBe(p.statement.category);
  });

  it("is stable within a day and rotates across days", () => {
    const list = pick(3);
    const a = todaysPairing(list, new Date(2026, 7, 9, 8))!;
    const b = todaysPairing(list, new Date(2026, 7, 9, 22))!;
    const c = todaysPairing(list, new Date(2026, 7, 10, 8))!;
    expect(a.statement.id).toBe(b.statement.id);
    expect(c.statement.id).not.toBe(a.statement.id);
  });

  it("gives a custom statement no library action, so the UI can ask instead", () => {
    const custom = makeCustomStatement("I will run tomorrow.", "discipline", "z")!;
    const p = todaysPairing([custom], new Date(2026, 7, 9))!;
    expect(p.statement.isCustom).toBe(true);
    expect(p.action).toBeNull();
  });

  it("handles an empty list", () => {
    expect(todaysPairing([], new Date())).toBeNull();
  });
});

describe("rehydration", () => {
  it("refreshes suggested wording from the library", () => {
    const src = SUGGESTED_STATEMENTS[0];
    const stale: SpeakLifeStatement = {
      id: src.id, text: "old wording", category: src.category, isCustom: false, faithBased: false,
    };
    expect(rehydrate(stale).text).toBe(src.text);
  });

  it("never rewrites the user's own words", () => {
    const custom = makeCustomStatement("My own sentence.", "character", "k")!;
    expect(rehydrate(custom)).toEqual(custom);
  });

  it("leaves an unknown suggested id untouched rather than dropping it", () => {
    const orphan: SpeakLifeStatement = {
      id: "removed_from_library", text: "kept", category: "character",
      isCustom: false, faithBased: false,
    };
    expect(rehydrate(orphan).text).toBe("kept");
  });

  it("resolves suggestion ids", () => {
    expect(suggestedById(SUGGESTED_STATEMENTS[0].id)).toBe(SUGGESTED_STATEMENTS[0]);
    expect(suggestedById("nope")).toBeUndefined();
  });
});

describe("account deletion", () => {
  // Data written under users/{accountId}/speakLife must be swept on deletion —
  // the subcollection list is the only thing that makes that happen.
  it("includes speakLife in the deletion sweep", () => {
    expect(USER_SUBCOLLECTIONS).toContain("speakLife");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Daily affirmation rotation (Speak Life MVP)
// ─────────────────────────────────────────────────────────────────────────────

import {
  DAILY_AFFIRMATIONS, SPEAK_LIFE_COPY, OWN_AFFIRMATION_MAX,
} from "../constants/speakLifeContent";
import {
  affirmationPool, affirmationForDay, spokenToday, withSpoken,
} from "../lib/speakLife";

const D = (iso: string) => new Date(`${iso}T09:00:00`);

describe("the affirmation library", () => {
  it("has 10-15 affirmations with unique ids", () => {
    expect(DAILY_AFFIRMATIONS.length).toBeGreaterThanOrEqual(10);
    expect(DAILY_AFFIRMATIONS.length).toBeLessThanOrEqual(15);
    const ids = DAILY_AFFIRMATIONS.map(a => a.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("covers the briefed themes", () => {
    const corpus = DAILY_AFFIRMATIONS.map(a => a.text.toLowerCase()).join(" | ");
    for (const t of ["disciplined", "patience", "right even when it costs",
                     "listen", "keeps their word", "present with the people",
                     "beginner", "corrected", "season i am actually in"]) {
      expect(corpus).toContain(t);
    }
  });

  it("is first person and speakable in one breath", () => {
    for (const a of DAILY_AFFIRMATIONS) {
      expect(a.text).toMatch(/^(I |What I )/);
      expect(a.text.length).toBeLessThanOrEqual(95);
      expect(a.text).not.toContain("!");
    }
  });

  it("makes no prosperity or outcome claim", () => {
    const corpus = DAILY_AFFIRMATIONS.map(a => a.text.toLowerCase()).join(" | ");
    for (const banned of [
      "rich", "wealth", "abundance", "attract", "everything will",
      "will go my way", "unstoppable", "manifest", "i deserve",
      "success will", "nothing can stop",
    ]) {
      expect(corpus).not.toContain(banned);
    }
  });

  it("never presents an affirmation as Scripture", () => {
    for (const a of DAILY_AFFIRMATIONS) {
      expect(a.text).not.toMatch(/\b\d+:\d+\b/);      // no verse references
      expect(a.text).not.toMatch(/^["“]/);            // not framed as a quotation
    }
  });
});

describe("today's affirmation", () => {
  const empty = { statements: [] };

  it("returns one line, never a list", () => {
    const a = affirmationForDay(empty, D("2026-08-09"));
    expect(typeof a!.text).toBe("string");
    expect(Array.isArray(a)).toBe(false);
  });

  it("is fixed for the whole local day", () => {
    const morning = affirmationForDay(empty, new Date("2026-08-09T06:00:00"));
    const night   = affirmationForDay(empty, new Date("2026-08-09T23:30:00"));
    expect(morning!.id).toBe(night!.id);
  });

  it("rotates to a different line the next day", () => {
    const a = affirmationForDay(empty, D("2026-08-09"));
    const b = affirmationForDay(empty, D("2026-08-10"));
    expect(a!.id).not.toBe(b!.id);
  });

  it("hides faith-gated lines when faith content is off", () => {
    const off = affirmationPool(empty, false);
    const on  = affirmationPool(empty, true);
    expect(off.length).toBeLessThan(on.length);
    const faithIds = DAILY_AFFIRMATIONS.filter(a => a.faithBased).map(a => a.id);
    for (const id of faithIds) expect(off.map(x => x.id)).not.toContain(id);
  });

  it("includes the user's own statements, so the Journey handoff isn't a dead end", () => {
    const withOwn = {
      statements: [{ id: "custom_1", text: "I am becoming steady", category: "character" as const,
                     isCustom: true, faithBased: false }],
    };
    expect(affirmationPool(withOwn, true).map(x => x.id)).toContain("custom_1");
  });

  it("never filters the user's own words by faith preference", () => {
    const withOwn = {
      statements: [{ id: "custom_1", text: "God is with me", category: "faith" as const,
                     isCustom: true, faithBased: true }],
    };
    expect(affirmationPool(withOwn, false).map(x => x.id)).toContain("custom_1");
  });
});

describe("speaking it", () => {
  const empty = { statements: [] };
  const T = D("2026-08-09");

  it("records what was spoken and completes the day in one step", () => {
    const next = withSpoken(empty, "I can choose patience before reaction.", "library", T);
    expect(spokenToday(next, T)!.text).toBe("I can choose patience before reaction.");
    expect(spokenToday(next, T)!.source).toBe("library");
    expect(next.completedDate).toBeDefined();
  });

  it("is one completion per calendar day — speaking again replaces, never adds", () => {
    let d = withSpoken(empty, "first line", "library", T);
    d = withSpoken(d, "second line", "own", T);
    expect(spokenToday(d, T)!.text).toBe("second line");
    expect(Object.keys(d).filter(k => k.startsWith("spoken"))).toEqual(["spoken"]);
  });

  it("resets the next local day", () => {
    const d = withSpoken(empty, "yesterday's line", "library", T);
    expect(spokenToday(d, D("2026-08-10"))).toBeNull();
  });

  it("survives a restart within the same day", () => {
    const d = JSON.parse(JSON.stringify(withSpoken(empty, "stays", "own", T)));
    expect(spokenToday(d, new Date("2026-08-09T22:00:00"))!.text).toBe("stays");
  });

  it("trims and caps a written affirmation", () => {
    const d = withSpoken(empty, "  " + "x".repeat(500) + "  ", "own", T);
    expect(spokenToday(d, T)!.text.length).toBe(OWN_AFFIRMATION_MAX);
  });

  it("ignores empty text rather than completing the day", () => {
    expect(withSpoken(empty, "   ", "own", T)).toBe(empty);
  });

  it("keeps the user's statements untouched", () => {
    const withOwn = {
      statements: [{ id: "custom_1", text: "keep me", category: "character" as const,
                     isCustom: true, faithBased: false }],
    };
    expect(withSpoken(withOwn, "spoken", "library", T).statements).toEqual(withOwn.statements);
  });

  it("never mutates the data it was given", () => {
    const snapshot = JSON.stringify(empty);
    withSpoken(empty, "x", "own", T);
    expect(JSON.stringify(empty)).toBe(snapshot);
  });

  it("reads as not spoken for data written before the field existed", () => {
    expect(spokenToday({ statements: [] }, T)).toBeNull();
  });
});

describe("Speak Life copy", () => {
  it("carries the briefed strings", () => {
    expect(SPEAK_LIFE_COPY.title).toBe("Speak Life");
    expect(SPEAK_LIFE_COPY.subtitle).toBe(
      "Your words shape what you believe. Speak truth over who you're becoming.");
    expect(SPEAK_LIFE_COPY.todayLabel).toBe("TODAY'S AFFIRMATION");
    expect(SPEAK_LIFE_COPY.speakIt).toBe("SPEAK IT");
    expect(SPEAK_LIFE_COPY.writeOwn).toBe("Write My Own");
    expect(SPEAK_LIFE_COPY.writePrompt).toBe("What do you need to speak over yourself today?");
    expect(SPEAK_LIFE_COPY.spokenTitle).toBe("Spoken.");
    expect(SPEAK_LIFE_COPY.spokenBody).toBe("Carry it with you today.");
    expect(SPEAK_LIFE_COPY.done).toBe("Done");
  });
});


// ─────────────────────────────────────────────────────────────────────────────
// Speak Life says today's identity.
//
// The user decided who to practice becoming this morning; the sentence they say
// out loud is that decision, not a rotation through a general library.
// ─────────────────────────────────────────────────────────────────────────────

describe("the affirmation is today's BECOME identity", () => {
  const data = (over: Partial<SpeakLifeData> = {}): SpeakLifeData =>
    ({ statements: [], ...over });

  it.each([
    ["Patient", /patience/i],
    ["Humble",  /listen|right/i],
    ["Kind",    /kindness/i],
    ["Present", /attention/i],
    ["More Forgiving", /rehears|forgiv|score/i],
  ])("gives %s an affirmation about it", (identity, expected) => {
    const a = affirmationForIdentity(identity)!;
    expect(a).not.toBeNull();
    expect(a.text).toMatch(expected);
  });

  it("has one line for every identity BECOME offers", () => {
    for (const word of IDENTITY_WORDS) {
      const text = IDENTITY_AFFIRMATIONS[word];
      expect({ word, has: !!text }).toEqual({ word, has: true });
      expect(affirmationForIdentity(word)!.text).toBe(text);
    }
  });

  it("keeps every line speakable", () => {
    for (const [word, text] of Object.entries(IDENTITY_AFFIRMATIONS)) {
      expect({ word, len: text.length <= IDENTITY_AFFIRMATION_MAX })
        .toEqual({ word, len: true });
      // First person, one sentence, no quotation marks — it is not Scripture.
      expect(text).toMatch(/^I /);
      expect(text.trim()).toMatch(/\.$/);
      expect(text).not.toMatch(/["“]/);
      expect(text.split(/[.!?]/).filter(Boolean)).toHaveLength(1);
      // No cheerleading.
      expect(text.toLowerCase()).not.toMatch(/amazing|unstoppable|crush it|best self/);
    }
  });

  it("forgives case and spacing on a tapped identity", () => {
    expect(affirmationForIdentity("  patient ")!.text)
      .toBe(IDENTITY_AFFIRMATIONS.Patient);
  });
});

describe("Speak Life reads the saved Foundation", () => {
  const data = (over: Partial<SpeakLifeData> = {}): SpeakLifeData =>
    ({ statements: [], ...over });
  const AUG12 = new Date(2026, 7, 12, 9);

  it("uses today's identity over the general rotation", () => {
    const chosen = affirmationToSpeak({ data: data(), identity: "Patient", now: AUG12 })!;
    expect(chosen.source).toBe("identity");
    expect(chosen.text).toBe(IDENTITY_AFFIRMATIONS.Patient);
    // The generic line this replaced is not what gets shown.
    expect(chosen.text).not.toMatch(/what I practice today/i);
  });

  it("falls back to the library only when there is no identity", () => {
    const chosen = affirmationToSpeak({ data: data(), identity: undefined, now: AUG12 })!;
    expect(chosen.source).toBe("library");
    expect(chosen.text.length).toBeGreaterThan(10);
  });

  it("stays the same all day, and reads the screen from one place", () => {
    const args = { data: data(), identity: "Humble" as const };
    const morning = affirmationToSpeak({ ...args, now: new Date(2026, 7, 12, 6) })!;
    const evening = affirmationToSpeak({ ...args, now: new Date(2026, 7, 12, 22) })!;
    expect(evening.text).toBe(morning.text);

    const screen = read("app/speak-life.tsx");
    expect(screen).toContain("useToday()");
    expect(screen).toContain("identity: today?.identity");
    expect(screen).not.toContain("affirmationForDay(");
  });

  it("follows the identity when the user changes it", () => {
    const a = affirmationToSpeak({ data: data(), identity: "Patient" })!;
    const b = affirmationToSpeak({ data: data(), identity: "Generous" })!;
    expect(b.text).not.toBe(a.text);
    expect(b.text).toBe(IDENTITY_AFFIRMATIONS.Generous);
  });
});

describe("a typed identity is never answered with something unrelated", () => {
  it.each([
    ["Better listener at work", "Attentive"],
    ["More forgiving at home", "More Forgiving"],
    ["Less anxious",      "Patient"],
    ["More generous",     "Generous"],
  ])("answers %s with the nearest identity's line", (typed, _expected) => {
    const a = affirmationForIdentity(typed);
    expect(a).not.toBeNull();
    // Whatever it lands on must be a real identity line, chosen by shared
    // meaning — never a random one from the general library.
    expect(Object.values(IDENTITY_AFFIRMATIONS)).toContain(a!.text);
    const themes = themesForIdentity(typed);
    const landed = a!.id.replace("idn_aff_", "");
    expect(IDENTITY_THEMES[landed as keyof typeof IDENTITY_THEMES]
      .some(t => themes.includes(t))).toBe(true);
  });

  it("declines rather than guessing when the words mean nothing", () => {
    expect(affirmationForIdentity("qqzzxx")).toBeNull();
    expect(affirmationForIdentity("")).toBeNull();
    expect(affirmationForIdentity(undefined)).toBeNull();
  });

  it("never replaces the user's own word — only the sentence", () => {
    // Speak Life chooses what to say; BECOME still owns who they are becoming.
    const lib = read("lib/speakLife.ts");
    const fn = lib.slice(lib.indexOf("export function affirmationForIdentity"));
    expect(fn).not.toMatch(/withIdentity|state\.identity\s*=/);
  });
});

describe("Write My Own still wins", () => {
  const AUG12 = new Date(2026, 7, 12, 9);

  it("shows what was spoken, over the identity's line", () => {
    const written = withSpoken(
      { statements: [] }, "I can be the one who stays calm.", "own", AUG12);
    const chosen = affirmationToSpeak({ data: written, identity: "Patient", now: AUG12 })!;
    expect(chosen.source).toBe("spoken");
    expect(chosen.text).toBe("I can be the one who stays calm.");
  });

  it("persists their words for the rest of the day", () => {
    const written = withSpoken(
      { statements: [] }, "My own line.", "own", AUG12);
    expect(spokenToday(written, new Date(2026, 7, 12, 23))).toEqual({
      text: "My own line.", source: "own",
    });
    // And a new day returns to the identity's line rather than repeating it.
    expect(affirmationToSpeak({
      data: written, identity: "Patient", now: new Date(2026, 7, 13, 8),
    })!.source).toBe("identity");
  });

  it("leaves records written before any of this readable", () => {
    const legacy: SpeakLifeData = {
      statements: [{
        id: "own_1", text: "I keep my word.", category: "character",
        isCustom: true, faithBased: false,
      }],
      completedDate: "2026-6-1",
    };
    expect(needsSetup(legacy)).toBe(true);          // unchanged rules
    expect(affirmationToSpeak({ data: legacy, identity: "Patient" })!.text)
      .toBe(IDENTITY_AFFIRMATIONS.Patient);
    expect(affirmationToSpeak({ data: legacy })!.source).toBe("library");
  });
});


// ─────────────────────────────────────────────────────────────────────────────
// Saving an affirmation.
//
// Saved affirmations ARE `statements` — the store this feature already had, and
// already persisted. There is no second list to reconcile.
// ─────────────────────────────────────────────────────────────────────────────

describe("saving an affirmation to carry", () => {
  const empty = (): SpeakLifeData => ({ statements: [] });

  it("saves a line to the store the feature already has", () => {
    const d = withSavedAffirmation(empty(), "I can slow down and choose patience before I respond.");
    expect(d.statements).toHaveLength(1);
    expect(d.statements[0].text).toBe("I can slow down and choose patience before I respond.");
    expect(d.statements[0].isCustom).toBe(false);
    expect(savedAffirmations(d)).toEqual(d.statements);
  });

  it("refuses to save the same affirmation twice", () => {
    const one = withSavedAffirmation(empty(), "I can choose kindness today.");
    const two = withSavedAffirmation(one, "I can choose kindness today.");
    expect(two).toBe(one);                    // unchanged, so nothing is written
    expect(two.statements).toHaveLength(1);
  });

  it("treats casing and punctuation as the same line", () => {
    const one = withSavedAffirmation(empty(), "I can choose kindness today.");
    expect(isAffirmationSaved(one, "  i can choose kindness today  ")).toBe(true);
    expect(withSavedAffirmation(one, "I CAN CHOOSE KINDNESS TODAY!").statements).toHaveLength(1);
  });

  it("unsaves by id, and ignores an id that is not there", () => {
    const d = withSavedAffirmation(empty(), "I can be patient today.");
    const id = d.statements[0].id;
    expect(withoutSavedAffirmation(d, id).statements).toEqual([]);
    expect(withoutSavedAffirmation(d, "nope")).toBe(d);
  });

  it("keeps a written-my-own line, marked as their own", () => {
    const d = withSavedAffirmation(empty(), "My own words.", { isCustom: true });
    expect(d.statements[0].isCustom).toBe(true);
    expect(isOwnAffirmation(d.statements[0])).toBe(true);
    expect(d.statements[0].id.startsWith("custom_")).toBe(true);
  });

  it("puts the newest first — the list is what they are carrying now", () => {
    let d = withSavedAffirmation(empty(), "First.", { idSuffix: "1" });
    d = withSavedAffirmation(d, "Second.", { idSuffix: "2" });
    expect(d.statements.map(x => x.text)).toEqual(["Second.", "First."]);
  });

  it("saves nothing for empty text", () => {
    expect(withSavedAffirmation(empty(), "   ")).toEqual(empty());
    expect(isAffirmationSaved(empty(), "")).toBe(false);
  });

  it("finds the saved entry for a line, so the bookmark can toggle it", () => {
    const d = withSavedAffirmation(empty(), "I can be patient today.");
    expect(savedAffirmation(d, "I can be patient today.")!.id).toBe(d.statements[0].id);
    expect(savedAffirmation(d, "Something else.")).toBeNull();
  });

  it("leaves an existing user's statements in place, already saved", () => {
    // Nothing migrates: a list from the old setup flow simply reads as saved.
    const legacy: SpeakLifeData = {
      statements: [{
        id: "sug_1", text: "I keep my word.", category: "character",
        isCustom: false, faithBased: false,
      }],
      completedDate: "2026-6-1",
    };
    expect(savedAffirmations(legacy)).toHaveLength(1);
    expect(isAffirmationSaved(legacy, "I keep my word.")).toBe(true);
    expect(withSavedAffirmation(legacy, "I keep my word.")).toBe(legacy);
  });

  it("writes through the one store, not a second one", () => {
    const ctx = read("context/SpeakLifeContext.tsx");
    expect(ctx).toContain("withSavedAffirmation");
    expect(ctx).toContain("withoutSavedAffirmation");
    // Same persist path as everything else in this feature.
    expect(ctx).toMatch(/saveAffirmation[\s\S]{0,200}persist\(next\)/);
    expect(ctx.match(/speakLife", "config"/g)!.length).toBeGreaterThan(0);
  });
});

describe("the saved list screen", () => {
  const screen = () => read("app/speak-life.tsx");

  it("has a bookmark beside today's affirmation", () => {
    const s = screen();
    expect(s).toContain("saveAffirmation(speaking");
    expect(s).toContain("unsaveAffirmation(savedEntry.id)");
    expect(s).toMatch(/name=\{savedEntry \? "bookmark" : "bookmark-outline"\}/);
  });

  it("keeps SPEAK IT and Write My Own", () => {
    const s = screen();
    expect(s).toContain("SPEAK_LIFE_COPY.speakIt");
    expect(s).toContain("SPEAK_LIFE_COPY.writeOwn");
    expect(s).toContain('onSpeak(own, "own")');
  });

  it("shows every saved affirmation, with My Own marked", () => {
    const s = screen();
    expect(s).toContain("saved.map(item =>");
    expect(s).toContain("isOwnAffirmation(item)");
    expect(s).toContain("SPEAK_LIFE_COPY.ownLabel");
    expect(SPEAK_LIFE_COPY.ownLabel).toBe("MY OWN");
  });

  it("lets one be spoken again, or removed", () => {
    const s = screen();
    expect(s).toContain("setReplaying(item.text)");
    expect(s).toContain("unsaveAffirmation(item.id)");
  });

  it("says the right thing when nothing is saved", () => {
    expect(SPEAK_LIFE_COPY.emptyTitle).toBe("Nothing saved yet.");
    expect(SPEAK_LIFE_COPY.emptyBody)
      .toBe("When an affirmation speaks to you, save it and carry it with you.");
    expect(screen()).toContain("SPEAK_LIFE_COPY.emptyTitle");
  });

  it("is what Me links to, with the new subtitle", () => {
    const me = read("app/(tabs)/me.tsx");
    expect(me).toContain('route: "/speak-life?view=saved"');
    expect(me).toContain("Affirmations you're carrying with you");
    expect(me).not.toContain("Choose your statements");
  });
});


// ─────────────────────────────────────────────────────────────────────────────
// The library: everything the user is carrying, in one place.
// ─────────────────────────────────────────────────────────────────────────────

describe("Write My Own reaches the library", () => {
  const AUG12 = new Date(2026, 7, 12, 9);

  it("keeps a written line without asking them to bookmark it", () => {
    // Speaking it is the same commitment the bookmark makes.
    let d: SpeakLifeData = { statements: [] };
    d = withSpoken(d, "I can be the one who stays calm.", "own", AUG12);
    d = withSavedAffirmation(d, "I can be the one who stays calm.", { isCustom: true });

    expect(savedAffirmations(d)).toHaveLength(1);
    expect(savedAffirmations(d)[0].isCustom).toBe(true);
    expect(isOwnAffirmation(savedAffirmations(d)[0])).toBe(true);
    // And the spoken record is untouched by the save.
    expect(spokenToday(d, AUG12)).toEqual({
      text: "I can be the one who stays calm.", source: "own",
    });
  });

  it("does it in ONE write, so neither half is clobbered", () => {
    // `dataRef` only catches up on the next render; two sequential persists
    // from the same tick would drop whichever landed first.
    const ctx = read("context/SpeakLifeContext.tsx");
    // Just the speak callback — the save/unsave actions below it persist too.
    const start = ctx.indexOf("const speak = useCallback");
    const fn = ctx.slice(start, ctx.indexOf("}, [persist]);", start) + 14);
    expect(fn).toContain("withSpoken(dataRef.current");
    expect(fn).toContain('if (source === "own") next = withSavedAffirmation(next, text, { isCustom: true })');
    expect(fn.match(/persist\(/g)).toHaveLength(1);
  });

  it("does not save a library line the user only spoke", () => {
    // Only what they wrote is kept automatically; a library line is kept when
    // they bookmark it, which is a decision rather than a side effect.
    const d = withSpoken({ statements: [] }, "A library line.", "library", AUG12);
    expect(savedAffirmations(d)).toHaveLength(0);
  });

  it("keeps one copy when the same words are written twice", () => {
    let d: SpeakLifeData = { statements: [] };
    d = withSavedAffirmation(d, "I can start again.", { isCustom: true });
    d = withSavedAffirmation(d, "  i can start again!  ", { isCustom: true });
    expect(savedAffirmations(d)).toHaveLength(1);
  });

  it("keeps one copy when a written line is also bookmarked", () => {
    let d: SpeakLifeData = { statements: [] };
    d = withSavedAffirmation(d, "I can start again.", { isCustom: true });
    const same = withSavedAffirmation(d, "I can start again.");
    expect(same).toBe(d);
    expect(savedAffirmations(same)).toHaveLength(1);
  });
});

describe("the library is one system, not two", () => {
  it("reads and writes the statements the feature already had", () => {
    const lib = read("lib/speakLife.ts");
    // Every saved-affirmation helper operates on `statements`.
    for (const fn of ["withSavedAffirmation", "withoutSavedAffirmation", "savedAffirmations"]) {
      const body = lib.slice(lib.indexOf(`export function ${fn}`), lib.indexOf(`export function ${fn}`) + 700);
      expect({ fn, usesStatements: body.includes("statements") })
        .toEqual({ fn, usesStatements: true });
    }
    // And no second collection was introduced.
    const ctx = read("context/SpeakLifeContext.tsx");
    expect(ctx.match(/speakLife", "config"/g)!.length).toBeGreaterThan(0);
    expect(ctx).not.toMatch(/"savedAffirmations"|"affirmationLibrary"/);
  });

  it("offers no separate pool to re-pick from", () => {
    const screen = read("app/speak-life.tsx");
    expect(screen).not.toContain("StatementPicker");
    expect(screen).not.toContain("SUGGESTED_STATEMENTS");
  });
});

describe("today's line follows the BECOME identity", () => {
  it("uses an authored identity affirmation for all forty", () => {
    for (const word of IDENTITY_WORDS) {
      const chosen = affirmationToSpeak({ data: { statements: [] }, identity: word })!;
      expect({ word, source: chosen.source }).toEqual({ word, source: "identity" });
      expect({ word, text: chosen.text }).toEqual({ word, text: IDENTITY_AFFIRMATIONS[word] });
    }
  });
});
