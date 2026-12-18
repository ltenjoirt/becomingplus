// ─────────────────────────────────────────────────────────────────────────────
// Shareable cards, as pure layout.
//
// Sharing used to send the affirmation as plain text, which arrives in Messages
// as a grey bubble reading "I am becoming more present… Becoming+" — the words
// without the thing that made them worth sending.
//
// So the card is drawn as a real 1080×1080 PNG and attached as an image. This
// module owns the arithmetic of that drawing — how the words wrap, how big they
// are, where each line sits — kept apart from the component so it can be
// checked directly, at every length, without rendering anything.
//
// ── Why the type sizes step down ────────────────────────────────────────────
//
// A fixed size either clips a long affirmation or leaves a short one lost in
// the middle of a very large square. The steps mirror what the in-app card
// already does (`prompt` / `promptLong`), so a shared image and the screen it
// came from read as the same object.
// ─────────────────────────────────────────────────────────────────────────────

/** Square, and large enough that Messages shows it crisply. */
export const CARD_SIZE = 1080;

/** The palette, fixed rather than themed: a shared image has no dark mode. */
export const CARD_COLORS = {
  /** Near-black, matching the app's own dark ground. */
  background: "#0B0B0C",
  /** Muted blue, as the in-app SPEAK LIFE heading is. */
  heading: "#55AEE3",
  affirmation: "#FFFFFF",
  brand: "#6B6B73",
} as const;

export const CARD_BRAND = "Becoming+";

/**
 * One card, described.
 *
 * Every shareable surface in the app produces one of these, so there is a
 * single renderer, a single export path and a single share call — rather than
 * each screen inventing its own graphic and its own Share.share.
 */
export type ShareCardSpec = {
  /** Small caps, muted blue. What kind of thing this is. */
  heading: string;
  /** The large centred statement. Used unless `rows` is given. */
  body?: string;
  /** A smaller line beneath the body — a citation, usually. */
  attribution?: string | null;
  /** Label/value pairs, for a summary card rather than a single statement. */
  rows?: { label: string; value: string }[];
  /** What the file is called when it arrives. */
  filename: string;
  /** The short caption sent ALONGSIDE the image, never instead of it. */
  caption: string;
};

/** Side margins. The narrow measure is the design: a short line reads slower. */
const SIDE_PADDING = 110;
const USABLE = CARD_SIZE - SIDE_PADDING * 2;

/**
 * Roughly how wide a character is at a given size, for this weight.
 *
 * An approximation on purpose: there is no text measurement available outside a
 * render, and a slightly conservative constant wraps a little early rather than
 * overflowing the square — which is the failure that would actually be visible.
 */
const CHAR_WIDTH_RATIO = 0.52;

/** The type steps, largest first. The first that fits is used. */
const SIZES = [
  { fontSize: 76, lineHeight: 96 },
  { fontSize: 64, lineHeight: 82 },
  { fontSize: 54, lineHeight: 70 },
  { fontSize: 46, lineHeight: 60 },
  { fontSize: 38, lineHeight: 50 },
] as const;

/** Beyond this the card would look like a paragraph rather than a statement. */
const MAX_LINES = 9;

/** Greedy wrap at a character budget. A word longer than a line still gets one. */
export function wrapText(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const candidate = line ? `${line} ${w}` : w;
    if (candidate.length <= maxChars || !line) line = candidate;
    else { lines.push(line); line = w; }
  }
  if (line) lines.push(line);
  return lines;
}

export type CardLayout = {
  size: number;
  fontSize: number;
  lineHeight: number;
  lines: string[];
  /** Baseline y for each line, centred as a block. */
  lineY: number[];
  headingY: number;
  brandY: number;
};

/**
 * Lay the affirmation out on the square.
 *
 * Picks the largest type size whose wrap fits, then centres the block —
 * measured from the block's own height, so a one-line card and a five-line card
 * are both optically centred rather than both starting at the same y.
 */
export function layoutCard(text: string, size = CARD_SIZE): CardLayout {
  const scale = size / CARD_SIZE;
  const usable = USABLE * scale;

  let chosen = SIZES[SIZES.length - 1];
  let lines = wrapText(text, Math.max(8, Math.floor(usable / (chosen.fontSize * scale * CHAR_WIDTH_RATIO))));
  for (const s of SIZES) {
    const maxChars = Math.max(8, Math.floor(usable / (s.fontSize * scale * CHAR_WIDTH_RATIO)));
    const candidate = wrapText(text, maxChars);
    if (candidate.length <= MAX_LINES) { chosen = s; lines = candidate; break; }
  }

  const fontSize = Math.round(chosen.fontSize * scale);
  const lineHeight = Math.round(chosen.lineHeight * scale);
  const blockHeight = lines.length * lineHeight;
  // The optical centre sits a little above the true middle, because the brand
  // line below carries visual weight the heading above it does not.
  const top = (size - blockHeight) / 2 - size * 0.015;

  return {
    size,
    fontSize,
    lineHeight,
    lines,
    // Baselines, so the first line's ascender starts at `top`.
    lineY: lines.map((_, i) => Math.round(top + lineHeight * i + fontSize)),
    headingY: Math.round(size * 0.16),
    brandY: Math.round(size * 0.90),
  };
}


// ── The cards the app can share ──────────────────────────────────────────────
//
// Builders rather than literals: each screen hands over its own content and
// gets back a spec, so the wording and the filename for a kind of card live in
// one place instead of at every call site.

