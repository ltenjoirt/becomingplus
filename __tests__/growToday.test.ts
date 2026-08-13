import {
  GROW_TODAY_ITEMS, growTodayPool, CATEGORY_LABEL, CATEGORY_AREA, TYPE_LABEL,
} from "../constants/growTodayContent";
import { pickGrowTodayItem, rememberShown, itemById, RECENT_MEMORY } from "../lib/growToday";
import { CORE_AREA_IDS } from "../constants/coreAreas";
import { HEROES, selectHero, type HeroContext } from "../lib/homeHero";

describe("grow today library", () => {
  it("ships at least the 50 items the brief asked for", () => {
    expect(GROW_TODAY_ITEMS.length).toBeGreaterThanOrEqual(50);
  });

  it("has unique, stable ids", () => {
    const ids = GROW_TODAY_ITEMS.map(i => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("spreads across the categories rather than clustering", () => {
    const seen = new Set(GROW_TODAY_ITEMS.map(i => i.category));
    expect(seen.size).toBeGreaterThanOrEqual(12);
    // No single category may dominate the library.
    for (const cat of seen) {
      const share = GROW_TODAY_ITEMS.filter(i => i.category === cat).length / GROW_TODAY_ITEMS.length;
      expect(share).toBeLessThan(0.2);
    }
  });

  it("every item has a label and maps to a real core area", () => {
    for (const i of GROW_TODAY_ITEMS) {
      expect(CATEGORY_LABEL[i.category]).toBeTruthy();
      expect(CORE_AREA_IDS).toContain(CATEGORY_AREA[i.category]);
      expect(TYPE_LABEL).toHaveProperty(i.type);
      expect(i.content.trim().length).toBeGreaterThan(20);
    }
  });

  it("keeps content short enough for the card", () => {
    for (const i of GROW_TODAY_ITEMS) {
      expect(i.content.length).toBeLessThan(320);
      if (i.action) expect(i.action.length).toBeLessThan(120);
    }
  });

  it("is not motivational filler", () => {
    const banned = ["you've got this", "you're amazing", "never give up",
                    "you can do it", "believe in yourself", "stay positive"];
    const all = GROW_TODAY_ITEMS.map(i => `${i.content} ${i.action ?? ""}`).join(" ").toLowerCase();
    for (const b of banned) expect(all).not.toContain(b);
  });

  // The whole reason this library exists — the Us+ corpus addressed two people.
  it("never addresses a partner", () => {
    const all = GROW_TODAY_ITEMS.map(i => `${i.content} ${i.action ?? ""}`).join(" ").toLowerCase();
    for (const b of ["your partner", "your spouse", "you both", "you two",
                     "ask your partner", "together today"]) {
      expect(all).not.toContain(b);
    }
  });

  it("does not lean on marriage in every item", () => {
    const mentioning = GROW_TODAY_ITEMS.filter(i =>
      /marriage|spouse/i.test(`${i.content} ${i.action ?? ""}`)).length;
    expect(mentioning / GROW_TODAY_ITEMS.length).toBeLessThan(0.15);
  });

  it("attributes every quotation it makes", () => {
    for (const i of GROW_TODAY_ITEMS) {
      if (i.type === "wisdom" || i.type === "faith") expect(i.source).toBeTruthy();
    }
  });
});

describe("faith gating", () => {
  it("removes faith items entirely when faith is off", () => {
    const off = growTodayPool(false);
    expect(off.some(i => i.faithContent)).toBe(false);
    expect(off.length).toBeLessThan(GROW_TODAY_ITEMS.length);
  });

  it("includes them when faith is on", () => {
    expect(growTodayPool(true).some(i => i.faithContent)).toBe(true);
  });

  it("never selects a faith item for a faith-off user, over many draws", () => {
    for (let n = 0; n < 300; n++) {
      const item = pickGrowTodayItem(false, [], [], () => n / 300);
      expect(item?.faithContent).toBeFalsy();
    }
  });
});

describe("selection", () => {
  it("does not repeat what was just shown", () => {
    const first = pickGrowTodayItem(true, [], [], () => 0)!;
    for (let n = 0; n < 50; n++) {
      const next = pickGrowTodayItem(true, [first.id], [], () => n / 50);
      expect(next!.id).not.toBe(first.id);
    }
  });

  it("avoids everything in recent memory", () => {
    const recent = GROW_TODAY_ITEMS.slice(0, 10).map(i => i.id);
    for (let n = 0; n < 100; n++) {
      const next = pickGrowTodayItem(true, recent, [], () => n / 100);
      expect(recent).not.toContain(next!.id);
    }
  });

  it("still returns something when memory covers the whole pool", () => {
    const all = GROW_TODAY_ITEMS.map(i => i.id);
    const next = pickGrowTodayItem(true, all, [], () => 0.5);
    expect(next).not.toBeNull();
    expect(next!.id).not.toBe(all[0]);   // never the one currently on screen
  });

  it("remembers newest first and caps the history", () => {
    let recent: string[] = [];
    for (const i of GROW_TODAY_ITEMS) recent = rememberShown(recent, i.id);
    expect(recent.length).toBe(RECENT_MEMORY);
    expect(recent[0]).toBe(GROW_TODAY_ITEMS[GROW_TODAY_ITEMS.length - 1].id);
  });

  it("does not duplicate an id already in memory", () => {
    const recent = rememberShown(rememberShown([], "sa1"), "sa1");
    expect(recent.filter(x => x === "sa1").length).toBe(1);
  });

  it("resolves ids back to items", () => {
    expect(itemById(GROW_TODAY_ITEMS[0].id)).toBe(GROW_TODAY_ITEMS[0]);
    expect(itemById("nope")).toBeUndefined();
  });
});

// ── Home hero ────────────────────────────────────────────────────────────────
const heroCtx = (over: Partial<HeroContext> = {}): HeroContext => ({
  timeOfDay: "evening", userName: "Drew", partnerName: "", isPaired: false,
  daysSinceActive: 0, streakCount: 0, streakActiveToday: false, streakIsMilestone: false,
  isAnniversaryToday: false, challengeCompletedToday: false, bothCheckedInToday: false,
  devotionalPending: false, gratitudePending: false, playedTogetherToday: false,
  daysTogether: null, marriedYears: null, completedChallengesCount: 0,
  dateNightsCount: null, faithEnabled: false, dayIndex: 0,
  ...over,
} as HeroContext);

describe("home hero", () => {
  it("never says the couple lines the screenshot showed", () => {
    const text = JSON.stringify(HEROES.map(h => h.build(heroCtx())));
    for (const b of ["both", "you two", "together", "partner", "anniversary"]) {
      expect(text.toLowerCase()).not.toContain(b);
    }
  });

  it("always produces a hero", () => {
    expect(selectHero(heroCtx()).headline.length).toBeGreaterThan(0);
  });

  it("rotates the default line by day", () => {
    const a = selectHero(heroCtx({ dayIndex: 0 })).headline;
    const b = selectHero(heroCtx({ dayIndex: 1 })).headline;
    expect(a).not.toBe(b);
  });

  it("celebrates a real milestone over the rotating line", () => {
    const h = selectHero(heroCtx({ streakActiveToday: true, streakIsMilestone: true, streakCount: 7 }));
    expect(h.headline).toBe("7 day streak.");
  });

  it("shows no subtitle when there is no real stat to show", () => {
    expect(selectHero(heroCtx()).subtitle).toBeUndefined();
  });
});
