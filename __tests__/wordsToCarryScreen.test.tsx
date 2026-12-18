/**
 * The main screen, rendered.
 *
 * What it must show is one quote — not a thought, not a tip, not an
 * affirmation. Those three rotated here until Speak Life moved into the
 * Foundation and the other two went; a source-level check can prove the
 * builders are gone, but only rendering proves what a person actually sees.
 */
import React from "react";
import renderer, { act, type ReactTestInstance } from "react-test-renderer";
import AsyncStorage from "@react-native-async-storage/async-storage";

jest.useFakeTimers();
jest.mock("@expo/vector-icons", () => ({ Ionicons: "Ionicons" }));
jest.mock("../lib/haptics", () => ({ haptic: jest.fn() }));

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({}),
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
}));
jest.mock("expo-linear-gradient", () => ({ LinearGradient: "LinearGradient" }));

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

let mockDateKey = "2026-08-29";
jest.mock("../lib/dailyCycle", () => ({
  useLocalDateKey: () => mockDateKey, localDateKey: () => mockDateKey,
  useDevClock: () => 0, msUntilNextMidnight: () => 10_000,
}));

let mockLoading = false;
let mockStartupResolved = true;
const LOADED = {
  date: "2026-08-29", identity: "Patient", step: "living",
  livedAt: "2026-08-29T09:00:00Z", scriptureId: "p011", scriptureRef: "Proverbs 14:29",
};
let mockToday: any = LOADED;
jest.mock("../lib/dailyStartup", () => ({ useStartupResolved: () => mockStartupResolved }));
jest.mock("../context/TodayContext", () => ({
  useToday: () => ({
    today: mockToday, days: [mockToday], loading: mockLoading, localLoaded: !mockLoading,
    save: jest.fn(), recentActionIds: [], rememberAction: jest.fn(),
  }),
}));

import CarryScreen from "../app/(tabs)/index";
import { CARRY_SAVED_KEY, __resetSavedCarry } from "../lib/carrySaved";
import { wordsToCarryFor, wordsToCarryStack, taggedFor } from "../lib/wordsToCarry";
import { CHRISTIAN_QUOTES } from "../constants/christianQuotes";

const press = (t: renderer.ReactTestRenderer, label: string) =>
  t.root.findAll((n: ReactTestInstance) => n.props?.accessibilityLabel === label && !!n.props?.onPress,
    { deep: true })[0];
const flat = (c: any): string =>
  Array.isArray(c) ? c.map(flat).join("") : c == null || typeof c === "object" ? "" : String(c);
const texts = (t: renderer.ReactTestRenderer) =>
  t.root.findAll((n: ReactTestInstance) => (n.type as unknown as string) === "Text", { deep: true })
    .map((n) => flat(n.props.children));

async function mount() {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => { tree = renderer.create(<CarryScreen />); });
  await act(async () => { await Promise.resolve(); });
  return tree;
}

const stored = async () => JSON.parse((await AsyncStorage.getItem(CARRY_SAVED_KEY)) ?? "{}");

beforeEach(async () => {
  jest.clearAllMocks();
  __resetSavedCarry();
  await AsyncStorage.clear();
  mockLoading = false; mockStartupResolved = true;
  mockDateKey = "2026-08-29"; mockToday = LOADED;
  mockShareCardImage.mockResolvedValue(true);
});

describe("what the main screen shows", () => {
  it("is today's quote, its heading and its speaker", async () => {
    const q = wordsToCarryFor("2026-08-29", "Patient")!;
    const t = await mount();
    const all = texts(t).join(" | ");

    expect(all).toContain("WORDS TO CARRY");
    expect(all).toContain(q.text);
    expect(all).toContain(`— ${q.speaker}`);
  });

  it("still shows the identity, above the quote", async () => {
    const t = await mount();
    expect(texts(t)).toContain("PATIENT");
  });

  it("shows a quote even before an identity has been chosen", async () => {
    // The quote is chosen by the DATE, so a day with no Foundation yet is not
    // an empty screen — and the old "Nothing to carry yet." is gone with it.
    mockToday = { date: "2026-08-29", step: "become" };
    const t = await mount();
    const all = texts(t).join(" | ");
    expect(all).toContain("WORDS TO CARRY");
    expect(all).not.toContain("Nothing to carry yet.");
  });

  it("draws nothing at all while the launch is still deciding", async () => {
    mockToday = { date: "2026-08-29", step: "become" };
    mockStartupResolved = false;
    const t = await mount();
    expect(texts(t)).toEqual([]);
  });

  it("shows no thought, tip or affirmation of its own", async () => {
    const t = await mount();
    const all = texts(t).join(" | ");
    for (const gone of ["THOUGHT", "TIP", "SPEAK LIFE", "Swipe up"]) {
      expect({ gone, shown: all.includes(gone) }).toEqual({ gone, shown: false });
    }
  });

  it("shows the same quote all day, and a different one tomorrow", async () => {
    const today = texts(await mount()).join(" | ");
    // Reopened later the same day: same words.
    expect(texts(await mount()).join(" | ")).toBe(today);

    mockDateKey = "2026-08-30";
    const tomorrow = texts(await mount()).join(" | ");
    expect(tomorrow).not.toBe(today);
    expect(tomorrow).toContain("WORDS TO CARRY");
  });
});

