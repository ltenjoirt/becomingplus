/**
 * My Life — the screens, rendered (Phases 1–2).
 *
 * Dashboard: asks for areas first; then TODAY (routines always; water, reading
 * and faith when chosen) above a two-column grid of the chosen areas. Faith's
 * card carries no number. Area screens hold the reflective question. The picker
 * toggles and saves. Routines tick off and go gentle. Faith offers doors with
 * nothing to check off. Every screen sends a build without the flag home.
 */
import React from "react";
import renderer, { act, type ReactTestInstance } from "react-test-renderer";

jest.mock("@expo/vector-icons", () => ({ Ionicons: "Ionicons" }));
jest.mock("@react-native-community/datetimepicker", () => "DateTimePicker");
const mockBack = jest.fn();
const mockPush = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({
  useRouter: () => ({ back: mockBack, push: mockPush }),
  useLocalSearchParams: () => mockParams,
  Redirect: ({ href }: { href: string }) => {
    const { Text } = require("react-native");
    return <Text>{`REDIRECT ${href}`}</Text>;
  },
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
}));
jest.mock("../lib/haptics", () => ({ haptic: jest.fn() }));
jest.mock("../lib/dailyCycle", () => ({ useLocalDateKey: () => "2026-12-14", localDayIndex: () => 0 }));
const COLORS = {
  background: "#FCFBF9", foreground: "#111820", mutedForeground: "#6B7280",
  card: "#FFFFFF", border: "#E5E7EB", primary: "#55AEE3", primaryText: "#2673A8", onPrimary: "#111820",
};
jest.mock("../context/ThemeContext", () => ({ useTheme: () => ({ colors: COLORS, darkMode: false }) }));
jest.mock("../context/UserContext", () => ({ useUser: () => ({ accountId: "acct1" }) }));

let mockSettings = { version: 1, areas: [] as string[], updatedAt: 0 };
const mockSaveAreas = jest.fn(async (_a: string[]) => true);
jest.mock("../lib/myLife/store", () => ({
  useMyLife: () => ({ settings: mockSettings, loading: false, saveAreas: (a: string[]) => mockSaveAreas(a) }),
}));

// Tool stores: real models, in-memory values, recorded saves.
const { emptyRoutines, addHabit, updateHabit } = jest.requireActual("../lib/myLife/routines");
const { emptyHydration } = jest.requireActual("../lib/myLife/hydration");
const { emptyReading } = jest.requireActual("../lib/myLife/reading");
let mockRoutines: any; let mockWater: any; let mockReading: any;
const mockSaveRoutines = jest.fn(async (n: any) => { mockRoutines = n; return true; });
const mockSaveWater = jest.fn(async (n: any) => { mockWater = n; return true; });
jest.mock("../lib/myLife/stores", () => ({
  useRoutines: () => ({ value: mockRoutines, loading: false, save: (n: any) => mockSaveRoutines(n) }),
  useHydration: () => ({ value: mockWater, loading: false, save: (n: any) => mockSaveWater(n) }),
  useReading: () => ({ value: mockReading, loading: false, save: jest.fn() }),
}));
jest.mock("../lib/myLife/useReminderSync", () => ({ useMyLifeReminderSync: jest.fn() }));
jest.mock("../lib/myLife/reminders", () => ({ reconcileMyLifeReminders: jest.fn(async () => ({})) }));
let mockEnabled = true;
jest.mock("../constants/myLifeFlag", () => ({ myLifeEnabled: () => mockEnabled, MY_LIFE_RELEASED: false }));

import MyLifeDashboard from "../app/my-life";
import MyLifeAreasScreen from "../app/my-life-areas";
import MyLifeAreaScreen from "../app/my-life-area";
import MyLifeRoutinesScreen from "../app/my-life-routines";
import MyLifeFaithScreen from "../app/my-life-faith";
import MyLifeHydrationScreen from "../app/my-life-hydration";
import MyLifeReadingScreen from "../app/my-life-reading";
import MyLifeRoutineEditScreen from "../app/my-life-routine-edit";
import { MY_LIFE_COPY, ROUTINE_COPY, FAITH_COPY, WATER_COPY } from "../constants/myLifeContent";

const flat = (c: any): string =>
  Array.isArray(c) ? c.map(flat).join("") : c == null || typeof c === "object" ? "" : String(c);
const texts = (t: renderer.ReactTestRenderer) =>
  t.root.findAll((n: ReactTestInstance) => (n.type as unknown as string) === "Text", { deep: true })
    .map(n => flat(n.props.children));
