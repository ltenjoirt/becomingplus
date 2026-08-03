/**
 * Step service — pure logic (platform-agnostic). Covers the contracts that
 * matter most: unknown data is NEVER treated as 0 steps, exact-range validation,
 * the local-day (timezone) window, and Health Connect availability mapping.
 * The native HealthKit / Health Connect adapters are thin wrappers over these +
 * the installed packages' aggregate APIs, verified against their types.
 */
jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} },
}));

import {
  mapStepTotal, isValidRange, localDayRange, mapHealthConnectAvailability, stepPlatform,
  healthServiceName, stepConnectLabel,
} from "../lib/stepService";

describe("mapStepTotal — never treat unknown as zero", () => {
  const from = new Date("2026-08-10T00:00:00.000Z");
  const to = new Date("2026-08-10T18:00:00.000Z");

  it("null/undefined/NaN → no_data (NOT 0 steps)", () => {
    expect(mapStepTotal(null, from, to)).toEqual({ ok: false, reason: "no_data" });
    expect(mapStepTotal(undefined, from, to)).toEqual({ ok: false, reason: "no_data" });
    expect(mapStepTotal(NaN, from, to)).toEqual({ ok: false, reason: "no_data" });
  });

  it("a real total (incl. a genuine 0) → success", () => {
    expect(mapStepTotal(0, from, to)).toEqual({ ok: true, steps: 0, from: from.toISOString(), to: to.toISOString() });
    expect(mapStepTotal(5234, from, to)).toMatchObject({ ok: true, steps: 5234 });
  });

  it("rounds fractional totals and never goes negative", () => {
    expect((mapStepTotal(4999.6, from, to) as any).steps).toBe(5000);
    expect((mapStepTotal(-3, from, to) as any).steps).toBe(0);
  });
});

describe("isValidRange", () => {
  it("start < end is valid; equal or reversed or invalid is not", () => {
    const a = new Date("2026-08-10T00:00:00Z"), b = new Date("2026-08-10T01:00:00Z");
    expect(isValidRange(a, b)).toBe(true);
    expect(isValidRange(b, a)).toBe(false);
    expect(isValidRange(a, a)).toBe(false);
    expect(isValidRange(new Date("nope"), b)).toBe(false);
  });
});

describe("localDayRange", () => {
  it("spans local midnight → now (device timezone)", () => {
    const now = new Date(2026, 7, 10, 14, 30, 0); // local time
    const { start, end } = localDayRange(now);
    expect(start.getFullYear()).toBe(2026);
    expect(start.getMonth()).toBe(7);
    expect(start.getDate()).toBe(10);
    expect(start.getHours()).toBe(0);
    expect(start.getMinutes()).toBe(0);
    expect(end).toBe(now);
    expect(start.getTime()).toBeLessThan(end.getTime());
  });
});

describe("mapHealthConnectAvailability", () => {
  const C = { SDK_AVAILABLE: 3, SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED: 2 };
  it("maps the SDK status constants", () => {
    expect(mapHealthConnectAvailability(3, C)).toBe("available");
    expect(mapHealthConnectAvailability(2, C)).toBe("update_required");
    expect(mapHealthConnectAvailability(1, C)).toBe("unavailable");
    expect(mapHealthConnectAvailability(0, C)).toBe("unavailable");
  });
});

describe("stepPlatform", () => {
  it("returns a supported platform token", () => {
    expect(["ios", "android", "unsupported"]).toContain(stepPlatform());
  });
});

describe("platform copy (permission UX)", () => {
  it("names the health service per platform", () => {
    expect(healthServiceName("ios")).toBe("Apple Health");
    expect(healthServiceName("android")).toBe("Health Connect");
    expect(healthServiceName("unsupported")).toBe("Health");
  });
  it("builds the platform connect-button label", () => {
    expect(stepConnectLabel("ios")).toBe("Connect Apple Health");
    expect(stepConnectLabel("android")).toBe("Connect Health Connect");
  });
});
