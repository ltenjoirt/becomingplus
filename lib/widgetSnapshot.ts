// ─────────────────────────────────────────────────────────────────────────────
// The Lock Screen widget's view of today.
//
// A SNAPSHOT, not a database. The widget extension gets four small values and
// nothing else — no history, no Scripture text, no action, no reflection. What
// is deliberately absent is the point: a widget that could read the whole day
// record would put a private journal on a lock screen.
//
// Pure and dependency-free, so the rule that matters most — a day that is not
// today shows nothing — is a function that can be tested rather than a
// behaviour that has to be observed on a device.
// ─────────────────────────────────────────────────────────────────────────────

import type { TodayState } from "./todayFlow";

export type WidgetStatus =
  /** Nothing recorded for today yet. The widget invites, it does not report. */
  | "empty"
  /** A Foundation is under way — there is at least an identity. */
  | "building"
  /** GO LIVE IT was pressed. Frozen for the rest of the local day. */
  | "complete";

/**
 * One CARRY IT WITH YOU prompt, and the local hour it takes over at.
 *
 * The app decides both. Nothing is derived here or in Swift: the widget is
 * handed a small schedule and draws whichever line the clock has reached, so
 * the words on the Lock Screen are always words the Carry feed is showing
 * inside the app.
 */
export type WidgetCarryPrompt = {
  /** Local hour, 0-23. */
  hour: number;
  text: string;
};

export type WidgetSnapshot = {
  /** Local YYYY-MM-DD the values belong to. The widget's own staleness check. */
  date: string;
  /** BECOME. Empty until the user has chosen. */
  identity: string;
  /** CARRY. Empty until it has been saved. */
  carryTruth: string;
  /**
   * The day's Carry prompts, in the order the app shows them.
   *
   * NOT private, and not the whole feed: Scripture is filtered out before it
   * reaches here, exactly as it always has been. These are Becoming+'s own
   * short lines for the identity the user chose.
   */
  carry: WidgetCarryPrompt[];
  status: WidgetStatus;
};

/** The brand line. Kept here so the widget and the app agree. */
export const WIDGET_BRAND = "BECOMING+";

/**
 * The label over the identity — the same words the Foundation recap uses.
 *
 * Never "BEING": the user chose a quality to practice today, not a label to
 * wear, and the widget is the surface they see most often.
 */
export const WIDGET_IDENTITY_LABEL = "YOU'RE BECOMING";

/** What the widget asks before there is a Foundation. */
export const WIDGET_EMPTY_PROMPT = "Who do you need to become today?";
export const WIDGET_EMPTY_HINT   = "Tap to build today's Foundation.";

/**
 * How much of a truth a Lock Screen rectangle can hold.
 *
 * Truncating is better than shrinking: iOS will keep scaling text down until it
 * is unreadable, and a truth nobody can read at a glance has failed at the one
 * thing this widget is for. Ellipsis, not 8pt type.
 */
export const WIDGET_TRUTH_MAX = 90;

export const EMPTY_SNAPSHOT: WidgetSnapshot = {
  date: "", identity: "", carryTruth: "", carry: [], status: "empty",
};

