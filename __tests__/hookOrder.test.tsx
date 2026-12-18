/**
 * Hook order across a state transition.
 *
 * The crash this guards: the share refs were written next to the handler that
 * used them, which put them BELOW the loading and empty-state early returns.
 * A first render (loading — returns before reaching them) ran fewer hooks than
 * the next one (loaded), and React threw "Rendered more hooks than during the
 * previous render".
 *
 * A source-level lint catches the shape; only rendering the real transition
 * catches the behaviour. Each screen is mounted in its initial state and then
 * re-rendered as loaded WITHOUT remounting, which is exactly the sequence the
 * device performed.
 */
import React from "react";
import renderer, { act, type ReactTestInstance } from "react-test-renderer";

jest.useFakeTimers();
jest.mock("@expo/vector-icons", () => ({ Ionicons: "Ionicons" }));
jest.mock("../lib/haptics", () => ({ haptic: jest.fn() }));
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({}),
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
}));
jest.mock("expo-linear-gradient", () => ({ LinearGradient: "LinearGradient" }));

const COLORS = {
  background: "#0B0B0C", foreground: "#FFFFFF", mutedForeground: "#9A9AA0",
  card: "#151517", border: "#2A2A2E", primary: "#55AEE3", primaryText: "#55AEE3",
  onPrimary: "#00131F", purple: "#7C6CF0",
};
jest.mock("../context/ThemeContext", () => ({
  useTheme: () => ({ colors: COLORS, darkMode: true, mode: "dark" }),
}));
jest.mock("../context/UserContext", () => ({
  useUser: () => ({ user: { reflectionTime: "20:30", faithPreference: "christian", growthAreas: [] } }),
  userDisplayName: () => "Drew",
}));
jest.mock("../lib/dailyCycle", () => ({
  useLocalDateKey: () => "2026-08-29", localDateKey: () => "2026-08-29",
  useDevClock: () => 0, msUntilNextMidnight: () => 10_000,
}));
jest.mock("../lib/carrySaved", () => ({ useSavedCarry: () => ({ saved: {}, toggle: jest.fn() }) }));

// The two values that drive Carry's early returns, mutable so one mount can
// travel from "loading" to "loaded" the way the device does.
// A day record always exists — the flow writes a fresh one at midnight. The
// states that actually differ are: still loading, resolved-but-no-identity
// (the empty state), and a chosen identity (the full render).
const FRESH = { date: "2026-08-29", step: "become" };
let mockLoading = true;
let mockToday: any = FRESH;
let mockStartupResolved = false;
jest.mock("../lib/dailyStartup", () => ({ useStartupResolved: () => mockStartupResolved }));
jest.mock("../context/TodayContext", () => ({
  useToday: () => ({
    today: mockToday, days: [mockToday],
    loading: mockLoading, localLoaded: !mockLoading,
    save: jest.fn(), recentActionIds: [], rememberAction: jest.fn(),
  }),
}));

import CarryScreen from "../app/(tabs)/index";

const LOADED = {
  date: "2026-08-29", identity: "Patient", step: "living",
  livedAt: "2026-08-29T09:00:00Z", scriptureId: "p011", scriptureRef: "Proverbs 14:29",
};

/** Any hook-order violation surfaces as a thrown render, so this captures it. */
function expectNoHookError(fn: () => void) {
  const errors: string[] = [];
  const spy = jest.spyOn(console, "error").mockImplementation((...a) => { errors.push(String(a[0])); });
  try { fn(); } finally { spy.mockRestore(); }
  const hookErrors = errors.filter((e) =>
    /order of Hooks|Rendered more hooks|Rendered fewer hooks/.test(e));
  expect(hookErrors).toEqual([]);
}

describe("CarryScreen survives the transition that crashed it", () => {
  beforeEach(() => { mockLoading = true; mockToday = FRESH; mockStartupResolved = false; });

  it("goes from loading to loaded content in ONE mount, with no hook warning", () => {
    let tree!: renderer.ReactTestRenderer;
    expectNoHookError(() => {
      // 1 — loading: the early return fires before the share refs used to sit.
      act(() => { tree = renderer.create(<CarryScreen />); });
      // 2 — resolved, but no identity chosen: the second early return.
      mockLoading = false; mockStartupResolved = true;
      act(() => { tree.update(<CarryScreen />); });
      // 3 — loaded: the full render, past both returns.
      mockToday = LOADED;
      act(() => { tree.update(<CarryScreen />); });
    });
    expect(tree.toJSON()).toBeTruthy();
  });

  it("survives going back to empty, and forward again", () => {
    let tree!: renderer.ReactTestRenderer;
    expectNoHookError(() => {
      mockLoading = false; mockStartupResolved = true; mockToday = LOADED;
      act(() => { tree = renderer.create(<CarryScreen />); });
      mockToday = FRESH;                      // identity cleared
      act(() => { tree.update(<CarryScreen />); });
      mockToday = LOADED;                     // and chosen again
      act(() => { tree.update(<CarryScreen />); });
    });
    expect(tree.toJSON()).toBeTruthy();
  });

  it("still shares as an image once loaded", () => {
    // The fix must not have removed the feature it was fixing.
    mockLoading = false; mockStartupResolved = true; mockToday = LOADED;
    let tree!: renderer.ReactTestRenderer;
    act(() => { tree = renderer.create(<CarryScreen />); });
    const svgs = tree.root.findAll((n: ReactTestInstance) => {
      const name = typeof n.type === "string" ? n.type : (n.type as any)?.displayName ?? "";
      return /Svg/.test(String(name));
    }, { deep: true });
    expect(svgs.length).toBeGreaterThan(0);   // the off-screen share card
  });
});

describe("the share refs sit above every early return", () => {
  const fs = require("fs");
  const path = require("path");
  const read = (rel: string) => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");

  /**
   * Narrow on purpose.
   *
   * A general "no hook below any return" scan produces false positives in a
   * large component, because a nested callback returns at the same indentation
   * a guard does. The authoritative source-level check is ESLint's
   * react-hooks/rules-of-hooks, which is run separately; this pins the specific
   * hooks the share feature added, relative to the component's first guard —
   * which is the exact relationship the crash got wrong.
   */
  it.each([
    ["app/(tabs)/index.tsx", "export default function CarryScreen"],
    ["app/devotional.tsx",   "export default function DevotionalScreen"],
    ["app/daily-recap.tsx",  "export default function"],
    // The Foundation shares its SPEAK LIFE affirmation, and gained the same
    // two refs — declared with the other hooks rather than beside the handler
    // that uses them, several hundred lines below the screen's guards.
    ["app/today.tsx",        "export default function"],
    ["app/saved.tsx",        "export default function SavedScreen"],
  ])("%s keeps its share refs above the first guard", (rel, marker) => {
    const body = read(rel).slice(read(rel).indexOf(marker));
    const lines = body.split("\n");

    const firstGuard = lines.findIndex((l: string) => /^ {2}if \(/.test(l));
    const shareHooks = lines
      .map((l: string, i: number) => ({ l, i }))
      .filter(({ l }: { l: string }) => /(cardRef|sharing\w*)\s*=\s*(React\.)?useRef/.test(l));

    expect(shareHooks.length).toBeGreaterThan(0);
    for (const h of shareHooks) {
      // No guard at all means nothing can be below one.
      if (firstGuard === -1) continue;
      expect({ rel, hook: h.l.trim().slice(0, 50), aboveGuard: h.i < firstGuard })
        .toEqual({ rel, hook: h.l.trim().slice(0, 50), aboveGuard: true });
    }
  });
});
