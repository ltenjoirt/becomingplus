/**
 * Renders the real Home screen and looks for the flame.
 *
 * ── Why this test exists ────────────────────────────────────────────────────
 *
 * The first attempt at this button passed every static check — the markup was
 * present, the style matched, the handler was wired — and did not appear on the
 * device. app/(tabs)/index.tsx has TWO render branches: an empty state and the
 * feed. The button had been added only to the empty state, so on any day with
 * content to show it simply was not there.
 *
 * Grepping source cannot catch that. Rendering can.
 */
import React from "react";
import renderer, { type ReactTestInstance } from "react-test-renderer";
import { StyleSheet } from "react-native";

// ── Enough of the app to render this one screen ─────────────────────────────
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({}),
  Link: "Link",
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: any) => children,
}));
jest.mock("@expo/vector-icons", () => ({ Ionicons: "Ionicons" }));
jest.mock("../lib/haptics", () => ({ haptic: jest.fn() }));

// Mutable so a test can render a zero-streak day without resetting modules,
// which would load a second copy of React.
let mockDays: any[] = [
  { date: "2026-08-25", step: "complete" },
  { date: "2026-08-26", step: "complete" },
];
let mockToday: any = { date: "2026-08-27", identity: "Patient", step: "become" };
jest.mock("../context/TodayContext", () => ({
  useToday: () => ({
    today: mockToday,
    days: mockDays, loading: false, localLoaded: true, recentActionIds: [],
  }),
}));
// The evening control's state depends on the hour, so the hour is fixed here.
// Reading the real clock would make these tests pass or fail depending on when
// they ran — before 20:30 or after it.
jest.mock("../lib/reflection", () => ({
  ...jest.requireActual("../lib/reflection"),
  minutesOfDay: () => 9 * 60,        // 09:00 — well before any reflection time
}));
jest.mock("../lib/dailyCycle", () => ({ useLocalDateKey: () => "2026-08-27" }));
// Home reads the reflection time to decide whether tonight's reflection is
// open yet. Mocked because UserContext reaches Firebase, which this render
// does not need and jest cannot parse as ESM.
jest.mock("../context/UserContext", () => ({
  useUser: () => ({ user: { reflectionTime: "20:30" } }),
}));
jest.mock("../lib/dailyStartup", () => ({ useStartupResolved: () => true }));
jest.mock("../lib/carrySaved", () => ({ useSavedCarry: () => ({ saved: {}, toggle: jest.fn() }) }));

const LIGHT = {
  background: "#FCFBF9", foreground: "#111820", primary: "#55AEE3",
  mutedForeground: "#64748B", card: "#FFFFFF", border: "#E7EBEF", purple: "#7C6CF0",
};
const DARK = {
  background: "#0B0F14", foreground: "#F3F6F9", primary: "#55AEE3",
  mutedForeground: "#8A98A8", card: "#121821", border: "#222C38", purple: "#9C8CFF",
};
let mockTheme: any = LIGHT;
jest.mock("../context/ThemeContext", () => ({
  useTheme: () => ({ colors: mockTheme, mode: "light" }),
}));

import Home from "../app/(tabs)/index";

/** Every rendered Ionicon, with its props. */
function icons(tree: renderer.ReactTestRenderer): ReactTestInstance[] {
  return tree.root.findAll(
    (n) => typeof n.type === "string" && (n.type as string) === "Ionicons",
    { deep: true },
  );
}


/** The two corner buttons, resolved to flat style objects. */
function cornerButtons(tree: renderer.ReactTestRenderer) {
  const found = tree.root.findAll(
    (n) => typeof n.props?.accessibilityLabel === "string"
        && /Foundation|streak/i.test(n.props.accessibilityLabel)
        && typeof n.props?.onPress === "function",
    { deep: true },
  );
  return found.map((p) => ({
    label: String(p.props.accessibilityLabel),
    style: StyleSheet.flatten(p.props.style) as Record<string, any>,
  }));
}

function render(theme: any) {
  mockTheme = theme;
  let tree!: renderer.ReactTestRenderer;
  renderer.act(() => { tree = renderer.create(<Home />); });
  return tree;
}

describe.each([["light", LIGHT], ["dark", DARK]])("Home in %s mode", (_name, theme) => {
  it("renders the flame beside the four-square button", () => {
    const tree = render(theme);
    const names = icons(tree).map((i) => i.props.name);
    expect(names).toContain("grid-outline");
    expect(names).toContain("flame");
  });

  it("the flame is Becoming+ blue while a streak is running", () => {
    const tree = render(theme);
    const flame = icons(tree).find((i) => i.props.name === "flame");
    // Yesterday and the day before are complete, so the streak is live.
    expect(flame?.props.color).toBe(theme.primary);
  });

  it("the flame sits on the same line as the four-square button", () => {
    const btns = cornerButtons(render(theme));
    expect(btns).toHaveLength(2);
    expect(new Set(btns.map((b) => b.style.bottom)).size).toBe(1);
    expect(btns.map((b) => b.style.left).sort((a, b) => a - b)).toEqual([20, 76]);
  });

  it("both buttons are the same size and shape", () => {
    for (const b of cornerButtons(render(theme))) {
      expect([b.style.width, b.style.height, b.style.borderRadius]).toEqual([44, 44, 22]);
      expect(b.style.backgroundColor).toBe(theme.card);
      expect(b.style.borderColor).toBe(theme.border);
    }
  });

  it("stays inside the safe area", () => {
    for (const b of cornerButtons(render(theme))) {
      expect(b.style.bottom).toBeGreaterThanOrEqual(34);
    }
  });

  it("is tappable — it has a press handler and a label", () => {
    const tree = render(theme);
    const flame = icons(tree).find((i) => i.props.name === "flame")!;
    let node: ReactTestInstance | null = flame;
    while (node && !node.props?.onPress) node = node.parent as ReactTestInstance | null;
    expect(typeof node?.props.onPress).toBe("function");
    expect(String(node?.props.accessibilityLabel)).toMatch(/streak/i);
  });
});

