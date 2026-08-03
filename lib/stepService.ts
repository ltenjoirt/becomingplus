import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

// ── Step tracking service (cross-platform) ────────────────────────────────────
// One typed interface over Apple HealthKit (iOS) and Health Connect (Android),
// used by Step Showdown. READ-ONLY: it never requests write access and never
// writes/modifies health data. Every native call is wrapped so it can never
// crash the challenge flow — failures return a typed error state instead.
//
// Key rules:
//  • Totals come from platform AGGREGATE queries (HealthKit cumulativeSum /
//    Health Connect COUNT_TOTAL) which de-duplicate overlapping samples across
//    sources — so iPhone + Apple Watch (iOS) and multiple valid Health Connect
//    sources are counted once, not double-counted.
//  • Unknown/no-samples is NEVER reported as 0 steps — it returns `no_data`.
//  • The service is NOT wired to the UI here (that's a later phase).
// ──────────────────────────────────────────────────────────────────────────────

const STEP_IDENTIFIER = "HKQuantityTypeIdentifierStepCount"; // HealthKit read type
const CONNECTED_KEY = "usplus_step_connected_v1";            // local "was connected" flag (revoked detection)

// ── Types ─────────────────────────────────────────────────────────────────────
export type StepPlatform = "ios" | "android" | "unsupported";

export type StepConnectionStatus =
  | "unavailable"      // health service not present on this device/platform
  | "not_determined"   // permission never requested
  | "granted"
  | "denied"
  | "revoked";         // was connected before, access no longer present

// Android-only, extra granularity for the availability of Health Connect itself.
export type HealthConnectAvailability = "available" | "update_required" | "unavailable";

export type StepErrorReason =
  | "unavailable"          // service/platform not available
  | "permission_denied"
  | "permission_revoked"
  | "no_data"              // query ran but there are no samples (NOT the same as 0)
  | "sync_failed"          // a native/query error
  | "invalid_range"
  | "unknown";

export type StepResult =
  | { ok: true;  steps: number; from: string; to: string }
  | { ok: false; reason: StepErrorReason };

// ── Pure helpers (exported for tests) ─────────────────────────────────────────
export function stepPlatform(): StepPlatform {
  return Platform.OS === "ios" ? "ios" : Platform.OS === "android" ? "android" : "unsupported";
}

// Human name of the platform's health service (for copy + buttons).
export function healthServiceName(p: StepPlatform = stepPlatform()): string {
  return p === "ios" ? "Apple Health" : p === "android" ? "Health Connect" : "Health";
}

// Primary "connect" button label, platform-appropriate.
export function stepConnectLabel(p: StepPlatform = stepPlatform()): string {
  return `Connect ${healthServiceName(p)}`;
}

// Local-day window [midnight, now] in the DEVICE's timezone.
export function localDayRange(now: Date = new Date()): { start: Date; end: Date } {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  return { start, end: now };
}

export function isValidRange(start: Date, end: Date): boolean {
  const s = start?.getTime?.(), e = end?.getTime?.();
  return Number.isFinite(s) && Number.isFinite(e) && (s as number) < (e as number);
}

// Map an aggregate total to a StepResult. CRITICAL: null/undefined (unknown / no
// samples) is `no_data`, NOT 0 — only a real numeric total (including a genuine 0)
// becomes a success.
export function mapStepTotal(total: number | null | undefined, from: Date, to: Date): StepResult {
  if (total == null || !Number.isFinite(total)) return { ok: false, reason: "no_data" };
  return { ok: true, steps: Math.max(0, Math.round(total)), from: from.toISOString(), to: to.toISOString() };
}

