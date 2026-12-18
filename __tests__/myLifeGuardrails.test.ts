/**
 * My Life — the rules it must keep (Phase 1).
 *
 *   • It is reachable only where the flag allows: development builds now,
 *     release builds only after MY_LIFE_RELEASED is deliberately flipped.
 *   • The Foundation keeps its own button, and the streak is untouched.
 *   • Faith is never measured, and the words never guilt or score anyone.
 *   • Mental wellness and injury recovery stay on the device.
 *   • Its data is cleared by Reset and removed with the account.
 */
// lib/firebase initializes the real SDK at module load — never in a test.
jest.mock("../lib/firebase", () => ({ db: {} }));
jest.mock("../lib/trackedListeners", () => ({ doc: jest.fn(), getDoc: jest.fn(), setDoc: jest.fn() }));

import fs from "fs";
import path from "path";
import { MY_LIFE_RELEASED, myLifeEnabled } from "../constants/myLifeFlag";
import { MY_LIFE_COPY } from "../constants/myLifeContent";
import { DEVICE_ONLY_KINDS, MY_LIFE_DATA_POLICY, maySync } from "../lib/myLife/dataPolicy";
import { USER_SUBCOLLECTIONS } from "../constants/userSubcollections";
import { BECOMING_LOCAL_KEYS } from "../lib/becomingLocalKeys";
import { MY_LIFE_LOCAL_KEY, MY_LIFE_SUBCOLLECTION } from "../lib/myLife/store";

const read = (p: string) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const home = read("app/(tabs)/index.tsx");

describe("the release switch", () => {
  const g = global as unknown as { __DEV__: boolean };
  const was = g.__DEV__;
  afterEach(() => { g.__DEV__ = was; });

  it("is off for release builds until deliberately flipped", () => {
    expect(MY_LIFE_RELEASED).toBe(false);
    g.__DEV__ = false;
    expect(myLifeEnabled()).toBe(false);
  });

  it("is on in development builds, so it can be tried on a phone", () => {
    g.__DEV__ = true;
    expect(myLifeEnabled()).toBe(true);
  });

  it("guards every surface: the button and both screens", () => {
    expect(home).toMatch(/\{myLifeEnabled\(\) && \(\s*<Pressable[\s\S]{0,80}onPress=\{openMyLife\}/);
    for (const screen of ["app/my-life.tsx", "app/my-life-areas.tsx"]) {
      expect(read(screen)).toMatch(/if \(!myLifeEnabled\(\)\) return <Redirect href="\/" \/>/);
    }
  });
});

describe("the existing controls are unchanged", () => {
  it("keeps the four squares on the Foundation, and only the Foundation", () => {
    expect(home).toMatch(/const openFoundation = \(\) => \{ haptic\("light"\); router\.push\("\/today" as never\); \};/);
    expect(home).toMatch(/onPress=\{openFoundation\}[\s\S]{0,400}name="grid-outline"/);
  });

  it("gives My Life its own door, not the grid", () => {
    expect(home).toMatch(/const openMyLife\s*=\s*\(\) => \{ haptic\("light"\); router\.push\("\/my-life" as never\); \};/);
    expect(home).not.toMatch(/openFoundation[^\n]*my-life/);
  });

  it("keeps the streak button and its derivation exactly as they were", () => {
    expect(home).toMatch(/const openStreak\s*=\s*\(\) => \{ haptic\("light"\); router\.push\("\/streak" as never\); \};/);
    expect(home).toMatch(/summariseStreak\(days\.filter\(isFlowComplete\)\.map\(d => d\.date\), dateKey\)/);
    expect(home).toMatch(/streakBtn: \{[\s\S]{0,80}left: 76/);
  });

  it("places My Life as the streak's mirror, clear of the other buttons", () => {
    expect(home).toMatch(/myLifeBtn: \{[\s\S]{0,80}right: 76/);
    expect(home).toMatch(/reflectBtn: \{[\s\S]{0,80}right: 20/);
    expect(home).toMatch(/foundationBtn: \{[\s\S]{0,80}left: 20/);
  });
});

describe("faith and tone", () => {
  const words = Object.values(MY_LIFE_COPY).join(" \n ");
  // Code only: comments are allowed to explain what the screens leave out.
  const stripComments = (src: string) =>
    src.replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const screens = stripComments(read("app/my-life.tsx") + read("app/my-life-areas.tsx"));

  it("never scores, ranks or completes anything", () => {
    for (const rx of [/\bscore/i, /\bstreak/i, /\bpoints?\b/i, /\blevel\b/i, /\bbadge/i,
                      /\brank/i, /%/, /\bcomplete/i, /\bperfect/i, /\bXP\b/]) {
      expect({ rx: String(rx), hit: rx.test(words) }).toEqual({ rx: String(rx), hit: false });
    }
  });

  it("uses no guilt or falling-behind language", () => {
    for (const rx of [/\bshould\b/i, /\bmust\b/i, /\bbehind\b/i, /\bmissed\b/i, /\bfail/i,
                      /\bdon'?t forget/i, /\bdon'?t break/i, /\bkeep up\b/i, /\blazy\b/i]) {
      expect({ rx: String(rx), hit: rx.test(words) }).toEqual({ rx: String(rx), hit: false });
    }
  });

  it("says plainly that time with God is not tracked", () => {
    expect(MY_LIFE_COPY.faithNote).toMatch(/never tracked/);
  });

  it("decides what to show on a card by the measurement rule, not by area name", () => {
    expect(screens).toMatch(/isMeasured\(area\.id\)/);
    expect(screens).not.toMatch(/\bprogress|\bpercent|\bring\b/i);
  });
});

describe("where the data lives", () => {
  it("keeps mental wellness and injury recovery on the device", () => {
    expect([...DEVICE_ONLY_KINDS].sort()).toEqual(["injury_recovery", "mental_wellness"]);
    expect(maySync("mental_wellness")).toBe(false);
    expect(maySync("injury_recovery")).toBe(false);
    expect(MY_LIFE_DATA_POLICY.settings).toBe("account");
  });

  it("has no Firestore import in any device-only My Life module", () => {
    const dir = path.join(__dirname, "..", "lib", "myLife");
    for (const f of fs.readdirSync(dir)) {
      const src = fs.readFileSync(path.join(dir, f), "utf8");
      if (!/mental_?wellness|injury_?recovery|wellness|injury/i.test(f)) continue;
      expect({ f, firestore: /firebase|trackedListeners/.test(src) }).toEqual({ f, firestore: false });
    }
  });

  it("checks the policy before any account write", () => {
    expect(read("lib/myLife/store.ts")).toMatch(/if \(!maySync\("settings"\)\) return false;/);
  });

  it("is cleared by Reset and removed with the account", () => {
    expect(BECOMING_LOCAL_KEYS).toContain(MY_LIFE_LOCAL_KEY);
    expect(USER_SUBCOLLECTIONS).toContain(MY_LIFE_SUBCOLLECTION);
  });
});
