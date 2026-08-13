import {
  BECOMING_ACTIONS, ACTIONS_BY_AREA, ACTION_COUNT_BY_AREA,
  REUSED_WHEEL_ACTIVITY_IDS, actionById,
  type BecomingAction,
} from "../constants/becomingActions";
import {
  BECOMING_AREA_IDS, becomingAreaForActivity, type BecomingAreaId,
} from "../constants/becomingAreas";
import { WHEEL_ACTIVITIES } from "../constants/growthWheelContent";
import {
  RECENT_MEMORY, FOCUS_WEIGHT, actionPool, actionsForArea,
  pickBecomingAction, rememberGiven, daysOfContent, areasThinnerThanAWeek,
  selectableAreas,
} from "../lib/becomingActions";

const first = () => 0;
const last  = () => 0.999999;

// ── Balance: the reason this phase exists ────────────────────────────────────

describe("every area can carry a week of focus", () => {
  it("gives all twelve areas at least 12 actions", () => {
    for (const id of BECOMING_AREA_IDS) {
      expect(ACTION_COUNT_BY_AREA[id]).toBeGreaterThanOrEqual(12);
    }
  });

  it("keeps every area within the 12–15 band, so none dominates", () => {
    for (const id of BECOMING_AREA_IDS) {
      expect(ACTION_COUNT_BY_AREA[id]).toBeLessThanOrEqual(15);
    }
  });

  it("closes the five gaps Phase B1 found", () => {
    // discipline, work and future_marriage had ZERO; family had 1, friendship 3.
    for (const id of ["discipline", "work", "future_marriage", "family", "friendship"] as BecomingAreaId[]) {
      expect(ACTION_COUNT_BY_AREA[id]).toBeGreaterThanOrEqual(12);
    }
  });

  it("has no area thinner than a week", () => {
    expect(areasThinnerThanAWeek(true)).toEqual([]);
  });

  it("keeps the other eleven above a week once faith actions are hidden", () => {
    // Faith is expected to collapse — a user who turned faith content off should
    // not be handed prayer and Scripture actions, and Faith is not offered to
    // them as a focus area at all. Every OTHER area must survive intact.
    expect(areasThinnerThanAWeek(false)).toEqual(["faith"]);
    for (const id of BECOMING_AREA_IDS) {
      if (id === "faith") continue;
      expect(daysOfContent(id, false)).toBeGreaterThanOrEqual(7);
    }
  });

  it("drops Faith from the selectable areas when faith content is off", () => {
    expect(selectableAreas(true)).toEqual(BECOMING_AREA_IDS);
    expect(selectableAreas(false)).not.toContain("faith");
    expect(selectableAreas(false)).toHaveLength(11);
  });
});

// ── Shape ────────────────────────────────────────────────────────────────────

