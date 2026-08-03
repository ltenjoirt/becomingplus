// ── Step Showdown — pure model (no Firestore) ─────────────────────────────────
// A head-to-head step challenge on its OWN data model (Firestore `stepChallenges`
// collection), separate from the generic challenges system. Both partners must
// accept before it becomes active; on activation ONE shared step-count window
// (startAtMs → endAtMs) is fixed and identical for both. Steps are only counted
// inside that exact window. This file owns the shape + pure window/winner math.
// ──────────────────────────────────────────────────────────────────────────────

export type StepWinnerRule = "highest_total" | "first_to_goal";

export type StepDurationPreset = "today" | "24h" | "3d" | "7d" | "custom";

// A challenge MODE bundles a winner rule + window semantics + goal expectations.
// versus = head-to-head (a winner/tie); coop = combined toward one shared goal.
export type StepMode = "first_to_goal" | "most_today" | "weekend" | "seven_day" | "walk_together";
export type StepChallengeKind = "versus" | "coop";

export type StepChallengeStatus =
  | "pending"              // created, waiting for both to accept
  | "active"               // both accepted, window running
  | "awaiting_final_sync"  // timer ended, waiting on final syncs (Phase 10)
  | "results_pending"      // final syncs in, computing (Phase 10)
  | "completed"
  | "expired_incomplete"
  | "declined";

export type StepChallenge = {
  id:             string;
  coupleId:       string;
  createdBy:      string;            // inviteCode of the creator
  participantIds: string[];          // [creatorCode, partnerCode]
  acceptedBy:     string[];          // inviteCodes that have accepted (creator auto-accepts)
  name:           string;
  mode:           StepMode;
  kind:           StepChallengeKind; // versus | coop (derived from mode)
  fixedWindow?:   boolean;           // true → window comes from creation (e.g. Weekend),
                                     // not from the moment both accept
  durationPreset: StepDurationPreset;
  durationMs:     number;            // for fixed presets; ignored when preset === "today"
  stepGoal:       number | null;     // versus: per-person goal; coop: COMBINED goal
  winnerRule:     StepWinnerRule;
  reward:         string | null;
  consequence:    string | null;
  wager:          string | null;
  status:         StepChallengeStatus;
  startAtMs:      number | null;     // set once, when both accept
  endAtMs:        number | null;     // set once, when both accept
  winnerId:       string | null;     // "tie" | inviteCode | null (set on finalize)
  finalTotals?:   Record<string, number>; // verified totals snapshot at finalize
  createdAt?:     any;               // serverTimestamp
  startedAt?:     any;               // serverTimestamp on activation
  completedAt?:   any;
};

const DAY = 86_400_000;

export const STEP_DURATIONS: { key: StepDurationPreset; label: string; ms: number }[] = [
  { key: "today", label: "Today",    ms: 0 },      // start → tonight's local midnight
  { key: "24h",   label: "24 Hours", ms: DAY },
  { key: "3d",    label: "3 Days",   ms: 3 * DAY },
  { key: "7d",    label: "7 Days",   ms: 7 * DAY },
  { key: "custom", label: "Custom",  ms: 0 },
];

export const STEP_WINNER_RULES: { key: StepWinnerRule; label: string }[] = [
  { key: "highest_total", label: "Highest total wins" },
  { key: "first_to_goal", label: "First to reach the goal wins" },
];

// ── Challenge modes ───────────────────────────────────────────────────────────
export type StepModeMeta = {
  key: StepMode;
  kind: StepChallengeKind;
  label: string;
  tagline: string;
  icon: string;              // Ionicons name
  needsGoal: boolean;        // a goal is required
  goalLabel?: string;        // label shown for the goal field
  goalPresets?: number[];    // suggested goals (last option is always "Custom" in UI)
  fixedWindow: boolean;      // window chosen at creation (Weekend) vs at acceptance
  winnerRule: StepWinnerRule;
};

