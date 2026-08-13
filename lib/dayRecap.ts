import {
  formationSummary, reflectionSummaryRows, type TodayState,
} from "./todayFlow";
import { actionById } from "../constants/becomingActions";
import { longDateLabel } from "./calendarGrid";

// ─────────────────────────────────────────────────────────────────────────────
// A past day, read back.
//
// Pure and read-only. Nothing in this module can write — which is the point:
// the recap screen opens a day that is already finished, and opening it must
// not be able to touch what is stored there. The only argument is a TodayState
// the caller already has, and every return value is newly built.
// ─────────────────────────────────────────────────────────────────────────────

export type RecapSection = {
  /** Small uppercase label, in the existing Becoming+ eyebrow style. */
  label: string;
  value: string;
  /**
   * For reflection rows: the question this was an answer to, shown above it.
   *
   * A past reflection reads the way it was written — question, then answer —
   * rather than as a terse label the user never saw. Absent on formation rows,
   * which have no question.
   */
  question?: string;
};

/**
 * The formation, in the order it was built: who they chose to become, what
 * Scripture said about it, the truth they carried, and what they did.
 *
 * The order is the model — BECOME → RECEIVE → CARRY → LIVE — and every recap in
 * the app follows it, so a day reads the same way in the archive as it did the
 * morning it was built.
 *
 * "YOU'RE BECOMING" rather than "IDENTITY": the user chose a quality to
 * practice, not a label to wear. The stored field is still `identity` — the
 * wording changed, not the data.
 *
 * Sections with nothing recorded are OMITTED rather than shown empty. A label
 * over a blank line reads as a missing answer; leaving it out reads as a day
 * that got partway, which is the truth.
 */
export function recapSections(state: TodayState | null): RecapSection[] {
  if (!state) return [];
  const action = state.actionId ? actionById(state.actionId) : undefined;
  return [
    { label: "YOU'RE BECOMING", value: state.identity ?? "" },
    { label: "SCRIPTURE",       value: state.scriptureRef ?? "" },
    { label: "CARRYING",        value: state.truth ?? "" },
    { label: "TODAY'S ACTION",  value: action?.action ?? "" },
  ].filter(s => s.value.trim().length > 0);
}

/**
 * Was the formation finished that day?
 *
 * Delegates to the same `formationSummary` the Today card uses, so the recap
 * cannot disagree with what the user was shown at the time. Completion is
 * earned — receiving alone does not count.
 */
export function isFormationComplete(state: TodayState | null): boolean {
  if (!state) return false;
  return formationSummary(state).status === "complete";
}

/** Did this day record anything at all? */
export function hasRecord(state: TodayState | null): boolean {
  return recapSections(state).length > 0;
}

/**
 * The end-of-day reflection, if one was written. Never fabricated.
 *
 * Handles both shapes: the evening reflection, and the gratitude-shaped
 * questions it replaced. Days recorded under the old model still render
 * truthfully rather than appearing blank in the archive.
 */
const REFLECTION_LABELS: Record<string, string> = {
  didLiveItAnswer:   "LIVED IT",
  didLiveItNotes:    "WHY",
  memorableMoment:   "STOOD OUT",
  carryIntoTomorrow: "CARRYING",
};

export function reflectionSections(state: TodayState | null): RecapSection[] {
  const r = state?.reflection;
  if (!r) return [];
  return [
    // Question and answer, from the same prompts the reflection was written
    // against — so a day reads back exactly as it was asked.
    ...reflectionSummaryRows(r).map(row => ({
      label:    REFLECTION_LABELS[row.id] ?? row.id,
      question: row.question,
      value:    row.answer,
    })),
    // Legacy records, from the gratitude-shaped questions this replaced. They
    // keep their labels: their questions are not in EVENING_PROMPTS, and
    // inventing one would put words to an answer that never had them.
    { label: "GRATEFUL FOR",  value: r.grateful ?? "" },
    { label: "WHERE TO GROW", value: r.better ?? "" },
    { label: "SAW GOD",       value: r.sawGod ?? "" },
  ].filter(s => s.value.trim().length > 0);
}

// ── Sharing ──────────────────────────────────────────────────────────────────

/**
 * The shareable card.
 *
 * What is DELIBERATELY absent matters more than what is present: the end-of-day
 * reflection is a private journal and never leaves the device, and nothing here
 * carries a name, an account id, or a streak. The formation is the part of a day
 * a person might want to show someone.
 *
 * It shares the recap's labels and its order, so what someone sends looks like
 * the day they actually built.
 */
export function buildShareText(state: TodayState | null, dateKey: string): string {
  const sections = recapSections(state);
  if (sections.length === 0) return "";

  const lines = ["BECOMING+", "", longDateLabel(dateKey), ""];
  for (const s of sections) {
    lines.push(s.label, s.value, "");
  }
  lines.push("Becoming+");
  return lines.join("\n");
}

/** Fields that must never reach a shared card. Asserted in the tests. */
export const PRIVATE_FIELDS = [
  "didLiveItAnswer", "didLiveItNotes", "memorableMoment", "carryIntoTomorrow",
  "grateful", "better", "sawGod",
] as const;
