/**
 * My Life — the local-first store (Phase 1).
 *
 * The device copy is what the screen shows, without waiting on the network;
 * the account copy is merged once and the newer side wins; a failed account
 * write is kept on the device; and on a shared phone one account's choices are
 * never written into another's.
 */
import React from "react";
import renderer, { act } from "react-test-renderer";
import AsyncStorage from "@react-native-async-storage/async-storage";

jest.mock("../lib/firebase", () => ({ db: { name: "db" } }));
const mockGetDoc = jest.fn();
const mockSetDoc = jest.fn();
jest.mock("../lib/trackedListeners", () => ({
  doc: (_db: unknown, ...segs: string[]) => segs.join("/"),
  getDoc: (...a: any[]) => mockGetDoc(...a),
  setDoc: (...a: any[]) => mockSetDoc(...a),
}));

import { useMyLife, __resetMyLifeStore, MY_LIFE_LOCAL_KEY } from "../lib/myLife/store";
import type { MyLifeSettings } from "../lib/myLife/model";

type Api = ReturnType<typeof useMyLife>;
let api: Api;
function Probe({ accountId }: { accountId: string | null }) {
  api = useMyLife(accountId);
  return null;
}
const flush = async () => { for (let i = 0; i < 6; i++) await act(async () => { await Promise.resolve(); }); };
const remoteDoc = (data: object | null) => ({ exists: () => data !== null, data: () => data });
const localRecord = async () => JSON.parse((await AsyncStorage.getItem(MY_LIFE_LOCAL_KEY)) ?? "null");

beforeEach(async () => {
  __resetMyLifeStore();
  await AsyncStorage.clear();
  mockGetDoc.mockReset(); mockSetDoc.mockReset();
  mockGetDoc.mockResolvedValue(remoteDoc(null));
  mockSetDoc.mockResolvedValue(undefined);
});

it("shows the device copy without waiting for the account", async () => {
  await AsyncStorage.setItem(MY_LIFE_LOCAL_KEY, JSON.stringify({ version: 1, areas: ["faith", "health"], updatedAt: 10, ownerId: "acct1" }));
  mockGetDoc.mockReturnValue(new Promise(() => {}));   // the network never answers
  await act(async () => { renderer.create(<Probe accountId="acct1" />); });
  await flush();
  expect(api.loading).toBe(false);
  expect(api.settings.areas).toEqual(["faith", "health"]);
});

it("saves to the device and mirrors to users/{id}/myLife/settings", async () => {
  await act(async () => { renderer.create(<Probe accountId="acct1" />); });
  await flush();
  let ok = false;
  await act(async () => { ok = await api.saveAreas(["finances", "faith"]); });
  expect(ok).toBe(true);
  expect(api.settings.areas).toEqual(["faith", "finances"]);
  expect((await localRecord()).areas).toEqual(["faith", "finances"]);
  expect((await localRecord()).ownerId).toBe("acct1");
  const [path, written] = mockSetDoc.mock.calls[0];
  expect(path).toBe("users/acct1/myLife/settings");
  expect((written as MyLifeSettings).areas).toEqual(["faith", "finances"]);
  // The owning account is a DEVICE-copy detail and never reaches the account.
  expect(written).not.toHaveProperty("ownerId");
});

it("keeps a change on the device when the account write fails", async () => {
  mockSetDoc.mockRejectedValue(Object.assign(new Error("offline"), { code: "unavailable" }));
  const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
  await act(async () => { renderer.create(<Probe accountId="acct1" />); });
  await flush();
  let ok = true;
  await act(async () => { ok = await api.saveAreas(["learning"]); });
  expect(ok).toBe(false);
  expect(api.settings.areas).toEqual(["learning"]);
  expect((await localRecord()).areas).toEqual(["learning"]);
  warn.mockRestore();
});

it("saves on the device only when signed out", async () => {
  await act(async () => { renderer.create(<Probe accountId={null} />); });
  await flush();
  let ok = true;
  await act(async () => { ok = await api.saveAreas(["family"]); });
  expect(ok).toBe(false);
  expect(mockSetDoc).not.toHaveBeenCalled();
  expect((await localRecord()).areas).toEqual(["family"]);
});

it("takes the account copy when it is newer", async () => {
  await AsyncStorage.setItem(MY_LIFE_LOCAL_KEY, JSON.stringify({ version: 1, areas: ["faith"], updatedAt: 10, ownerId: "acct1" }));
  mockGetDoc.mockResolvedValue(remoteDoc({ version: 1, areas: ["work"], updatedAt: 20 }));
  await act(async () => { renderer.create(<Probe accountId="acct1" />); });
  await flush();
  expect(api.settings.areas).toEqual(["work"]);
  expect((await localRecord()).areas).toEqual(["work"]);
});

it("brings the account up to date when the device copy is newer", async () => {
  await AsyncStorage.setItem(MY_LIFE_LOCAL_KEY, JSON.stringify({ version: 1, areas: ["faith"], updatedAt: 30, ownerId: "acct1" }));
  mockGetDoc.mockResolvedValue(remoteDoc({ version: 1, areas: ["work"], updatedAt: 20 }));
  await act(async () => { renderer.create(<Probe accountId="acct1" />); });
  await flush();
  expect(api.settings.areas).toEqual(["faith"]);
  expect(mockSetDoc).toHaveBeenCalledTimes(1);
  expect((mockSetDoc.mock.calls[0][1] as MyLifeSettings).areas).toEqual(["faith"]);
});

it("never writes one account's choices into another's on a shared phone", async () => {
  // Left behind by a different account, and NEWER than this account's copy.
  await AsyncStorage.setItem(MY_LIFE_LOCAL_KEY, JSON.stringify({ version: 1, areas: ["future_marriage"], updatedAt: 99, ownerId: "someoneElse" }));
  mockGetDoc.mockResolvedValue(remoteDoc({ version: 1, areas: ["work"], updatedAt: 5 }));
  await act(async () => { renderer.create(<Probe accountId="acct1" />); });
  await flush();
  expect(api.settings.areas).toEqual(["work"]);
  expect(mockSetDoc).not.toHaveBeenCalled();
  expect((await localRecord()).ownerId).toBe("acct1");
});

it("survives a corrupt device copy", async () => {
  await AsyncStorage.setItem(MY_LIFE_LOCAL_KEY, "{not json");
  await act(async () => { renderer.create(<Probe accountId={null} />); });
  await flush();
  expect(api.loading).toBe(false);
  expect(api.settings.areas).toEqual([]);
});