export const STEP_MODES: StepModeMeta[] = [
  { key: "first_to_goal", kind: "versus", label: "First to Goal", tagline: "First to reach the step goal wins", icon: "flag-outline",
    needsGoal: true, goalLabel: "Step goal", goalPresets: [5000, 10000, 15000], fixedWindow: false, winnerRule: "first_to_goal" },
  { key: "most_today", kind: "versus", label: "Most Steps Today", tagline: "Most steps by tonight's midnight", icon: "sunny-outline",
    needsGoal: false, fixedWindow: false, winnerRule: "highest_total" },
  { key: "weekend", kind: "versus", label: "Weekend Showdown", tagline: "Most steps across the weekend", icon: "calendar-outline",
    needsGoal: false, fixedWindow: true, winnerRule: "highest_total" },
  { key: "seven_day", kind: "versus", label: "Seven-Day Challenge", tagline: "Most steps over seven days", icon: "timer-outline",
    needsGoal: false, fixedWindow: false, winnerRule: "highest_total" },
  { key: "walk_together", kind: "coop", label: "Walk Together", tagline: "Team up toward one shared goal", icon: "people-outline",
    needsGoal: true, goalLabel: "Combined goal", goalPresets: [20000, 40000, 50000, 75000, 100000], fixedWindow: false, winnerRule: "highest_total" },
];

export function modeMeta(mode: StepMode): StepModeMeta {
  return STEP_MODES.find(m => m.key === mode) ?? STEP_MODES[0];
}

// Duration (ms) applied when the window starts at acceptance (non-fixed modes).
export function modeDurationMs(mode: StepMode, customMs?: number): number {
  switch (mode) {
    case "most_today":     return 0;            // computeEndMs("today") → next midnight
    case "seven_day":      return 7 * DAY;
    case "first_to_goal":  return 7 * DAY;      // safety cap; normally ends when a goal is hit
    case "walk_together":  return customMs && customMs > 0 ? customMs : 7 * DAY;
    case "weekend":        return 3 * DAY;      // fixed window supplies real start/end
  }
}
export function modeDurationPreset(mode: StepMode): StepDurationPreset {
  return mode === "most_today" ? "today" : "custom";
}

// Upcoming weekend in LOCAL time: Friday 00:00 → Monday 00:00 (covers Fri/Sat/Sun).
export function computeWeekendWindow(nowMs: number): { startMs: number; endMs: number } {
  const d = new Date(nowMs);
  const day = d.getDay(); // 0=Sun … 6=Sat
  let toFri: number;
  if (day === 5) toFri = 0; else if (day === 6) toFri = -1; else if (day === 0) toFri = -2; else toFri = 5 - day;
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate() + toFri, 0, 0, 0, 0);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 3, 0, 0, 0, 0);
  return { startMs: start.getTime(), endMs: end.getTime() };
}

// End timestamp for a challenge. "today" runs to the NEXT local midnight; every
// other preset is start + durationMs.
export function computeEndMs(startMs: number, preset: StepDurationPreset, durationMs: number): number {
  if (preset === "today") {
    const d = new Date(startMs);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0).getTime();
  }
  return startMs + Math.max(0, durationMs);
}

// A timestamp counts only if it's inside [start, end).
export function isWithinWindow(tsMs: number, startMs: number | null, endMs: number | null): boolean {
  if (startMs == null || endMs == null) return false;
  return tsMs >= startMs && tsMs < endMs;
}

export function bothAccepted(c: Pick<StepChallenge, "participantIds" | "acceptedBy">): boolean {
  return c.participantIds.length > 0 && c.participantIds.every(p => c.acceptedBy.includes(p));
}

// A step challenge that is still "current" (occupies the couple's one active slot).
export function isLiveStatus(s: StepChallengeStatus): boolean {
  return s === "pending" || s === "active" || s === "awaiting_final_sync" || s === "results_pending";
}

