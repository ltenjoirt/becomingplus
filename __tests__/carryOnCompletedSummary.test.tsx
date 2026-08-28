/**
 * "Carry it with you" must appear on the COMPLETED SUMMARY for today, driven by
 * the saved record — not only in the moment after a reflection is submitted.
 *
 * Records completed before `reminderChoice` existed have it undefined, which
 * must read as unanswered rather than declined.
 */
import React from "react";
import renderer, { act, type ReactTestInstance } from "react-test-renderer";

const TODAY = "2026-08-28";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({}),
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
}));
jest.mock("@expo/vector-icons", () => ({ Ionicons: "Ionicons" }));
// Renders in the reflect_review branch and expects a real colours array.
jest.mock("expo-linear-gradient", () => ({ LinearGradient: "LinearGradient" }));
jest.mock("../lib/haptics", () => ({ haptic: jest.fn() }));
jest.mock("../lib/dailyCycle", () => ({
  useLocalDateKey: () => "2026-08-28",
  localDateKey: () => "2026-08-28",
  useDevClock: () => 0,
  msUntilNextMidnight: () => 10_000,
}));

// today.tsx reaches Firebase transitively through these providers. The screen
// under test needs none of their behaviour — only that they resolve.
jest.mock("../context/UserContext", () => ({
  useUser: () => ({ user: { faithPreference: "christian", growthAreas: [] } }),
  userDisplayName: () => "Drew",
}));
jest.mock("../context/RecalibrateContext", () => ({
  useRecalibrate: () => ({ history: [], record: jest.fn() }),
}));
jest.mock("../context/StreakContext", () => ({
  useStreak: () => ({ current: 2, longest: 5, record: jest.fn() }),
}));
jest.mock("../lib/foundationScripture", () => ({
  useFoundationToday: () => ({
    passage: { id: "ver_04", reference: "James 1:19", text: "Let every man be swift to hear." },
    ready: true, carry: null, action: null,
  }),
}));
jest.mock("../lib/proverbOfTheDay", () => ({
  scriptureForDisplay: () => ({
    reference: "James 1:19", text: "Let every man be swift to hear.",
    translationId: "web", abbreviation: "WEB", attribution: "Public domain", isPreferred: true,
  }),
}));
jest.mock("../lib/identityReminderService", () => ({
  scheduleIdentityReminders: jest.fn(async () => ({ ok: true, state: {} })),
  identityPermissionState: jest.fn(async () => "undetermined"),
}));

/** A day finished before reminderChoice existed. */
let mockState: any = {
  date: TODAY, step: "complete", identity: "Present",
  scriptureId: "ver_04", scriptureRef: "James 1:19",
  actionId: "fth_walk_pray", livedAt: `${TODAY}T09:00:00Z`,
  reflection: { completedAt: `${TODAY}T21:00:00Z`, didLiveItAnswer: "yes" },
};
const mockSave = jest.fn(async (s: any) => { mockState = s; });
jest.mock("../context/TodayContext", () => ({
  useToday: () => ({
    today: mockState, days: [mockState], loading: false, localLoaded: true,
    save: mockSave, recentActionIds: [], rememberAction: jest.fn(),
  }),
}));

const COLORS = {
  background: "#fff", foreground: "#111", mutedForeground: "#666", card: "#fff",
  border: "#eee", primary: "#55AEE3", purple: "#7C6CF0",
};
jest.mock("../context/ThemeContext", () => ({ useTheme: () => ({ colors: COLORS, mode: "light" }) }));

import Today from "../app/today";

const flat = (c: any): string =>
  Array.isArray(c) ? c.map(flat).join("") : c == null || typeof c === "object" ? "" : String(c);

function screenText(tree: renderer.ReactTestRenderer): string {
  return tree.root
    .findAll((n: ReactTestInstance) => typeof n.type === "string" && (n.type as string) === "Text", { deep: true })
    .map((n) => flat(n.props.children)).join(" | ");
}

function render() {
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<Today />); });
  return tree;
}

const base = () => ({
  date: TODAY, step: "complete", identity: "Present",
  scriptureId: "ver_04", scriptureRef: "James 1:19",
  actionId: "fth_walk_pray", livedAt: `${TODAY}T09:00:00Z`,
  reflection: { completedAt: `${TODAY}T21:00:00Z`, didLiveItAnswer: "yes" },
});

