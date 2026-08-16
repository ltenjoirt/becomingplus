import fs from "fs";
import path from "path";
import { buildFoundation } from "../lib/foundationChain";
import { carryTruthFor, carryThemeFor } from "../lib/carryTruths";
import {
  actionForFoundation, actionsForThemes, actionsForIdentity, actionById,
} from "../lib/becomingActions";
import { themesForIdentity, matchesGenuinely } from "../lib/identityScripture";
import { IDENTITY_THEMES } from "../constants/identityScripture";
import { THEME_TRUTHS } from "../constants/todayContent";
import { IDENTITY_WORDS } from "../constants/todayContent";
import { IDENTITY_ACTIONS, ACTIONS_BY_IDENTITY } from "../constants/becomingActions";
import { ALL_PASSAGES, chapterOf, passageById } from "../constants/proverbs";
import {
  withScripture, withCarryTruth, withIdentity, withAction, withLived,
  carryFitsIdentity, actionFitsIdentity, scriptureFitsIdentity, type TodayState,
} from "../lib/todayFlow";
import { localDateKey } from "../lib/dailyCycle";

// ─────────────────────────────────────────────────────────────────────────────
// The Foundation as one thought.
//
//   BECOME → RECEIVE → CARRY → LIVE
//
// The user decides who to be. Everything after is Becoming+ answering that, so
// what is protected here is the chain: each step derived from the one before,
// one answer per step, and the whole thing frozen once the day is lived.
// ─────────────────────────────────────────────────────────────────────────────

const on = (day: number, monthIdx = 7) => localDateKey(new Date(2026, monthIdx, day));
const day = (over: Partial<TodayState> = {}): TodayState =>
  ({ date: "2026-08-12", step: "carry", ...over });

const chainFor = (identity: string, d = 12) =>
  buildFoundation({ dateKey: on(d), identity });

