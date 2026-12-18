import {
  wrapText, layoutCard, layoutRows, CARD_SIZE, CARD_COLORS, CARD_BRAND,
  affirmationCard, verseCard, dayCard, statementCard, quoteCard,
  shareHeading, shareCaption, shareFilename,
} from "../lib/shareCard";

const mockShare = jest.fn();
jest.mock("react-native", () => ({
  Platform: { OS: "ios" },
  Share: {
    share: (...a: unknown[]) => mockShare(...a),
    dismissedAction: "dismissedAction",
    sharedAction: "sharedAction",
  },
}));

const mockWrite = jest.fn();
const mockDelete = jest.fn();
jest.mock("expo-file-system/legacy", () => ({
  cacheDirectory: "file:///cache/",
  writeAsStringAsync: (...a: unknown[]) => mockWrite(...a),
  deleteAsync: (...a: unknown[]) => mockDelete(...a),
}));

import { shareCardImage } from "../lib/shareImage";

/**
 * Sharing an affirmation.
 *
 * The behaviour under test is narrow and specific: what reaches the share sheet
 * must be an image FILE, not the words. Sending text was the previous
 * behaviour, and it is still the fallback, so the test that matters most is the
 * one asserting the affirmation is not in the payload when the image worked.
 */

const TEXT = "I am becoming more present with the people in front of me.";

beforeEach(() => {
  jest.clearAllMocks();
  mockShare.mockResolvedValue({ action: "sharedAction" });
  mockWrite.mockResolvedValue(undefined);
  mockDelete.mockResolvedValue(undefined);
});

describe("the card layout", () => {
  it("is a 1080 square", () => {
    expect(CARD_SIZE).toBe(1080);
    expect(layoutCard(TEXT).size).toBe(1080);
  });

  it("uses the card's own palette", () => {
    expect(CARD_COLORS.background).toBe("#0B0B0C");   // near-black
    expect(CARD_COLORS.heading).toBe("#55AEE3");      // muted blue
    expect(CARD_COLORS.affirmation).toBe("#FFFFFF");  // bold white
  });

  it("wraps on words, never mid-word", () => {
    const lines = wrapText(TEXT, 20);
    for (const l of lines) expect(l.length).toBeLessThanOrEqual(24);
    expect(lines.join(" ")).toBe(TEXT);
  });

  it("keeps a very long affirmation on the card", () => {
    const long = "I am becoming someone who listens before speaking, who chooses "
      + "patience when it costs something, and who returns to the same small "
      + "practice tomorrow whether or not today went the way I hoped it would.";
    const l = layoutCard(long);
    expect(l.lines.join(" ")).toBe(long);
    // Steps down rather than overflowing, and the block stays on the square.
    expect(l.fontSize).toBeLessThan(layoutCard("I am present.").fontSize);
    expect(l.lineY[l.lineY.length - 1]).toBeLessThan(CARD_SIZE);
    expect(l.lineY[0]).toBeGreaterThan(0);
  });

  it("centres the block whatever its length", () => {
    for (const t of ["I am present.", TEXT]) {
      const l = layoutCard(t);
      const top = l.lineY[0] - l.fontSize;
      const bottom = l.lineY[l.lineY.length - 1];
      const above = top, below = CARD_SIZE - bottom;
      // Roughly balanced — the optical centre sits slightly high on purpose.
      expect(Math.abs(above - below)).toBeLessThan(CARD_SIZE * 0.12);
    }
  });

  it("leaves room for the heading and the brand line", () => {
    const l = layoutCard(TEXT);
    expect(l.headingY).toBeLessThan(l.lineY[0] - l.fontSize);
    expect(l.brandY).toBeGreaterThan(l.lineY[l.lineY.length - 1]);
    expect(affirmationCard(TEXT).heading).toBe("SPEAK LIFE");
    expect(CARD_BRAND).toBe("Becoming+");
  });

  it("handles an empty affirmation without throwing", () => {
    expect(layoutCard("").lines).toEqual([]);
  });
});

