import fs from "fs";
import path from "path";
import {
  widgetSnapshotFor, widgetLines, snapshotsEqual, truncateTruth, widgetDeepLink,
  WIDGET_EMPTY_PROMPT, WIDGET_EMPTY_HINT, WIDGET_BRAND, WIDGET_IDENTITY_LABEL,
  WIDGET_TRUTH_MAX, WIDGET_LINK_TODAY, WIDGET_LINK_START, EMPTY_SNAPSHOT,
} from "../lib/widgetSnapshot";
import { recapSections } from "../lib/dayRecap";
import {
  syncWidget, syncWidgetFromDay, setWidgetStorage, resetWidgetCache,
  lastWidgetSnapshot, APP_GROUP, WIDGET_KEY, WIDGET_KIND,
} from "../lib/widgetBridge";
import {
  withIdentity, withCarryTruth, withScripture, withAction, withLived,
  withEveningReflection, STEP_ORDER, type TodayState,
} from "../lib/todayFlow";

// ─────────────────────────────────────────────────────────────────────────────
// The Lock Screen widget.
//
// A view of today's saved Foundation — the truth being carried, and who it is
// for. What is protected here: it never invents content, it never shows another
// day's, and it never carries anything private onto a lock screen.
// ─────────────────────────────────────────────────────────────────────────────