// Human window label in the viewer's LOCAL timezone.
export function formatWindowLocal(startMs: number | null, endMs: number | null): string {
  if (startMs == null || endMs == null) return "";
  const opt: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" };
  return `${new Date(startMs).toLocaleString(undefined, opt)} → ${new Date(endMs).toLocaleString(undefined, opt)}`;
}

// ── Participant sync (Phase 7) ────────────────────────────────────────────────
// Each partner's device writes ONLY its own participant doc
// (stepChallenges/{id}/participants/{userId}) with a total it measured from its
// OWN local Health source over the shared window. Totals are monotonic (never
// decrease) and rate-limited. Unknown/erroring reads are NOT written (never 0).

export const STEP_SYNC_MIN_INTERVAL_MS = 60_000;   // don't write more than once/min
export const STEP_SYNC_POLL_INTERVAL_MS = 5 * 60_000; // background poll cadence
export const STEP_MAX_REASONABLE = 200_000;        // sanity cap on a single total

export type StepSource = "health" | "manual";

export type StepParticipant = {
  userId:       string;   // inviteCode; MUST equal the path segment (rules-enforced)
  coupleId:     string;
  challengeId:  string;
  steps:        number;
  source:       StepSource;
  windowStartMs: number;
  windowEndMs:   number;
  lastSyncAt?:  any;      // serverTimestamp
  updatedAt?:   any;      // serverTimestamp
};

// Clamp a measured total to a safe non-negative integer. Returns null for
// non-finite input so callers never write garbage (and never fabricate a 0).
export function sanitizeStepTotal(raw: unknown): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  return Math.min(STEP_MAX_REASONABLE, Math.max(0, Math.floor(raw)));
}

// Totals never decrease: keep the larger of the stored and the freshly measured
// value. (Downward corrections are a later, explicit phase.)
export function nextStepTotal(prev: number | null | undefined, measured: number): number {
  if (prev == null || !Number.isFinite(prev)) return measured;
  return Math.max(prev, measured);
}

// Throttle gate: allowed if we've never synced or enough time has elapsed.
export function shouldSyncNow(lastSyncMs: number | null | undefined, nowMs: number, minIntervalMs = STEP_SYNC_MIN_INTERVAL_MS): boolean {
  if (lastSyncMs == null) return true;
  return nowMs - lastSyncMs >= minIntervalMs;
}

// Only sync while the challenge is running (or in the final-sync grace window).
export function isSyncableStatus(s: StepChallengeStatus): boolean {
  return s === "active" || s === "awaiting_final_sync";
}

// Winner from verified totals (used by later phases; highest_total is exact,
// first_to_goal is approximated by who cleared the goal, tie-broken by total).
export function resolveStepWinner(
  a: { id: string; total: number }, b: { id: string; total: number },
  rule: StepWinnerRule, goal: number | null,
): string /* inviteCode */ | "tie" {
  if (rule === "first_to_goal" && goal != null) {
    const aHit = a.total >= goal, bHit = b.total >= goal;
    if (aHit !== bHit) return aHit ? a.id : b.id;
  }
  if (a.total === b.total) return "tie";
  return a.total > b.total ? a.id : b.id;
}

// ── Live display helpers (Phase 8) ────────────────────────────────────────────

export function firstName(name: string | null | undefined): string {
  return (name ?? "").trim().split(/\s+/)[0] || "Partner";
}

// Rough distance from steps (avg stride ≈ 0.762 m). Returned in kilometres.
export function stepsToDistanceKm(steps: number | null | undefined): number | null {
  if (typeof steps !== "number" || !Number.isFinite(steps)) return null;
  return (steps * 0.762) / 1000;
}
export function formatDistanceKm(km: number | null): string {
  if (km == null) return "";
  return `${km.toFixed(km >= 10 ? 0 : 1)} km`;
}