/** Trim to a whole word where possible, then ellipsis. */
export function truncateTruth(text: string, max = WIDGET_TRUTH_MAX): string {
  const t = text.trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

/**
 * Today's snapshot, from today's record.
 *
 * `todayKey` is passed in rather than read from a clock so the caller owns
 * "what day is it" — the same local date key the rest of the app runs on.
 *
 * A record for any other date yields the EMPTY snapshot. Yesterday's truth on
 * this morning's lock screen would be a small lie the user cannot correct, and
 * the widget has no way to know the difference unless this refuses to hand it
 * over.
 */
export function widgetSnapshotFor(
  state: TodayState | null | undefined,
  todayKey: string,
  /**
   * The day's Carry prompts, built by the caller from the app's own feed.
   *
   * Passed IN rather than derived here on purpose: this module reports what was
   * saved and selects nothing, which is what keeps the widget incapable of
   * showing a thought the app is not also showing.
   */
  carry: readonly WidgetCarryPrompt[] = [],
): WidgetSnapshot {
  if (!state || state.date !== todayKey) return { ...EMPTY_SNAPSHOT, date: todayKey };

  const identity   = state.identity?.trim() ?? "";
  const carryTruth = truncateTruth(state.truth ?? "");
  const status: WidgetStatus =
    state.livedAt ? "complete"
    : identity || carryTruth ? "building"
    : "empty";

  return {
    date: todayKey, identity, carryTruth, status,
    // No identity means no Foundation, and a prompt for a word nobody chose
    // would be exactly the untethered motivation this feature is not.
    carry: identity
      ? carry.map(p => ({ hour: p.hour, text: truncateTruth(p.text) }))
      : [],
  };
}

/** True when two snapshots would render identically — the refresh guard. */
export function snapshotsEqual(a: WidgetSnapshot, b: WidgetSnapshot): boolean {
  return a.date === b.date
    && a.identity === b.identity
    && a.carryTruth === b.carryTruth
    && a.status === b.status
    && a.carry.length === b.carry.length
    && a.carry.every((p, i) => p.hour === b.carry[i].hour && p.text === b.carry[i].text);
}

/**
 * What the widget draws, resolved here rather than in Swift.
 *
 * Keeping the wording on this side means the empty state, the truncation and
 * the labels can be tested, and changing them never needs a native build.
 *
 * ── The identity leads ───────────────────────────────────────────────────────
 *
 * `headline` is what the user is practicing today; the truth is `body`, under
 * it. That is the hierarchy on purpose: the identity is the decision they made
 * this morning and are carrying all day, and the truth reminds them why. A
 * Foundation with an identity and no truth yet still shows the identity —
 * there is already something worth glancing at.
 *
 * It never becomes a miniature Foundation. Scripture and the action are not
 * here at any size.
 */
export type WidgetLines = {
  brand: string;
  /** Small label above the headline. Empty in the prompt state. */
  label: string;
  /** The strongest line: the identity, or the question that asks for one. */
  headline: string;
  /** Secondary: the carried truth, or the tap hint. May be empty. */
  body: string;
};

/**
 * @param atHour the local hour being drawn. Omitted means the morning: the
 *               truth the user accepted at CARRY. As the day passes each Carry
 *               prompt takes over in turn, so the Lock Screen keeps saying
 *               something about the same identity rather than one line the user
 *               stopped reading before lunch.
 */
export function widgetLines(s: WidgetSnapshot, atHour?: number): WidgetLines {
  if (!s.identity) {
    return {
      brand: WIDGET_BRAND, label: "",
      headline: WIDGET_EMPTY_PROMPT, body: WIDGET_EMPTY_HINT,
    };
  }
  return {
    brand:    WIDGET_BRAND,
    label:    WIDGET_IDENTITY_LABEL,
    // As the user chose it. The label above carries the emphasis.
    headline: s.identity,
    body:     activeCarryPrompt(s, atHour)?.text ?? s.carryTruth,
  };
}

/**
 * The prompt in force at a given hour, or null before the first one.
 *
 * The LAST prompt whose hour has passed wins, so a widget woken at 9pm shows
 * the evening line rather than replaying the morning's.
 */
export function activeCarryPrompt(
  s: WidgetSnapshot,
  atHour?: number,
): WidgetCarryPrompt | null {
  if (atHour === undefined || !s.carry.length) return null;
  let active: WidgetCarryPrompt | null = null;
  for (const p of s.carry) if (p.hour <= atHour) active = p;
  return active;
}

/**
 * Where tapping the widget goes.
 *
 * With no Foundation yet, straight to its first step — the widget asked who
 * they need to become, so it opens where that is answered. With one under way
 * or finished, the Today screen, which is where the day already is. Both are
 * existing routes; neither guesses at a step the user has not reached.
 */
export const WIDGET_LINK_TODAY = "becomingplus://today";
export const WIDGET_LINK_START = "becomingplus://today?step=become";

export function widgetDeepLink(s: WidgetSnapshot): string {
  return s.identity ? WIDGET_LINK_TODAY : WIDGET_LINK_START;
}
