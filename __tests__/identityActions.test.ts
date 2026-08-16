import fs from "fs";
import path from "path";
import {
  IDENTITY_ACTIONS, ACTIONS_BY_IDENTITY, BECOMING_ACTIONS, ALL_ACTIONS,
  ACTION_COUNT_BY_AREA, actionById, type BecomingAction,
} from "../constants/becomingActions";
import {
  actionsForIdentity, pickActionForIdentity, pickBecomingAction,
  builtInIdentity, actionMatchesIdentity, actionForFoundation, RECENT_MEMORY,
} from "../lib/becomingActions";
import { IDENTITY_OPTIONS, IDENTITY_WORDS } from "../constants/todayContent";
import { IDENTITY_THEMES } from "../constants/identityScripture";
import { withAction, withIdentity, actionFitsIdentity, type TodayState } from "../lib/todayFlow";
import { BECOMING_AREA_IDS } from "../constants/becomingAreas";

// ─────────────────────────────────────────────────────────────────────────────
// BECOME → LIVE.
//
// The user says who they need to be, and LIVE hands them one way to practice
// being that person. What is protected here is that the second step can never
// answer a different question than the first one asked.
// ─────────────────────────────────────────────────────────────────────────────

const first = () => 0;
const day = (over: Partial<TodayState> = {}): TodayState =>
  ({ date: "2026-08-12", step: "live", ...over });

/** The identities with hand-written practices of their own. */
const AUTHORED = Object.keys(ACTIONS_BY_IDENTITY);

