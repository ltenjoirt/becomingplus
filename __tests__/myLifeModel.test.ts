/**
 * My Life — the model (Phase 1).
 *
 * The grouping covers the twelve Becoming+ areas exactly, settings survive any
 * stored shape, choices stay canonical, the newer copy wins, and the dashboard
 * holds only what someone chose.
 */
import {
  MY_LIFE_GROUPS, groupOf, isMeasured, UNMEASURED_AREAS,
  emptySettings, sanitiseSettings, normaliseAreas, withAreas, toggleArea,
  hasChosenAreas, newerSettings, dashboardSections, MY_LIFE_SETTINGS_VERSION,
} from "../lib/myLife/model";
import { BECOMING_AREA_IDS } from "../constants/becomingAreas";

describe("groups", () => {
  it("place every one of the twelve areas in exactly one group", () => {
    const placed = MY_LIFE_GROUPS.flatMap(g => g.areas);
    expect([...placed].sort()).toEqual([...BECOMING_AREA_IDS].sort());
    expect(new Set(placed).size).toBe(placed.length);
  });

  it("are the five simple sections, with Faith first", () => {
    expect(MY_LIFE_GROUPS.map(g => g.title))
      .toEqual(["Faith & Purpose", "Body & Mind", "People", "Work & Money", "Growth"]);
    expect(MY_LIFE_GROUPS[0].areas[0]).toBe("faith");
  });

  it("can name the group of any area", () => {
    for (const id of BECOMING_AREA_IDS) expect(groupOf(id).areas).toContain(id);
  });
});

describe("measurement", () => {
  it("never measures Faith", () => {
    expect(UNMEASURED_AREAS).toContain("faith");
    expect(isMeasured("faith")).toBe(false);
  });

  it("allows the other areas to show progress in later phases", () => {
    expect(isMeasured("health")).toBe(true);
    expect(isMeasured("finances")).toBe(true);
  });
});

describe("settings", () => {
  it("start empty, at the current version", () => {
    expect(emptySettings()).toEqual({ version: MY_LIFE_SETTINGS_VERSION, areas: [], updatedAt: 0 });
    expect(hasChosenAreas(emptySettings())).toBe(false);
  });

  it("read garbage as empty rather than failing", () => {
    for (const raw of [null, undefined, 7, "x", [], { areas: "faith" }]) {
      expect(sanitiseSettings(raw)).toEqual(emptySettings());
    }
  });

  it("drop unknown or retired ids but keep the rest", () => {
    const s = sanitiseSettings({ areas: ["finances", "astrology", "faith", 42, "faith"], updatedAt: 5 });
    expect(s.areas).toEqual(["faith", "finances"]);
    expect(s.updatedAt).toBe(5);
  });

  it("reject a nonsense timestamp", () => {
    expect(sanitiseSettings({ areas: ["faith"], updatedAt: -1 }).updatedAt).toBe(0);
    expect(sanitiseSettings({ areas: ["faith"], updatedAt: Number.NaN }).updatedAt).toBe(0);
  });

  it("keep choices in canonical order without repeats", () => {
    expect(normaliseAreas(["purpose", "faith", "purpose"])).toEqual(["faith", "purpose"]);
  });

  it("stamp a change with the time it was made", () => {
    const s = withAreas(emptySettings(), ["health", "faith"], 1000);
    expect(s).toEqual({ version: MY_LIFE_SETTINGS_VERSION, areas: ["faith", "health"], updatedAt: 1000 });
    expect(hasChosenAreas(s)).toBe(true);
  });

  it("toggle an area on and off", () => {
    expect(toggleArea([], "faith")).toEqual(["faith"]);
    expect(toggleArea(["faith", "health"], "faith")).toEqual(["health"]);
  });
});

describe("reconciling the device and account copies", () => {
  const at = (t: number, areas: string[]) => sanitiseSettings({ areas, updatedAt: t });

  it("keeps whichever was changed more recently", () => {
    expect(newerSettings(at(1, ["faith"]), at(2, ["health"])).areas).toEqual(["health"]);
    expect(newerSettings(at(3, ["faith"]), at(2, ["health"])).areas).toEqual(["faith"]);
  });

  it("keeps the device copy on a tie", () => {
    const local = at(2, ["faith"]);
    expect(newerSettings(local, at(2, ["health"]))).toBe(local);
  });
});

describe("dashboard", () => {
  it("shows only chosen areas, grouped, with empty groups left out", () => {
    const secs = dashboardSections(withAreas(emptySettings(), ["finances", "faith", "family"], 1));
    expect(secs.map(s => s.group.id)).toEqual(["faith_purpose", "people", "work_money"]);
    expect(secs.map(s => s.areas.map(a => a.id))).toEqual([["faith"], ["family"], ["finances"]]);
  });

  it("is empty before anything is chosen", () => {
    expect(dashboardSections(emptySettings())).toEqual([]);
  });
});