describe("what actually reaches the share sheet", () => {
  const SPEC = affirmationCard(TEXT);
  const ok = { toPng: async () => "BASE64PNG", spec: SPEC, fallbackText: TEXT };

  it("attaches a PNG file, with a useful name", async () => {
    const res = await shareCardImage(ok);
    expect(res).toEqual({ ok: true, mode: "image", uri: `file:///cache/${SPEC.filename}` });
    expect(SPEC.filename).toBe("becoming-plus-speak-life.png");
    expect(mockWrite).toHaveBeenCalledWith(
      `file:///cache/${SPEC.filename}`, "BASE64PNG", { encoding: "base64" });
    const payload = mockShare.mock.calls[0][0];
    expect(payload.url).toBe(`file:///cache/${SPEC.filename}`);
  });

  it("does NOT put the affirmation in the message", async () => {
    // The whole point. The words are in the picture; repeating them as text is
    // what made the old share arrive as a grey bubble.
    await shareCardImage(ok);
    const payload = mockShare.mock.calls[0][0];
    expect(payload.message).toBe(SPEC.caption);
    expect(payload.message).not.toContain("I am becoming");
    expect(JSON.stringify(payload)).not.toContain(TEXT);
  });

  it("shares a file path, never base64 or a web URL", async () => {
    await shareCardImage(ok);
    const payload = mockShare.mock.calls[0][0];
    expect(payload.url.startsWith("file://")).toBe(true);
    expect(payload.url).not.toMatch(/^data:/);
    expect(payload.url).not.toMatch(/^https?:/);
    expect(payload.url).not.toContain("BASE64PNG");
  });

  it("strips a data: prefix if toDataURL returns one", async () => {
    await shareCardImage({ ...ok, toPng: async () => "data:image/png;base64,ABC123" });
    expect(mockWrite).toHaveBeenCalledWith(expect.any(String), "ABC123", { encoding: "base64" });
  });

  it("removes the temporary file after the sheet closes", async () => {
    await shareCardImage(ok);
    expect(mockDelete).toHaveBeenCalledWith(
      `file:///cache/${SPEC.filename}`, { idempotent: true });
    // Deleted AFTER sharing — doing it first hands over an empty attachment.
    expect(mockShare.mock.invocationCallOrder[0])
      .toBeLessThan(mockDelete.mock.invocationCallOrder[0]);
  });

  it("reports a dismissal without falling back to text", async () => {
    mockShare.mockResolvedValue({ action: "dismissedAction" });
    const res = await shareCardImage(ok);
    expect(res).toEqual({ ok: false, mode: "image" });
    expect(mockShare).toHaveBeenCalledTimes(1);   // not retried as text
  });
});

describe("falling back, but only as a last resort", () => {
  it("sends the words when the image cannot be rendered", async () => {
    const res = await shareCardImage({ toPng: async () => null, spec: affirmationCard(TEXT), fallbackText: TEXT });
    expect(res).toEqual({ ok: true, mode: "text" });
    expect(mockWrite).not.toHaveBeenCalled();
    expect(mockShare).toHaveBeenCalledWith({ message: TEXT });
  });

  it("sends the words when writing the file fails", async () => {
    mockWrite.mockRejectedValue(new Error("disk full"));
    const res = await shareCardImage({ toPng: async () => "B64", spec: affirmationCard(TEXT), fallbackText: TEXT });
    expect(res).toEqual({ ok: true, mode: "text" });
    expect(mockShare).toHaveBeenCalledWith({ message: TEXT });
  });

  it("sends the words when the renderer throws", async () => {
    const res = await shareCardImage({
      toPng: async () => { throw new Error("no native view"); },
      spec: affirmationCard(TEXT), fallbackText: TEXT,
    });
    expect(res).toEqual({ ok: true, mode: "text" });
  });

  it("tries the image first, every time", async () => {
    await shareCardImage({ toPng: async () => "B64", spec: affirmationCard(TEXT), fallbackText: TEXT });
    // One share call, and it carried a url — text was never attempted.
    expect(mockShare).toHaveBeenCalledTimes(1);
    expect(mockShare.mock.calls[0][0].url).toBeTruthy();
  });

  it("does not crash when the share sheet itself fails", async () => {
    mockShare.mockRejectedValue(new Error("no activity"));
    const res = await shareCardImage({ toPng: async () => null, spec: affirmationCard(TEXT), fallbackText: TEXT });
    expect(res).toEqual({ ok: false, mode: "text" });
  });
});

// ── Every share action goes through the one path ────────────────────────────

