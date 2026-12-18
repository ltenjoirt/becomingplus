/**
 * "Your Journey", rendered.
 *
 * The grid is the screen's whole argument, so it is worth checking that the
 * squares actually paint what the history says — a version that rendered every
 * square identically would satisfy every source-level test and still be wrong.
 */
import React from "react";
import renderer, { act, type ReactTestInstance } from "react-test-renderer";
import { StyleSheet } from "react-native";

jest.useFakeTimers();
jest.mock("@expo/vector-icons", () => ({ Ionicons: "Ionicons" }));
jest.mock("expo-router", () => ({ useRouter: () => ({ back: jest.fn(), push: jest.fn() }) }));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
}));

const TODAY = "2026-08-29";
jest.mock("../lib/dailyCycle", () => ({
  useLocalDateKey: () => "2026-08-29",
  localDateKey: () => "2026-08-29",
  useDevClock: () => 0,
  msUntilNextMidnight: () => 10_000,
}));

const COLORS = {
  background: "#0B0B0C", foreground: "#FFFFFF", mutedForeground: "#9A9AA0",
  card: "#151517", border: "#2A2A2E", primary: "#55AEE3", primaryText: "#55AEE3",
  onPrimary: "#00131F", purple: "#7C6CF0",
};
jest.mock("../context/ThemeContext", () => ({
  useTheme: () => ({ colors: COLORS, darkMode: true, mode: "dark" }),
}));

/** Four finished days ending yesterday, plus one much earlier. */
const complete = (date: string) => ({
  date, step: "complete", identity: "Patient",
  scriptureId: "p011", scriptureRef: "Proverbs 14:29",
  actionId: "idt_patient_1", livedAt: `${date}T09:00:00Z`,
  reflection: { completedAt: `${date}T21:00:00Z`, didLiveItAnswer: "yes" },
});
let mockDays: any[] = [
  complete("2026-07-04"),
  complete("2026-08-25"), complete("2026-08-26"),
  complete("2026-08-27"), complete("2026-08-28"),
  { date: TODAY, step: "live", identity: "Patient" },
];
jest.mock("../context/TodayContext", () => ({
  useToday: () => ({
    today: mockDays.find((d) => d.date === "2026-08-29"),
    days: mockDays, loading: false, localLoaded: true, save: jest.fn(),
  }),
}));

import StreakScreen from "../app/streak";

const flat = (c: any): string =>
  Array.isArray(c) ? c.map(flat).join("") : c == null || typeof c === "object" ? "" : String(c);
const texts = (t: renderer.ReactTestRenderer) =>
  t.root.findAll((n: ReactTestInstance) => (n.type as unknown as string) === "Text", { deep: true })
    .map((n) => flat(n.props.children)).join(" | ");

function render() {
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<StreakScreen />); });
  return tree;
}

/** Every painted square, by the accessibility label that names its day. */
function squares(tree: renderer.ReactTestRenderer) {
  return tree.root
    .findAll((n: ReactTestInstance) => typeof n.props?.accessibilityLabel === "string"
      && /^\d{4}-\d{2}-\d{2}, /.test(n.props.accessibilityLabel), { deep: true })
    .filter((n) => typeof n.type !== "string");
}
const fillOf = (node: ReactTestInstance) => {
  const inner = node.findAll((n: ReactTestInstance) => typeof n.type === "string"
    && !!StyleSheet.flatten(n.props?.style), { deep: true })
    .map((n) => StyleSheet.flatten(n.props.style) as any)
    .find((st) => st.borderRadius === 9);
  return inner;
};

const press = (tree: renderer.ReactTestRenderer, label: string) => {
  const n = tree.root.findAll(
    (x: ReactTestInstance) => x.props?.accessibilityLabel === label, { deep: true })[0];
  expect(n).toBeTruthy();
  act(() => { n.props.onPress(); });
};

describe("Your Journey", () => {
  it("keeps everything the screen is for", () => {
    const t = texts(render());
    expect(t).toContain("Your Journey");
    expect(t).toContain("days of becoming");
    expect(t).toContain("Current streak");
    expect(t).toContain("Longest streak");
    expect(t).toContain("You're becoming");
    expect(t).toContain("Patient");
    expect(t).toContain("Today counts once you finish the whole flow.");
    expect(t).toContain("A record of who you've been becoming.");
  });

  it("names the month it is showing", () => {
    expect(texts(render())).toContain("August 2026");
  });

  it("draws a square for every day of the month, not seven circles", () => {
    // August has 31 days. The old design showed exactly 7.
    expect(squares(render())).toHaveLength(31);
  });

  it("paints each square by what its day actually means", () => {
    const tree = render();
    const by = Object.fromEntries(
      squares(tree).map((n) => [n.props.accessibilityLabel.split(",")[0], n]));

    // Completed — filled with the accent.
    expect(fillOf(by["2026-08-28"]).backgroundColor).toBe(COLORS.primary);
    // Missed — the muted square, not the accent.
    const missed = fillOf(by["2026-08-20"]);
    expect(missed.backgroundColor).toBe(COLORS.border);
    expect(missed.backgroundColor).not.toBe(COLORS.primary);
    // Today, unfinished — outlined in the accent, dashed, not filled.
    const today = fillOf(by[TODAY]);
    expect(today.backgroundColor).toBe("transparent");
    expect(today.borderColor).toBe(COLORS.primary);
    expect(today.borderStyle).toBe("dashed");
    // Future — empty and visually disabled.
    expect(fillOf(by["2026-08-31"]).backgroundColor).toBe("transparent");
  });

  it("uses the real history, not the onboarding illustration", () => {
    const filled = squares(render())
      .filter((n) => fillOf(n).backgroundColor === COLORS.primary)
      .map((n) => n.props.accessibilityLabel.split(",")[0]);
    expect(filled).toEqual(["2026-08-25", "2026-08-26", "2026-08-27", "2026-08-28"]);
    // The onboarding example's fixed pattern must not appear here.
    expect(filled).not.toContain("2026-08-03");
  });

  it("reports the streak the shared logic computed", () => {
    // Four finished days ending yesterday, today still open. The hero number
    // and its label are separate Text nodes, so they read as adjacent cells.
    const t = texts(render());
    expect(t).toContain("4 | days of becoming");
    expect(t).toContain("Current streak | 4 days");
    expect(t).toContain("Longest streak | 4 days");
  });

  it("scrolls back through earlier months, and stops at the record's start", () => {
    const tree = render();
    press(tree, "Previous month");
    expect(texts(tree)).toContain("July 2026");
    // July holds one completed day and no "today".
    const july = squares(tree);
    expect(july).toHaveLength(31);
    expect(july.filter((n) => fillOf(n).backgroundColor === COLORS.primary)
      .map((n) => n.props.accessibilityLabel.split(",")[0])).toEqual(["2026-07-04"]);

    // The earliest record is 4 July, so one more step back is the limit.
    press(tree, "Next month");
    expect(texts(tree)).toContain("August 2026");
  });

  it("counts the month it is showing", () => {
    const tree = render();
    expect(texts(tree)).toContain("4 days completed in August 2026");
    press(tree, "Previous month");
    expect(texts(tree)).toContain("1 day completed in July 2026");
  });
});
