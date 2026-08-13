import fs from "fs";
import path from "path";
import { DEV_ROUTES, DEV_ROUTE_CATEGORIES, resolveDevRouteState, matchesDevSearch, normalizeDevPath } from "../utils/dev/devRoutes";
import { buildSeedDay, seedRange, seedDepthFor, isSeeded } from "../lib/devSeed";
import { formationSummary } from "../lib/todayFlow";
import { recapSections } from "../lib/dayRecap";

// ─────────────────────────────────────────────────────────────────────────────
// The Becoming+ development menu.
//
// Two risks worth testing. First, that the menu still contains Us+ — renamed
// buttons wired to dead couples code is exactly the failure the rebuild exists
// to prevent. Second, that a dev tool reaches production: the whole thing must
// be inert in a release build, and "clear test data" must never be able to
// delete a day the user actually lived.
// ─────────────────────────────────────────────────────────────────────────────

const read = (rel: string) => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");
/** Source with comments stripped — the files DISCUSS what they removed. */
const code = (rel: string) =>
  read(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const DEV_FILES = [
  "components/dev/DevTestingSection.tsx",
  "components/dev/DevMenuSheet.tsx",
  "components/dev/DevScreenPicker.tsx",
  "components/dev/DevDataModal.tsx",
  "utils/dev/devRoutes.ts",
  "utils/dev/devNavigation.ts",
  "lib/devOverrides.ts",
  "lib/devSeed.ts",
];

// ── No Us+ left ──────────────────────────────────────────────────────────────

describe("the menu is Becoming+, not renamed Us+", () => {
  it("mentions no couples feature anywhere in its code", () => {
    const banned = [
      /\bpartner/i, /\bcouple/i, /check-?in/i, /devotional/i, /gratitude/i,
      /play together/i, /tic.?tac/i, /rank.?it/i, /sketch/i, /\bpairing\b/i,
      /celebration/i, /gameSession/i,
    ];
    for (const rel of DEV_FILES) {
      const src = code(rel);
      for (const rx of banned) {
        expect({ rel, rx: String(rx), matched: rx.test(src) })
          .toEqual({ rel, rx: String(rx), matched: false });
      }
    }
  });

  it("wires no Us+ collection", () => {
    const src = code("components/dev/DevTestingSection.tsx");
    for (const c of ["dailyReflections", "devotionals", "challenges", "gameSessions",
                     "dailyInspiration", "playTogetherStats", "workloadTasks"]) {
      // Quoted — i.e. named as a collection, not merely appearing inside an
      // identifier like `challenge.challenges`.
      expect({ c, present: src.includes(`"${c}"`) }).toEqual({ c, present: false });
    }
  });

  it("touches only Becoming+ storage", () => {
    const src = code("components/dev/DevTestingSection.tsx");
    // The one Firestore path it addresses directly is the formation document.
    const paths = [...src.matchAll(/doc\(db,\s*"users",\s*\w+,\s*"([^"]+)"/g)].map(m => m[1]);
    expect(new Set(paths)).toEqual(new Set(["todayFlow"]));
  });

  it("keeps no dead import of a removed helper", () => {
    const src = read("components/dev/DevTestingSection.tsx");
    for (const dead of ["useCheckIn", "useChallenges", "gratitudeDayKey",
                        "ensureFirstRunSeed", "seedService", "deleteField"]) {
      expect({ dead, present: src.includes(dead) }).toEqual({ dead, present: false });
    }
  });
});

// ── Production safety ────────────────────────────────────────────────────────

describe("none of it can reach a user", () => {
  it("gates every dev surface on __DEV__", () => {
    for (const rel of ["components/dev/DevMenuSheet.tsx", "components/dev/DevTestingSection.tsx",
                       "components/dev/DevDataModal.tsx", "components/dev/DevFloatingButton.tsx"]) {
      expect(read(rel)).toMatch(/if \(!__DEV__\) return null;/);
    }
  });

  it("makes the override store inert outside development", () => {
    const src = read("lib/devOverrides.ts");
    expect(src).toMatch(/const read = \(\): DevOverrideState => \(__DEV__ \? state : INERT\)/);
    // Every setter refuses to run in a release build.
    const setters = [...src.matchAll(/^\s{2}(\w+)\([^)]*\)(?::\s*\w+)?\s*\{/gm)].map(m => m[1])
      .filter(n => !["getState", "subscribe"].includes(n));
    expect(setters.length).toBeGreaterThanOrEqual(5);
    for (const s of setters) {
      const body = src.slice(src.indexOf(`${s}(`), src.indexOf(`${s}(`) + 220);
      expect({ setter: s, guarded: body.includes("if (!__DEV__) return") })
        .toEqual({ setter: s, guarded: true });
    }
  });

  it("keeps the inspiration nudge at zero in production", () => {
    const src = read("lib/devOverrides.ts");
    expect(src).toMatch(/export function inspirationDayNudge\(\): number \{\s*return __DEV__ \? state\.inspirationNudge : 0;/);
  });

  it("leaves the user-facing inspiration at one a day with no reroll", () => {
    // The dev nudge shifts the day index the rotation is GIVEN; it does not add
    // a reroll path, and production always passes the real day.
    const src = read("lib/inspiration.ts");
    expect(src).toMatch(/const day = localDayIndex\(date\) \+ inspirationDayNudge\(\);/);
    for (const rel of ["app/inspiration.tsx", "app/(tabs)/index.tsx", "components/TodaysInspirationCard.tsx"]) {
      expect({ rel, reroll: /refresh|reroll|shuffle|newInspiration/i.test(code(rel)) })
        .toEqual({ rel, reroll: false });
    }
  });

  it("never lets a simulated clock exist in a release build", () => {
    const src = read("lib/devClock.ts");
    expect(src).toMatch(/export function devNowMs\(\): number \{ return __DEV__ \? Date\.now\(\) \+ offsetMs : Date\.now\(\); \}/);
    for (const setter of ["advanceMs", "advanceDays", "setDevDate"]) {
      const at = src.indexOf(`export function ${setter}`);
      expect(src.slice(at, at + 200)).toContain("if (!__DEV__) return");
    }
  });
});

// ── One state system ─────────────────────────────────────────────────────────

describe("it drives the real app, not a parallel copy", () => {
  const src = code("components/dev/DevTestingSection.tsx");

  it("mutates formation through the production reducers", () => {
    for (const fn of ["withScripture", "withCarryTruth", "withIdentity", "withAction",
                      "withLived", "withActionDone", "withReflection", "advance"]) {
      expect({ fn, used: src.includes(fn) }).toEqual({ fn, used: true });
    }
  });

  it("saves through TodayContext so live listeners update the UI", () => {
    expect(src).toContain("useToday()");
    expect(src).toMatch(/\bsave\(/);
    // No bespoke write path of its own.
    expect(src).not.toMatch(/setDoc\(/);
  });

  it("uses the app clock rather than a second fake date", () => {
    expect(src).toContain("devTodayStr()");
    expect(src).not.toMatch(/new Date\(\)\.toISOString\(\)\.slice/);
    expect(src).not.toMatch(/mockDate|fakeDate|testDate/i);
  });

  it("reads bookmarks and streak from their real contexts", () => {
    expect(src).toContain("useInspiration()");
    expect(src).toContain("useStreak()");
    expect(src).toContain("recordActivity");
  });
});

// ── Seeded history ───────────────────────────────────────────────────────────

describe("seeded history is realistic and reversible", () => {
  const keys = seedRange("2026-08-12", 30);

  it("returns the days immediately before today, most recent first", () => {
    expect(seedRange("2026-08-12", 3)).toEqual(["2026-08-11", "2026-08-10", "2026-08-09"]);
    expect(seedRange("2026-01-02", 3)).toEqual(["2026-01-01", "2025-12-31", "2025-12-30"]);
  });

  it("never seeds today or the future", () => {
    for (const k of keys) expect(k < "2026-08-12").toBe(true);
  });

  it("marks every generated day, so clearing can be exact", () => {
    for (const k of keys) expect(isSeeded(buildSeedDay(k))).toBe(true);
  });

  it("leaves a genuine day unmarked", () => {
    expect(isSeeded({ date: "2026-08-11", step: "complete" })).toBe(false);
    expect(isSeeded(null)).toBe(false);
  });

  it("does not use identical data for every day", () => {
    const built = keys.map(k => buildSeedDay(k));
    for (const field of ["scriptureRef", "truth", "identity", "actionId"] as const) {
      const distinct = new Set(built.map(d => d[field]).filter(Boolean));
      expect({ field, distinct: distinct.size > 3 }).toEqual({ field, distinct: true });
    }
  });

  it("mixes completed, partial and barely-started days", () => {
    const depths = new Set(keys.map(seedDepthFor));
    expect(depths.size).toBeGreaterThanOrEqual(2);
    const statuses = new Set(keys.map(k => formationSummary(buildSeedDay(k)).status));
    expect(statuses.has("complete")).toBe(true);
    expect(statuses.has("in_progress") || statuses.has("not_started")).toBe(true);
  });

  it("writes reflections on some days and not others", () => {
    const withRefl = keys.filter(k => !!buildSeedDay(k).reflection).length;
    expect(withRefl).toBeGreaterThan(0);
    expect(withRefl).toBeLessThan(keys.length);
  });

  it("can be forced to a known shape for the targeted tests", () => {
    const complete = buildSeedDay("2026-08-11", { depth: "complete", withReflection: true });
    expect(formationSummary(complete).status).toBe("complete");
    expect(complete.reflection).toBeTruthy();

    const bare = buildSeedDay("2026-08-11", { depth: "complete", withReflection: false });
    expect(bare.reflection).toBeUndefined();

    const partial = buildSeedDay("2026-08-11", { depth: "partial" });
    expect(formationSummary(partial).status).not.toBe("complete");
  });

  it("produces days the recap screen can actually render", () => {
    const day = buildSeedDay("2026-08-11", { depth: "complete", withReflection: true });
    const labels = recapSections(day).map(s => s.label);
    expect(labels).toEqual(["YOU'RE BECOMING", "SCRIPTURE", "CARRYING", "TODAY'S ACTION"]);
  });

  it("is deterministic, so re-seeding does not churn history", () => {
    expect(buildSeedDay("2026-08-11")).toEqual(buildSeedDay("2026-08-11"));
  });

  it("clears only what it created", () => {
    const src = code("components/dev/DevTestingSection.tsx");
    expect(src).toMatch(/days\.filter\(isSeeded\)/);
    // Never a blanket wipe of the collection.
    expect(src).not.toMatch(/getDocs\(collection\(db, "users"/);
  });
});

// ── Go To Screen ─────────────────────────────────────────────────────────────

describe("every listed screen exists", () => {
  it("points only at real route files", () => {
    for (const route of DEV_ROUTES) {
      const bare = normalizeDevPath(route.pathname);
      const rel = bare === "/(tabs)/" || bare === "/(tabs)"
        ? "app/(tabs)/index.tsx"
        : `app${bare}.tsx`;
      expect({ name: route.displayName, exists: fs.existsSync(path.join(__dirname, "..", rel)) })
        .toEqual({ name: route.displayName, exists: true });
    }
  });

  it("covers the sections the rebuild asked for", () => {
    expect(DEV_ROUTE_CATEGORIES).toEqual([
      "Today", "Daily Formation", "Reflection", "Grow", "Me", "Test Screens",
    ]);
    for (const c of DEV_ROUTE_CATEGORIES) {
      expect({ c, has: DEV_ROUTES.some(r => r.category === c) }).toEqual({ c, has: true });
    }
  });

  it("lists the four formation steps and the recap", () => {
    const names = DEV_ROUTES.map(r => r.displayName);
    for (const n of ["Receive", "Choose", "Become", "Live", "Past Day Recap",
                     "Saved Inspirations", "Growth History", "Settings"]) {
      expect({ n, listed: names.includes(n) }).toEqual({ n, listed: true });
    }
  });

  it("disables the recap rather than opening an empty day", () => {
    const recap = DEV_ROUTES.find(r => r.displayName === "Past Day Recap")!;
    expect(recap.requiresParameters).toBe(true);
    expect(resolveDevRouteState(recap, true).openable).toBe(false);
  });

  it("disables everything when there is no session", () => {
    const open = DEV_ROUTES.filter(r => resolveDevRouteState(r, false).openable);
    expect(open).toEqual([]);
  });

  it("keeps names unique within a category, so rows cannot collide", () => {
    const keys = DEV_ROUTES.map(r => `${r.category}:${r.displayName}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("still searches by name, path and alias", () => {
    const recap = DEV_ROUTES.find(r => r.displayName === "Past Day Recap")!;
    expect(matchesDevSearch(recap, "archive")).toBe(true);
    expect(matchesDevSearch(recap, "recap")).toBe(true);
    expect(matchesDevSearch(recap, "devotional")).toBe(false);
  });
});

// ── The data viewer ──────────────────────────────────────────────────────────

describe("inspection is readable", () => {
  it("renders labelled rows instead of dumping an object", () => {
    const modal = read("components/dev/DevDataModal.tsx");
    expect(modal).toContain("rowLabel");
    expect(modal).toMatch(/r\.value \?\? "not set"/);
    const src = code("components/dev/DevTestingSection.tsx");
    // Alert is only used for confirmation, never to display state.
    expect(src).not.toMatch(/Alert\.alert\([^)]*JSON\.stringify/);
  });

  it("offers every view the rebuild asked for", () => {
    const src = read("components/dev/DevTestingSection.tsx");
    for (const view of ["View Current Formation State", "View Inspiration State",
                        "View Reflection State", "View Calendar History Data",
                        "View Today's Firestore Document", "View User Growth Data",
                        "View Current Daily State"]) {
      expect({ view, present: src.includes(view) }).toEqual({ view, present: true });
    }
  });

  it("confirms before the one action that clears everything", () => {
    const src = read("components/dev/DevTestingSection.tsx");
    expect(src).toContain("Reset Becoming+ test data?");
    expect(src).toMatch(/clears development and testing data/);
    expect(src).toMatch(/Real days you completed yourself are not touched/);
  });
});

// ── No disconnected buttons ──────────────────────────────────────────────────

describe("every button is actually wired", () => {
  const src = code("components/dev/DevTestingSection.tsx");

  it("renders debug labels rather than only flipping a flag", () => {
    // The brief warns about buttons that look functional and are not. This was
    // exactly that: `toggleDebugLabels` set state nothing read.
    const overlay = read("components/dev/DevDebugLabels.tsx");
    expect(overlay).toContain("useDevOverrides()");
    expect(overlay).toMatch(/if \(!debugLabels\) return null;/);
    // Mounted globally, so no screen had to change to gain it.
    const provider = read("providers/DevToolsProvider.tsx");
    expect(provider).toContain("<DevDebugLabels />");
  });

  it("shows the state values that matter, read from the live contexts", () => {
    const overlay = read("components/dev/DevDebugLabels.tsx");
    for (const hook of ["useToday()", "useStreak()", "useInspiration()", "useUser()"]) {
      expect({ hook, used: overlay.includes(hook) }).toEqual({ hook, used: true });
    }
    for (const row of ["DATE", "FORM", "INSP", "REFL", "DAYS"]) {
      expect({ row, shown: overlay.includes(`"${row}"`) }).toEqual({ row, shown: true });
    }
  });

  it("never alters the product UI to display them", () => {
    // An overlay that cannot be touched and hides itself from screen readers.
    const overlay = read("components/dev/DevDebugLabels.tsx");
    expect(overlay).toContain('pointerEvents="none"');
    expect(overlay).toContain("accessibilityElementsHidden");
    expect(overlay).toMatch(/position: "absolute"/);
    // No production screen imports it.
    for (const rel of ["app/(tabs)/index.tsx", "app/today.tsx", "app/inspiration.tsx",
                       "app/daily-recap.tsx"]) {
      expect({ rel, imports: read(rel).includes("DevDebugLabels") })
        .toEqual({ rel, imports: false });
    }
  });

  it("gathers every destructive tool into one section", () => {
    const section = src.slice(src.indexOf('title: "Destructive Actions"'));
    for (const label of ["Reset Today's Foundation", "Clear Today's Reflection",
                         "Clear Seeded History", "Clear Local Cache",
                         "Reset All Becoming+ Test Data"]) {
      expect({ label, present: section.includes(label) }).toEqual({ label, present: true });
    }
  });

  it("shares one implementation for clearing seeded history", () => {
    // Two buttons, one function — a fix in one is a fix in both.
    expect(src).toMatch(/const clearSeeded = async \(\) => \{/);
    expect((src.match(/run: clearSeeded/g) ?? []).length).toBe(2);
    // Exactly one DELETION path. The data viewer also counts seeded days, which
    // is read-only and does not duplicate anything.
    expect((src.match(/deleteDoc\(doc\(db, "users", cid, "todayFlow"/g) ?? []).length).toBe(1);
  });

  it("leaves no action that does nothing", () => {
    // Every action must call something real, not just return a message.
    const bodies = [...src.matchAll(/run: async \(\) => \{([\s\S]*?)\n\s{8}\} \}/g)]
      .map(m => m[1]);
    expect(bodies.length).toBeGreaterThan(10);
    for (const body of bodies) {
      const acts = /save\(|stepTo\(|devOverrides\.|advanceDays|resetDevClock|deleteDoc|AsyncStorage|enableNetwork|disableNetwork|waitForPendingWrites|toggleSaved|go\(|reloadHome|show\(|getDoc\(|clearSeeded|seedDays|openSeededDay|devMarkActive|recordActivity|challenge\.|resetOnboardingOnly|setReflectionTime/.test(body);
      expect({ body: body.slice(0, 60).trim(), acts }).toEqual({ body: body.slice(0, 60).trim(), acts: true });
    }
  });
});

// ── Reset Today's Foundation ─────────────────────────────────────────────────

describe("resetting today's Foundation actually resets it", () => {
  const src = code("components/dev/DevTestingSection.tsx");
  const ctx = read("context/TodayContext.tsx");

  it("writes the day document by REPLACING it, not merging", () => {
    // The bug: a merging write kept `truth`, `identity`, `actionId` and
    // `livedAt` in Firestore, and the snapshot listener then restored the
    // completed state over the cleared local one. The toast said success and
    // the card stayed ticked.
    expect(ctx).toMatch(/setDoc\(doc\(db, "users", accountId, "todayFlow", next\.date\), clean\);/);
    expect(ctx).not.toMatch(/todayFlow[^)]*\), clean, \{ merge: true \}/);
  });

  it("reports whether the write actually landed", () => {
    expect(ctx).toMatch(/const save = useCallback\(async \(next: TodayState\): Promise<boolean>/);
    expect(ctx).toMatch(/return true;/);
    expect(ctx).toMatch(/return false;/);
  });

  it("only claims success once the write succeeded", () => {
    expect(src).toMatch(/const ok = await save\(\{ date: dateKey, step: STEP_ORDER\[0\], flowVersion: FLOW_VERSION \}\);/);
    expect(src).toMatch(/if \(!ok\) throw new Error/);
    expect(src).toContain("Today's Foundation reset.");
  });

  it("shows the failure message when it did not", () => {
    expect(read("components/dev/DevTestingSection.tsx"))
      .toContain("Couldn't reset today's Foundation");
  });

  it("clears the whole day rather than individual flags", () => {
    // A fresh record IS the initial state — nothing derived can survive it.
    expect(src).toMatch(/save\(\{ date: dateKey, step: STEP_ORDER\[0\], flowVersion: FLOW_VERSION \}\)/);
  });

  it("touches today only — not the inspiration, other days, or the streak", () => {
    const fn = src.slice(src.indexOf("const resetFoundation"), src.indexOf("const clearSeeded"));
    expect(fn).not.toMatch(/deleteDoc|devMarkActive|recordActivity|seedRange|devOverrides/);
    // One document, keyed by today.
    expect((fn.match(/save\(/g) ?? []).length).toBe(1);
  });

  it("is the same routine the reset-everything action uses", () => {
    expect((src.match(/resetFoundation/g) ?? []).length).toBeGreaterThanOrEqual(3);
  });
});