describe("all three shareable surfaces", () => {
  const CASES = [
    ["affirmation", affirmationCard(TEXT), "becoming-plus-speak-life.png",
     "A Speak Life reminder from Becoming+"],
    ["verse", verseCard("Let every man be swift to hear.", "James 1:19"),
     "becoming-plus-scripture.png", "Today's Scripture from Becoming+"],
    ["day", dayCard([{ label: "YOU'RE BECOMING", value: "Patient" }], "29 August 2026"),
     "becoming-plus-day.png", "A day from Becoming+"],
  ] as const;

  it.each(CASES)("%s attaches a PNG with a useful name", async (_n, spec, filename, caption) => {
    jest.clearAllMocks();
    mockShare.mockResolvedValue({ action: "sharedAction" });
    mockWrite.mockResolvedValue(undefined);
    const res = await shareCardImage({
      toPng: async () => "B64", spec, fallbackText: "fallback words",
    });
    expect(res).toEqual({ ok: true, mode: "image", uri: `file:///cache/${filename}` });
    expect(spec.filename).toBe(filename);
    const payload = mockShare.mock.calls[0][0];
    expect(payload.url).toBe(`file:///cache/${filename}`);
    // A separate caption, never the content itself.
    expect(payload.message).toBe(caption);
  });

  it.each(CASES)("%s never sends its content as the message", async (_n, spec) => {
    jest.clearAllMocks();
    mockShare.mockResolvedValue({ action: "sharedAction" });
    mockWrite.mockResolvedValue(undefined);
    const body = spec.body ?? spec.rows?.map((r) => r.value).join(" ") ?? "";
    await shareCardImage({ toPng: async () => "B64", spec, fallbackText: body });
    const payload = mockShare.mock.calls[0][0];
    if (body) expect(payload.message).not.toContain(body);
  });

  it.each(CASES)("%s falls back to words only when the image fails", async (_n, spec) => {
    jest.clearAllMocks();
    mockShare.mockResolvedValue({ action: "sharedAction" });
    const res = await shareCardImage({
      toPng: async () => null, spec, fallbackText: "the words",
    });
    expect(res).toEqual({ ok: true, mode: "text" });
    expect(mockShare).toHaveBeenCalledWith({ message: "the words" });
  });
});