describe("the completed summary offers the question", () => {
  it("1. a LEGACY record with no reminderChoice renders the prompt", () => {
    mockState = base();                       // reminderChoice absent entirely
    expect(screenText(render())).toContain("Carry it with you");
  });

  it("2. a newly completed record renders it", () => {
    mockState = { ...base(), reminderChoice: undefined };
    expect(screenText(render())).toContain("Carry it with you");
  });

  it("3. reminderChoice 'reminded' does not render it", () => {
    mockState = { ...base(), reminderChoice: "reminded" };
    const t = screenText(render());
    expect(t).not.toContain("Carry it with you");
    expect(t).toContain("Today is done");
  });

  it("4. reminderChoice 'declined' does not render it", () => {
    mockState = { ...base(), reminderChoice: "declined" };
    expect(screenText(render())).not.toContain("Carry it with you");
  });

  it("5. yesterday's completed record does not render it", () => {
    mockState = { ...base(), date: "2026-08-27" };
    expect(screenText(render())).not.toContain("Carry it with you");
  });

  it("the completed content still renders alongside it", () => {
    mockState = base();
    const t = screenText(render());
    expect(t).toContain("YOU'RE BECOMING");
    expect(t).toContain("TODAY'S DEVOTIONAL");
    expect(t).toContain("TODAY'S TIP");
    expect(t).toContain("TODAY'S ACTION");
    expect(t).toContain("TODAY'S VERSE");
    expect(t).toContain("Carry it with you");
  });
});

describe("answering preserves the completed day", () => {
  it("6. 'Not today' writes only the choice", async () => {
    mockState = base();
    const before = { ...mockState };
    const tree = render();
    const btn = tree.root.findAll(
      (n: ReactTestInstance) => n.props?.accessibilityLabel === "Not today"
        && typeof n.props?.onPress === "function", { deep: true })[0];
    await act(async () => { btn.props.onPress(); });
    const saved = mockSave.mock.calls[mockSave.mock.calls.length - 1][0];
    expect(saved).toEqual({ ...before, reminderChoice: "declined" });
  });

  it("7. reopening BEFORE answering shows it again", () => {
    mockState = base();
    expect(screenText(render())).toContain("Carry it with you");
    expect(screenText(render())).toContain("Carry it with you");   // and again
  });

  it("8. reopening AFTER answering does not", () => {
    mockState = { ...base(), reminderChoice: "declined" };
    expect(screenText(render())).not.toContain("Carry it with you");
  });
});

describe("reproducing the device symptom", () => {
  it("a day at 'living' now offers the question rather than ending blank", () => {
    // This was the device symptom: the Foundation was built but the evening
    // reflection had not been submitted, so step was "living" and the ternary
    // matched nothing. The page ended after the verse.
    mockState = { ...base(), step: "living" };
    const t = screenText(render());
    expect(t).toContain("TODAY'S VERSE");
    expect(t).toContain("Carry it with you");
  });

  it("and at reflect_review too", () => {
    mockState = { ...base(), step: "reflect_review" };
    expect(screenText(render())).toContain("Carry it with you");
  });

  it("the prompt appears at every step where the summary is shown", () => {
    // The guarantee is about the question, not about the page always having a
    // trailing line: at `living` after declining there is genuinely nothing
    // more to say, because the day is not over.
    for (const step of ["living", "reflect_review", "complete"]) {
      mockState = { ...base(), step };
      expect({ step, shown: screenText(render()).includes("Carry it with you") })
        .toEqual({ step, shown: true });
    }
  });

  it("and never appears once answered, at any of them", () => {
    for (const step of ["living", "reflect_review", "complete"]) {
      mockState = { ...base(), step, reminderChoice: "declined" };
      expect({ step, shown: screenText(render()).includes("Carry it with you") })
        .toEqual({ step, shown: false });
    }
  });

  it("at 'complete' the page always ends with one of the two", () => {
    mockState = base();
    expect(screenText(render())).toContain("Carry it with you");
    mockState = { ...base(), reminderChoice: "declined" };
    expect(screenText(render())).toContain("Today is done");
  });

  it("the reason names it", () => {
    const { reminderChoiceReason } = require("../lib/reminderChoice");
    expect(reminderChoiceReason({ ...base(), step: "living" }, "2026-08-28")).toBe("show");
    expect(reminderChoiceReason({ ...base(), step: "become" }, "2026-08-28")).toBe("foundation-not-built");
    expect(reminderChoiceReason(base(), "2026-08-28")).toBe("show");
  });
});
