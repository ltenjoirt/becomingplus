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
jest.mock("../context/TodayContext", () => ({
  useToday: () => ({
    today: { date: "2026-08-27", identity: "Patient", step: "become" },
    days: mockDays, loading: false, localLoaded: true, recentActionIds: [],
  }),
}));
jest.mock("../lib/dailyCycle", () => ({ useLocalDateKey: () => "2026-08-27" }));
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