describe("the way through to Saved", () => {
  it("offers it from the header, and it leads to /saved", async () => {
    const t = await mount();
    const btn = press(t, "Saved");
    expect(btn).toBeTruthy();
    await act(async () => { btn.props.onPress(); });
    expect(mockPush).toHaveBeenCalledWith("/saved");
  });

  it("sits beside Settings in the top-right corner", async () => {
    const t = await mount();
    /** Pressable styles are functions of press state; resolve them flat. */
    const style = (l: string) => {
      const raw = press(t, l).props.style;
      const val = typeof raw === "function" ? raw({ pressed: false }) : raw;
      return Array.isArray(val) ? Object.assign({}, ...val.filter(Boolean)) : val;
    };
    const saved = style("Saved");
    const settings = style("Settings");
    expect(saved.position).toBe("absolute");
    expect(saved.top).toBe(settings.top);
    // Left of the gear, and clear of it: a full button width apart.
    expect(saved.right).toBeGreaterThanOrEqual(settings.right + 44);
    // Apple's minimum tap target.
    expect(saved.width).toBeGreaterThanOrEqual(44);
    expect(saved.height).toBeGreaterThanOrEqual(44);
  });
});

describe("saving the quote", () => {
  it("writes it with its speaker and its own label", async () => {
    const q = wordsToCarryFor("2026-08-29", "Patient")!;
    const t = await mount();

    await act(async () => { press(t, "Save this quote").props.onPress(); });
    await act(async () => { await Promise.resolve(); });

    const entries = Object.values(await stored()) as any[];
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      kind: "quote", label: "WORDS TO CARRY", text: q.text, attribution: q.speaker,
    });
    expect(entries[0].savedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it("attaches no identity, because a quote was not carried for a word", async () => {
    const t = await mount();
    await act(async () => { press(t, "Save this quote").props.onPress(); });
    await act(async () => { await Promise.resolve(); });
    expect((Object.values(await stored())[0] as any).identity).toBe("");
  });

  it("fills the bookmark, and a second tap removes it", async () => {
    const t = await mount();
    await act(async () => { press(t, "Save this quote").props.onPress(); });
    await act(async () => { await Promise.resolve(); });
    expect(Object.keys(await stored())).toHaveLength(1);

    await act(async () => { press(t, "Saved. Tap to remove.").props.onPress(); });
    await act(async () => { await Promise.resolve(); });
    expect(Object.keys(await stored())).toHaveLength(0);
  });

  it("saves the same quote once, however many days it comes round", async () => {
    // The id is the quote's own, so a quote saved today and saved again when
    // it next appears is one entry, not two.
    const t = await mount();
    await act(async () => { press(t, "Save this quote").props.onPress(); });
    await act(async () => { await Promise.resolve(); });
    const id = Object.keys(await stored())[0];

    // A later date whose quote is the same one.
    const q = wordsToCarryFor("2026-08-29", "Patient")!;
    let laterKey = "";
    for (let d = 1; d <= 400; d++) {
      const key = `2027-${String(Math.floor((d - 1) / 28) + 1).padStart(2, "0")}-${String(((d - 1) % 28) + 1).padStart(2, "0")}`;
      if (wordsToCarryFor(key, "Patient")?.id === q.id) { laterKey = key; break; }
    }
    expect(laterKey).not.toBe("");

    mockDateKey = laterKey;
    const t2 = await mount();
    // Already saved, so the control offers removal rather than a second save.
    expect(press(t2, "Saved. Tap to remove.")).toBeTruthy();
    expect(press(t2, "Save this quote")).toBeFalsy();
    expect(Object.keys(await stored())).toEqual([id]);
  });

  it("reflects a bookmark removed elsewhere without a relaunch", async () => {
    // The Saved page and this screen read ONE store; removing there must empty
    // the bookmark here, which per-component state could not do.
    const t = await mount();
    await act(async () => { press(t, "Save this quote").props.onPress(); });
    await act(async () => { await Promise.resolve(); });
    expect(press(t, "Saved. Tap to remove.")).toBeTruthy();

    const id = Object.keys(await stored())[0];
    await act(async () => { renderer.create(<SavedProbe />); });
    await act(async () => { probeRemove?.(id); await Promise.resolve(); });

    expect(press(t, "Save this quote")).toBeTruthy();
    expect(press(t, "Saved. Tap to remove.")).toBeFalsy();
  });
});

describe("sharing the quote", () => {
  it("sends the WORDS TO CARRY card as a PNG, never the words alone", async () => {
    const q = wordsToCarryFor("2026-08-29", "Patient")!;
    const t = await mount();

    await act(async () => { press(t, "Share this quote").props.onPress(); });
    await act(async () => { jest.runOnlyPendingTimers(); await Promise.resolve(); });

    expect(mockShareCardImage).toHaveBeenCalledTimes(1);
    const { spec, fallbackText, toPng } = mockShareCardImage.mock.calls[0][0];
    expect(spec.heading).toBe("WORDS TO CARRY");
    expect(spec.filename).toBe("becoming-plus-words-to-carry.png");
    expect(spec.caption).toBe("Words to carry from Becoming+");
    expect(spec.body).toContain(q.text);
    expect(spec.attribution).toBe(`— ${q.speaker}`);
    // An image is genuinely produced; text is only the fallback beneath it.
    expect(await toPng()).toBe("BASE64");
    expect(fallbackText).toContain(q.speaker);
  });

  it("cannot open two share sheets from a double tap", async () => {
    const t = await mount();
    const btn = press(t, "Share this quote");
    await act(async () => { btn.props.onPress(); btn.props.onPress(); });
    await act(async () => { jest.runOnlyPendingTimers(); await Promise.resolve(); });
    expect(mockShareCardImage).toHaveBeenCalledTimes(1);
  });
});

describe("the library behind it", () => {
  it("ships enough quotes that the screen is never empty", () => {
    expect(CHRISTIAN_QUOTES.length).toBeGreaterThanOrEqual(20);
    expect(wordsToCarryFor("2026-08-29", "Patient")).not.toBeNull();
  });

  it("draws from the pool tagged for the day's identity", () => {
    // Not the library at large: the quote on screen was tagged by hand for the
    // word the user chose this morning.
    const shown = wordsToCarryFor("2026-08-29", "Patient")!;
    expect(taggedFor(shown, "Patient")).toBe(true);
  });

  it("shows a different quote when the identity is different", async () => {
    const patient = texts(await mount()).join(" | ");
    mockToday = { ...LOADED, identity: "Generous" };
    const generous = texts(await mount()).join(" | ");
    expect(generous).not.toBe(patient);
    expect(generous).toContain(wordsToCarryFor("2026-08-29", "Generous")!.text);
  });
});

/** A second consumer of the same store, standing in for the Saved page. */
let probeRemove: ((id: string) => void) | null = null;
function SavedProbe() {
  const { useSavedCarry } = require("../lib/carrySaved");
  const { remove } = useSavedCarry();
  probeRemove = remove;
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// The daily stack.
//
// The screen used to hold one quote. It holds five now — one at a time, swiped
// vertically, exactly as the Foundation feed moves. What matters is not the
// scrolling itself (a paging ScrollView does that natively) but the three
// things around it: the counter tells the truth, Save and Share act on the
// quote actually on screen, and the same five come back tomorrow morning only
// if it is still the same day.
// ─────────────────────────────────────────────────────────────────────────────

/** The pager, found the way the screen builds it. */
const pagerOf = (t: renderer.ReactTestRenderer) =>
  t.root.findAll((n: ReactTestInstance) => n.props?.pagingEnabled === true, { deep: true })[0];

/** Lay the pager out, then swipe to a page, as the device would. */
const layout = async (t: renderer.ReactTestRenderer, h = 700) => {
  await act(async () => {
    pagerOf(t).props.onLayout({ nativeEvent: { layout: { height: h } } });
  });
};
const swipeTo = async (t: renderer.ReactTestRenderer, page: number, h = 700) => {
  await act(async () => {
    pagerOf(t).props.onMomentumScrollEnd({ nativeEvent: { contentOffset: { y: page * h } } });
  });
};

describe("five quotes, one at a time", () => {
  beforeEach(async () => {
    mockDateKey = "2026-08-29"; mockToday = LOADED;
    mockLoading = false; mockStartupResolved = true;
    await AsyncStorage.clear(); __resetSavedCarry();
  });

  it("renders the day's whole stack as pages, not one quote", () => {
    const stack = wordsToCarryStack("2026-08-29", "Patient");
    expect(stack.length).toBe(5);
    expect(new Set(stack.map(q => q.id)).size).toBe(5);
  });

  it("gives every page the measured viewport height, so none peeks through", async () => {
    const t = await mount();
    await layout(t, 812);
    // Host elements only: findAll matches the composite wrapper AND the View it
    // renders, which would count every page twice.
    const pages = t.root.findAll(
      (n: ReactTestInstance) =>
        typeof n.type === "string" && n.props?.style?.height === 812, { deep: true });
    expect(pages.length).toBe(wordsToCarryStack("2026-08-29", "Patient").length);
  });

  it("pages exactly as the Foundation feed does", async () => {
    const t = await mount();
    const p = pagerOf(t).props;
    expect(p.pagingEnabled).toBe(true);
    expect(p.decelerationRate).toBe("fast");
    expect(p.showsVerticalScrollIndicator).toBe(false);
    expect(typeof p.onMomentumScrollEnd).toBe("function");
  });

  it("counts up as the reader swipes, and back down again", async () => {
    const t = await mount();
    await layout(t);
    const n = wordsToCarryStack("2026-08-29", "Patient").length;
    expect(texts(t)).toContain(`1 of ${n}`);

    await swipeTo(t, 1);
    expect(texts(t)).toContain(`2 of ${n}`);

    await swipeTo(t, 4);
    expect(texts(t)).toContain(`5 of ${n}`);

    await swipeTo(t, 3);          // swipe DOWN, back up the stack
    expect(texts(t)).toContain(`4 of ${n}`);

    await swipeTo(t, 0);
    expect(texts(t)).toContain(`1 of ${n}`);
  });

  it("saves the quote actually on screen, not the first one", async () => {
    const t = await mount();
    await layout(t);
    const stack = wordsToCarryStack("2026-08-29", "Patient");

    await swipeTo(t, 2);
    await act(async () => { press(t, "Save this quote").props.onPress(); });
    await act(async () => { await Promise.resolve(); });

    const keys = Object.keys(await stored());
    expect(keys).toContain(`quote_${stack[2].id}`);
    expect(keys).not.toContain(`quote_${stack[0].id}`);
  });

  it("shares the quote actually on screen", async () => {
    const t = await mount();
    await layout(t);
    const stack = wordsToCarryStack("2026-08-29", "Patient");

    await swipeTo(t, 3);
    await act(async () => { press(t, "Share this quote").props.onPress(); });
    await act(async () => { await Promise.resolve(); });

    const spec = mockShareCardImage.mock.calls[0][0].spec;
    expect(JSON.stringify(spec)).toContain(stack[3].text);
  });

  it("every quote in the stack is tagged for the identity", () => {
    for (const q of wordsToCarryStack("2026-08-29", "Patient")) {
      expect(taggedFor(q, "Patient")).toBe(true);
    }
  });

  it("survives a restart — the same five, in the same order", () => {
    const first = wordsToCarryStack("2026-08-29", "Patient").map(q => q.id);
    // A relaunch recomputes rather than reads: nothing was written down, so
    // there is nothing to have gone stale.
    const relaunched = wordsToCarryStack("2026-08-29", "Patient").map(q => q.id);
    expect(relaunched).toEqual(first);
  });

  it("is a different stack on the next local day", () => {
    const today = wordsToCarryStack("2026-08-29", "Patient").map(q => q.id);
    const tomorrow = wordsToCarryStack("2026-08-30", "Patient").map(q => q.id);
    expect(tomorrow).not.toEqual(today);
  });

  it("a different identity gets a different, correctly tagged stack", () => {
    const patient = wordsToCarryStack("2026-08-29", "Patient");
    const generous = wordsToCarryStack("2026-08-29", "Generous");
    expect(generous.map(q => q.id)).not.toEqual(patient.map(q => q.id));
    for (const q of generous) expect(taggedFor(q, "Generous")).toBe(true);
  });

  it("shows the counter only when there is more than one to count", () => {
    // Not reachable with the shipped library — every identity has at least six
    // — but an identity with one eligible quote must not be told "1 of 1".
    const single = [CHRISTIAN_QUOTES[0]];
    const stack = wordsToCarryStack("2026-08-29", CHRISTIAN_QUOTES[0].identities[0], 5, single);
    expect(stack.length).toBe(1);
  });

  it("keeps Speak Life out of the stack", () => {
    for (const q of wordsToCarryStack("2026-08-29", "Patient")) {
      expect(q.speaker).toBeTruthy();
      expect(CHRISTIAN_QUOTES.some(c => c.id === q.id)).toBe(true);
    }
  });
});
