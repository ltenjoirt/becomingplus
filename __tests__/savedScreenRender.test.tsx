/**
 * The Saved page, rendered.
 *
 * The store tests prove the map behaves. These prove a person can actually get
 * to their saved words: that they appear, that the tabs narrow them, that
 * removal empties the page, and that what was saved before this feature shipped
 * is still there afterwards.
 */
import React from "react";
import renderer, { act, type ReactTestInstance } from "react-test-renderer";
import AsyncStorage from "@react-native-async-storage/async-storage";

jest.useFakeTimers();
jest.mock("@expo/vector-icons", () => ({ Ionicons: "Ionicons" }));

const mockBack = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ back: mockBack, push: jest.fn() }) }));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
}));
jest.mock("../lib/haptics", () => ({ haptic: jest.fn() }));

const COLORS = {
  background: "#0B0B0C", foreground: "#FFFFFF", mutedForeground: "#9A9AA0",
  card: "#151517", border: "#2A2A2E", primary: "#55AEE3", primaryText: "#55AEE3",
  onPrimary: "#00131F",
};
jest.mock("../context/ThemeContext", () => ({ useTheme: () => ({ colors: COLORS, darkMode: true }) }));

/** The share path, stubbed at the boundary — lib/shareImage has its own tests. */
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

import SavedScreen, { SAVED_EMPTY_TITLE, SAVED_EMPTY_BODY, savedOn } from "../app/saved";
import { CARRY_SAVED_KEY, __resetSavedCarry, type SavedCarryMap } from "../lib/carrySaved";

const flat = (c: any): string =>
  Array.isArray(c) ? c.map(flat).join("") : c == null || typeof c === "object" ? "" : String(c);
const texts = (t: renderer.ReactTestRenderer) =>
  t.root.findAll((n: ReactTestInstance) => (n.type as unknown as string) === "Text", { deep: true })
    .map((n) => flat(n.props.children));
const byLabel = (t: renderer.ReactTestRenderer, label: string) =>
  t.root.findAll((n: ReactTestInstance) => n.props?.accessibilityLabel === label && !!n.props?.onPress,
    { deep: true })[0];

const entry = (o: Partial<SavedCarryMap[string]> & { id: string }) => ({
  kind: "tip" as const, label: "TIP", text: "…", identity: "Patient",
  savedAt: "2026-08-20T09:00:00.000Z", ...o,
});

const SEED: SavedCarryMap = {
  a: entry({ id: "a", kind: "speak_life", label: "SPEAK LIFE",
             text: "I am becoming more patient with the people I love.",
             identity: "Patient", savedAt: "2026-08-22T09:00:00.000Z" }),
  b: entry({ id: "b", kind: "quote", label: "WORDS TO CARRY",
             text: "By perseverance the snail reached the ark.",
             attribution: "Charles Spurgeon",
             identity: "", savedAt: "2026-08-21T09:00:00.000Z" }),
  // Saved from the old Carry rotation, before it was replaced. Still on the
  // device, so it must still read back.
  c: entry({ id: "c", kind: "thought", label: "THOUGHT",
             text: "Patience is not passivity; it is chosen restraint.",
             identity: "Patient", savedAt: "2026-08-20T09:00:00.000Z" }),
};

/** Mount and let the store finish reading storage. */
async function render() {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => { tree = renderer.create(<SavedScreen />); });
  await act(async () => { await Promise.resolve(); });
  return tree;
}

beforeEach(async () => {
  jest.clearAllMocks();
  __resetSavedCarry();
  await AsyncStorage.clear();
  mockShareCardImage.mockResolvedValue(true);
});

