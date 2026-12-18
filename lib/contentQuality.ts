/**
 * Content quality checks for devotionals, tips and actions.
 *
 * ── Why this is code rather than a review pass ──────────────────────────────
 *
 * The failure mode this catches is not wrongness, it is thinness. A tip like
 * "Turn off notifications until lunch." is not incorrect — it is 35 characters
 * that tell a person what to do and never why it matters, and there is no way
 * to notice a hundred of those by reading. Length, vagueness and repetition are
 * measurable, so they are measured.
 *
 * Nothing here judges whether a sentence is GOOD. It flags what is worth a
 * human look, which is a different and more honest job.
 */

export type QualityIssue =
  | "too-short"
  | "too-long"
  | "too-many-sentences"
  | "no-reason-given"
  | "vague-instruction"
  | "repeats-devotional"
  | "duplicate"
  | "near-duplicate";

export type QualityFinding = { key: string; issue: QualityIssue; detail: string };

/** Below this, a tip cannot have said why it matters. */
export const MIN_TIP_CHARS = 140;
/** An action names one concrete step; it needs less room than a tip. */
export const MIN_ACTION_CHARS = 90;

/**
 * A devotional's floor, lowered from 240 when the restatements came out.
 *
 * Most devotionals used to open by repeating the verse the reader had just
 * been shown on the previous slide. Removing that took roughly a sentence off
 * every one of them without removing any teaching — so the same lesson now
 * occupies fewer characters, and a floor calibrated against the padded version
 * would fail content that got better.
 *
 * `MIN_DEVOTIONAL_SENTENCES` is the check that actually catches thinness now:
 * a devotional has to develop something, and three sentences is the least that
 * can.
 */
export const MIN_DEVOTIONAL_CHARS = 190;
export const MIN_DEVOTIONAL_SENTENCES = 3;

/**
 * CARRY — the takeaway, and a different thing from the old TIP.
 *
 * A tip was guidance that had to say why it worked, which is why its floor was
 * 140 characters. CARRY is not guidance: it is one or two sentences a person
 * can hold in their head until the evening, and the failure it has to be
 * guarded against is the opposite one — a second devotional, or the first one
 * compressed.
 *
 * So the bounds run both ways, sentences are capped, and `repeats-devotional`
 * exists at all.
 */
export const MIN_CARRY_CHARS = 60;
export const MAX_CARRY_CHARS = 220;
export const MAX_CARRY_SENTENCES = 3;

/** Above this shared run of words, a carry is reproducing its devotional. */
export const CARRY_DEVOTIONAL_RUN = 8;

/**
 * Openings and phrasings that instruct without teaching.
 *
 * Each of these was chosen because it can be followed without the reader
 * understanding anything new — the exact quality the rewrite is meant to remove.
 */
export const VAGUE_PATTERNS: readonly RegExp[] = [
  /^be (thankful|positive|kind|patient|present|honest|humble|grateful)\b/i,
  /^stay (positive|focused|calm|strong)\b/i,
  /^(just )?(try|remember) to\b/i,
  /^message someone\b/i,
  /^think about (it|this)\b/i,
  /^do (something|one thing) (nice|good|kind)\b/i,
  /^make time for\b/i,
  /^don't forget to\b/i,
];

/** Words that signal a reason is being given rather than an order. */
const REASON_MARKERS = [
  "because", "so that", "which is", "that is why", "the reason",
  "it works", "what happens", "why it", "otherwise", "means",
];

export function hasReason(text: string): boolean {
  const t = text.toLowerCase();
  return REASON_MARKERS.some((m) => t.includes(m)) || t.split(/(?<=\.)\s+/).length >= 3;
}

export function isVague(text: string): boolean {
  return VAGUE_PATTERNS.some((re) => re.test(text.trim()));
}

/** Normalised for comparison — near-duplicates differ only in trivia. */
function normalise(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
}

