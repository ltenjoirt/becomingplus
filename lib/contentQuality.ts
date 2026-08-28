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
  | "no-reason-given"
  | "vague-instruction"
  | "duplicate"
  | "near-duplicate";

export type QualityFinding = { key: string; issue: QualityIssue; detail: string };

/** Below this, a tip cannot have said why it matters. */
export const MIN_TIP_CHARS = 140;
/** An action names one concrete step; it needs less room than a tip. */
export const MIN_ACTION_CHARS = 90;
export const MIN_DEVOTIONAL_CHARS = 240;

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
  kind: "devotional" | "tip" | "action";
  entries: readonly { key: string; text: string }[];
  /** Phrases allowed to recur — direct scripture quotations, normally. */
  allowShared?: readonly string[];
};

export function auditContent(input: AuditInput): QualityFinding[] {
  const min =
    input.kind === "devotional" ? MIN_DEVOTIONAL_CHARS
    : input.kind === "tip"      ? MIN_TIP_CHARS
    : MIN_ACTION_CHARS;

  const out: QualityFinding[] = [];
  const seen = new Map<string, string>();

  for (const { key, text } of input.entries) {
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
