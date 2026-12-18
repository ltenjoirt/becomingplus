/**
 * My Life — the shared local-first store, as the tool stores use it (Phase 2).
 *
 * Each tool writes its own document under the signed-in account; a device-only
 * kind is never written to the account at all; and a device copy left by a
 * different account never reaches this one.
 */
import React from "react";
import renderer, { act } from "react-test-renderer";
import AsyncStorage from "@react-native-async-storage/async-storage";

jest.mock("../lib/firebase", () => ({ db: {} }));
const mockGetDoc = jest.fn();
const mockSetDoc = jest.fn();
jest.mock("../lib/trackedListeners", () => ({
  doc: (_db: unknown, ...segs: string[]) => segs.join("/"),
  getDoc: (...a: any[]) => mockGetDoc(...a),
  setDoc: (...a: any[]) => mockSetDoc(...a),
}));

import { createSyncedDoc } from "../lib/myLife/syncedDoc";
import { routinesDoc, hydrationDoc, readingDoc, __resetMyLifeToolStores, ROUTINES_LOCAL_KEY } from "../lib/myLife/stores";
import { addHabit } from "../lib/myLife/routines";
import { addWater } from "../lib/myLife/hydration";
import { BECOMING_LOCAL_KEYS } from "../lib/becomingLocalKeys";
import { HYDRATION_LOCAL_KEY, READING_LOCAL_KEY } from "../lib/myLife/stores";

const flush = async () => { for (let i = 0; i < 6; i++) await act(async () => { await Promise.resolve(); }); };
const remoteDoc = (data: object | null) => ({ exists: () => data !== null, data: () => data });

beforeEach(async () => {
  __resetMyLifeToolStores();
  await AsyncStorage.clear();
  mockGetDoc.mockReset(); mockSetDoc.mockReset();
  mockGetDoc.mockResolvedValue(remoteDoc(null));
  mockSetDoc.mockResolvedValue(undefined);
});

function mount<T extends { updatedAt: number }>(store: { use: (a: string | null) => any }, accountId: string | null) {
  const ref: { api: any } = { api: null };
  function Probe() { ref.api = store.use(accountId); return null; }
  return { ref, el: <Probe /> };
}

it("writes each tool to its own document under the account", async () => {
  const r = mount(routinesDoc, "acct1"); const w = mount(hydrationDoc, "acct1");
  await act(async () => { renderer.create(<>{r.el}{w.el}</>); });
  await flush();
  await act(async () => { await r.ref.api.save(addHabit(r.ref.api.value, "morning", "Stretch", 5, "a")); });
  await act(async () => { await w.ref.api.save(addWater(w.ref.api.value, "2026-12-17", 250, 6, "w")); });
  expect(mockSetDoc.mock.calls.map(c => c[0])).toEqual(["users/acct1/myLife/routines", "users/acct1/myLife/hydration"]);
  for (const c of mockSetDoc.mock.calls) expect(c[1]).not.toHaveProperty("ownerId");
});

it("never writes a device-only kind to the account", async () => {
  const wellness = createSyncedDoc<{ updatedAt: number; note: string }>({
    localKey: "test_wellness", docId: "wellness", kind: "mental_wellness",
    sanitise: (x: any) => ({ updatedAt: x?.updatedAt ?? 0, note: x?.note ?? "" }),
    empty: () => ({ updatedAt: 0, note: "" }), tag: "test",
  });
  const m = mount(wellness, "acct1");
  await act(async () => { renderer.create(m.el); });
  await flush();
  let ok = true;
  await act(async () => { ok = await m.ref.api.save({ updatedAt: 9, note: "private" }); });
  expect(ok).toBe(false);
  expect(mockSetDoc).not.toHaveBeenCalled();
  expect(mockGetDoc).not.toHaveBeenCalled();
  expect(JSON.parse((await AsyncStorage.getItem("test_wellness"))!).note).toBe("private");
});

it("keeps one account's routines out of another account on a shared phone", async () => {
  await AsyncStorage.setItem(ROUTINES_LOCAL_KEY, JSON.stringify({
    ...addHabit(routinesDoc.peek(), "morning", "Someone else's habit", 999, "x"), ownerId: "otherAccount",
  }));
  mockGetDoc.mockResolvedValue(remoteDoc(null));
  const m = mount(routinesDoc, "acct1");
  await act(async () => { renderer.create(m.el); });
  await flush();
  expect(m.ref.api.value.morning.habits).toEqual([]);
  expect(mockSetDoc).not.toHaveBeenCalled();
});

it("lists every tool key for Reset", () => {
  for (const k of [ROUTINES_LOCAL_KEY, HYDRATION_LOCAL_KEY, READING_LOCAL_KEY]) expect(BECOMING_LOCAL_KEYS).toContain(k);
  expect(readingDoc.peek().books).toEqual([]);
});
