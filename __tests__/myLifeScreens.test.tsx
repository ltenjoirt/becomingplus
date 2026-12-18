/**
 * My Life — the two screens, rendered (Phase 1).
 *
 * The dashboard asks for areas before anything else, then shows only the chosen
 * ones in their groups, with Faith carrying its "never tracked" note instead of
 * anything measurable. The picker toggles areas, refuses to save nothing, and
 * saves what was chosen. Both send a release build without the flag home.
 */
import React from "react";
import renderer, { act, type ReactTestInstance } from "react-test-renderer";

jest.mock("@expo/vector-icons", () => ({ Ionicons: "Ionicons" }));
const mockBack = jest.fn();
const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ back: mockBack, push: mockPush }),
  Redirect: ({ href }: { href: string }) => {
    const { Text } = require("react-native");
    return <Text>{`REDIRECT ${href}`}</Text>;
  },
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
}));
jest.mock("../lib/haptics", () => ({ haptic: jest.fn() }));
const COLORS = {
  background: "#FCFBF9", foreground: "#111820", mutedForeground: "#6B7280",
  card: "#FFFFFF", border: "#E5E7EB", primary: "#55AEE3", primaryText: "#2673A8", onPrimary: "#111820",
};
jest.mock("../context/ThemeContext", () => ({ useTheme: () => ({ colors: COLORS, darkMode: false }) }));
jest.mock("../context/UserContext", () => ({ useUser: () => ({ accountId: "acct1" }) }));

let mockSettings = { version: 1, areas: [] as string[], updatedAt: 0 };
let mockLoading = false;
const mockSaveAreas = jest.fn(async (_a: string[]) => true);
jest.mock("../lib/myLife/store", () => ({
  useMyLife: () => ({ settings: mockSettings, loading: mockLoading, saveAreas: (a: string[]) => mockSaveAreas(a) }),
}));
let mockEnabled = true;
jest.mock("../constants/myLifeFlag", () => ({ myLifeEnabled: () => mockEnabled, MY_LIFE_RELEASED: false }));

import MyLifeScreen from "../app/my-life";
import MyLifeAreasScreen from "../app/my-life-areas";
import { MY_LIFE_COPY } from "../constants/myLifeContent";

const flat = (c: any): string =>
  Array.isArray(c) ? c.map(flat).join("") : c == null || typeof c === "object" ? "" : String(c);
const texts = (t: renderer.ReactTestRenderer) =>
  t.root.findAll((n: ReactTestInstance) => (n.type as unknown as string) === "Text", { deep: true })
    .map(n => flat(n.props.children));
const byLabel = (t: renderer.ReactTestRenderer, label: string) =>
  t.root.findAll((n: ReactTestInstance) => n.props?.accessibilityLabel === label && !!n.props?.onPress, { deep: true })[0];
const render = (el: React.ReactElement) => {
  let t!: renderer.ReactTestRenderer;
  act(() => { t = renderer.create(el); });
  return t;
};

beforeEach(() => {
  mockSettings = { version: 1, areas: [], updatedAt: 0 };
  mockLoading = false; mockEnabled = true;
  mockBack.mockReset(); mockPush.mockReset(); mockSaveAreas.mockClear();
});

describe("the dashboard", () => {
  it("asks for areas first, and opens the picker", () => {
    const t = render(<MyLifeScreen />);
    expect(texts(t)).toEqual(expect.arrayContaining([MY_LIFE_COPY.emptyTitle, MY_LIFE_COPY.emptyCta]));
    act(() => { byLabel(t, MY_LIFE_COPY.emptyCta).props.onPress(); });
    expect(mockPush).toHaveBeenCalledWith("/my-life-areas");
  });

  it("shows only the chosen areas under their group headings", () => {
    mockSettings = { version: 1, areas: ["faith", "finances"], updatedAt: 1 };
    const all = texts(render(<MyLifeScreen />));
    expect(all).toEqual(expect.arrayContaining(["FAITH & PURPOSE", "WORK & MONEY", "Faith", "Finances"]));
    expect(all).not.toContain("PEOPLE");
    expect(all).not.toContain("Health");
  });

  it("gives Faith its unmeasured note, and the other areas the placeholder", () => {
    mockSettings = { version: 1, areas: ["faith", "health"], updatedAt: 1 };
    const all = texts(render(<MyLifeScreen />));
    expect(all).toContain(MY_LIFE_COPY.faithNote);
    expect(all).toContain(MY_LIFE_COPY.areaPlaceholder);
    expect(all.filter(s => s === MY_LIFE_COPY.faithNote)).toHaveLength(1);
    expect(all.join(" ")).not.toMatch(/\d+\s*%|streak|score/i);
  });

  it("offers Edit areas once something is chosen", () => {
    mockSettings = { version: 1, areas: ["faith"], updatedAt: 1 };
    const t = render(<MyLifeScreen />);
    act(() => { byLabel(t, MY_LIFE_COPY.editAreas).props.onPress(); });
    expect(mockPush).toHaveBeenCalledWith("/my-life-areas");
  });

  it("sends a build without the flag home", () => {
    mockEnabled = false;
    expect(texts(render(<MyLifeScreen />))).toEqual(["REDIRECT /"]);
  });
});

describe("the picker", () => {
  it("lists all twelve areas in five groups", () => {
    const all = texts(render(<MyLifeAreasScreen />));
    for (const h of ["FAITH & PURPOSE", "BODY & MIND", "PEOPLE", "WORK & MONEY", "GROWTH"]) expect(all).toContain(h);
    for (const a of ["Faith", "Purpose", "Character", "Health", "Discipline", "Family", "Friendship",
                     "Relationships", "Future Marriage", "Work", "Finances", "Learning"]) expect(all).toContain(a);
  });

  it("will not save nothing", async () => {
    const t = render(<MyLifeAreasScreen />);
    expect(texts(t)).toContain(MY_LIFE_COPY.pickNoneYet);
    await act(async () => { await byLabel(t, MY_LIFE_COPY.pickSave).props.onPress(); });
    expect(mockSaveAreas).not.toHaveBeenCalled();
  });

  it("toggles areas and saves the choice, then goes back", async () => {
    mockSettings = { version: 1, areas: ["faith"], updatedAt: 1 };
    const t = render(<MyLifeAreasScreen />);
    act(() => { byLabel(t, "Health").props.onPress(); });
    act(() => { byLabel(t, "Faith").props.onPress(); });      // off again
    act(() => { byLabel(t, "Finances").props.onPress(); });
    expect(byLabel(t, "Health").props.accessibilityState).toEqual({ checked: true });
    expect(byLabel(t, "Faith").props.accessibilityState).toEqual({ checked: false });
    await act(async () => { await byLabel(t, MY_LIFE_COPY.pickSave).props.onPress(); });
    expect(mockSaveAreas).toHaveBeenCalledWith(["health", "finances"]);
    expect(mockBack).toHaveBeenCalled();
  });

  it("sends a build without the flag home", () => {
    mockEnabled = false;
    expect(texts(render(<MyLifeAreasScreen />))).toEqual(["REDIRECT /"]);
  });
});