/** Source with comments stripped — prose about a retired label is not a label. */
const codeOf = (rel: string) =>
  fs.readFileSync(path.join(__dirname, "..", rel), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

const TODAY = "2026-08-12";
const day = (over: Partial<TodayState> = {}): TodayState =>
  ({ date: TODAY, step: "become", ...over });

/** A fake App Group, so the write path can be exercised without a device. */
function fakeStorage() {
  const written: { key: string; value: string | null }[] = [];
  const reloads: (string | undefined)[] = [];
  setWidgetStorage({
    set: (key, value) => { written.push({ key, value }); },
    reloadWidget: kind => { reloads.push(kind); },
  });
  return { written, reloads };
}

beforeEach(() => { resetWidgetCache(); setWidgetStorage(null); });

// ── 1. It reads today's identity and truth ──────────────────────────────────
describe("the snapshot is today's Foundation", () => {
  it("carries the identity and the carried truth", () => {
    let s = withIdentity(day(), "Present");
    s = withCarryTruth(s, "Be where your feet are.", "Present");
    expect(widgetSnapshotFor(s, TODAY)).toEqual({
      date: TODAY,
      identity: "Present",
      carryTruth: "Be where your feet are.",
      carry: [],                                   // supplied by the caller
      status: "building",
    });
  });

  it("leads with the identity, and carries the truth beneath it", () => {
    let s = withIdentity(day(), "Patient");
    s = withCarryTruth(s, "Slow progress is still progress.", "Patient");
    expect(widgetLines(widgetSnapshotFor(s, TODAY))).toEqual({
      brand: WIDGET_BRAND,
      label: WIDGET_IDENTITY_LABEL,
      headline: "Patient",                       // primary — as the user chose it
      body: "Slow progress is still progress.",  // secondary
    });
  });

  it("calls it YOU'RE BECOMING, never BEING", () => {
    expect(WIDGET_IDENTITY_LABEL).toBe("YOU'RE BECOMING");
    for (const file of ["lib/widgetSnapshot.ts", "targets/widget/index.swift"]) {
      const src = codeOf(file);
      expect({ file, label: src.includes("YOU'RE BECOMING") })
        .toEqual({ file, label: true });
      expect({ file, old: /\bBEING\b/.test(src.replace(/YOU'RE BECOMING/g, "")) })
        .toEqual({ file, old: false });
    }
  });

  it("shows the identity even before a truth exists", () => {
    // BECOME is the first step; the widget is useful the moment it is answered.
    const lines = widgetLines(widgetSnapshotFor(withIdentity(day(), "Patient"), TODAY));
    expect(lines.headline).toBe("Patient");
    expect(lines.label).toBe(WIDGET_IDENTITY_LABEL);
    expect(lines.body).toBe("");
  });

  it("shows the same identity the app recorded", () => {
    const s = withIdentity(day(), "Patient");
    expect(widgetSnapshotFor(s, TODAY).identity).toBe(s.identity);
    expect(widgetLines(widgetSnapshotFor(s, TODAY)).headline).toBe(s.identity);
  });

  it("invents nothing — it only copies what was saved", () => {
    const src = fs.readFileSync(path.join(__dirname, "..", "lib/widgetSnapshot.ts"), "utf8");
    for (const forbidden of [
      "buildFoundation", "carryTruthFor", "scriptureForIdentity",
      "actionForFoundation", "Math.random", "Date.now",
    ]) {
      expect({ forbidden, present: src.includes(forbidden) })
        .toEqual({ forbidden, present: false });
    }
  });

  it("carries nothing private, and nothing from the rest of the day", () => {
    let s = withIdentity(day(), "Present");
    s = withScripture(s, "p011", "Proverbs 14:29", "Present");
    s = withCarryTruth(s, "Be where your feet are.", "Present");
    s = withAction(s, "idn_present_phone", "relationships", "Present");
    s = withLived(s, new Date(2026, 7, 12));
    s = withEveningReflection(s, {
      didLiveItAnswer: "mostly", didLiveItNotes: "A private sentence.",
    }, new Date(2026, 7, 12));

    const snap = widgetSnapshotFor(s, TODAY);
    expect(Object.keys(snap).sort())
      .toEqual(["carry", "carryTruth", "date", "identity", "status"]);
    const json = JSON.stringify(snap);
    for (const leaked of [
      "Proverbs", "p011", "idn_present_phone", "A private sentence.", "mostly",
    ]) {
      expect({ leaked, present: json.includes(leaked) })
        .toEqual({ leaked, present: false });
    }
  });

  it("truncates a long truth rather than shrinking it", () => {
    const long = "I do not have to react immediately to anything at all today, "
      + "however loudly it asks me to, and that is a decision I get to make.";
    const out = truncateTruth(long);
    expect(out.length).toBeLessThanOrEqual(WIDGET_TRUTH_MAX);
    expect(out.endsWith("…")).toBe(true);
    expect(long.startsWith(out.slice(0, -1).trim())).toBe(true);   // never reworded
    expect(truncateTruth("Short enough.")).toBe("Short enough.");
  });
});

// ── 2. Empty state ──────────────────────────────────────────────────────────
describe("before there is a Foundation", () => {
  it("asks the question instead of showing a blank widget", () => {
    const snap = widgetSnapshotFor(day(), TODAY);
    expect(snap.status).toBe("empty");
    expect(widgetLines(snap)).toEqual({
      brand: WIDGET_BRAND, label: "",
      headline: WIDGET_EMPTY_PROMPT, body: WIDGET_EMPTY_HINT,
    });
    expect(WIDGET_EMPTY_PROMPT).toBe("Who do you need to become today?");
    expect(WIDGET_EMPTY_HINT).toBe("Tap to build today's Foundation.");
  });

  it("asks when there is no record at all", () => {
    for (const nothing of [null, undefined]) {
      expect(widgetSnapshotFor(nothing, TODAY))
        .toEqual({ ...EMPTY_SNAPSHOT, date: TODAY });
    }
  });

  it("stops prompting the moment BECOME is answered", () => {
    const snap = widgetSnapshotFor(withIdentity(day(), "Present"), TODAY);
    expect(snap.status).toBe("building");
    expect(widgetLines(snap).headline).toBe("Present");
    expect(widgetLines(snap).headline).not.toBe(WIDGET_EMPTY_PROMPT);
  });
});

// ── 3. Yesterday is never today ─────────────────────────────────────────────
describe("yesterday's Foundation is never shown as today's", () => {
  it("refuses a record from another date", () => {
    let y = withIdentity({ date: "2026-08-11", step: "become" }, "Patient");
    y = withCarryTruth(y, "I don't have to react immediately.", "Patient");
    y = withLived(y, new Date(2026, 7, 11));

    const snap = widgetSnapshotFor(y, TODAY);
    expect(snap).toEqual({ ...EMPTY_SNAPSHOT, date: TODAY });
    expect(widgetLines(snap).headline).toBe(WIDGET_EMPTY_PROMPT);
  });

  it("clears at the local day rollover", () => {
    const { written } = fakeStorage();
    let s = withIdentity(day(), "Patient");
    s = withCarryTruth(s, "I don't have to react immediately.", "Patient");
    syncWidgetFromDay(s, TODAY);
    expect(JSON.parse(written.at(-1)!.value!).carryTruth)
      .toBe("I don't have to react immediately.");

    // Same record, next local day.
    syncWidgetFromDay(s, "2026-08-13");
    expect(JSON.parse(written.at(-1)!.value!)).toEqual({
      date: "2026-08-13", identity: "", carryTruth: "", carry: [], status: "empty",
    });
  });

  it("has a second guard in the widget itself", () => {
    // The app may not be opened for days; the extension checks the date too.
    const swift = fs.readFileSync(
      path.join(__dirname, "..", "targets/widget/index.swift"), "utf8");
    expect(swift).toContain("func forToday(");
    expect(swift).toContain("date == todayKey");
    expect(swift).toContain("policy: .after(midnight)");
  });
});

// ── 4. Changes reach the widget ─────────────────────────────────────────────
describe("saving a step updates the widget", () => {
  it("writes to the shared group and asks WidgetKit to redraw", () => {
    const { written, reloads } = fakeStorage();
    let s = withIdentity(day(), "Present");
    s = withCarryTruth(s, "Be where your feet are.", "Present");

    expect(syncWidgetFromDay(s, TODAY)).toBe(true);
    expect(written).toHaveLength(1);
    expect(written[0].key).toBe(WIDGET_KEY);
    expect(reloads).toEqual([WIDGET_KIND]);
    expect(JSON.parse(written[0].value!)).toEqual(lastWidgetSnapshot());
  });

  it("follows a changed BECOME through to a changed CARRY", () => {
    const { written } = fakeStorage();
    let s = withCarryTruth(withIdentity(day(), "Present"), "Be where your feet are.", "Present");
    syncWidgetFromDay(s, TODAY);

    s = withIdentity(s, "Patient");
    s = withCarryTruth(s, "I don't have to react immediately.", "Patient");
    syncWidgetFromDay(s, TODAY);

    expect(JSON.parse(written.at(-1)!.value!)).toMatchObject({
      identity: "Patient", carryTruth: "I don't have to react immediately.",
    });
  });

  it("spends no reload when nothing the widget shows has changed", () => {
    const { written } = fakeStorage();
    let s = withCarryTruth(withIdentity(day(), "Present"), "Be where your feet are.", "Present");
    expect(syncWidgetFromDay(s, TODAY)).toBe(true);

    // A later step the widget does not display.
    s = withAction(s, "idn_present_phone", "relationships", "Present");
    expect(syncWidgetFromDay(s, TODAY)).toBe(false);
    expect(written).toHaveLength(1);
  });

  it("is pushed from the one place that writes the day", () => {
    const ctx = fs.readFileSync(path.join(__dirname, "..", "context/TodayContext.tsx"), "utf8");
    expect(ctx).toContain("syncWidgetFromDay(next, dateKey)");
    expect(ctx).toContain("syncWidgetFromDay(today, dateKey)");
  });

  it("never breaks the flow when there is no widget", () => {
    setWidgetStorage(null);
    const s = withCarryTruth(withIdentity(day(), "Present"), "Be where your feet are.", "Present");
    expect(() => syncWidgetFromDay(s, TODAY)).not.toThrow();
    expect(syncWidgetFromDay(s, TODAY)).toBe(false);
  });

  it("survives a storage that throws", () => {
    setWidgetStorage({ set: () => { throw new Error("no group"); } });
    const s = withCarryTruth(withIdentity(day(), "Present"), "Be where your feet are.", "Present");
    expect(syncWidgetFromDay(s, TODAY)).toBe(false);
  });
});

// ── 5. A completed Foundation stays put ─────────────────────────────────────
describe("a completed Foundation is stable for the rest of the day", () => {
  it("keeps showing what was recorded", () => {
    let s = withCarryTruth(withIdentity(day(), "Patient"), "Slow progress is still progress.", "Patient");
    s = withLived(s, new Date(2026, 7, 12));
    const snap = widgetSnapshotFor(s, TODAY);
    expect(snap.status).toBe("complete");
    expect(snap.carryTruth).toBe("Slow progress is still progress.");
  });

  it("is unmoved by the evening reflection", () => {
    const { written } = fakeStorage();
    let s = withCarryTruth(withIdentity(day(), "Patient"), "Slow progress is still progress.", "Patient");
    s = withLived(s, new Date(2026, 7, 12));
    syncWidgetFromDay(s, TODAY);
    const after = withEveningReflection(s, { didLiveItAnswer: "yes" }, new Date(2026, 7, 12));
    expect(syncWidgetFromDay(after, TODAY)).toBe(false);
    expect(written).toHaveLength(1);
  });

  it("compares snapshots by what is drawn", () => {
    const a = widgetSnapshotFor(day({ identity: "A", truth: "T" }), TODAY);
    expect(snapshotsEqual(a, { ...a })).toBe(true);
    expect(snapshotsEqual(a, { ...a, carryTruth: "different" })).toBe(false);
  });
});

// ── 6. Tapping it opens Becoming+ ───────────────────────────────────────────
describe("tapping the widget", () => {
  const swift = () => fs.readFileSync(
    path.join(__dirname, "..", "targets/widget/index.swift"), "utf8");

  it("opens Today when a Foundation exists", () => {
    const s = withCarryTruth(withIdentity(day(), "Patient"), "Slow progress is still progress.", "Patient");
    expect(widgetDeepLink(widgetSnapshotFor(s, TODAY))).toBe(WIDGET_LINK_TODAY);
    expect(swift()).toContain(`"${WIDGET_LINK_TODAY}"`);
  });

  it("opens the first step when there is not one yet", () => {
    expect(widgetDeepLink(widgetSnapshotFor(day(), TODAY))).toBe(WIDGET_LINK_START);
    expect(swift()).toContain(`"${WIDGET_LINK_START}"`);
  });

  it("uses the app's own scheme and existing routes", () => {
    // `scheme` is a LIST since the Before+ rename: the first entry is this
    // app's canonical scheme, and the old one stays registered so widgets
    // placed by an earlier build keep opening. New links use the first.
    const declared = require("../app.json").expo.scheme;
    const schemes: string[] = Array.isArray(declared) ? declared : [declared];
    expect(schemes[0]).toBe("becomingplus");
    // The legacy scheme must remain resolvable, or existing widgets break.
    expect(schemes).toContain("beforeplus");
    for (const link of [WIDGET_LINK_TODAY, WIDGET_LINK_START]) {
      expect(link.startsWith(`${schemes[0]}://today`)).toBe(true);
      // Every declared scheme is one the app actually registers.
      expect(schemes.some(sc => link.startsWith(`${sc}://`))).toBe(true);
    }
    // `?step=become` is the first step, which resumeAt always allows.
    expect(WIDGET_LINK_START).toContain(`step=${STEP_ORDER[0]}`);
    expect(fs.existsSync(path.join(__dirname, "..", "app/today.tsx"))).toBe(true);
  });
});

// ── The native declaration ──────────────────────────────────────────────────
describe("the target is declared where prebuild will find it", () => {
  const target = (f: string) =>
    fs.readFileSync(path.join(__dirname, "..", "targets/widget", f), "utf8");

  it("declares the same App Group both sides use", () => {
    expect(target("expo-target.config.js")).toContain(APP_GROUP);
    expect(target("index.swift")).toContain(APP_GROUP);
    expect(target("index.swift")).toContain(WIDGET_KEY);
    expect(target("index.swift")).toContain(WIDGET_KIND);
  });

  it("ships a Lock Screen family, not a Home Screen one", () => {
    expect(target("index.swift")).toContain(".accessoryRectangular");
    expect(target("index.swift")).not.toContain(".systemMedium");
  });

  it("keeps a private day off a locked screen", () => {
    expect(target("index.swift")).toContain(".privacySensitive()");
  });

  it("is generated rather than hand-added, because ios/ is not tracked", () => {
    const ignored = fs.readFileSync(path.join(__dirname, "..", ".gitignore"), "utf8");
    expect(ignored).toMatch(/^ios\/$/m);
    expect(fs.existsSync(path.join(__dirname, "..", "targets/widget/README.md"))).toBe(true);
  });

  it("is wired into the build, not just written down", () => {
    // The plugin that turns targets/widget into a real Xcode target...
    const pkg = require("../package.json");
    expect(pkg.dependencies["@bacons/apple-targets"]).toBeTruthy();
    const app = require("../app.json").expo;
    expect(app.plugins).toContain("@bacons/apple-targets");
    // ...the team that signs both...
    expect(app.ios.appleTeamId).toBeTruthy();
    // ...and the App Group on the MAIN app, which the plugin mirrors onto the
    // extension. Without this the two sandboxes share nothing.
    expect(app.ios.entitlements["com.apple.security.application-groups"])
      .toEqual([APP_GROUP]);
  });

  it("declares an accessory family, so iOS lists it on the Lock Screen", () => {
    const swift = target("index.swift");
    expect(swift).toMatch(/supportedFamilies\(\[\.accessory/);
    expect(target("Info.plist")).toContain("com.apple.widgetkit-extension");
  });

  it("does not shadow the Foundation framework", () => {
    // A type called `Foundation` broke the build: Xcode's generated asset
    // symbols resolve `Foundation.Bundle` against whatever that name binds to.
    const swift = target("index.swift");
    expect(swift).not.toMatch(/struct Foundation\b/);
    expect(swift).toContain("struct DayFoundation");
  });
});


// ─────────────────────────────────────────────────────────────────────────────
// The widget says what the app says.
// ─────────────────────────────────────────────────────────────────────────────

describe("the widget and the app agree", () => {
  const swift = () => fs.readFileSync(
    path.join(__dirname, "..", "targets/widget/index.swift"), "utf8");

  it("uses the recap's label, not the retired one", () => {
    // Same words as every Foundation recap in the app.
    expect(recapSections({
      date: TODAY, step: "living", identity: "Patient",
    }).map(s => s.label)).toContain(WIDGET_IDENTITY_LABEL);
    expect(swift()).toContain('Text("YOU\'RE BECOMING")');
  });

  it("reads the identity from the day record, with no widget-only copy of it", () => {
    const src = fs.readFileSync(path.join(__dirname, "..", "lib/widgetSnapshot.ts"), "utf8");
    expect(src).toContain("state.identity");
    // Nothing here decides an identity — it only reports the saved one.
    for (const forbidden of ["IDENTITY_OPTIONS", "themesForIdentity", "buildFoundation"]) {
      expect({ forbidden, present: src.includes(forbidden) })
        .toEqual({ forbidden, present: false });
    }
  });

  it("keeps the reminder up after the Foundation is finished", () => {
    let s = withCarryTruth(withIdentity(day(), "Patient"), "Slow progress is still progress.", "Patient");
    s = withLived(s, new Date(2026, 7, 12));
    const lines = widgetLines(widgetSnapshotFor(s, TODAY));
    expect(lines.headline).toBe("Patient");
    expect(lines.body).toBe("Slow progress is still progress.");
    // Never swapped for a completion notice — the reminder is the point.
    expect(JSON.stringify(lines).toLowerCase()).not.toContain("complete");
    expect(swift().toLowerCase()).not.toContain("today complete");
  });

  it("shows the identity alone in the inline family, where there is no room", () => {
    // The rectangle carries both lines; the inline slot is one line of text.
    expect(swift()).toContain("family != .accessoryInline");
  });

  it("never grows into a miniature Foundation", () => {
    const src = codeOf("lib/widgetSnapshot.ts");
    for (const absent of ["scriptureRef", "actionId", "reflection"]) {
      expect({ absent, present: src.includes(absent) }).toEqual({ absent, present: false });
    }
    for (const absent of ["SCRIPTURE", "TODAY'S ACTION", "CARRYING"]) {
      expect({ absent, present: codeOf("targets/widget/index.swift").includes(absent) })
        .toEqual({ absent, present: false });
    }
  });
});