describe("the flame is muted when there is no streak", () => {
  afterEach(() => {
    mockDays = [
      { date: "2026-08-25", step: "complete" },
      { date: "2026-08-26", step: "complete" },
    ];
  });

  it("uses the muted colour at zero", () => {
    mockDays = [];
    mockTheme = LIGHT;
    let tree!: renderer.ReactTestRenderer;
    renderer.act(() => { tree = renderer.create(<Home />); });
    const flame = tree.root
      .findAll((n) => typeof n.type === "string" && (n.type as string) === "Ionicons", { deep: true })
      .find((i) => i.props.name === "flame");
    expect(flame?.props.color).toBe(LIGHT.mutedForeground);
  });

  it("and the four-square button is unaffected by the streak", () => {
    mockDays = [];
    mockTheme = LIGHT;
    let tree!: renderer.ReactTestRenderer;
    renderer.act(() => { tree = renderer.create(<Home />); });
    const grid = tree.root
      .findAll((n) => typeof n.type === "string" && (n.type as string) === "Ionicons", { deep: true })
      .find((i) => i.props.name === "grid-outline");
    expect(grid?.props.color).toBe(LIGHT.foreground);
  });
});

describe("every branch that shows the Foundation button also shows the flame", () => {
  it("the two render counts match", () => {
    const fs = require("fs");
    const src = fs.readFileSync("app/(tabs)/index.tsx", "utf8");
    const foundation = (src.match(/S\.foundationBtn/g) ?? []).length;
    const streak = (src.match(/S\.streakBtn/g) ?? []).length;
    expect({ foundation, streak }).toEqual({ foundation, streak: foundation });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// The evening control is a circle like the other two.
//
// It began as a wide pill reading "Come back tonight", which put a lozenge and
// two round buttons on one row. The words moved into the accessibility label
// and into the screen it opens; what is drawn is a moon, at the same size and
// on the same line as the four-square and the flame.
// ─────────────────────────────────────────────────────────────────────────────

describe("the reflect control", () => {
  // It only appears once the morning flow is finished.
  beforeEach(() => {
    mockToday = {
      date: "2026-08-27", identity: "Patient", step: "living",
      livedAt: "2026-08-27T09:00:00Z",
    };
  });
  afterEach(() => {
    mockToday = { date: "2026-08-27", identity: "Patient", step: "become" };
  });

  /** Every bottom control, by the style the three of them share. */
  const bottomCircles = (tree: renderer.ReactTestRenderer) =>
    tree.root
      .findAll((n: ReactTestInstance) => {
        if (typeof n.type === "string") return false;
        const st = StyleSheet.flatten(n.props?.style) as any;
        return !!st && st.position === "absolute" && st.width === 44
            && st.height === 44 && st.borderRadius === 22;
      }, { deep: true })
      .map((n) => ({ node: n, style: StyleSheet.flatten(n.props.style) as any }));

  it("is a circle the same size as the four-square and the flame", () => {
    const tree = render(DARK);
    const circles = bottomCircles(tree);
    // Foundation, streak, reflect.
    expect(circles.length).toBeGreaterThanOrEqual(3);
    for (const c of circles) {
      expect(c.style.width).toBe(44);
      expect(c.style.height).toBe(44);
      expect(c.style.borderRadius).toBe(22);
      expect(c.style.alignItems).toBe("center");
    }
  });

  it("sits in the bottom-right, opposite the other two", () => {
    const tree = render(DARK);
    const reflect = bottomCircles(tree)
      .find((c) => c.node.props.accessibilityLabel === "Come back tonight");
    expect(reflect).toBeTruthy();
    expect(reflect!.style.right).toBe(20);
    expect(reflect!.style.left).toBeUndefined();
    // Level with the others, and clear of the home indicator.
    const others = bottomCircles(tree).filter((c) => c.style.left !== undefined);
    for (const o of others) expect(o.style.bottom).toBe(reflect!.style.bottom);
    expect(reflect!.style.bottom).toBeGreaterThanOrEqual(34);   // mocked safe area
  });

  it("draws a moon and no words", () => {
    const tree = render(DARK);
    const reflect = bottomCircles(tree)
      .find((c) => c.node.props.accessibilityLabel === "Come back tonight")!;
    const icons = reflect.node.findAll(
      (n: ReactTestInstance) => (n.type as unknown as string) === "Ionicons", { deep: true });
    expect(icons.map((i) => i.props.name)).toContain("moon-outline");
    // The pill's label is gone from the screen — it lives in the a11y label.
    const labels = reflect.node.findAll(
      (n: ReactTestInstance) => (n.type as unknown as string) === "Text", { deep: true });
    expect(labels).toHaveLength(0);
  });

  it("still says what it is, for a screen reader", () => {
    const tree = render(DARK);
    const reflect = bottomCircles(tree)
      .find((c) => c.node.props.accessibilityLabel === "Come back tonight")!;
    expect(reflect.node.props.accessibilityRole).toBe("button");
    expect(reflect.node.props.accessibilityState).toMatchObject({ disabled: true });
  });

  it("leaves the other bottom controls alone", () => {
    const tree = render(DARK);
    const labels = bottomCircles(tree).map((c) => c.node.props.accessibilityLabel);
    expect(labels.some((l) => /Foundation/.test(l ?? ""))).toBe(true);
    expect(labels.some((l) => /streak/i.test(l ?? ""))).toBe(true);
  });
});
