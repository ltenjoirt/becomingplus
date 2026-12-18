/**
 * SPEAK LIFE in the real Foundation screen.
 *
 * The slide has its own component test and the wiring has its own source test.
 * This is the one that mounts app/today.tsx itself — the screen a person
 * actually opens — and checks that the affirmation shown is the day identity's,
 * that Save writes it, that Share sends the SPEAK LIFE PNG, and that a day left
 * on that slide comes back to it.
 */
import React from "react";
import renderer, { act, type ReactTestInstance } from "react-test-renderer";
import AsyncStorage from "@react-native-async-storage/async-storage";

jest.useFakeTimers();
jest.mock("@expo/vector-icons", () => ({ Ionicons: "Ionicons" }));
jest.mock("../lib/haptics", () => ({ haptic: jest.fn() }));
jest.mock("expo-linear-gradient", () => ({ LinearGradient: "LinearGradient" }));
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({}),
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
}));

const COLORS = {
  background: "#0B0B0C", foreground: "#FFFFFF", mutedForeground: "#9A9AA0",
  card: "#151517", border: "#2A2A2E", primary: "#55AEE3", primaryText: "#55AEE3",
  onPrimary: "#00131F", purple: "#7C6CF0",
};
jest.mock("../context/ThemeContext", () => ({ useTheme: () => ({ colors: COLORS, darkMode: true, mode: "dark" }) }));
jest.mock("../context/UserContext", () => ({
  useUser: () => ({ user: { reflectionTime: "20:30", faithPreference: "christian", growthAreas: [] } }),
  userDisplayName: () => "Drew",
}));
jest.mock("../context/RecalibrateContext", () => ({ useRecalibrate: () => ({ history: [] }) }));
jest.mock("../context/StreakContext", () => ({ useStreak: () => ({ recordActivity: jest.fn() }) }));
jest.mock("../lib/dailyCycle", () => ({
  useLocalDateKey: () => "2026-08-29", localDateKey: () => "2026-08-29",
  useDevClock: () => 0, msUntilNextMidnight: () => 10_000,
}));

const mockShareCardImage = jest.fn();
jest.mock("../lib/shareImage", () => ({
  shareCardImage: (...a: unknown[]) => mockShareCardImage(...a),
}));
jest.mock("../components/ShareCardImage", () => {
  const React_ = require("react");
  return {
    ShareCardImage: React_.forwardRef((_p: unknown, ref: never) => {
      React_.useImperativeHandle(ref, () => ({ toPng: async () => "BASE64" }));
      return null;
    }),
  };
});

/** Saving writes the record, so the screen sees its own progress marker. */
const mockSave = jest.fn((...a: any[]) => { mockToday = a[0]; });
let mockToday: any;
let mockLoading = false;
jest.mock("../context/TodayContext", () => ({
  useToday: () => ({
    today: mockToday, days: [mockToday], loading: mockLoading, localLoaded: !mockLoading,
    save: (...a: any[]) => mockSave(...a),
    recentActionIds: [], rememberAction: jest.fn(),
  }),
}));

import TodayScreen from "../app/today";
import { carryFeedFor } from "../lib/carryFeed";
import { CARRY_SAVED_KEY, __resetSavedCarry } from "../lib/carrySaved";

const IDENTITY = "Patient";
const speakLifeText = () =>
  carryFeedFor({ identity: IDENTITY, dateKey: "2026-08-29" })
    .find(c => c.kind === "speak_life")!.text;

const morning = (over: Record<string, unknown> = {}) => ({
  date: "2026-08-29", step: "receive", identity: IDENTITY,
  startedAt: "2026-08-29T07:00:00Z", flowVersion: 2, ...over,
});

const flat = (c: any): string =>
  Array.isArray(c) ? c.map(flat).join("") : c == null || typeof c === "object" ? "" : String(c);
const texts = (t: renderer.ReactTestRenderer) =>
  t.root.findAll((n: ReactTestInstance) => (n.type as unknown as string) === "Text", { deep: true })
    .map((n) => flat(n.props.children));
const press = (t: renderer.ReactTestRenderer, label: string) =>
  t.root.findAll((n: ReactTestInstance) =>
    n.props?.accessibilityLabel === label && typeof n.props?.onPress === "function"
    && n.props?.accessibilityRole === "button", { deep: true })[0];

async function mount() {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => { tree = renderer.create(<TodayScreen />); });
  await act(async () => { await Promise.resolve(); });
  return tree;
}

/** Settle the Foundation's pager on a slide, the way a swipe does. */
async function pageTo(t: renderer.ReactTestRenderer, page: number) {
  const H = 700;
  const pager = t.root.findAll(
    (n: ReactTestInstance) => !!n.props?.pagingEnabled && !!n.props?.onMomentumScrollEnd,
    { deep: true }).slice(-1)[0];
  await act(async () => { pager.props.onLayout({ nativeEvent: { layout: { height: H } } }); });
  await act(async () => {
    pager.props.onMomentumScrollEnd({ nativeEvent: { contentOffset: { y: page * H } } });
  });
}

const stored = async () => JSON.parse((await AsyncStorage.getItem(CARRY_SAVED_KEY)) ?? "{}");

beforeEach(async () => {
  jest.clearAllMocks();
  __resetSavedCarry();
  await AsyncStorage.clear();
  mockLoading = false;
  mockToday = morning();
  mockShareCardImage.mockResolvedValue(true);
});