const byLabel = (t: renderer.ReactTestRenderer, label: string) =>
  t.root.findAll((n: ReactTestInstance) => n.props?.accessibilityLabel === label && !!n.props?.onPress, { deep: true })[0];
const render = (el: React.ReactElement) => { let t!: renderer.ReactTestRenderer; act(() => { t = renderer.create(el); }); return t; };

beforeEach(() => {
  mockSettings = { version: 1, areas: [], updatedAt: 0 };
  mockEnabled = true; mockParams = {};
  mockRoutines = emptyRoutines(); mockWater = emptyHydration(); mockReading = emptyReading();
  mockBack.mockReset(); mockPush.mockReset(); mockSaveAreas.mockClear(); mockSaveRoutines.mockClear(); mockSaveWater.mockClear();
});

describe("the dashboard", () => {
  it("asks for areas first, and opens the picker", () => {
    const t = render(<MyLifeDashboard />);
    expect(texts(t)).toEqual(expect.arrayContaining([MY_LIFE_COPY.emptyTitle, MY_LIFE_COPY.emptyCta]));
    act(() => { byLabel(t, MY_LIFE_COPY.emptyCta).props.onPress(); });
    expect(mockPush).toHaveBeenCalledWith("/my-life-areas");
  });

  it("puts TODAY above a grid of only the chosen areas", () => {
    mockSettings = { version: 1, areas: ["faith", "finances"], updatedAt: 1 };
    const all = texts(render(<MyLifeDashboard />));
    expect(all.indexOf(MY_LIFE_COPY.todayHeading)).toBeLessThan(all.indexOf(MY_LIFE_COPY.areasHeading));
    expect(all).toEqual(expect.arrayContaining(["Faith", "Finances", ROUTINE_COPY.title]));
    expect(all).not.toContain("Health");
    // Reflective questions now live on the area screens, not the dashboard.
    expect(all.join(" ")).not.toMatch(/Who am I becoming with God\?/);
  });

  it("shows water and reading only when their areas are chosen", () => {
    mockSettings = { version: 1, areas: ["work"], updatedAt: 1 };
    let all = texts(render(<MyLifeDashboard />));
    expect(all).not.toContain(WATER_COPY.title);
    mockSettings = { version: 1, areas: ["health", "learning"], updatedAt: 1 };
    all = texts(render(<MyLifeDashboard />));
    expect(all).toEqual(expect.arrayContaining([WATER_COPY.title, "Reading"]));
  });

  it("gives Faith a door with its note and no number", () => {
    mockSettings = { version: 1, areas: ["faith"], updatedAt: 1 };
    const t = render(<MyLifeDashboard />);
    const faithCard = byLabel(t, FAITH_COPY.title);
    const inCard = faithCard.findAll((n: ReactTestInstance) => (n.type as unknown as string) === "Text", { deep: true }).map(n => flat(n.props.children));
    expect(inCard).toEqual([FAITH_COPY.title, MY_LIFE_COPY.faithNote]);
    expect(inCard.join(" ")).not.toMatch(/\d/);
    act(() => { faithCard.props.onPress(); });
    expect(mockPush).toHaveBeenCalledWith("/my-life-faith");
  });

  it("opens an area's own screen from the grid", () => {
    mockSettings = { version: 1, areas: ["family"], updatedAt: 1 };
    const t = render(<MyLifeDashboard />);
    act(() => { byLabel(t, "Family").props.onPress(); });
    expect(mockPush).toHaveBeenCalledWith("/my-life-area?id=family");
  });

  it("adds water from the Today card", () => {
    mockSettings = { version: 1, areas: ["health"], updatedAt: 1 };
    const t = render(<MyLifeDashboard />);
    const add = t.root.findAll((n: ReactTestInstance) => /^Add .* of water$/.test(n.props?.accessibilityLabel ?? "") && !!n.props?.onPress)[0];
    act(() => { add.props.onPress(); });
    expect(mockSaveWater).toHaveBeenCalledTimes(1);
  });

  it("sends a build without the flag home", () => {
    mockEnabled = false;
    expect(texts(render(<MyLifeDashboard />))).toEqual(["REDIRECT /"]);
  });
});