/** Longest shared run of `n` words, used to catch templated writing. */
export function sharesPhrase(a: string, b: string, n = 6): string | null {
  const wa = normalise(a).split(" ");
  const seen = new Set<string>();
  for (let i = 0; i + n <= wa.length; i++) seen.add(wa.slice(i, i + n).join(" "));
  const wb = normalise(b).split(" ");
  for (let i = 0; i + n <= wb.length; i++) {
    const p = wb.slice(i, i + n).join(" ");
    if (seen.has(p)) return p;
  }
  return null;
}

export type AuditInput = {
  kind: "devotional" | "tip" | "carry" | "action";
  /**
   * `against` is the devotional this entry sits beside in the same Foundation.
   * Supplied for CARRY only, so the audit can catch a takeaway that is really
   * the devotional again in fewer words.
   */
  entries: readonly { key: string; text: string; against?: string }[];
  /** Phrases allowed to recur — direct scripture quotations, normally. */
  allowShared?: readonly string[];
};

/** Sentences, for the length checks that count them rather than characters. */
export function sentenceCount(text: string): number {
  return text.trim().split(/(?<=[.!?])\s+/).filter(s => s.trim().length > 1).length;
}

export function auditContent(input: AuditInput): QualityFinding[] {
  const min =
    input.kind === "devotional" ? MIN_DEVOTIONAL_CHARS
    : input.kind === "tip"      ? MIN_TIP_CHARS
    : input.kind === "carry"    ? MIN_CARRY_CHARS
    : MIN_ACTION_CHARS;

  const out: QualityFinding[] = [];
  const seen = new Map<string, string>();

  for (const { key, text, against } of input.entries) {
    const t = text.trim();
    if (t.length < min) {
      out.push({ key, issue: "too-short", detail: `${t.length} chars, minimum ${min}` });
    }
    if (isVague(t)) {
      out.push({ key, issue: "vague-instruction", detail: t.slice(0, 60) });
    }
    // A tip must say why; a devotional carries its reasoning by construction,
    // and an action is deliberately a single step.
    if (input.kind === "tip" && !hasReason(t)) {
      out.push({ key, issue: "no-reason-given", detail: "states what to do without why" });
    }
    // A devotional has to develop something rather than assert one thing.
    if (input.kind === "devotional" && sentenceCount(t) < MIN_DEVOTIONAL_SENTENCES) {
      out.push({ key, issue: "too-short",
                 detail: `${sentenceCount(t)} sentences, minimum ${MIN_DEVOTIONAL_SENTENCES}` });
    }
    // ── CARRY's bounds run both ways ────────────────────────────────────────
    if (input.kind === "carry") {
      if (t.length > MAX_CARRY_CHARS) {
        out.push({ key, issue: "too-long", detail: `${t.length} chars, maximum ${MAX_CARRY_CHARS}` });
      }
      if (sentenceCount(t) > MAX_CARRY_SENTENCES) {
        out.push({ key, issue: "too-many-sentences",
                   detail: `${sentenceCount(t)} sentences, maximum ${MAX_CARRY_SENTENCES}` });
      }
      // The defect this whole standard exists for: the devotional, again.
      const lifted = against ? sharesPhrase(t, against, CARRY_DEVOTIONAL_RUN) : null;
      if (lifted) {
        out.push({ key, issue: "repeats-devotional", detail: `shares "${lifted}" with its devotional` });
      }
    }
    const norm = normalise(t);
    const prior = seen.get(norm);
    if (prior) out.push({ key, issue: "duplicate", detail: `identical to ${prior}` });
    else seen.set(norm, key);
  }

  const allow = input.allowShared ?? [];
  for (let i = 0; i < input.entries.length; i++) {
    for (let j = i + 1; j < input.entries.length; j++) {
      const phrase = sharesPhrase(input.entries[i].text, input.entries[j].text);
      if (phrase && !allow.some((a) => phrase.includes(normalise(a)))) {
        out.push({
          key: input.entries[i].key,
          issue: "near-duplicate",
          detail: `shares "${phrase}" with ${input.entries[j].key}`,
        });
      }
    }
  }
  return out;
}