describe("the Foundation a person actually opens", () => {
  it("shows SPEAK LIFE, with the affirmation for the day's identity", async () => {
    const t = await mount();
    const all = texts(t).join(" | ");
    expect(all).toContain("SPEAK LIFE");
    expect(all).toContain(speakLifeText());
  });

  it("shows it between the Devotional and CARRY", async () => {
    const t = await mount();
    const shown = texts(t);
    const at = (s: string) => shown.findIndex(x => x === s);
    expect(at("SCRIPTURE")).toBeGreaterThanOrEqual(0);
    expect(at("DEVOTIONAL")).toBeLessThan(at("SPEAK LIFE"));
    expect(at("SPEAK LIFE")).toBeLessThan(at("CARRY"));
    expect(at("CARRY")).toBeLessThan(at("ACTION"));
  });

  it("shows a different affirmation for a different identity", async () => {
    const patient = speakLifeText();
    mockToday = morning({ identity: "Kind" });
    const t = await mount();
    const all = texts(t).join(" | ");
    expect(all).not.toContain(patient);
    expect(all).toContain(
      carryFeedFor({ identity: "Kind", dateKey: "2026-08-29" })
        .find(c => c.kind === "speak_life")!.text);
  });
});

describe("saving the affirmation", () => {
  it("writes it with the identity it was carried for", async () => {
    const t = await mount();
    await act(async () => { press(t, "Save this affirmation").props.onPress(); });
    await act(async () => { await Promise.resolve(); });

    const entries = Object.values(await stored()) as any[];
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      kind: "speak_life", label: "SPEAK LIFE", text: speakLifeText(), identity: IDENTITY,
    });
  });

  it("fills the bookmark, and a second tap removes it", async () => {
    const t = await mount();
    await act(async () => { press(t, "Save this affirmation").props.onPress(); });
    await act(async () => { await Promise.resolve(); });
    expect(press(t, "Saved. Tap to remove.")).toBeTruthy();

    await act(async () => { press(t, "Saved. Tap to remove.").props.onPress(); });
    await act(async () => { await Promise.resolve(); });
    expect(Object.keys(await stored())).toHaveLength(0);
  });

  it("saves nothing to the day record", async () => {
    // A bookmark is not progress. Saving must not advance or complete anything.
    const t = await mount();
    await act(async () => { press(t, "Save this affirmation").props.onPress(); });
    await act(async () => { await Promise.resolve(); });
    for (const call of mockSave.mock.calls) {
      expect(call[0].livedAt).toBeUndefined();
      expect(call[0].step).toBe("receive");
    }
  });
});

describe("sharing the affirmation", () => {
  it("sends the SPEAK LIFE PNG, not the words alone", async () => {
    const t = await mount();
    await act(async () => { press(t, "Share this affirmation").props.onPress(); });
    await act(async () => { jest.runOnlyPendingTimers(); await Promise.resolve(); });

    expect(mockShareCardImage).toHaveBeenCalledTimes(1);
    const { spec, toPng, fallbackText } = mockShareCardImage.mock.calls[0][0];
    expect(spec.heading).toBe("SPEAK LIFE");
    expect(spec.filename).toBe("becoming-plus-speak-life.png");
    expect(spec.caption).toBe("A Speak Life reminder from Becoming+");
    expect(spec.body).toBe(speakLifeText());
    expect(await toPng()).toBe("BASE64");
    // Text exists only as the fallback beneath the image.
    expect(fallbackText).toContain(speakLifeText());
  });

  it("cannot open two share sheets from a double tap", async () => {
    const t = await mount();
    const btn = press(t, "Share this affirmation");
    await act(async () => { btn.props.onPress(); btn.props.onPress(); });
    await act(async () => { jest.runOnlyPendingTimers(); await Promise.resolve(); });
    expect(mockShareCardImage).toHaveBeenCalledTimes(1);
  });
});

describe("closing the app part-way through", () => {
  it("records the slide as the reader moves", async () => {
    const t = await mount();
    await pageTo(t, 2);                        // SPEAK LIFE
    const written = mockSave.mock.calls.map(c => c[0].foundationSlide);
    expect(written).toContain("speak_life");
  });

  it("does not write again for a slide already reached", async () => {
    const t = await mount();
    await pageTo(t, 2);
    expect(mockToday.foundationSlide).toBe("speak_life");
    const after = mockSave.mock.calls.length;

    // Swiping back to re-read the verse is not losing progress, and not a
    // write: the marker is a high-water mark, so it stays where it was.
    await pageTo(t, 0);
    expect(mockSave.mock.calls.length).toBe(after);
    expect(mockToday.foundationSlide).toBe("speak_life");
  });

  it("reopens on SPEAK LIFE when that is where the day was left", async () => {
    mockToday = morning({ foundationSlide: "speak_life" });
    const t = await mount();
    // The counter is what tells the user where they are; slide three of five.
    expect(texts(t).join(" | ")).toContain("3 / 5");
  });

  it("opens at the beginning for a day begun before Speak Life existed", async () => {
    // No marker at all — every record written before the Foundation tracked
    // this. It must open normally rather than nowhere.
    mockToday = morning();
    const t = await mount();
    const all = texts(t).join(" | ");
    expect(all).toContain("SPEAK LIFE");        // the slide is there to reach
    expect(all).not.toContain("3 / 5");         // but it opened on the first
  });

  it("does not reset a day that was already finished", async () => {
    // A completed day opens on its summary, not back at slide one.
    mockToday = morning({ step: "living", livedAt: "2026-08-29T09:00:00Z" });
    const t = await mount();
    expect(mockSave).not.toHaveBeenCalled();
    expect(texts(t).join(" | ")).not.toContain("1 / 5");
  });
});
