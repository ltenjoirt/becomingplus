/**
 * PRODUCTION SAFETY GUARD TEST
 * ----------------------------------------------------------------------------
 * Confirms that in a release build (__DEV__ === false) the simulated Dev Clock
 * can NEVER affect real TestFlight / App Store users' notion of "today". Every
 * date-keyed daily feature (Today's Inspiration, Daily Check-In, ...) resolves
 * through the same centralized app-clock helper, which is hard-gated on __DEV__.
 */

// Keep the AsyncStorage + Dev overlay imports native-free and observable.
jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(() => Promise.resolve(null)),
    setItem: jest.fn(() => Promise.resolve()),
    removeItem: jest.fn(() => Promise.resolve()),
  },
}));
jest.mock("../components/dev/DevFloatingButton", () => ({ DevFloatingButton: () => null }));
jest.mock("../components/dev/DevMenuSheet", () => ({ DevMenuSheet: () => null }));
// Same reason as the two above: the debug-label overlay reads the real
// contexts, which would pull Firestore into this suite's import graph.
jest.mock("../components/dev/DevDebugLabels", () => ({ DevDebugLabels: () => null }));

import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  devNowMs, devTodayStr, getDevClockOffsetMs, isDevClockShifted,
  advanceDays, setDevDate, resetDevClock, initDevClock,
} from "../lib/devClock";
import { localDateKey } from "../lib/dailyCycle";
import { DevToolsProvider } from "../providers/DevToolsProvider";

const realKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

describe("production date-key safety (__DEV__ === false)", () => {
  const ORIGINAL_DEV = (global as any).__DEV__;
  afterAll(() => { (global as any).__DEV__ = ORIGINAL_DEV; });

  beforeEach(() => {
    // Install a large simulated offset WHILE in development (as a dev would),
    // then flip to a production build to prove the offset is ignored.
    (global as any).__DEV__ = true;
    resetDevClock();
    advanceDays(30);
    expect(isDevClockShifted()).toBe(true);          // sanity: dev travel works in dev
    (global as any).__DEV__ = false;                  // now: release build
    (AsyncStorage as any).getItem.mockClear();
  });

  it("1) __DEV__ false → no simulated time (getAppNow/devNowMs return real time)", () => {
    expect(Math.abs(devNowMs() - Date.now())).toBeLessThan(1000);
    expect(getDevClockOffsetMs()).toBe(0);
    expect(isDevClockShifted()).toBe(false);
  });

  it("2) Development Menu is unavailable (DevToolsProvider is a pure passthrough)", () => {
    const sentinel = "APP_CHILDREN";
    const el: any = DevToolsProvider({ children: sentinel as any });
    expect(el.props.children).toBe(sentinel); // renders children and nothing else
  });

  it("3) Today's Inspiration uses the REAL date (its daily key)", () => {
    // localDateKey() is the exact function inspirationService.ts derives the
    // Firestore doc id and prompt index from.
    expect(localDateKey()).toBe(realKey());
  });

  it("4) Daily Check-In uses the REAL date", () => {
    // CheckInContext.todayStr() delegates to devTodayStr().
    expect(devTodayStr()).toBe(realKey());
  });

  it("5) dev-only storage values are ignored (offset never read in production)", async () => {
    await initDevClock();
    expect((AsyncStorage as any).getItem).not.toHaveBeenCalled();
  });

  it("6) simulated-date setters are no-ops in production", () => {
    expect(setDevDate("2020-01-01")).toBe(false);
    advanceDays(999);
    expect(devTodayStr()).toBe(realKey());
    expect(getDevClockOffsetMs()).toBe(0);
  });
});

describe("dev build sanity — time travel DOES work when __DEV__ === true", () => {
  const ORIGINAL_DEV = (global as any).__DEV__;
  afterAll(() => { (global as any).__DEV__ = ORIGINAL_DEV; resetDevClock(); });

  it("advancing the Dev Clock shifts the app date and Inspiration's daily key", () => {
    (global as any).__DEV__ = true;
    resetDevClock();
    const before = localDateKey();
    advanceDays(3);
    const after = localDateKey();
    expect(after).not.toBe(before);          // Inspiration key rotates with the sim day
    expect(devTodayStr()).toBe(after);       // same centralized source
    resetDevClock();
    expect(localDateKey()).toBe(before);      // back to real day → same prompt key
  });
});