describe("the screens use the shared path, not their own Share.share", () => {
  const fs = require("fs");
  const path = require("path");
  const read = (rel: string) => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");

  it.each([
    // The main screen shares its daily quote, speaker and all.
    ["app/(tabs)/index.tsx", "quoteCard"],
    // The Foundation shares its SPEAK LIFE affirmation under its own heading.
    ["app/today.tsx",        "statementCard"],
    ["app/devotional.tsx",   "verseCard"],
    ["app/daily-recap.tsx",  "dayCard"],
  ])("%s shares through shareCardImage", (rel, builder) => {
    const src = read(rel);
    expect(src).toContain("shareCardImage(");
    expect(src).toContain(builder);
    expect(src).toContain("<ShareCardImage");
    // The old direct call is gone: a screen that still called Share.share
    // itself would be sending text again.
    expect(src).not.toMatch(/Share\.share\(\{\s*message/);
  });

  it("leaves no plain-text-only share anywhere in the app", () => {
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(path.join(__dirname, "..", dir), { withFileTypes: true })) {
        const rel = `${dir}/${e.name}`;
        if (e.isDirectory()) { walk(rel); continue; }
        if (!/\.tsx?$/.test(e.name)) continue;
        // lib/shareImage is the one place allowed to call Share.share — it is
        // the shared path, and its text branch is the documented fallback.
        if (rel === "lib/shareImage.ts") continue;
        if (/Share\.share\(/.test(read(rel))) offenders.push(rel);
      }
    };
    ["app", "components", "lib"].forEach(walk);
    expect(offenders).toEqual([]);
  });
});

// ── The heading and caption follow the CONTENT, not the caller ──────────────
//
// The defect this pins: a card labelled TIP in the app was shared with the
// heading "SPEAK LIFE" and a Speak Life caption, because the builder hardcoded
// one kind for every Carry card. Heading, caption and filename now come from
// the kind, so they cannot disagree with each other or with the screen.

describe("every content type names itself correctly", () => {
  const EXPECTED = [
    ["thought",    "THOUGHT",    "A Thought for Today from Becoming+"],
    ["tip",        "TIP",        "A Tip of the Day from Becoming+"],
    ["speak_life", "SPEAK LIFE", "A Speak Life reminder from Becoming+"],
    ["scripture",  "SCRIPTURE",  "Today's Scripture from Becoming+"],
    ["devotional", "DEVOTIONAL", "Today's Devotional from Becoming+"],
    ["carry",      "CARRY",      "Today's Carry from Becoming+"],
    ["quote",      "WORDS TO CARRY", "Words to carry from Becoming+"],
  ] as const;

  it.each(EXPECTED)("%s heads the card and captions the share", (kind, heading, caption) => {
    expect(shareHeading(kind)).toBe(heading);
    expect(shareCaption(kind)).toBe(caption);
    const spec = statementCard(kind, "some words");
    expect(spec.heading).toBe(heading);
    expect(spec.caption).toBe(caption);
  });

  it.each(EXPECTED)("%s gets a filename of its own", (kind) => {
    expect(shareFilename(kind)).toMatch(/^becoming-plus-[a-z-]+\.png$/);
  });

  it("gives each kind a distinct filename, so one cannot overwrite another", () => {
    const names = EXPECTED.map(([k]) => shareFilename(k));
    expect(new Set(names).size).toBe(names.length);
  });

  it("sends a quote as a PNG file, with its speaker on the card", async () => {
    // The two things a shared quote must never lose: the image, and the person
    // who said it. Both are asserted against the REAL share payload rather
    // than against the spec that produced it.
    jest.clearAllMocks();
    mockShare.mockResolvedValue({ action: "sharedAction" });
    mockWrite.mockResolvedValue(undefined);

    const spec = quoteCard("By perseverance the snail reached the ark.", "Charles Spurgeon");
    expect(spec.heading).toBe("WORDS TO CARRY");
    expect(spec.body).toContain("By perseverance the snail reached the ark.");
    expect(spec.attribution).toBe("\u2014 Charles Spurgeon");

    await shareCardImage({
      toPng: async () => "B64", spec, fallbackText: "words and speaker",
    });

    const payload = mockShare.mock.calls[0][0];
    expect(payload.url).toBe("file:///cache/becoming-plus-words-to-carry.png");
    expect(payload.message).toBe("Words to carry from Becoming+");
    // The words travel in the picture, not in the message.
    expect(payload.message).not.toContain("snail");
    // And the file that was written is the PNG, from the base64 given.
    expect(mockWrite.mock.calls[0][0]).toBe("file:///cache/becoming-plus-words-to-carry.png");
    expect(mockWrite.mock.calls[0][1]).toBe("B64");
  });

  it("shares the reported example exactly as asked", async () => {
    // "TIP" in the app, shared as TIP — heading, words and caption.
    jest.clearAllMocks();
    mockShare.mockResolvedValue({ action: "sharedAction" });
    mockWrite.mockResolvedValue(undefined);

    const text = "When someone is talking to you, put your phone out of reach.";
    const spec = statementCard("tip", text);
    expect(spec.heading).toBe("TIP");
    expect(spec.body).toBe(text);

    await shareCardImage({ toPng: async () => "B64", spec, fallbackText: text });
    const payload = mockShare.mock.calls[0][0];
    expect(payload.url).toBe("file:///cache/becoming-plus-tip.png");
    expect(payload.message).toBe("A Tip of the Day from Becoming+");
    // Never the Speak Life wording, which is what it used to send.
    expect(payload.message).not.toContain("Speak Life");
    // And the words stay in the picture.
    expect(payload.message).not.toContain(text);
  });

  it("names each screen's card by what that screen actually shows", () => {
    const fs = require("fs");
    const path = require("path");
    const src = (rel: string) =>
      fs.readFileSync(path.join(__dirname, "..", rel), "utf8");

    // The main screen shows a quote, so it shares a quote — with the speaker,
    // which is the part a quote cannot be shared without.
    const main = src("app/(tabs)/index.tsx");
    expect(main).toContain("quoteCard(quote.text, quote.speaker)");
    expect(main).not.toContain("affirmationCard(");

    // The Foundation's SPEAK LIFE slide shares as SPEAK LIFE. Hardcoding one
    // heading for every card is the defect this whole section exists for.
    const today = src("app/today.tsx");
    expect(today).toContain('statementCard("speak_life", speakLifeCard.text)');

    // And the Saved page shares each entry as whatever it was saved as.
    expect(src("app/saved.tsx")).toContain("quoteCard(item.text, item.attribution)");
  });

  it("keeps the same square design whatever the kind", () => {
    // Only the words change — not the shape, the palette or the branding.
    for (const [kind] of EXPECTED) {
      const spec = statementCard(kind, "some words");
      expect(spec.rows).toBeUndefined();     // a statement, not a table
      expect(spec.body).toBe("some words");
    }
    expect(CARD_SIZE).toBe(1080);
    expect(CARD_BRAND).toBe("Becoming+");
  });
});