describe("an area screen", () => {
  it("holds the reflective question and the area's tools", () => {
    mockParams = { id: "health" };
    const all = texts(render(<MyLifeAreaScreen />));
    expect(all).toEqual(expect.arrayContaining([MY_LIFE_COPY.questionHeading, WATER_COPY.title, ROUTINE_COPY.title]));
  });

  it("speaks to every kind of family", () => {
    mockParams = { id: "family" };
    const all = texts(render(<MyLifeAreaScreen />)).join(" ");
    for (const w of ["parents", "spouse", "children", "siblings"]) expect(all).toContain(w);
  });

  it("goes back to My Life for an unknown area", () => {
    mockParams = { id: "astrology" };
    expect(texts(render(<MyLifeAreaScreen />))).toEqual(["REDIRECT /my-life"]);
  });
});

describe("the picker", () => {
  it("toggles areas and saves the choice, then goes back", async () => {
    mockSettings = { version: 1, areas: ["faith"], updatedAt: 1 };
    const t = render(<MyLifeAreasScreen />);
    act(() => { byLabel(t, "Health").props.onPress(); });
    act(() => { byLabel(t, "Faith").props.onPress(); });
    await act(async () => { await byLabel(t, MY_LIFE_COPY.pickSave).props.onPress(); });
    expect(mockSaveAreas).toHaveBeenCalledWith(["health"]);
    expect(mockBack).toHaveBeenCalled();
  });

  it("will not save nothing", async () => {
    const t = render(<MyLifeAreasScreen />);
    await act(async () => { await byLabel(t, MY_LIFE_COPY.pickSave).props.onPress(); });
    expect(mockSaveAreas).not.toHaveBeenCalled();
  });
});

describe("routines", () => {
  beforeEach(() => {
    let r = addHabit(emptyRoutines(), "morning", "Run 3 miles", 1, "a");
    r = updateHabit(r, "morning", "a", { lighter: "Walk around the block" }, 2);
    mockRoutines = r;
  });

  it("ticks a habit off for today", () => {
    const t = render(<MyLifeRoutinesScreen />);
    act(() => { byLabel(t, "Run 3 miles").props.onPress(); });
    expect(mockRoutines.days["2026-12-14"].done).toEqual(["a"]);
  });

  it("shows lighter versions on a gentle day", () => {
    const t = render(<MyLifeRoutinesScreen />);
    const sw = t.root.findAll((n: ReactTestInstance) => n.props?.accessibilityLabel === ROUTINE_COPY.gentleLabel && !!n.props?.onValueChange)[0];
    act(() => { sw.props.onValueChange(true); });
    const t2 = render(<MyLifeRoutinesScreen />);
    expect(texts(t2)).toContain("Walk around the block");
    expect(texts(t2)).not.toContain("Run 3 miles");
  });

  it("edits: adds a habit from the field", () => {
    mockParams = { id: "evening" };
    const t = render(<MyLifeRoutineEditScreen />);
    const input = t.root.findAll((n: ReactTestInstance) => n.props?.accessibilityLabel === ROUTINE_COPY.addPlaceholder && !!n.props?.onChangeText)[0];
    act(() => { input.props.onChangeText("Read a psalm"); });
    act(() => { byLabel(t, ROUTINE_COPY.add).props.onPress(); });
    expect(mockRoutines.evening.habits.map((h: any) => h.title)).toEqual(["Read a psalm"]);
  });
});

describe("faith", () => {
  it("offers Scripture, Proverbs and a prayer prompt, with nothing to check off", () => {
    const t = render(<MyLifeFaithScreen />);
    const all = texts(t);
    expect(all).toEqual(expect.arrayContaining([FAITH_COPY.scriptureTitle, FAITH_COPY.proverbsTitle, FAITH_COPY.prayerTitle, FAITH_COPY.prayerPrompts[0]]));
    const checkables = t.root.findAll((n: ReactTestInstance) =>
      n.props?.accessibilityRole === "checkbox" || n.props?.onValueChange !== undefined, { deep: true });
    expect(checkables).toHaveLength(0);
    act(() => { byLabel(t, FAITH_COPY.scriptureTitle).props.onPress(); });
    expect(mockPush).toHaveBeenCalledWith("/today");
  });
});

describe("every screen respects the flag", () => {
  it.each([
    ["dashboard", MyLifeDashboard], ["picker", MyLifeAreasScreen], ["area", MyLifeAreaScreen],
    ["routines", MyLifeRoutinesScreen], ["routine edit", MyLifeRoutineEditScreen], ["water", MyLifeHydrationScreen],
    ["reading", MyLifeReadingScreen], ["faith", MyLifeFaithScreen],
  ])("%s sends a build without My Life home", (_name, Screen) => {
    mockEnabled = false;
    expect(texts(render(<Screen />))).toEqual(["REDIRECT /"]);
  });
});
