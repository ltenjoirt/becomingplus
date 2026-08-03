/**
 * Home priority carousel — completion-order reconcile (the shared/local back-tier
 * ordering log). Pure logic: date reset, add-without-overwrite (so partners
 * converge on the first completion time), drop stale, and no-op detection.
 */
// The module wires a Firestore/devClock-backed hook alongside the pure reducer;
// mock those deps so importing the file (for reconcileOrder) doesn't init Firebase.
jest.mock("../lib/firebase", () => ({ db: {} }));
jest.mock("../lib/trackedListeners", () => ({ doc: () => ({}), onSnapshot: () => () => {}, runTransaction: async () => {} }));
jest.mock("../lib/devClock", () => ({ getAppNow: () => new Date("2026-08-10T09:00:00.000Z"), devTodayStr: () => "2026-08-10" }));
jest.mock("@react-native-async-storage/async-storage", () => ({ __esModule: true, default: { getItem: async () => null, setItem: async () => {} } }));

import { reconcileOrder, PriorityOrder } from "../lib/homePriorityOrder";

const T = "2026-08-10";
const NOW = "2026-08-10T09:00:00.000Z";

describe("reconcileOrder", () => {
  it("adds a stamp for a newly-completed card", () => {
    const next = reconcileOrder({ date: T, stamps: {} }, ["checkin"], T, NOW);
    expect(next).toEqual({ date: T, stamps: { checkin: NOW } });
  });

  it("does NOT overwrite an existing stamp (first completion wins → partners converge)", () => {
    const cur: PriorityOrder = { date: T, stamps: { checkin: "2026-08-10T08:00:00.000Z" } };
    const next = reconcileOrder(cur, ["checkin"], T, NOW);
    expect(next).toBeNull(); // already stamped, still completed → nothing changes
  });

  it("adds only the newly-completed card, keeping earlier stamps", () => {
    const cur: PriorityOrder = { date: T, stamps: { checkin: "2026-08-10T08:00:00.000Z" } };
    const next = reconcileOrder(cur, ["checkin", "devotional"], T, NOW);
    expect(next).toEqual({ date: T, stamps: { checkin: "2026-08-10T08:00:00.000Z", devotional: NOW } });
  });

  it("drops a stamp when a card is no longer completed", () => {
    const cur: PriorityOrder = { date: T, stamps: { checkin: "x", devotional: "y" } };
    const next = reconcileOrder(cur, ["checkin"], T, NOW);
    expect(next).toEqual({ date: T, stamps: { checkin: "x" } });
  });

  it("resets on a new day (clears yesterday's stamps)", () => {
    const cur: PriorityOrder = { date: "2026-08-09", stamps: { checkin: "old", devotional: "old" } };
    const next = reconcileOrder(cur, [], T, NOW);
    expect(next).toEqual({ date: T, stamps: {} });
  });

  it("on a new day, keeps only today's still-completed cards", () => {
    const cur: PriorityOrder = { date: "2026-08-09", stamps: { checkin: "old" } };
    const next = reconcileOrder(cur, ["gratitude"], T, NOW);
    expect(next).toEqual({ date: T, stamps: { gratitude: NOW } });
  });

  it("returns null when nothing changed (same day, same completed set)", () => {
    const cur: PriorityOrder = { date: T, stamps: { checkin: "a", devotional: "b" } };
    expect(reconcileOrder(cur, ["checkin", "devotional"], T, NOW)).toBeNull();
  });
});