/**
 * Every kind of card the app can share, and what each is called.
 *
 * One table rather than a builder per kind, because the bug this replaced was
 * exactly a mismatch between them: a TIP shared as "SPEAK LIFE" because the
 * builder hardcoded one heading for every Carry card. Heading, caption and
 * filename now travel together, so a new kind cannot be added with only two of
 * the three filled in.
 *
 * The headings match the labels the app already shows on the card itself
 * (CARRY_LABELS for the Carry feed, the slide labels for the Foundation), so a
 * shared image says the same word the screen it came from did.
 */
export type ShareCardKind =
  | "thought" | "tip" | "speak_life" | "quote"
  | "scripture" | "devotional" | "carry" | "day";

const KINDS: Record<ShareCardKind, { heading: string; caption: string; filename: string }> = {
  thought:    { heading: "THOUGHT",    caption: "A Thought for Today from Becoming+",
                filename: "becoming-plus-thought.png" },
  tip:        { heading: "TIP",        caption: "A Tip of the Day from Becoming+",
                filename: "becoming-plus-tip.png" },
  speak_life: { heading: "SPEAK LIFE", caption: "A Speak Life reminder from Becoming+",
                filename: "becoming-plus-speak-life.png" },
  // The main screen's featured content. The heading is the one the card shows.
  quote:      { heading: "WORDS TO CARRY", caption: "Words to carry from Becoming+",
                filename: "becoming-plus-words-to-carry.png" },
  scripture:  { heading: "SCRIPTURE",  caption: "Today's Scripture from Becoming+",
                filename: "becoming-plus-scripture.png" },
  devotional: { heading: "DEVOTIONAL", caption: "Today's Devotional from Becoming+",
                filename: "becoming-plus-devotional.png" },
  carry:      { heading: "CARRY",      caption: "Today's Carry from Becoming+",
                filename: "becoming-plus-carry.png" },
  day:        { heading: "",           caption: "A day from Becoming+",
                filename: "becoming-plus-day.png" },
};

/** What a kind is called on the shared image. Exported for tests and callers. */
export const shareHeading  = (kind: ShareCardKind) => KINDS[kind].heading;
export const shareCaption  = (kind: ShareCardKind) => KINDS[kind].caption;
export const shareFilename = (kind: ShareCardKind) => KINDS[kind].filename;

/**
 * A single statement — whatever kind it is.
 *
 * The kind is passed in rather than assumed: the Carry feed shows THOUGHT, TIP
 * and SPEAK LIFE through one component, and sharing any of them as "SPEAK LIFE"
 * was the defect.
 */
export function statementCard(
  kind: Exclude<ShareCardKind, "day">,
  text: string,
  attribution?: string | null,
): ShareCardSpec {
  const k = KINDS[kind];
  return {
    heading: k.heading,
    body: text,
    attribution: attribution ?? null,
    filename: k.filename,
    caption: k.caption,
  };
}

/** A Speak Life affirmation. Kept for callers that know their kind already. */
export function affirmationCard(text: string): ShareCardSpec {
  return statementCard("speak_life", text);
}

/**
 * A Words to Carry quote, with the person who said it.
 *
 * The attribution is not optional here: a quote card without its speaker is the
 * thing this feature exists to avoid producing, and the shared image is the
 * copy most likely to be read by someone who never opens the app.
 */
export function quoteCard(text: string, speaker: string): ShareCardSpec {
  return statementCard("quote", `\u201C${text.trim()}\u201D`, `\u2014 ${speaker.trim()}`);
}

/** Today's Scripture, with its citation. */
export function verseCard(verse: string, reference: string): ShareCardSpec {
  return statementCard("scripture", `\u201C${verse.trim()}\u201D`, reference.trim() || null);
}

/**
 * A finished day.
 *
 * The rows come from `recapSections`, which already excludes the reflection
 * answers — see PRIVATE_FIELDS in lib/dayRecap. A shared image must not carry
 * anything the text share would not.
 */
export function dayCard(
  rows: { label: string; value: string }[],
  dateLabel: string,
): ShareCardSpec {
  return {
    heading: dateLabel.toUpperCase(),
    rows,
    filename: shareFilename("day"),
    caption: shareCaption("day"),
  };
}

export type RowLayout = {
  size: number;
  headingY: number;
  brandY: number;
  rows: { label: string; value: string; labelY: number; valueY: number; fontSize: number }[];
};

/** Lay out a summary card: small label, larger value, repeated down the square. */
export function layoutRows(
  rows: { label: string; value: string }[],
  size = CARD_SIZE,
): RowLayout {
  const scale = size / CARD_SIZE;
  const usable = (CARD_SIZE - 110 * 2) * scale;

  // One size for every value, chosen so the longest still fits its lines.
  const fontSize = rows.length > 3 ? Math.round(34 * scale) : Math.round(40 * scale);
  const lineHeight = Math.round(fontSize * 1.3);
  const gap = Math.round(46 * scale);

  const wrapped = rows.map((r) => ({
    ...r,
    lines: wrapText(r.value, Math.max(8, Math.floor(usable / (fontSize * CHAR_WIDTH_RATIO)))),
  }));
  const blockHeight = wrapped.reduce(
    (h, r) => h + Math.round(26 * scale) + r.lines.length * lineHeight + gap, 0) - gap;
  let y = (size - blockHeight) / 2;

  const out: RowLayout["rows"] = [];
  for (const r of wrapped) {
    const labelY = Math.round(y + 22 * scale);
    const valueY = Math.round(labelY + lineHeight);
    out.push({ label: r.label, value: r.lines.join(" "), labelY, valueY, fontSize });
    y += Math.round(26 * scale) + r.lines.length * lineHeight + gap;
  }
  return {
    size,
    headingY: Math.round(size * 0.13),
    brandY: Math.round(size * 0.92),
    rows: out,
  };
}