// ── 1. CARRY relates to both identity and Scripture ─────────────────────────
describe("CARRY is drawn from the identity AND the Scripture", () => {
  it("speaks from a theme they share", () => {
    for (const word of IDENTITY_WORDS) {
      for (let d = 1; d <= 31; d++) {
        const c = chainFor(word, d);
        const shared = themesForIdentity(word).filter(t => c.passage!.themes.includes(t));
        expect({ word, d, theme: c.carry!.theme, shared: shared.includes(c.carry!.theme) })
          .toEqual({ word, d, theme: c.carry!.theme, shared: true });
      }
    }
  });

  it("says the same thing the verse says", () => {
    // The truth's theme is always one the passage actually holds — never a
    // sentence about something the Scripture never mentioned.
    for (const word of IDENTITY_WORDS) {
      const c = chainFor(word);
      expect(c.passage!.themes).toContain(c.carry!.theme);
      expect(THEME_TRUTHS[c.carry!.theme]).toContain(c.carry!.text);
    }
  });

  it("falls back to the passage's own theme when nothing is shared", () => {
    // Only reachable when the verse came from the date-based selection rather
    // than the identity. The truth must still describe the verse.
    const p = ALL_PASSAGES[0];
    expect(carryThemeFor(p, "qqzzxx")).toBe(p.themes[0]);
  });

  it("is Becoming+'s takeaway, never dressed as Scripture", () => {
    const screen = fs.readFileSync(path.join(__dirname, "..", "app/today.tsx"), "utf8");
    const block = screen.slice(screen.indexOf("STEP 3 · CARRY"), screen.indexOf("STEP 4 · LIVE"));
    // No quote marks around the truth, and no reference beside it.
    expect(block).toContain("<Text style={S.carryText}>{truth}</Text>");
    expect(block).not.toMatch(/[“"]\{truth\}/);
    for (const word of IDENTITY_WORDS) {
      const text = chainFor(word).carry!.text;
      expect(text).not.toMatch(/^["“]/);
      expect(text.split(/[.!?]/).filter(Boolean).length).toBeLessThanOrEqual(2);
      expect(text.length).toBeLessThanOrEqual(70);
    }
  });
});

// ── 2. LIVE relates to identity + CARRY ─────────────────────────────────────
describe("LIVE practices the same Foundation", () => {
  it("gives an action for the identity that was chosen", () => {
    // The ten with practices of their own use them; the rest draw from the
    // identity that shares their themes.
    for (const word of Object.keys(ACTIONS_BY_IDENTITY)) {
      expect(chainFor(word).action!.identity).toBe(word);
    }
    for (const word of IDENTITY_WORDS) {
      const c = chainFor(word);
      expect({ word, has: !!c.action }).toEqual({ word, has: true });
    }
  });

  it("draws on the theme CARRY is about, for a typed identity", () => {
    const c = buildFoundation({ dateKey: on(12), identity: "Better listener at work" });
    expect(c.carry!.theme).toBe("listening");
    // The ACTION is about the same idea. Asserted on the action's own themes,
    // which is what the selector actually scores — not on its identity's themes.
    // Those two agreed while the library was small; they need not, and after the
    // uncategorised-identity cleanup a listening-tagged practice can belong to
    // an identity that leads with relationships.
    expect(c.action!.themes).toContain("listening");
  });

  it("never reaches the generic area library for a recognised identity", () => {
    const identities = [...IDENTITY_WORDS, "Better listener at work", "Less anxious", "More forgiving at home"];
    for (const id of identities) {
      const c = buildFoundation({ dateKey: on(12), identity: id });
      expect({ id, fromIdentityLibrary: IDENTITY_ACTIONS.includes(c.action!) })
        .toEqual({ id, fromIdentityLibrary: true });
    }
  });
});

// ── 3 & 4. One statement, one action — never a menu ─────────────────────────
describe("nothing downstream of BECOME is a choice", () => {
  it("returns exactly one truth and one action", () => {
    const c = chainFor("Humble");
    expect(c.carry).toEqual(expect.objectContaining({ text: expect.any(String) }));
    expect(Array.isArray(c.carry)).toBe(false);
    expect(Array.isArray(c.action)).toBe(false);
    expect(carryTruthFor({ passage: c.passage, identity: "Humble", dateKey: on(12) }))
      .toEqual(c.carry);
  });

  it("offers no way to pick or write a different truth", () => {
    const screen = fs.readFileSync(path.join(__dirname, "..", "app/today.tsx"), "utf8");
    const block = screen.slice(screen.indexOf("STEP 3 · CARRY"), screen.indexOf("STEP 4 · LIVE"));
    for (const gone of ["ChoiceOption", "TextInput", "writeOwn", "setTruth"]) {
      expect({ gone, present: block.includes(gone) }).toEqual({ gone, present: false });
    }
  });

  it("no longer asks the user what they will carry", () => {
    const screen = fs.readFileSync(path.join(__dirname, "..", "app/today.tsx"), "utf8");
    expect(screen).not.toContain("Choose one action");
    const copy = fs.readFileSync(path.join(__dirname, "..", "constants/todayContent.ts"), "utf8");
    expect(copy).toContain('title:    "Carry this with you."');
    expect(copy).toContain('subtitle: "Put today\'s Foundation into practice."');
    expect(copy).not.toContain("What will you carry today?");
  });
});

// ── 5. Custom identities ────────────────────────────────────────────────────
describe("a typed identity gets a coherent chain, not generic filler", () => {
  it.each([
    ["Better listener at work", "listening"],
    ["More forgiving at home",  "conflict"],
    ["Less anxious",    "patience"],
    ["More generous",   "generosity"],
  ])("builds Scripture, truth and action for %s", (typed, theme) => {
    const c = buildFoundation({ dateKey: on(12), identity: typed });
    expect(c.themes).toContain(theme);
    expect(c.passage).not.toBeNull();
    expect(matchesGenuinely(c.passage!, c.themes)).toBe(true);
    expect(c.carry).not.toBeNull();
    expect(c.passage!.themes).toContain(c.carry!.theme);
    expect(c.action).not.toBeNull();
    expect(IDENTITY_ACTIONS).toContain(c.action);
  });

  it("finds actions by theme when no built-in identity matches", () => {
    expect(actionsForIdentity("Better listener at work", true)).toHaveLength(0);
    const byTheme = actionsForThemes(["listening"], true);
    expect(byTheme.length).toBeGreaterThan(0);
    // Scored on the ACTION's own themes now — a practice is tagged with what it
    // is about, which is finer-grained than the identity that owns it.
    for (const r of byTheme) {
      const owned = r.action.themes?.length
        ? r.action.themes
        : IDENTITY_THEMES[r.action.identity!];
      expect(owned).toContain("listening");
    }
  });

  it("forces no Scripture for a meaningless identity, but still gives an action", () => {
    // Scripture and the truth stay honest — nothing is stretched to fit a word
    // we do not understand. LIVE is different: an empty action screen is never
    // a valid outcome, so it descends to the general library.
    const c = buildFoundation({ dateKey: on(12), identity: "qqzzxx" });
    expect(c.themes).toEqual([]);
    expect(c.passage).toBeNull();
    expect(c.action).not.toBeNull();
    expect(c.action!.action.length).toBeGreaterThan(15);
  });
});

// ── 6. Stable across the day ────────────────────────────────────────────────
describe("the Foundation does not change under the user", () => {
  it("resolves identically however many times it is built", () => {
    const first = chainFor("Humble");
    for (let i = 0; i < 20; i++) {
      const again = chainFor("Humble");
      expect(again.passage!.id).toBe(first.passage!.id);
      expect(again.carry!.text).toBe(first.carry!.text);
      expect(again.action!.id).toBe(first.action!.id);
    }
  });

  it("reads no clock and rolls no dice", () => {
    for (const f of ["lib/foundationChain.ts", "lib/carryTruths.ts"]) {
      const src = fs.readFileSync(path.join(__dirname, "..", f), "utf8");
      expect({ f, impure: /Math\.random|Date\.now|new Date\(/.test(src) })
        .toEqual({ f, impure: false });
    }
    const actions = fs.readFileSync(path.join(__dirname, "..", "lib/becomingActions.ts"), "utf8");
    const fn = actions.slice(actions.indexOf("export function actionForFoundation"));
    expect(fn).not.toMatch(/Math\.random|Date\.now|new Date\(/);
  });

  it("builds downstream of the verse already received", () => {
    // A day mid-flow keeps the Scripture it was given, so CARRY and LIVE stay
    // attached to it rather than to whatever would be chosen now.
    const other = chapterOf(3)!.passages[0];
    const c = buildFoundation({ dateKey: on(12), identity: "Humble", passage: other });
    expect(c.passage!.id).toBe(other.id);
    expect(other.themes).toContain(c.carry!.theme);
  });
});

// ── 7. Changing BECOME invalidates the whole chain ──────────────────────────
describe("changing who you need to be rebuilds the day", () => {
  const built = (): TodayState => {
    let s = day({ identity: "Humble" });
    const c = chainFor("Humble");
    s = withScripture(s, c.passage!.id, c.passage!.reference, "Humble");
    s = withCarryTruth(s, c.carry!.text, "Humble");
    s = withAction(s, c.action!.id, c.action!.area, "Humble");
    return s;
  };

  it("holds while the identity is unchanged", () => {
    const s = built();
    expect(scriptureFitsIdentity(s)).toBe(true);
    expect(carryFitsIdentity(s)).toBe(true);
    expect(actionFitsIdentity(s)).toBe(true);
  });

  it("invalidates Scripture, Carry and Live together", () => {
    const s = withIdentity(built(), "Generous");
    expect(scriptureFitsIdentity(s)).toBe(false);
    expect(carryFitsIdentity(s)).toBe(false);
    expect(actionFitsIdentity(s)).toBe(false);
  });

  it("rebuilds all three around the new identity", () => {
    const before = chainFor("Humble");
    const after  = chainFor("Generous");
    expect(after.passage!.id).not.toBe(before.passage!.id);
    expect(after.carry!.text).not.toBe(before.carry!.text);
    expect(after.action!.id).not.toBe(before.action!.id);
    expect(after.action!.identity).toBe("Generous");
  });
});

// ── 8. A finished Foundation is frozen ──────────────────────────────────────
describe("a lived day is history", () => {
  it("freezes every part once GO LIVE IT has been pressed", () => {
    let s = day({ identity: "Humble" });
    s = withScripture(s, "p001", "Proverbs 1:7", "Humble");
    s = withCarryTruth(s, "I can be corrected without being crushed.", "Humble");
    s = withAction(s, "idn_humble_ask", "character", "Humble");
    s = withLived(s, new Date(2026, 7, 12));
    s = withIdentity(s, "Generous");          // changed after the fact

    expect(scriptureFitsIdentity(s)).toBe(true);
    expect(carryFitsIdentity(s)).toBe(true);
    expect(actionFitsIdentity(s)).toBe(true);
    expect(s.truth).toBe("I can be corrected without being crushed.");
    expect(s.actionId).toBe("idn_humble_ask");
  });
});

// ── 9. Existing history stays readable ──────────────────────────────────────
describe("archived Foundations remain readable", () => {
  it("treats a record with no identity fields as complete and valid", () => {
    const legacy: TodayState = {
      date: "2026-07-04", step: "living",
      scriptureId: "p022", scriptureRef: "Proverbs 4:23",
      truth: "Do the hard thing first.", identity: "Present",
      actionId: "dsc_fifteen_start", livedAt: "2026-07-04T09:00:00.000Z",
    };
    expect(legacy.truthIdentity).toBeUndefined();
    expect(scriptureFitsIdentity(legacy)).toBe(true);
    expect(carryFitsIdentity(legacy)).toBe(true);
    expect(actionFitsIdentity(legacy)).toBe(true);
  });

  it("keeps a user-written truth from before CARRY was given", () => {
    const legacy = day({ identity: "Present", truth: "My own words, typed in June." });
    expect(carryFitsIdentity(legacy)).toBe(true);   // never overwritten
  });
});

// ── The action selector itself ──────────────────────────────────────────────
describe("LIVE hands over exactly one action", () => {
  it("prefers something not given recently", () => {
    const first = actionForFoundation({ identity: "Humble", dateKey: on(12) })!;
    const next  = actionForFoundation({ identity: "Humble", dateKey: on(12), recentIds: [first.id] })!;
    expect(next.id).not.toBe(first.id);
    expect(next.identity).toBe("Humble");
  });

  it("still answers once everything has been seen", () => {
    const all = actionsForIdentity("Calm", true).map(a => a.id);
    const picked = actionForFoundation({ identity: "Calm", dateKey: on(12), recentIds: all })!;
    expect(picked.identity).toBe("Calm");
  });

  it("hides faith-gated actions when faith content is off", () => {
    for (const word of IDENTITY_WORDS) {
      const a = actionForFoundation({ identity: word, dateKey: on(12), faithEnabled: false });
      expect(a?.faithExplicit).not.toBe(true);
    }
  });
});


// ─────────────────────────────────────────────────────────────────────────────
// Regression — LIVE showed "No action is available right now."
//
// The resolver was fine. `lib/becomingActions` carried its OWN `actionById`
// that searched only the area library, and the screen imports that one — so
// every identity action (`idn_*`) resolved to undefined the moment it was
// saved, and LIVE rendered its empty state with GO LIVE IT disabled. Two
// functions, one name.
//
// The tests that were supposed to catch it imported `actionById` from
// constants, which was the fixed copy. These use the LIB export — the path the
// app actually takes.
// ─────────────────────────────────────────────────────────────────────────────

describe("LIVE always resolves an action", () => {
  it("resolves the exact reported Foundation", () => {
    // BECOME Patient → Proverbs 14:29 → "Slow progress is still progress."
    const passage = passageById("p011")!;
    expect(passage.reference).toBe("Proverbs 14:29");

    const c = buildFoundation({ dateKey: on(12), identity: "Patient", passage });
    // The truth comes from the patience pool — pinning one string would break
    // every time the pool grows, which is not what this regression is about.
    expect(c.carry!.theme).toBe("patience");
    expect(THEME_TRUTHS.patience).toContain(c.carry!.text);

    expect(c.action).not.toBeNull();
    expect(c.action!.identity).toBe("Patient");
    expect(c.action!.action.length).toBeGreaterThan(15);

    // The screen looks the saved id up through THIS export. Before the fix it
    // returned undefined, which is what emptied the step.
    const s = withAction(day({ identity: "Patient" }), c.action!.id, c.action!.area, "Patient");
    expect(actionById(s.actionId!)).toBeDefined();
    expect(actionById(s.actionId!)!.action).toBe(c.action!.action);
    // GO LIVE IT is disabled on `!action` alone, so a resolvable action is the
    // whole of the button's condition.
    expect(!!actionById(s.actionId!)).toBe(true);
  });

  it("resolves every identity action by id, through the app's own lookup", () => {
    for (const a of IDENTITY_ACTIONS) {
      expect({ id: a.id, found: !!actionById(a.id) }).toEqual({ id: a.id, found: true });
    }
  });

  it("keeps one actionById, not two", () => {
    const lib = fs.readFileSync(path.join(__dirname, "..", "lib/becomingActions.ts"), "utf8");
    expect(lib).not.toMatch(/export function actionById/);
    expect(lib).toMatch(/export \{ actionById \} from "\.\.\/constants\/becomingActions"/);
  });

  it("gives every built-in identity an action after a valid RECEIVE and CARRY", () => {
    for (const word of IDENTITY_WORDS) {
      for (let d = 1; d <= 31; d++) {
        const c = buildFoundation({ dateKey: on(d), identity: word });
        expect({ word, d, has: !!c.action }).toEqual({ word, d, has: true });
        // And the id the day would store must resolve back to it.
        expect({ word, d, resolves: !!actionById(c.action!.id) })
          .toEqual({ word, d, resolves: true });
      }
    }
  });

  it("gives an action for a typed identity, understood or not", () => {
    for (const typed of [
      "Better listener at work", "Less anxious", "More forgiving at home", "More intentional",
      "qqzzxx", "", "   ",
    ]) {
      const c = buildFoundation({ dateKey: on(12), identity: typed });
      expect({ typed, has: !!c.action }).toEqual({ typed, has: true });
      expect(actionById(c.action!.id)).toBeDefined();
    }
  });

  it("descends the fallback hierarchy in order", () => {
    // 1 — the identity's own practices.
    expect(actionForFoundation({ identity: "Patient", dateKey: on(12) })!.identity).toBe("Patient");
    // 2 — a custom word we understood: an identity that shares its themes.
    const custom = actionForFoundation({
      identity: "Better listener at work", themes: ["listening"], dateKey: on(12),
    })!;
    expect(custom.themes).toContain("listening");
    // 3 — a word we did not understand: a real action from the area library.
    const generic = actionForFoundation({ identity: "qqzzxx", themes: [], dateKey: on(12) })!;
    expect(generic.identity).toBeUndefined();
    expect(generic.action.length).toBeGreaterThan(15);
  });

  it("keeps the same action when the day is reopened", () => {
    const passage = passageById("p011")!;
    const first = buildFoundation({ dateKey: on(12), identity: "Patient", passage }).action!;
    const s = withAction(day({ identity: "Patient" }), first.id, first.area, "Patient");
    // A later render resolves the SAVED id rather than drawing again.
    expect(actionFitsIdentity(s)).toBe(true);
    expect(actionById(s.actionId!)!.id).toBe(first.id);
    for (let i = 0; i < 10; i++) {
      expect(buildFoundation({ dateKey: on(12), identity: "Patient", passage }).action!.id)
        .toBe(first.id);
    }
  });

  it("repairs a record whose saved action no longer exists", () => {
    // Pre-Phase-3 records, or content removed later. The screen treats an
    // unresolvable id as no action and redraws, rather than showing nothing.
    const stale = withAction(day({ identity: "Patient" }), "gone_forever", "character", "Patient");
    expect(actionById(stale.actionId!)).toBeUndefined();
    const screen = fs.readFileSync(path.join(__dirname, "..", "app/today.tsx"), "utf8");
    expect(screen).toContain("const savedAction = state.actionId ? actionById(state.actionId) ?? null : null");
    expect(screen).toContain("const action = savedAction ?? drawnAction");
    expect(screen).toContain("if (actionFitsIdentity(state) && savedAction) return;");
  });
});
