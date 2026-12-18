/**
 * The Reflection screen, rendered.
 *
 * Source tests can confirm the save function is wired; only a render confirms
 * the three prompts are actually on screen, that the button submits, and that
 * saving writes nothing the streak reads.
 */
import React from "react";
import renderer, { act, type ReactTestInstance } from "react-test-renderer";

jest.useFakeTimers();
jest.mock("@expo/vector-icons", () => ({ Ionicons: "Ionicons" }));
jest.mock("../lib/haptics", () => ({ haptic: jest.fn() }));
const mockBack = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ back: mockBack, push: jest.fn() }) }));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
}));
const COLORS = {
  background: "#0B0B0C", foreground: "#FFFFFF", mutedForeground: "#9A9AA0",
  card: "#151517", border: "#2A2A2E", primary: "#55AEE3", primaryText: "#55AEE3",
  onPrimary: "#00131F", purple: "#7C6CF0",
};
jest.mock("../context/ThemeContext", () => ({
  useTheme: () => ({ colors: COLORS, darkMode: true, mode: "dark" }),
}));

const DATE = "2026-08-29";
let mockToday: any = {
  date: DATE, step: "living", identity: "Patient", livedAt: `${DATE}T09:00:00Z`,
};
const mockSave = jest.fn(async (s: any) => { mockToday = s; });
jest.mock("../context/TodayContext", () => ({
  useToday: () => ({ today: mockToday, days: [mockToday], loading: false, localLoaded: true, save: mockSave }),
}));

import ReflectScreen from "../app/reflect";
import { reflectPromptsFor, REFLECT_COPY } from "../lib/reflection";
import {
  reflectQuestionFor, DEFAULT_REFLECT_QUESTION,
} from "../constants/identityReflections";

const flat = (c: any): string =>
  Array.isArray(c) ? c.map(flat).join("") : c == null || typeof c === "object" ? "" : String(c);
const texts = (t: renderer.ReactTestRenderer) =>
  t.root.findAll((n: ReactTestInstance) => (n.type as unknown as string) === "Text", { deep: true })
    .map((n) => flat(n.props.children)).join(" | ");
const byLabel = (t: renderer.ReactTestRenderer, label: string) =>
  t.root.findAll((n: ReactTestInstance) => n.props?.accessibilityLabel === label, { deep: true });
const press = (t: renderer.ReactTestRenderer, label: string) => {
  const n = byLabel(t, label)[0];
  expect(n).toBeTruthy();
  act(() => { n.props.onPress(); });
};
function render() {
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<ReflectScreen />); });
  return tree;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockToday = { date: DATE, step: "living", identity: "Patient", livedAt: `${DATE}T09:00:00Z` };
});

describe("Reflect on today", () => {
  it("shows the title, the identity, and all three prompts", () => {
    const t = texts(render());
    expect(t).toContain("Reflect on today");
    expect(t).toContain("Today I practiced: Patient");
    for (const p of reflectPromptsFor("Patient")) {
      expect({ q: p.question, shown: t.includes(p.question) })
        .toEqual({ q: p.question, shown: true });
    }
    expect(t).toContain(REFLECT_COPY.cta);
  });

  it("asks the question written for the day's identity", () => {
    // REFLECT is the Foundation's sixth step, so it asks about the word the day
    // was built on rather than the same sentence for everybody.
    const t = texts(render());
    expect(t).toContain(reflectQuestionFor("Patient"));
    expect(t).toContain("patience");
    // The generic wording is the fallback, not what a known identity gets.
    expect(t).not.toContain(DEFAULT_REFLECT_QUESTION);
    expect(reflectQuestionFor("Patient")).not.toBe(DEFAULT_REFLECT_QUESTION);
  });

  it("falls back to the general question when there is no identity", () => {
    mockToday = { date: DATE, step: "living", livedAt: `${DATE}T09:00:00Z` };
    expect(texts(render())).toContain(DEFAULT_REFLECT_QUESTION);
  });

  it("gives every prompt a text field", () => {
    const tree = render();
    const inputs = tree.root.findAll(
      (n: ReactTestInstance) => (n.type as unknown as string) === "TextInput", { deep: true });
    expect(inputs.length).toBeGreaterThanOrEqual(3);
  });

  it("will not submit until the first question is answered", async () => {
    const tree = render();
    const cta = byLabel(tree, REFLECT_COPY.cta)[0];
    expect(cta.props.accessibilityState).toMatchObject({ disabled: true });
    await act(async () => { await cta.props.onPress?.(); });
    expect(mockSave).not.toHaveBeenCalled();
  });

  it("saves the reflection and confirms it", async () => {
    const tree = render();
    press(tree, "I lived it");
    await act(async () => { await byLabel(tree, REFLECT_COPY.cta)[0].props.onPress(); });

    expect(mockSave).toHaveBeenCalledTimes(1);
    const written = mockSave.mock.calls[0][0] as any;
    expect(written.reflection).toMatchObject({
      didLiveItAnswer: "yes", reflectionCompleted: true,
    });
    expect(texts(tree)).toContain(REFLECT_COPY.done);
  });

  it("writes nothing the streak reads", async () => {
    const tree = render();
    press(tree, "I lived it");
    await act(async () => { await byLabel(tree, REFLECT_COPY.cta)[0].props.onPress(); });
    const written = mockSave.mock.calls[0][0] as any;
    expect(written.livedAt).toBe(`${DATE}T09:00:00Z`);
    expect(written.step).toBe("living");
  });

  it("offers to reopen today's reflection for editing", async () => {
    const tree = render();
    press(tree, "I lived it");
    await act(async () => { await byLabel(tree, REFLECT_COPY.cta)[0].props.onPress(); });
    expect(texts(tree)).toContain(REFLECT_COPY.reopen);
    press(tree, REFLECT_COPY.reopen);
    // Back on the form, with the answer still selected.
    expect(texts(tree)).toContain(reflectPromptsFor("Patient")[0].question);
  });

  it("resumes a saved reflection rather than starting blank", () => {
    mockToday = {
      ...mockToday,
      reflection: {
        didLiveItAnswer: "mostly", memorableMoment: "the long walk",
        reflectionCompleted: true, completedAt: "x",
      },
    };
    const tree = render();
    const values = tree.root.findAll(
      (n: ReactTestInstance) => (n.type as unknown as string) === "TextInput", { deep: true })
      .map((n) => n.props.value);
    expect(values).toContain("the long walk");
  });

  it("explains itself when the morning flow is not finished", () => {
    mockToday = { date: DATE, step: "become", identity: "Patient" };
    expect(texts(render())).toContain("Reflection opens once you've completed today's Foundation.");
  });

  it("cannot be double-submitted", async () => {
    const tree = render();
    press(tree, "I lived it");
    const go = byLabel(tree, REFLECT_COPY.cta)[0].props.onPress;
    await act(async () => { await Promise.all([go(), go(), go()]); });
    expect(mockSave).toHaveBeenCalledTimes(1);
  });
});