describe("getting to what you kept", () => {
  it("is titled Saved", async () => {
    await AsyncStorage.setItem(CARRY_SAVED_KEY, JSON.stringify(SEED));
    const t = await render();
    expect(texts(t)).toContain("Saved");
  });

  it("shows every saved item, newest first, with its label and where it came from", async () => {
    await AsyncStorage.setItem(CARRY_SAVED_KEY, JSON.stringify(SEED));
    const t = await render();
    const all = texts(t).join(" | ");

    expect(all).toContain("I am becoming more patient with the people I love.");
    expect(all).toContain("By perseverance the snail reached the ark.");
    expect(all).toContain("Patience is not passivity; it is chosen restraint.");
    expect(all).toContain("SPEAK LIFE");
    expect(all).toContain("WORDS TO CARRY");
    // An affirmation is filed under the identity it was carried for; a quote
    // under the person who said it.
    expect(all).toContain("Patient · 22 August 2026");
    expect(all).toContain("Charles Spurgeon · 21 August 2026");

    // Newest kept first.
    const order = texts(t).filter(s =>
      s.startsWith("I am") || s.startsWith("By perseverance") || s.startsWith("Patience"));
    expect(order[0]).toContain("I am becoming");
    expect(order[2]).toContain("Patience is not");
  });

  it("dates each one by the day it was kept", () => {
    expect(savedOn("2026-08-22T23:30:00.000Z")).toBe("22 August 2026");
    expect(savedOn("2026-01-01T00:00:00.000Z")).toBe("1 January 2026");
  });
});

describe("the filter tabs", () => {
  it("narrow to one kind, and All brings them back", async () => {
    await AsyncStorage.setItem(CARRY_SAVED_KEY, JSON.stringify(SEED));
    const t = await render();

    await act(async () => { byLabel(t, "Quotes").props.onPress(); });
    let shown = texts(t).join(" | ");
    expect(shown).toContain("By perseverance the snail reached the ark.");
    expect(shown).not.toContain("I am becoming more patient");
    expect(shown).not.toContain("Patience is not passivity");

    await act(async () => { byLabel(t, "Speak Life").props.onPress(); });
    shown = texts(t).join(" | ");
    expect(shown).toContain("I am becoming more patient");
    expect(shown).not.toContain("By perseverance");

    await act(async () => { byLabel(t, "All").props.onPress(); });
    shown = texts(t).join(" | ");
    expect(shown).toContain("I am becoming more patient");
    expect(shown).toContain("By perseverance");
    // Including the kinds the app no longer produces: they are still saved,
    // so they are still listed under All.
    expect(shown).toContain("Patience is not passivity");
  });

  it("marks the selected tab, one at a time", async () => {
    await AsyncStorage.setItem(CARRY_SAVED_KEY, JSON.stringify(SEED));
    const t = await render();
    const selected = () =>
      ["All", "Speak Life", "Quotes"]
        .filter(l => byLabel(t, l).props.accessibilityState?.selected);
    expect(selected()).toEqual(["All"]);
    await act(async () => { byLabel(t, "Quotes").props.onPress(); });
    expect(selected()).toEqual(["Quotes"]);
  });

  it("stay on screen when there is nothing saved", async () => {
    // An empty Saved page should still look like the Saved page.
    const t = await render();
    for (const l of ["All", "Speak Life", "Quotes"]) expect(byLabel(t, l)).toBeTruthy();
  });
});

describe("when nothing is saved", () => {
  it("says so, and says where saving happens", async () => {
    const t = await render();
    const all = texts(t).join(" | ");
    expect(all).toContain(SAVED_EMPTY_TITLE);
    expect(all).toContain(SAVED_EMPTY_BODY);
    // It names both of the things that can be saved, which is the only useful
    // thing an empty page can say.
    expect(SAVED_EMPTY_BODY).toBe(
      "Save a Speak Life reminder or quote to come back to it later.");
  });

  it("says the same thing when a filter has no matches", async () => {
    await AsyncStorage.setItem(CARRY_SAVED_KEY, JSON.stringify({ b: SEED.b }));
    const t = await render();
    await act(async () => { byLabel(t, "Speak Life").props.onPress(); });
    expect(texts(t).join(" | ")).toContain(SAVED_EMPTY_TITLE);
  });
});

describe("removing something", () => {
  it("takes it off the page and out of storage", async () => {
    await AsyncStorage.setItem(CARRY_SAVED_KEY, JSON.stringify(SEED));
    const t = await render();

    const remove = t.root.findAll(
      (n: ReactTestInstance) => n.props?.accessibilityLabel === "Remove from Saved" && !!n.props?.onPress,
      { deep: true });
    expect(remove).toHaveLength(3);

    await act(async () => { remove[0].props.onPress(); });
    await act(async () => { await Promise.resolve(); });

    expect(texts(t).join(" | ")).not.toContain("I am becoming more patient");
    const written = JSON.parse((await AsyncStorage.getItem(CARRY_SAVED_KEY))!);
    expect(Object.keys(written).sort()).toEqual(["b", "c"]);
  });

  it("shows the empty state once the last one is gone", async () => {
    await AsyncStorage.setItem(CARRY_SAVED_KEY, JSON.stringify({ b: SEED.b }));
    const t = await render();
    await act(async () => { byLabel(t, "Remove from Saved").props.onPress(); });
    await act(async () => { await Promise.resolve(); });
    expect(texts(t).join(" | ")).toContain(SAVED_EMPTY_TITLE);
  });
});