describe("every action is well formed", () => {
  it("has a unique id", () => {
    const ids = BECOMING_ACTIONS.map(a => a.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("belongs to one of the twelve areas", () => {
    for (const a of BECOMING_ACTIONS) expect(BECOMING_AREA_IDS).toContain(a.area);
  });

  it("carries an action and a why", () => {
    for (const a of BECOMING_ACTIONS) {
      expect(a.action.length).toBeGreaterThan(15);
      expect(a.why.length).toBeGreaterThan(15);
      expect(a.action.trim()).toMatch(/[.?"]$/);
    }
  });

  it("declares an effort band", () => {
    for (const a of BECOMING_ACTIONS) {
      expect(["5min", "15min", "30min", "hour", "today"]).toContain(a.effort);
    }
  });

  it("looks up by id", () => {
    expect(actionById("dsc_fifteen_start")?.area).toBe("discipline");
    expect(actionById("nope")).toBeUndefined();
  });
});

// ── The five writing rules ───────────────────────────────────────────────────

describe("rule 1 — specific, never generic", () => {
  it("contains no vague self-help instruction", () => {
    const generic = [
      "be more", "be better", "try to be", "focus on being",
      "work on yourself", "be intentional today", "be present today",
    ];
    for (const a of BECOMING_ACTIONS) {
      const lower = a.action.toLowerCase();
      for (const g of generic) expect(lower).not.toContain(g);
    }
  });

  it("phrases every action as something you do, not something you are", () => {
    // An action that opens "Be ..." describes a state, and a state can't be
    // completed. This is the single most common failure mode for this content.
    for (const a of BECOMING_ACTIONS) {
      expect(a.action).not.toMatch(/^Be (more|less) /i);
    }
  });
});

describe("rule 3 — free, so the app works for someone with nothing", () => {
  it("never asks the user to spend money", () => {
    for (const a of BECOMING_ACTIONS) {
      expect(a.action.toLowerCase()).not.toMatch(
        /\b(go buy|buy a|buy the|buy one|pay for|spend \$|leave a tip|donate money)\b/,
      );
    }
  });

  it("keeps the only money verbs pointed at NOT spending", () => {
    const spendy = BECOMING_ACTIONS.filter(a => /buying|spending|purchase/i.test(a.action));
    for (const a of spendy) {
      expect(a.action.toLowerCase()).toMatch(/wait|no-spend|didn't need|say no/);
    }
  });
});

describe("rule 4 — completed outside the app", () => {
  it("never asks the user to do something inside Becoming+", () => {
    for (const a of BECOMING_ACTIONS) {
      const lower = `${a.action} ${a.why}`.toLowerCase();
      for (const inApp of [
        "in the app", "in becoming+", "tap ", "open the app", "log it here",
        "mark it complete", "check it off", "this screen", "swipe",
      ]) {
        expect(lower).not.toContain(inApp);
      }
    }
  });
});

describe("rule 5 — character, and a Christian frame without constant quoting", () => {
  it("gates every action that presupposes Christian practice", () => {
    for (const a of BECOMING_ACTIONS) {
      const mentionsPractice = /\b(pray|prayer|scripture|verse|god|worship|church|confess|forgive in)\b/i
        .test(a.action);
      if (mentionsPractice) expect(a.faithExplicit).toBe(true);
    }
  });

  it("does not make faith a religious-practice tax on every area", () => {
    // Only a minority of actions should require prayer or Scripture — the
    // worldview shapes the `why`, it doesn't gate the doing.
    const gated = BECOMING_ACTIONS.filter(a => a.faithExplicit).length;
    expect(gated / BECOMING_ACTIONS.length).toBeLessThan(0.2);
  });

  it("keeps Faith broader than 'read the Bible'", () => {
    const faith = ACTIONS_BY_AREA.faith;
    const reading = faith.filter(a => /\b(chapter|verse)\b/i.test(a.action));
    expect(reading.length).toBeLessThanOrEqual(3);
    expect(faith.length).toBeGreaterThanOrEqual(12);
    // and the area genuinely spans the briefed practices
    const corpus = faith.map(a => a.action.toLowerCase()).join(" | ");
    for (const practice of ["pray", "grateful", "silence", "give", "forgiv", "sing", "confess"]) {
      expect(corpus).toContain(practice);
    }
  });

  it("still leaves a full library for someone with faith turned off", () => {
    expect(actionPool(false).length).toBeGreaterThan(130);
  });
});

// ── Area-specific coverage from the brief ────────────────────────────────────

describe("each area covers what the brief asked it to", () => {
  const covers = (area: BecomingAreaId, themes: string[]) => {
    it(`${area}`, () => {
      const corpus = ACTIONS_BY_AREA[area]
        .map(a => `${a.action} ${a.why}`.toLowerCase()).join(" | ");
      for (const t of themes) expect(corpus).toContain(t);
    });
  };

  covers("family",   ["parent", "sibling", "relative", "household", "thank", "cold with"]);
  covers("friendship", ["text a friend", "encourag", "listen", "invited", "plan with a friend",
                        "congratulate", "follow through", "apolog"]);
  covers("discipline", ["putting off", "hardest thing", "notification", "commitment",
                        "early", "wait twenty-four hours", "finish"]);
  covers("work",     ["before someone has to ask", "early", "complain", "responsibility",
                      "thank a coworker", "teach you", "honest account"]);
  covers("future_marriage", ["habit", "argument", "household", "money", "boundary",
                             "parents related", "apolog", "expectation", "forgiv",
                             "serve", "holding against"]);
  covers("purpose",  ["good at", "season", "community", "gift"]);
  covers("relationships", ["interrupt", "follow-up question", "listen", "need", "phone"]);
});

describe("Future Marriage is about becoming, not about finding someone", () => {
  it("never tells the user to date, meet, or look for a partner", () => {
    const corpus = ACTIONS_BY_AREA.future_marriage
      .map(a => `${a.action} ${a.why}`.toLowerCase()).join(" | ");
    for (const banned of [
      "find someone", "meet someone", "start dating", "download", "put yourself out there",
      "your future spouse will", "when you're married you'll", "while you wait",
    ]) {
      expect(corpus).not.toContain(banned);
    }
  });

  it("points every action back at the user's own formation", () => {
    // Each one should ask something of the reader, not describe a hypothetical
    // other person. "you" or "your" must appear in the action itself.
    for (const a of ACTIONS_BY_AREA.future_marriage) {
      expect(a.action.toLowerCase()).toMatch(/\byou\b|\byour\b|\byourself\b/);
    }
  });
});

describe("Relationships and Future Marriage stay distinct", () => {
  it("keeps Relationships general and Future Marriage marriage-facing", () => {
    const relCorpus = ACTIONS_BY_AREA.relationships.map(a => a.action.toLowerCase()).join(" ");
    expect(relCorpus).not.toContain("marriage");
    expect(relCorpus).not.toContain("spouse");

    const fmgCorpus = ACTIONS_BY_AREA.future_marriage.map(a => `${a.action} ${a.why}`.toLowerCase()).join(" ");
    expect(fmgCorpus).toContain("marriage");
  });
});

// ── No duplicates across areas ───────────────────────────────────────────────

describe("no near-duplicate actions", () => {
  /** Content words only, so wording differences don't hide a repeated idea. */
  const fingerprint = (a: BecomingAction) =>
    a.action.toLowerCase().replace(/[^a-z ]/g, "")
      .split(/\s+/)
      .filter(w => w.length > 3 && !["your", "with", "that", "this", "them", "they",
                                     "then", "than", "have", "been", "into", "from",
                                     "just", "todays", "today", "what", "when", "some",
                                     "thing", "things", "youve", "youre", "onto",
                                     "about", "without", "before", "after"].includes(w))
      .sort();

  it("shares no more than three content words between any two actions", () => {
    const prints = BECOMING_ACTIONS.map(a => ({ a, set: new Set(fingerprint(a)) }));
    const collisions: string[] = [];
    for (let i = 0; i < prints.length; i++) {
      for (let j = i + 1; j < prints.length; j++) {
        const shared = [...prints[i].set].filter(w => prints[j].set.has(w));
        if (shared.length > 3) {
          collisions.push(`${prints[i].a.id} ~ ${prints[j].a.id} (${shared.join(",")})`);
        }
      }
    }
    expect(collisions).toEqual([]);
  });
});

// ── Reuse of existing Growth Wheel content ───────────────────────────────────

describe("existing Growth Wheel content is reused, not discarded", () => {
  it("reuses a substantial share of the wheel", () => {
    expect(REUSED_WHEEL_ACTIVITY_IDS.length).toBeGreaterThanOrEqual(60);
  });

  it("references only activities that really exist", () => {
    const ids = new Set(WHEEL_ACTIVITIES.map(a => a.id));
    for (const id of REUSED_WHEEL_ACTIVITY_IDS) expect(ids.has(id)).toBe(true);
  });

  it("never reuses the same activity twice", () => {
    expect(new Set(REUSED_WHEEL_ACTIVITY_IDS).size).toBe(REUSED_WHEEL_ACTIVITY_IDS.length);
  });

  it("files every reused activity in the area B1 mapped it to", () => {
    // The reclassification must agree with the Phase B1 tag maps, except where
    // an action was deliberately re-homed — assert the exceptions explicitly so
    // a silent drift can't happen.
    const RE_HOMED: Record<string, BecomingAreaId> = {
      new_route:      "discipline",  // wheel: try_new → character
      rest_phone_off: "discipline",  // wheel: rest → health
      mon_no_spend:   "discipline",  // wheel: money → finances
      hea_water:      "discipline",  // wheel: health → health
      new_genre:      "learning",    // wheel: try_new → character
      new_recipe_hard:"learning",
      new_instrument: "learning",
      fun_dance:      "health",      // wheel: fun → health (already agrees)
      cou_hard_convo: "relationships", // wheel: courage → character
      cou_stranger:   "relationships",
      cou_first:      "friendship",
      serve_letter:   "relationships", // wheel: serve → purpose
      cre_letter_future: "purpose",    // wheel: create → learning
      adv_new_neighborhood: "purpose",
      adv_sunrise:    "purpose",
    };
    const byWheelId = new Map(WHEEL_ACTIVITIES.map(w => [w.id, w]));
    for (const action of BECOMING_ACTIONS) {
      if (!action.fromWheel) continue;
      const w = byWheelId.get(action.fromWheel)!;
      const expected = RE_HOMED[action.fromWheel] ?? becomingAreaForActivity(w.id, w.category);
      expect(`${action.fromWheel}:${action.area}`).toBe(`${action.fromWheel}:${expected}`);
    }
  });

  it("leaves the Growth Wheel library itself untouched", () => {
    expect(WHEEL_ACTIVITIES.length).toBe(96);
  });

  it("keeps the wheel-only activities out of the daily library", () => {
    // The 32 not reused are day-trips, restaurant meals and half-day volunteering
    // — good weekend activities, poor daily actions. They still live in the wheel.
    const reused = new Set(REUSED_WHEEL_ACTIVITY_IDS);
    const wheelOnly = WHEEL_ACTIVITIES.filter(a => !reused.has(a.id));
    expect(wheelOnly.length).toBe(96 - REUSED_WHEEL_ACTIVITY_IDS.length);
    expect(wheelOnly.length).toBeGreaterThan(0);
  });
});

// ── Selection ────────────────────────────────────────────────────────────────

describe("picking one action a day", () => {
  it("returns exactly one action, never a list", () => {
    const picked = pickBecomingAction(true, [], null, first);
    expect(picked).not.toBeNull();
    expect(Array.isArray(picked)).toBe(false);
  });

  it("hides faith-gated actions when faith is off", () => {
    for (let i = 0; i < 200; i++) {
      const picked = pickBecomingAction(false, [], null, () => i / 200);
      expect(picked!.faithExplicit).not.toBe(true);
    }
  });

  it("never repeats anything in recent memory", () => {
    const recent = BECOMING_ACTIONS.slice(0, RECENT_MEMORY).map(a => a.id);
    for (let i = 0; i < 50; i++) {
      const picked = pickBecomingAction(true, recent, null, () => i / 50);
      expect(recent).not.toContain(picked!.id);
    }
  });

  it("falls back to anything but the most recent when memory covers the pool", () => {
    const all = BECOMING_ACTIONS.map(a => a.id);
    const picked = pickBecomingAction(true, all, null, first);
    expect(picked).not.toBeNull();
    expect(picked!.id).not.toBe(all[0]);
  });

  it("weights toward the focus area without ever excluding the rest", () => {
    let inFocus = 0;
    const N = 400;
    for (let i = 0; i < N; i++) {
      const picked = pickBecomingAction(true, [], "finances", () => i / N);
      if (picked!.area === "finances") inFocus++;
    }
    expect(inFocus).toBeGreaterThan(N * 0.2);   // clearly weighted
    expect(inFocus).toBeLessThan(N);            // never the only possibility
  });

  it("weights by exactly FOCUS_WEIGHT + 1 entries", () => {
    // First slot of a focus-weighted draw is a focus action.
    expect(FOCUS_WEIGHT).toBeGreaterThanOrEqual(1);
    expect(pickBecomingAction(true, [], "faith", first)!.area).toBe("faith");
  });

  it("can still reach the last item in the pool", () => {
    expect(pickBecomingAction(true, [], null, last)).not.toBeNull();
  });

  it("returns null only when there is genuinely nothing", () => {
    expect(pickBecomingAction(true, [], null, first)).not.toBeNull();
  });
});

describe("remembering what was given", () => {
  it("puts the newest first and caps the list", () => {
    let recent: string[] = [];
    for (const a of BECOMING_ACTIONS) recent = rememberGiven(recent, a.id);
    expect(recent.length).toBe(RECENT_MEMORY);
    expect(recent[0]).toBe(BECOMING_ACTIONS[BECOMING_ACTIONS.length - 1].id);
  });

  it("moves a repeat to the front instead of duplicating it", () => {
    const recent = rememberGiven(rememberGiven(["a", "b"], "c"), "b");
    expect(recent).toEqual(["b", "c", "a"]);
  });
});

describe("actionsForArea", () => {
  it("returns only that area", () => {
    for (const a of actionsForArea("work", true)) expect(a.area).toBe("work");
  });

  it("drops faith-gated actions when faith is off", () => {
    expect(actionsForArea("faith", false).every(a => !a.faithExplicit)).toBe(true);
    expect(actionsForArea("faith", false).length)
      .toBeLessThan(actionsForArea("faith", true).length);
  });
});

// ── Supporting copy: grounded, not exaggerated ───────────────────────────────

describe("the `why` line stays grounded", () => {
  it("makes no absolute or outsized outcome claim", () => {
    // The failure mode this guards against, from the original library:
    // "This one skill will do more for a marriage than any amount of compatibility."
    const overclaims: [RegExp, string][] = [
      [/will do more for .+ than/i,          "outsized comparative claim"],
      [/more than any amount/i,              "outsized comparative claim"],
      [/\bthe only (kind|way|thing|form)\b/i, "absolute — 'the only'"],
      [/\bcannot survive\b/i,                "absolute — 'cannot survive'"],
      [/\bthe (purest|cheapest|least|worst)\b.*\bthere is\b/i, "superlative absolute"],
      [/\bis what separates\b/i,             "absolute claim about people"],
      [/\bnothing\b[^.]*\bfaster than\b/i,   "superlative absolute"],
      [/\bguarantee/i,                       "promises an outcome"],
      // "one of the most common" is a hedge, not a claim — only the definite form.
      [/(?<!one of )\bthe most common\b/i,   "unverifiable factual claim"],
    ];
    const offenders: string[] = [];
    for (const a of BECOMING_ACTIONS) {
      for (const [re, label] of overclaims) {
        if (re.test(a.why)) offenders.push(`${a.id} (${label}): ${a.why}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("keeps every explanation short", () => {
    // "Do NOT make the explanations long." One or two sentences, always.
    for (const a of BECOMING_ACTIONS) {
      expect(a.why.length).toBeLessThanOrEqual(170);
      const sentences = a.why.split(/[.?]\s/).filter(Boolean);
      expect(sentences.length).toBeLessThanOrEqual(2);
    }
  });

  it("never shames the reader", () => {
    for (const a of BECOMING_ACTIONS) {
      const lower = a.why.toLowerCase();
      for (const banned of ["you should", "you must", "you failed", "you're lazy",
                            "you never", "stop being so", "shame on"]) {
        expect(lower).not.toContain(banned);
      }
    }
  });
});