// Progress fraction 0..1. With a goal → progress toward the goal. Without one →
// progress relative to whoever is ahead (so bars are comparable).
export function percentComplete(steps: number | null, goal: number | null, otherSteps: number | null): number {
  if (steps == null || !Number.isFinite(steps)) return 0;
  if (goal && goal > 0) return Math.max(0, Math.min(1, steps / goal));
  const denom = Math.max(steps, otherSteps ?? 0, 1);
  return Math.max(0, Math.min(1, steps / denom));
}

// Leader / margin between two partners' current totals. A null total means that
// partner hasn't synced yet → not comparable (blank).
export function leaderSummary(
  a: { id: string; name: string; total: number | null },
  b: { id: string; name: string; total: number | null },
): { leaderId: string | null; tie: boolean; diff: number; text: string } {
  if (a.total == null || b.total == null) return { leaderId: null, tie: false, diff: 0, text: "" };
  if (a.total === b.total) return { leaderId: null, tie: true, diff: 0, text: "Tie" };
  const [hi, lo] = a.total > b.total ? [a, b] : [b, a];
  const diff = (hi.total as number) - (lo.total as number);
  return { leaderId: hi.id, tie: false, diff, text: `${firstName(hi.name)} winning by ${diff.toLocaleString()} ${diff === 1 ? "step" : "steps"}` };
}

export function isEnded(nowMs: number, endMs: number | null): boolean {
  return endMs != null && nowMs >= endMs;
}

// Deterministic completion test used by both the live screen and finalize:
// a challenge is done when its time window ends, OR (First to Goal) someone
// reaches the goal, OR (Walk Together) the COMBINED total reaches the goal.
// Missing totals count as 0 (never trigger a goal early).
export function shouldFinalize(
  c: Pick<StepChallenge, "participantIds" | "endAtMs" | "stepGoal" | "kind" | "mode">,
  totalsByCode: Record<string, number | null | undefined>,
  nowMs: number,
): boolean {
  if (c.endAtMs != null && nowMs >= c.endAtMs) return true;
  const goal = c.stepGoal;
  if (goal && goal > 0) {
    const vals = c.participantIds.map(code => totalsByCode[code] ?? 0);
    if (c.kind === "coop") return vals.reduce((a, b) => a + b, 0) >= goal;
    if (c.mode === "first_to_goal") return Math.max(0, ...vals) >= goal;
  }
  return false;
}

// Combined co-op progress: total, %, remaining, and each partner's contribution.
export function combinedProgress(
  c: Pick<StepChallenge, "participantIds" | "stepGoal">,
  totalsByCode: Record<string, number | null | undefined>,
): { combined: number; goal: number; pct: number; remaining: number; contributions: { code: string; steps: number | null; share: number }[] } {
  const goal = c.stepGoal ?? 0;
  const combined = c.participantIds.reduce((a, code) => a + (totalsByCode[code] ?? 0), 0);
  const pct = goal > 0 ? Math.max(0, Math.min(1, combined / goal)) : 0;
  const remaining = goal > 0 ? Math.max(0, goal - combined) : 0;
  const contributions = c.participantIds.map(code => {
    const raw = totalsByCode[code];
    const steps = typeof raw === "number" ? raw : null;
    return { code, steps, share: combined > 0 ? (steps ?? 0) / combined : 0 };
  });
  return { combined, goal, pct, remaining, contributions };
}

// "Synced just now" / "Synced 3m ago" / "Not synced yet".
export function formatSyncedAgo(lastMs: number | null | undefined, nowMs: number): string {
  if (lastMs == null) return "Not synced yet";
  const s = Math.max(0, Math.floor((nowMs - lastMs) / 1000));
  if (s < 5) return "Synced just now";
  if (s < 60) return `Synced ${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `Synced ${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `Synced ${h}h ago`;
  return `Synced ${Math.floor(h / 24)}d ago`;
}

// Human countdown to the end of the challenge.
export function formatRemaining(ms: number): string {
  if (ms <= 0) return "Ended";
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}