describe("across a relaunch", () => {
  it("shows what was saved before, read back from storage", async () => {
    await AsyncStorage.setItem(CARRY_SAVED_KEY, JSON.stringify(SEED));
    const first = await render();
    expect(texts(first).join(" | ")).toContain("By perseverance the snail reached the ark.");

    // A cold start: nothing in memory, everything on disk.
    act(() => { first.unmount(); });
    __resetSavedCarry();

    const second = await render();
    expect(texts(second).join(" | ")).toContain("By perseverance the snail reached the ark.");
    expect(texts(second).join(" | ")).toContain("I am becoming more patient");
  });

  it("still shows entries saved before PRACTICE was renamed to TIP", async () => {
    // Data written by an older build of the app, untouched on the device.
    await AsyncStorage.setItem(CARRY_SAVED_KEY, JSON.stringify({
      carry_practice_old: {
        id: "carry_practice_old", kind: "practice", label: "PRACTICE",
        text: "Name one thing you are grateful for before you speak.",
        identity: "Grateful", savedAt: "2026-03-04T09:00:00.000Z",
      },
    }));
    const t = await render();
    const all = texts(t).join(" | ");
    expect(all).toContain("Name one thing you are grateful for before you speak.");
    expect(all).toContain("TIP");
    expect(all).toContain("Grateful · 4 March 2026");

    // And it filters as a tip, since that is what it now is.
    // It still filters as nothing in particular — there is no Tips tab any
    // more — but All lists it, which is what preserving saved data means.
    await act(async () => { byLabel(t, "All").props.onPress(); });
    expect(texts(t).join(" | ")).toContain("Name one thing you are grateful");
  });
});

describe("sharing from Saved", () => {
  it("sends a quote as its own PNG, speaker included", async () => {
    await AsyncStorage.setItem(CARRY_SAVED_KEY, JSON.stringify(SEED));
    const t = await render();

    await act(async () => { byLabel(t, "Share this quote").props.onPress(); });
    await act(async () => { jest.runOnlyPendingTimers(); await Promise.resolve(); });

    expect(mockShareCardImage).toHaveBeenCalledTimes(1);
    const { spec, fallbackText } = mockShareCardImage.mock.calls[0][0];
    expect(spec.heading).toBe("WORDS TO CARRY");
    expect(spec.caption).toBe("Words to carry from Becoming+");
    expect(spec.filename).toBe("becoming-plus-words-to-carry.png");
    expect(spec.body).toContain("By perseverance the snail reached the ark.");
    expect(spec.attribution).toBe("\u2014 Charles Spurgeon");
    // Even the text fallback carries the attribution: a quote without its
    // speaker is the one thing this must never send.
    expect(fallbackText).toContain("Charles Spurgeon");
  });

  it("labels a saved affirmation as SPEAK LIFE, not as a quote", async () => {
    await AsyncStorage.setItem(CARRY_SAVED_KEY, JSON.stringify(SEED));
    const t = await render();

    await act(async () => { byLabel(t, "Share this affirmation").props.onPress(); });
    await act(async () => { jest.runOnlyPendingTimers(); await Promise.resolve(); });

    const { spec } = mockShareCardImage.mock.calls[0][0];
    expect(spec.heading).toBe("SPEAK LIFE");
    expect(spec.filename).toBe("becoming-plus-speak-life.png");
    expect(spec.caption).toBe("A Speak Life reminder from Becoming+");
  });

  it("still shares an entry saved under a retired kind", async () => {
    await AsyncStorage.setItem(CARRY_SAVED_KEY, JSON.stringify(SEED));
    const t = await render();
    await act(async () => { byLabel(t, "Share this thought").props.onPress(); });
    await act(async () => { jest.runOnlyPendingTimers(); await Promise.resolve(); });
    expect(mockShareCardImage.mock.calls[0][0].spec.heading).toBe("THOUGHT");
  });
});