// Map Health Connect's SDK status constants to our availability enum.
export function mapHealthConnectAvailability(
  raw: number,
  consts: { SDK_AVAILABLE: number; SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED: number },
): HealthConnectAvailability {
  if (raw === consts.SDK_AVAILABLE) return "available";
  if (raw === consts.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return "update_required";
  return "unavailable";
}

// ── Lazy, defensive native module loading ─────────────────────────────────────
// Requiring/using the native module can throw in Expo Go, in tests, or before the
// native config build lands — always guarded so the caller just sees "unavailable".
function loadHealthKit(): any | null {
  try { return require("@kingstinct/react-native-healthkit"); } catch { return null; }
}
function loadHealthConnect(): any | null {
  try { return require("react-native-health-connect"); } catch { return null; }
}

async function wasConnected(): Promise<boolean> {
  try { return (await AsyncStorage.getItem(CONNECTED_KEY)) === "1"; } catch { return false; }
}
async function setConnected(v: boolean): Promise<void> {
  try { v ? await AsyncStorage.setItem(CONNECTED_KEY, "1") : await AsyncStorage.removeItem(CONNECTED_KEY); } catch {}
}

// ── iOS — Apple HealthKit ─────────────────────────────────────────────────────
const ios = {
  async available(): Promise<boolean> {
    const hk = loadHealthKit();
    try { return !!hk && hk.isHealthDataAvailable(); } catch { return false; }
  },
  async status(): Promise<StepConnectionStatus> {
    const hk = loadHealthKit();
    if (!hk) return "unavailable";
    try {
      if (!hk.isHealthDataAvailable()) return "unavailable";
      // HealthKit hides READ authorization for privacy: getRequestStatusForAuthorization
      // tells us whether iOS would still show a prompt. "unnecessary" = already asked.
      const reqStatus = await hk.getRequestStatusForAuthorization({ toRead: [STEP_IDENTIFIER] });
      if (reqStatus === "shouldRequest" || reqStatus === 1) {
        return (await wasConnected()) ? "revoked" : "not_determined";
      }
      return "granted"; // best-effort: iOS won't reveal read-denial
    } catch { return "unavailable"; }
  },
  async requestPermission(): Promise<StepConnectionStatus> {
    const hk = loadHealthKit();
    if (!hk) return "unavailable";
    try {
      if (!hk.isHealthDataAvailable()) return "unavailable";
      await hk.requestAuthorization({ toRead: [STEP_IDENTIFIER] }); // READ only — never toShare
      await setConnected(true);
      return "granted";
    } catch { return "denied"; }
  },
  async steps(start: Date, end: Date): Promise<StepResult> {
    const hk = loadHealthKit();
    if (!hk) return { ok: false, reason: "unavailable" };
    try {
      // cumulativeSum aggregates + de-duplicates iPhone/Apple Watch step samples.
      const res = await hk.queryStatisticsForQuantity(
        STEP_IDENTIFIER, ["cumulativeSum"], { filter: { startDate: start, endDate: end }, unit: "count" },
      );
      return mapStepTotal(res?.sumQuantity?.quantity, start, end);
    } catch { return { ok: false, reason: "sync_failed" }; }
  },
  async openSettings(): Promise<void> {
    try { const { Linking } = require("react-native"); await Linking.openURL("x-apple-health://"); }
    catch { try { const { Linking } = require("react-native"); await Linking.openSettings(); } catch {} }
  },
};

// ── Android — Health Connect ──────────────────────────────────────────────────
const android = {
  async availability(): Promise<HealthConnectAvailability> {
    const hc = loadHealthConnect();
    if (!hc) return "unavailable";
    try {
      const raw = await hc.getSdkStatus();
      return mapHealthConnectAvailability(raw, hc.SdkAvailabilityStatus ?? { SDK_AVAILABLE: 3, SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED: 2 });
    } catch { return "unavailable"; }
  },
  async available(): Promise<boolean> {
    return (await this.availability()) === "available";
  },
  async status(): Promise<StepConnectionStatus> {
    const hc = loadHealthConnect();
    if (!hc) return "unavailable";
    try {
      if ((await this.availability()) !== "available") return "unavailable";
      await hc.initialize();
      const granted: any[] = (await hc.getGrantedPermissions()) ?? [];
      const has = granted.some(p => p?.recordType === "Steps" && p?.accessType === "read");
      if (has) return "granted";
      return (await wasConnected()) ? "revoked" : "not_determined";
    } catch { return "unavailable"; }
  },
  async requestPermission(): Promise<StepConnectionStatus> {
    const hc = loadHealthConnect();
    if (!hc) return "unavailable";
    try {
      if ((await this.availability()) !== "available") return "unavailable";
      await hc.initialize();
      const granted: any[] = (await hc.requestPermission([{ accessType: "read", recordType: "Steps" }])) ?? [];
      const has = granted.some(p => p?.recordType === "Steps" && p?.accessType === "read");
      await setConnected(has);
      return has ? "granted" : "denied";
    } catch { return "denied"; }
  },
  async steps(start: Date, end: Date): Promise<StepResult> {
    const hc = loadHealthConnect();
    if (!hc) return { ok: false, reason: "unavailable" };
    try {
      if ((await this.availability()) !== "available") return { ok: false, reason: "unavailable" };
      await hc.initialize();
      // COUNT_TOTAL aggregates + de-duplicates across valid Health Connect sources.
      const res = await hc.aggregateRecord({
        recordType: "Steps",
        timeRangeFilter: { operator: "between", startTime: start.toISOString(), endTime: end.toISOString() },
      });
      return mapStepTotal(res?.COUNT_TOTAL, start, end);
    } catch { return { ok: false, reason: "sync_failed" }; }
  },
  async openSettings(): Promise<void> {
    const hc = loadHealthConnect();
    try { await hc?.openHealthConnectSettings?.(); } catch {}
  },
};

// ── Public API ────────────────────────────────────────────────────────────────
export async function isStepTrackingAvailable(): Promise<boolean> {
  const p = stepPlatform();
  if (p === "ios") return ios.available();
  if (p === "android") return android.available();
  return false;
}

// Android-only extra: distinguishes install/update-required from plain unavailable.
export async function getHealthConnectAvailability(): Promise<HealthConnectAvailability> {
  return stepPlatform() === "android" ? android.availability() : "unavailable";
}

export async function getStepConnectionStatus(): Promise<StepConnectionStatus> {
  const p = stepPlatform();
  if (p === "ios") return ios.status();
  if (p === "android") return android.status();
  return "unavailable";
}

export async function requestStepPermission(): Promise<StepConnectionStatus> {
  const p = stepPlatform();
  if (p === "ios") return ios.requestPermission();
  if (p === "android") return android.requestPermission();
  return "unavailable";
}

export async function getStepsForDateRange(start: Date, end: Date): Promise<StepResult> {
  if (!isValidRange(start, end)) return { ok: false, reason: "invalid_range" };
  const p = stepPlatform();
  if (p === "ios") return ios.steps(start, end);
  if (p === "android") return android.steps(start, end);
  return { ok: false, reason: "unavailable" };
}

export async function getTodaySteps(): Promise<StepResult> {
  const { start, end } = localDayRange();
  return getStepsForDateRange(start, end);
}

export async function openHealthPermissionSettings(): Promise<void> {
  const p = stepPlatform();
  if (p === "ios") return ios.openSettings();
  if (p === "android") return android.openSettings();
}

// Android: open the Play Store listing for Health Connect so the user can install
// it (SDK_UNAVAILABLE) or update it (SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED).
// No-op on iOS (Apple Health ships with the OS).
export async function openHealthConnectInstall(): Promise<void> {
  if (stepPlatform() !== "android") return;
  try {
    const { Linking } = require("react-native");
    const id = "com.google.android.apps.healthdata";
    await Linking.openURL(`market://details?id=${id}`).catch(() =>
      Linking.openURL(`https://play.google.com/store/apps/details?id=${id}`),
    );
  } catch {}
}

// Stop Us+ from syncing and clear the local connection flag. System-level access
// (Apple Health / Health Connect) may still need to be revoked in device settings
// — that guidance is surfaced by the Settings UI in a later phase.
export async function disconnectStepTracking(): Promise<void> {
  await setConnected(false);
}
