/**
 * Date Night itinerary — graceful timeout/failure handling: a Firebase timeout
 * (or offline, or repeated failures) must fall back silently, NEVER via
 * console.error (which would trigger the RN error overlay).
 */
jest.mock("@react-native-async-storage/async-storage", () => ({
  getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}), removeItem: jest.fn(async () => {}),
}));
jest.mock("../lib/firebase", () => ({ auth: { currentUser: null }, authReady: Promise.resolve() }));
jest.mock("../lib/anthropicClient", () => ({ askClaude: jest.fn() }));
jest.mock("../lib/locationService", () => ({
  estimateDriveMinutes: () => 10,
  budgetToMaxPriceLevel: () => 3,
  budgetTagsToMaxPriceLevel: () => 3,
}));

import { generateDateItinerary, withTimeout, GenerateParams } from "../lib/dateItineraryService";
const firebase = require("../lib/firebase");
const { askClaude } = require("../lib/anthropicClient");

const params: GenerateParams = {
  dateType: "night-out", city: "Austin", category: "food", tags: [],
  budgetPreferences: ["$$"],
  selectedIdea: { title: "Mini Golf Night", category: "fun", description: "Putt-putt + snacks", estimatedCost: "$30–50", estimatedTime: "2 hours" } as any,
  nearbyPlaces: [{ name: "Taco Spot", category: "restaurant", address: "123 Main", distanceMi: 2, rating: 4.6 } as any],
};
const gradient: [string, string] = ["#F0427A", "#8B5CF6"];

const validItinerary = (it: any) => {
  expect(it).toBeTruthy();
  expect(typeof it.id).toBe("string");
  expect(it.dateTitle).toBeTruthy();
  expect(Array.isArray(it.timeline)).toBe(true);
  expect(it.timeline.length).toBeGreaterThan(0);
  expect(it.timeline.every((s: any) => typeof s.id === "string" && !!s.id)).toBe(true); // navigation-safe ids
  expect(it.estimatedBudget).toBeTruthy();
  expect(it.totalTime).toBeTruthy();
  expect(it.endOfNight).toBeTruthy();
};

describe("generateDateItinerary — never crashes with a console error", () => {
  let errSpy: jest.SpyInstance;
  beforeEach(() => { errSpy = jest.spyOn(console, "error").mockImplementation(() => {}); (askClaude as jest.Mock).mockReset(); firebase.auth.currentUser = null; });
  afterEach(() => errSpy.mockRestore());

  it("no signed-in user → valid fallback, flagged, no console.error", async () => {
    const it = await generateDateItinerary(params, gradient);
    validItinerary(it);
    expect(it.usedFallback).toBe(true);
    expect(it.dateTitle).toBe("Mini Golf Night");     // uses the couple's selected idea
    expect(it.estimatedBudget).toBe("$30–50");         // uses the selected budget/time
    expect(askClaude).not.toHaveBeenCalled();
    expect(errSpy).not.toHaveBeenCalled();             // ← would have shown the RN overlay
  });

  it("deadline-exceeded from Firebase → silent fallback, no console.error", async () => {
    firebase.auth.currentUser = { uid: "u1" };
    (askClaude as jest.Mock).mockRejectedValue(Object.assign(new Error("deadline-exceeded"), { code: "deadline-exceeded" }));
    const it = await generateDateItinerary(params, gradient);
    validItinerary(it);
    expect(it.usedFallback).toBe(true);
    expect(errSpy).not.toHaveBeenCalled();
  });

  it("retries at most twice, then falls back (no infinite attempts)", async () => {
    firebase.auth.currentUser = { uid: "u1" };
    (askClaude as jest.Mock).mockRejectedValue(new Error("network offline"));
    const it = await generateDateItinerary(params, gradient);
    expect(it.usedFallback).toBe(true);
    expect((askClaude as jest.Mock).mock.calls.length).toBeLessThanOrEqual(2); // 2 outer attempts × 1 inner call
    expect(errSpy).not.toHaveBeenCalled();
  });
});

describe("withTimeout", () => {
  it("resolves when the promise settles in time", async () => {
    await expect(withTimeout(Promise.resolve("ok"), 50, "x")).resolves.toBe("ok");
  });
  it("rejects when the promise exceeds the deadline", async () => {
    await expect(withTimeout(new Promise(r => setTimeout(() => r("late"), 50)), 5, "x")).rejects.toThrow(/timed out/);
  });
});
