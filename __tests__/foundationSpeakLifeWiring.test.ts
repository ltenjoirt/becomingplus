/**
 * Where the Foundation's affirmation comes from, and what happens to it.
 *
 * The slide is presentation (see foundationSpeakLife.test.tsx). This is the
 * half that decides WHICH affirmation, saves the progress marker, and hands the
 * card to the share path — the parts that would let SPEAK LIFE quietly become
 * generic, or a resumed day silently reset.
 */
import fs from "fs";
import path from "path";

import { carryFeedFor, carryPieceId } from "../lib/carryFeed";
import { IDENTITY_WORDS } from "../constants/todayContent";
import { statementCard, shareFilename, shareCaption, shareHeading } from "../lib/shareCard";

const read = (rel: string) => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");
const code = (rel: string) =>
  read(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const DATE = "2026-08-29";
const speakLifeFor = (identity: string) =>
  carryFeedFor({ identity, dateKey: DATE }).find(c => c.kind === "speak_life");

describe("the affirmation belongs to the identity", () => {
  it("every identity the app offers has one", () => {
    for (const word of IDENTITY_WORDS) {
      expect({ word, has: !!speakLifeFor(word)?.text.trim() }).toEqual({ word, has: true });
    }
  });

  it("two different identities do not get the same words", () => {
    const seen = new Map<string, string>();
    for (const word of IDENTITY_WORDS) {
      const text = speakLifeFor(word)!.text;
      const clash = seen.get(text);
      expect({ word, clash: clash ?? null }).toEqual({ word, clash: null });
      seen.set(text, word);
    }
  });

  it("is the same affirmation all day", () => {
    for (const word of IDENTITY_WORDS.slice(0, 8)) {
      expect(speakLifeFor(word)!.id).toBe(speakLifeFor(word)!.id);
      expect(carryFeedFor({ identity: word, dateKey: DATE }).find(c => c.kind === "speak_life")!.text)
        .toBe(speakLifeFor(word)!.text);
    }
  });

  it("is drawn from the same identity-anchored builder the rest of the flow uses", () => {
    // Not a second content system: if SPEAK LIFE were selected somewhere else,
    // it could say something the day's word is not about.
    const today = code("app/today.tsx");
    expect(today).toMatch(/feedCards\.find\(c => c\.kind === "speak_life"\)/);
    expect(today).toContain("carryFeedFor(");
    expect(today).not.toContain("SPEAK_LIFE_POOL");
    expect(today).not.toContain("Math.random");
  });

  it("is saved under an id built from its own words", () => {
    // Content-addressed, exactly as the Carry pieces were: saving the same
    // affirmation twice is one entry, on any day and for any identity.
    const card = speakLifeFor("Patient")!;
    expect(card.id).toBe(carryPieceId("speak_life", card.text));
    const today = code("app/today.tsx");
    expect(today).toContain('carryPieceId("speak_life", feedSpeakLife)');
  });
});

describe("the affirmation's two controls", () => {
  const today = () => code("app/today.tsx");

  it("saves through the same store the Saved page reads", () => {
    const src = today();
    expect(src).toContain("useSavedCarry()");
    expect(src).toMatch(/toggleSaved\(speakLifeCard, feedIdentity\)/);
    // With the identity it was carried for — which is what the Saved page
    // shows underneath it.
    expect(src).toMatch(/const speakLifeSaved = !!\(speakLifeCard && savedCarry\[speakLifeCard\.id\]\)/);
  });

  it("shares as a PNG under the SPEAK LIFE heading", () => {
    const src = today();
    expect(src).toContain("shareCardImage({");
    expect(src).toContain('statementCard("speak_life", speakLifeCard.text)');
    expect(src).toContain("<ShareCardImage");
    // Never Share.share with only words — that is the behaviour the image
    // path replaced everywhere in the app.
    expect(src).not.toMatch(/Share\.share\(\{\s*message/);
  });

  it("uses the filename and caption the affirmation card is meant to have", () => {
    expect(shareHeading("speak_life")).toBe("SPEAK LIFE");
    expect(shareFilename("speak_life")).toBe("becoming-plus-speak-life.png");
    expect(shareCaption("speak_life")).toBe("A Speak Life reminder from Becoming+");
    const spec = statementCard("speak_life", "I am becoming more patient.");
    expect(spec.body).toBe("I am becoming more patient.");
    expect(spec.rows).toBeUndefined();      // a square statement, not a table
  });

  it("cannot open two share sheets from a double tap", () => {
    expect(today()).toMatch(/if \(!speakLifeCard \|\| sharingSpeakLife\.current\) return;/);
  });

  it("declares its hooks above the screen's conditional returns", () => {
    const src = code("app/today.tsx");
    const hooks = src.indexOf("const speakLifeCardRef");
    const firstReturn = src.indexOf("  if (loading");
    expect(hooks).toBeGreaterThan(0);
    // A hook below an early return runs on some renders and not others, which
    // is the crash this ordering exists to prevent.
    if (firstReturn > 0) expect(hooks).toBeLessThan(firstReturn);
  });
});

describe("the Foundation remembers where it got to", () => {
  const today = () => code("app/today.tsx");

  it("writes the marker as the reader moves through the slides", () => {
    const src = today();
    expect(src).toMatch(/onSlideChange=\{onFeedSlide\}/);
    expect(src).toMatch(/const onFeedSlide = \(key: string\) => \{[\s\S]{0,220}withFoundationSlide\(state, key\)/);
  });

  it("writes only when it actually moves forward", () => {
    // `withFoundationSlide` returns the SAME object when nothing changed, so
    // this comparison is what keeps a morning to one write per slide rather
    // than one per swipe in either direction.
    expect(today()).toMatch(/if \(next !== state\) save\(next\);/);
  });

  it("reopens the feed where the day was left", () => {
    const src = today();
    expect(src).toMatch(/resumeFoundationSlide\(state, feedSlideKeys\)/);
    expect(src).toMatch(/initialSlide=\{resumeSlide\}/);
    // Resolved ONCE, into a ref: recomputing it while the user swipes would
    // let the resume yank the feed back under them.
    expect(src).toMatch(/const resumeRef = useRef<number \| null>\(null\);/);
    expect(src).toMatch(/const resumeSlide = resumeRef\.current \?\? 0;/);
  });

  it("does not resolve the marker before the record has loaded", () => {
    // Reading it on the first render would capture a resume of 0 every time —
    // the day is still loading then, and the slides are not known yet. The
    // latch is what makes the feature do anything at all.
    expect(today()).toMatch(
      /if \(resumeRef\.current === null && !loading && localLoaded && feedSlideKeys\.length > 0\)/);
  });

  it("resolves the marker against the slides this day actually has", () => {
    // Not against the canonical order: a day whose content is missing a slide
    // must not resume onto a page that is not rendered.
    expect(today()).toMatch(/foundationSlides\(\{[\s\S]{0,240}\}\)\.map\(sl => sl\.key\)/);
  });
});

describe("nothing else about the Foundation changed", () => {
  const feed = () => code("components/FoundationFeed.tsx");

  it("still shows the Scripture, the devotional, the carry and the action", () => {
    const src = feed();
    for (const label of ["SCRIPTURE", "DEVOTIONAL", "CARRY", "ACTION"]) {
      expect({ label, kept: src.includes(`label: "${label}"`) }).toEqual({ label, kept: true });
    }
  });

  it("still keys the stored fields by their original names", () => {
    // "tip" and "practice" are what thousands of stored days call these two.
    // The labels changed long ago; renaming the keys would orphan every one.
    const src = feed();
    expect(src).toContain('key: "tip",      label: "CARRY"');
    expect(src).toContain('key: "practice", label: "ACTION"');
  });

  it("still ends on one button, on the last slide", () => {
    expect(feed()).toMatch(/slide\.key === "practice" &&/);
  });

  it("still takes its content from the caller and selects none", () => {
    const src = feed();
    for (const forbidden of ["carryFeedFor", "resolveDailyContent", "useToday", "Math.random"]) {
      expect({ forbidden, present: src.includes(forbidden) }).toEqual({ forbidden, present: false });
    }
  });
});
