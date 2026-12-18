import { useCallback } from "react";
import { emptySettings, sanitiseSettings, withAreas, type MyLifeSettings } from "./model";
import type { BecomingAreaId } from "../../constants/becomingAreas";
import { createSyncedDoc, MY_LIFE_SUBCOLLECTION } from "./syncedDoc";

// ─────────────────────────────────────────────────────────────────────────────
// My Life settings (which areas someone chose) — local-first, mirrored to the
// account at users/{accountId}/myLife/settings. The behaviour (device copy
// first, newer copy wins, failed writes kept locally, account isolation on a
// shared phone) lives in lib/myLife/syncedDoc and is shared by every My Life
// store.
// ─────────────────────────────────────────────────────────────────────────────

/** Device copy. Listed in lib/becomingLocalKeys, so Reset clears it. */
export const MY_LIFE_LOCAL_KEY = "becomingplus_my_life_v1";
export { MY_LIFE_SUBCOLLECTION };
export const MY_LIFE_SETTINGS_DOC = "settings";

const settingsDoc = createSyncedDoc<MyLifeSettings>({
  localKey: MY_LIFE_LOCAL_KEY,
  docId: MY_LIFE_SETTINGS_DOC,
  kind: "settings",
  sanitise: sanitiseSettings,
  empty: emptySettings,
  tag: "settings",
});

/** Reset the module store. Tests only — a launch starts empty anyway. */
export function __resetMyLifeStore() { settingsDoc.__reset(); }

/** The current settings without React (reminder reconciliation reads this). */
export function peekMyLifeSettings(): MyLifeSettings { return settingsDoc.peek(); }

/**
 * My Life settings, as a hook. `loading` is true only until the device copy is
 * read. `saveAreas` updates the screen at once and resolves to whether the
 * ACCOUNT write landed (false offline or signed out; the change is still kept
 * on the device).
 */
export function useMyLife(accountId: string | null) {
  const { value: settings, loading, save } = settingsDoc.use(accountId);
  const saveAreas = useCallback(
    (areas: BecomingAreaId[]) => save(withAreas(settings, areas, Date.now())),
    [save, settings],
  );
  return { settings, loading, saveAreas };
}
