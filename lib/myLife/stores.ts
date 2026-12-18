import { createSyncedDoc } from "./syncedDoc";
import { emptyRoutines, sanitiseRoutines, type RoutinesDoc } from "./routines";
import { emptyHydration, sanitiseHydration, type HydrationDoc } from "./hydration";
import { emptyReading, sanitiseReading, type ReadingDoc } from "./reading";

// ─────────────────────────────────────────────────────────────────────────────
// The My Life tool stores. Each is one document under users/{accountId}/myLife/
// with a device copy first (see lib/myLife/syncedDoc). Every local key here is
// listed in lib/becomingLocalKeys so Reset clears it, and the "myLife"
// subcollection is in constants/userSubcollections so account deletion removes
// the account copies.
// ─────────────────────────────────────────────────────────────────────────────

export const ROUTINES_LOCAL_KEY = "becomingplus_my_life_routines_v1";
export const HYDRATION_LOCAL_KEY = "becomingplus_my_life_hydration_v1";
export const READING_LOCAL_KEY = "becomingplus_my_life_reading_v1";

export const routinesDoc = createSyncedDoc<RoutinesDoc>({
  localKey: ROUTINES_LOCAL_KEY, docId: "routines", kind: "routines",
  sanitise: sanitiseRoutines, empty: emptyRoutines, tag: "routines",
});

export const hydrationDoc = createSyncedDoc<HydrationDoc>({
  localKey: HYDRATION_LOCAL_KEY, docId: "hydration", kind: "hydration",
  sanitise: sanitiseHydration, empty: emptyHydration, tag: "hydration",
});

export const readingDoc = createSyncedDoc<ReadingDoc>({
  localKey: READING_LOCAL_KEY, docId: "reading", kind: "reading",
  sanitise: sanitiseReading, empty: emptyReading, tag: "reading",
});

export const useRoutines  = (accountId: string | null) => routinesDoc.use(accountId);
export const useHydration = (accountId: string | null) => hydrationDoc.use(accountId);
export const useReading   = (accountId: string | null) => readingDoc.use(accountId);

/** Tests only. */
export function __resetMyLifeToolStores() {
  routinesDoc.__reset(); hydrationDoc.__reset(); readingDoc.__reset();
}