describe("every identity BECOME offers can be practiced", () => {
  it("gives the authored identities at least three practices each", () => {
    expect(AUTHORED.length).toBeGreaterThanOrEqual(10);
    for (const word of AUTHORED) {
      expect({ word, count: ACTIONS_BY_IDENTITY[word].length >= 3 })
        .toEqual({ word, count: true });
    }
  });

  it("still answers every identity the wheel offers", () => {
    // The wider set has no actions of its own; each draws from the identity
    // that shares its themes, which is the same path a typed identity takes.
    for (const word of IDENTITY_WORDS) {
      const picked = actionForFoundation({
        identity: word, themes: IDENTITY_THEMES[word], dateKey: "2026-08-12",
      });
      expect({ word, has: !!picked }).toEqual({ word, has: true });
      expect({ word, resolves: !!actionById(picked!.id) })
        .toEqual({ word, resolves: true });
    }
  });

  it("names only identities the screen actually offers", () => {
    for (const a of IDENTITY_ACTIONS) expect(IDENTITY_WORDS).toContain(a.identity);
  });

  it("practices the identity rather than describing it", () => {
    // Same writing rules as the area library: doable, specific, outside the app.
    for (const a of IDENTITY_ACTIONS) {
      expect(a.action.length).toBeGreaterThan(15);
      expect(a.why.length).toBeGreaterThan(15);
      expect(a.action.trim()).toMatch(/[.?"]$/);
      expect(a.action).not.toMatch(/^Be (more|less) /i);
      expect(BECOMING_AREA_IDS).toContain(a.area);
      expect(["5min", "15min", "30min", "hour", "today"]).toContain(a.effort);
      const lower = `${a.action} ${a.why}`.toLowerCase();
      for (const inApp of ["in the app", "in becoming+", "tap ", "this screen", "swipe"]) {
        expect(lower).not.toContain(inApp);
      }
    }
  });

  it("keeps ids unique across both indexes", () => {
    const ids = ALL_ACTIONS.map(a => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ALL_ACTIONS.length).toBe(BECOMING_ACTIONS.length + IDENTITY_ACTIONS.length);
  });

  it("resolves either kind by id, which is what History reads", () => {
    expect(actionById("idn_humble_ask")?.identity).toBe("Humble");
    expect(actionById("dsc_fifteen_start")?.area).toBe("discipline");
  });

  it("leaves the area library's balance untouched", () => {
    // These are a second index, not more entries — the 12–15 per-area band that
    // makes a weekly focus worth offering must not move because of them.
    for (const id of BECOMING_AREA_IDS) {
      expect(ACTION_COUNT_BY_AREA[id]).toBeGreaterThanOrEqual(12);
      expect(ACTION_COUNT_BY_AREA[id]).toBeLessThanOrEqual(15);
    }
    expect(BECOMING_ACTIONS.every(a => !a.identity)).toBe(true);
  });
});

describe("LIVE practices the identity BECOME recorded", () => {
  it("draws only from that identity's own actions", () => {
    for (const word of AUTHORED) {
      for (let i = 0; i < 20; i++) {
        const picked = pickActionForIdentity(word, true, [], null, () => i / 20)!;
        expect({ word, got: picked.identity }).toEqual({ word, got: word });
        expect(actionMatchesIdentity(picked, word)).toBe(true);
      }
    }
  });

  it("never hands out an action for a different identity", () => {
    const picked = pickActionForIdentity("Humble", true, [], null, first)!;
    expect(picked.identity).toBe("Humble");
    expect(actionMatchesIdentity(picked, "Patient")).toBe(false);
  });

  it("forgives case and stray spaces, and guesses nothing else", () => {
    expect(builtInIdentity("humble")).toBe("Humble");
    expect(builtInIdentity("  PATIENT ")).toBe("Patient");
    expect(builtInIdentity("Better listener at work")).toBeNull();
    expect(builtInIdentity("")).toBeNull();
    expect(builtInIdentity(undefined)).toBeNull();
    expect(pickActionForIdentity("humble", true, [], null, first)!.identity).toBe("Humble");
  });

  it("hides faith-gated actions when faith content is off", () => {
    for (const word of AUTHORED) {
      for (const a of actionsForIdentity(word, false)) expect(a.faithExplicit).not.toBe(true);
    }
  });
});

describe("the same identity does not mean the same task", () => {
  it("offers a different action once the last one is in memory", () => {
    const given = pickActionForIdentity("Humble", true, [], null, first)!;
    const next  = pickActionForIdentity("Humble", true, [given.id], null, first)!;
    expect(next.id).not.toBe(given.id);
    expect(next.identity).toBe("Humble");
  });

  it("works through everything the identity has before repeating", () => {
    for (const word of AUTHORED) {
      const pool = actionsForIdentity(word, true);
      const seen: string[] = [];
      for (let i = 0; i < pool.length; i++) {
        const p = pickActionForIdentity(word, true, seen, null, first)!;
        expect(seen).not.toContain(p.id);
        seen.push(p.id);
      }
      expect(new Set(seen).size).toBe(pool.length);
    }
  });

  it("still gives something once every one has been seen recently", () => {
    const all = actionsForIdentity("Calm", true).map(a => a.id);
    const picked = pickActionForIdentity("Calm", true, all, null, first)!;
    expect(picked.identity).toBe("Calm");
    expect(picked.id).not.toBe(all[0]);      // never the most recent one
  });
});

describe("a custom identity is preserved, never converted", () => {
  it("falls back to the existing library rather than inventing an action", () => {
    const picked = pickActionForIdentity("Better listener at work", true, [], null, first);
    expect(picked).not.toBeNull();
    expect(picked!.identity).toBeUndefined();
    // It is a real action from the shipped library — nothing was generated.
    expect(BECOMING_ACTIONS.map(a => a.id)).toContain(picked!.id);
    expect(picked!.id).toBe(pickBecomingAction(true, [], null, first)!.id);
  });

  it("keeps the user's own word on the record, exactly as entered", () => {
    let s = withIdentity(day(), "Better listener at work");
    const picked = pickActionForIdentity(s.identity, true, [], null, first)!;
    s = withAction(s, picked.id, picked.area, s.identity);
    expect(s.identity).toBe("Better listener at work");
    expect(s.actionIdentity).toBe("Better listener at work");
    expect(actionFitsIdentity(s)).toBe(true);
  });

  it("shows the identity, never the action's area, on LIVE", () => {
    const screen = fs.readFileSync(path.join(__dirname, "..", "app/today.tsx"), "utf8");
    expect(screen).toContain('{(state.identity ?? "").toUpperCase()}');
    expect(screen).not.toContain("actionAreaMeta");
  });
});

describe("the action and the identity are one decision", () => {
  it("stays put when the identity has not changed", () => {
    const a = withAction(day({ identity: "Humble" }), "idn_humble_ask", "character", "Humble");
    const b = withAction(a, "idn_humble_unwon", "character", "Humble");
    expect(b.actionId).toBe("idn_humble_ask");     // no rerolling
  });

  it("is drawn again when the user goes back and changes who they need to be", () => {
    let s = withAction(day({ identity: "Humble" }), "idn_humble_ask", "character", "Humble");
    s = withIdentity(s, "Patient");
    expect(actionFitsIdentity(s)).toBe(false);     // the screen redraws on this
    s = withAction(s, "idn_patient_pause", "character", "Patient");
    expect(s.actionId).toBe("idn_patient_pause");
    expect(s.actionIdentity).toBe("Patient");
    expect(actionFitsIdentity(s)).toBe(true);
  });

  it("keeps Scripture, truth, identity and action on one record", () => {
    let s: TodayState = day({ scriptureId: "p022", scriptureRef: "Proverbs 4:23" });
    s = withIdentity(s, "Humble");
    s = withAction(s, "idn_humble_ask", "character", "Humble");
    expect(s).toMatchObject({
      date: "2026-08-12",
      scriptureId: "p022", scriptureRef: "Proverbs 4:23",
      identity: "Humble", actionId: "idn_humble_ask", actionIdentity: "Humble",
    });
  });
});


// ─────────────────────────────────────────────────────────────────────────────
// LIVE answers to the Scripture as well as the identity.
// ─────────────────────────────────────────────────────────────────────────────

describe("every identity has practices of its own", () => {
  it("covers all forty, with at least seven each", () => {
    for (const word of IDENTITY_WORDS) {
      const own = ACTIONS_BY_IDENTITY[word] ?? [];
      expect({ word, count: own.length >= 7 }).toEqual({ word, count: true });
    }
    expect(Object.keys(ACTIONS_BY_IDENTITY)).toHaveLength(IDENTITY_WORDS.length);
    expect(IDENTITY_ACTIONS.length).toBeGreaterThanOrEqual(IDENTITY_WORDS.length * 7);
  });

  it("says each thing once — no repeat inside an identity", () => {
    for (const word of IDENTITY_WORDS) {
      const texts = (ACTIONS_BY_IDENTITY[word] ?? []).map(a => a.action.toLowerCase());
      expect({ word, unique: new Set(texts).size }).toEqual({ word, unique: texts.length });
    }
    // And nothing is duplicated across the whole identity library either.
    const all = IDENTITY_ACTIONS.map(a => a.action.toLowerCase());
    expect(new Set(all).size).toBe(all.length);
  });

  it("gives a week of different practices to one identity", () => {
    // Seven authored actions, cycled: an identity chosen every day gets all
    // seven before any of them comes back. `recentIds` is newest-first, which
    // is how the store hands it over.
    for (const word of IDENTITY_WORDS) {
      const recent: string[] = [];
      for (let d = 1; d <= 7; d++) {
        const picked = actionForFoundation({
          identity: word, themes: IDENTITY_THEMES[word],
          dateKey: `2026-08-0${d}`, recentIds: [...recent].reverse(),
        })!;
        expect({ word, d, repeat: recent.includes(picked.id) })
          .toEqual({ word, d, repeat: false });
        recent.push(picked.id);
      }
      expect(new Set(recent).size).toBe(7);
    }
  });

  it("takes the least recently used once every practice has been given", () => {
    // Day eight returns to day one's, not to whichever scored best — otherwise
    // the top-scoring practice would reappear every day from then on.
    // Derived from the pool, not hard-coded: the cycle is however many
    // practices the identity has, so growing the library cannot break this.
    const pool = actionsForIdentity("Patient", true).length;
    const recent: string[] = [];
    for (let d = 1; d <= pool + 1; d++) {
      const picked = actionForFoundation({
        identity: "Patient", themes: IDENTITY_THEMES.Patient,
        dateKey: `2026-08-${String(d).padStart(2, "0")}`, recentIds: [...recent].reverse(),
      })!;
      recent.push(picked.id);
    }
    expect(recent[pool]).toBe(recent[0]);
    expect(new Set(recent.slice(0, pool)).size).toBe(pool);
  });

  it("never borrows another identity's action for a built-in one", () => {
    for (const word of IDENTITY_WORDS) {
      for (let d = 1; d <= 28; d++) {
        const picked = actionForFoundation({
          identity: word, themes: IDENTITY_THEMES[word], dateKey: `2026-08-${String(d).padStart(2, "0")}`,
        })!;
        expect({ word, d, got: picked.identity }).toEqual({ word, d, got: word });
      }
    }
  });

  it("gives every selectable identity at least ten tasks", () => {
    // The Phase 3 floor. Ten is what makes a fortnight of daily practice
    // possible without the same task returning.
    for (const word of IDENTITY_WORDS) {
      const n = (ACTIONS_BY_IDENTITY[word] ?? []).length;
      expect({ word, tasks: n >= 10 }).toEqual({ word, tasks: true });
    }
  });

  it("leaves a solo user something to practice", () => {
    // Not every task may require another person to be reachable. Someone
    // working alone all day must still be able to practice any identity.
    for (const word of IDENTITY_WORDS) {
      const solo = (ACTIONS_BY_IDENTITY[word] ?? []).filter(a => !a.needsSomeone).length;
      expect({ word, solo: solo >= 4 }).toEqual({ word, solo: true });
    }
  });

  it("tags every practice with what it is about", () => {
    for (const a of IDENTITY_ACTIONS) {
      expect({ id: a.id, tagged: (a.themes?.length ?? 0) >= 1 })
        .toEqual({ id: a.id, tagged: true });
    }
  });

  it("lets the Scripture's theme choose between an identity's practices", () => {
    // Same identity, different carry theme → a different practice, because the
    // action's own themes are scored against what the verse was about.
    const anger = actionForFoundation({
      identity: "Patient", themes: ["anger", "patience"], dateKey: "2026-08-12",
    })!;
    const listening = actionForFoundation({
      identity: "Patient", themes: ["listening", "patience"], dateKey: "2026-08-12",
    })!;
    expect(anger.id).not.toBe(listening.id);
    expect(anger.themes).toContain("anger");
    expect(listening.themes).toContain("listening");
  });

  it("still rotates, so the same identity is not the same task all week", () => {
    const recent: string[] = [];
    for (let d = 1; d <= 3; d++) {
      const picked = actionForFoundation({
        identity: "Humble", themes: IDENTITY_THEMES.Humble,
        dateKey: `2026-08-0${d}`, recentIds: recent,
      })!;
      expect(recent).not.toContain(picked.id);
      recent.push(picked.id);
    }
    expect(new Set(recent).size).toBe(3);
  });
});
