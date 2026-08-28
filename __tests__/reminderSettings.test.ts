/**
 * Phase 4 — the Daily identity reminders section in Settings.
 */
import fs from "fs";
import path from "path";
import {
  DEFAULT_SETTINGS, SELECTABLE_HOURS, describeHours, readSettings, writeSettings,
} from "../lib/reminderSettings";
import { LATEST_HOUR } from "../lib/reminderSchedule";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const strip = (s: string) =>
  s.replace(/\/\*[\s\S]*?\*\//g, "")
   .split("\n").map((l) => l.replace(/(^|\s)\/\/.*$/, "$1")).join("\n");

let mockStore: Record<string, string> = {};
jest.mock("@react-native-async-storage/async-storage", () => ({
  getItem: jest.fn(async (k: string) => mockStore[k] ?? null),
  setItem: jest.fn(async (k: string, v: string) => { mockStore[k] = v; }),
  removeItem: jest.fn(async (k: string) => { delete mockStore[k]; }),
}));
beforeEach(() => { mockStore = {}; });

describe("the settings themselves", () => {
  it("default to on, twice a day, automatic times", () => {
    expect(DEFAULT_SETTINGS).toEqual({ enabled: true, frequency: 2, hours: [] });
  });

  it("round-trip through storage", async () => {
    await writeSettings({ enabled: false, frequency: 3, hours: [9, 17] });
    expect(await readSettings()).toEqual({ enabled: false, frequency: 3, hours: [9, 17] });
  });

  it("fall back cleanly when nothing is stored", async () => {
    expect(await readSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it("reject a stored frequency outside 1–3", async () => {
    mockStore["becoming_reminder_settings_v1"] = JSON.stringify({ frequency: 9 });
    expect((await readSettings()).frequency).toBe(2);
  });

  it("drop a stored hour that is no longer offerable", async () => {
    // The cutoff may have moved since the value was written.
    mockStore["becoming_reminder_settings_v1"] = JSON.stringify({ hours: [9, 22, 23] });
    expect((await readSettings()).hours).toEqual([9]);
  });

  it("survive corrupt storage", async () => {
    mockStore["becoming_reminder_settings_v1"] = "{not json";
    expect(await readSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it("offer no time at or after the 9pm cutoff", () => {
    for (const h of SELECTABLE_HOURS) expect(h).toBeLessThan(LATEST_HOUR);
  });

  it("describe times readably", () => {
    expect(describeHours([])).toBe("Automatic");
    expect(describeHours([9])).toBe("9am");
    expect(describeHours([19, 9])).toBe("9am, 7pm");
    expect(describeHours([12])).toBe("12pm");
  });
});

describe("changing a setting reschedules without duplicating", () => {
  const lib = strip(read("lib/reminderSettings.ts"));

  it("every change goes through the cancel-then-schedule path", () => {
    expect(lib).toMatch(/applyReminderSettings\(\{/);
    expect(lib).not.toMatch(/scheduleIdentityReminders\(/);   // never the raw scheduler
  });

  it("turning it off cancels rather than reschedules", () => {
    const i = lib.indexOf("if (!next.enabled");
    expect(i).toBeGreaterThan(-1);
    expect(lib.slice(i, i + 220)).toContain("cancelIdentityReminders()");
  });

  it("the scheduler it calls cancels before it writes", () => {
    const svc = strip(read("lib/identityReminderService.ts"));
    const i = svc.indexOf("export async function scheduleIdentityReminders");
    const body = svc.slice(i, svc.indexOf("export async function applyReminderSettings"));
    expect(body.indexOf("cancelIdentityReminders()"))
      .toBeLessThan(body.indexOf("scheduleNotificationAsync"));
  });

  it("passes the chosen frequency and times through", () => {
    expect(lib).toMatch(/count: next\.frequency/);
    expect(lib).toMatch(/preferredHours: next\.hours\.length \? next\.hours : undefined/);
  });

  it("with no identity it saves the preference and schedules nothing", () => {
    const i = lib.indexOf("if (!next.enabled");
    expect(lib.slice(i, i + 220)).toContain("!identity?.trim()");
  });
});

describe("the Settings screen", () => {
  const src = strip(read("app/settings.tsx"));

  it("adds one section, in the existing style", () => {
    expect(src).toContain('<Section title="DAILY IDENTITY REMINDERS" rows={reminderRows} />');
  });

  it("has a master toggle", () => {
    expect(src).toMatch(/label: "Daily identity reminders"[\s\S]{0,300}toggle: \{/);
    expect(src).toMatch(/onValueChange: \(v\) => \{ void reminders\.update\(\{ enabled: v \}\)/);
  });

  it("offers 1, 2 or 3 per day", () => {
    expect(src).toMatch(/label: "How many a day"/);
    expect(src).toMatch(/\(\(reminders\.settings\.frequency % 3\) \+ 1\)/);
  });

  it("offers preferred times", () => {
    expect(src).toMatch(/label: "Preferred times"/);
    expect(src).toMatch(/describeHours\(reminders\.settings\.hours\)/);
    expect(src).toMatch(/SELECTABLE_HOURS\.map/);
  });

  it("states the permission rather than assuming it", () => {
    expect(src).toMatch(/label: "Notifications"/);
    for (const v of ['"Allowed"', '"Not allowed"', '"Not asked yet"']) {
      expect(src).toContain(v);
    }
  });

  it("offers device settings only when permission was refused", () => {
    const i = src.indexOf('label: "Open device settings"');
    expect(i).toBeGreaterThan(-1);
    expect(src.slice(Math.max(0, i - 200), i)).toContain('reminders.permission === "denied"');
    expect(src).toMatch(/Linking\.openSettings\(\)/);
  });

  it("frequency and times are hidden while reminders are off", () => {
    const i = src.indexOf("if (reminders.settings.enabled) {");
    expect(i).toBeGreaterThan(-1);
    const block = src.slice(i, src.indexOf("// Permission is stated", i) === -1 ? i + 900 : src.indexOf("rows.push({\n      label: \"Notifications\"", i));
    expect(block).toContain('label: "How many a day"');
    expect(block).toContain('label: "Preferred times"');
  });

  it("reuses the existing picker sheet rather than a new one", () => {
    expect(src).toMatch(/S\.pickerOverlay/);
    expect(src).toMatch(/S\.pickerSheet/);
    expect(src).toMatch(/S\.pickerTitle/);
  });

  it("leaves the notification inbox alone", () => {
    const inbox = strip(read("app/notifications.tsx"));
    for (const banned of ["Switch", "useIdentityReminderSettings", "SELECTABLE_HOURS"]) {
      expect(inbox).not.toContain(banned);
    }
    // Settings still links to it as an inbox.
    expect(src).toMatch(/value: "Reminders and daily prompts"/);
  });

  it("uses theme tokens, not fixed colours, for the new controls", () => {
    const i = src.indexOf("hourChip: {");
    expect(src.slice(i, i + 260)).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});

describe("Becoming+ conventions are kept", () => {
  it("the channel is Becoming+'s own", () => {
    const svc = strip(read("lib/identityReminderService.ts"));
    expect(svc).toContain('"becoming-identity-reminders"');
    expect(svc).not.toMatch(/usplus-/);
  });

  it("no exact-alarm permission was added", () => {
    const app = JSON.parse(read("app.json")).expo;
    expect(app.android.permissions.some((p: string) => p.includes("EXACT_ALARM"))).toBe(false);
  });
});
