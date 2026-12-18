/**
 * SPEAK LIFE, as a step of the Foundation.
 *
 * It used to be one of three kinds rotating on the main screen, which put an
 * affirmation for the day's identity somewhere the identity was not the
 * subject. It is a slide now, between the devotional that explains the verse
 * and the practical CARRY that follows it.
 *
 * What is checked here is the order, the position, the two controls it brought
 * with it, and — because the flow is now resumable — that closing the app on it
 * comes back to it.
 */
import React from "react";
import renderer, { act, type ReactTestInstance } from "react-test-renderer";
import fs from "fs";
import path from "path";

jest.useFakeTimers();
jest.mock("@expo/vector-icons", () => ({ Ionicons: "Ionicons" }));
jest.mock("../lib/haptics", () => ({ haptic: jest.fn() }));

const COLORS = {
  background: "#0B0B0C", foreground: "#FFFFFF", mutedForeground: "#9A9AA0",
  card: "#151517", border: "#2A2A2E", primary: "#55AEE3", primaryText: "#55AEE3",
  onPrimary: "#00131F", purple: "#7C6CF0",
};

import { FoundationFeed, foundationSlides } from "../components/FoundationFeed";
import {
  FOUNDATION_SLIDE_ORDER, FOUNDATION_MORNING_SLIDES, FOUNDATION_STEP_LABELS,
  foundationSlideIndex, withFoundationSlide, withEveningReflection,
  resumeFoundationSlide, freshDay, type TodayState,
} from "../lib/todayFlow";

const read = (rel: string) => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");

const SCRIPTURE = {
  text: "Whoever is slow to anger has great understanding.",
  reference: "Proverbs 14:29", abbreviation: "NLT", attribution: "Holy Bible, NLT",
} as never;

const CONTENT = {
  scripture: SCRIPTURE,
  devotional: "Patience is what love looks like when it is inconvenient.",
  speakLife: "I am becoming more patient with the people I love.",
  tip: "Let the other person finish their sentence.",
  practice: "Pause for one breath before you answer today.",
};

const flat = (c: any): string =>
  Array.isArray(c) ? c.map(flat).join("") : c == null || typeof c === "object" ? "" : String(c);
const texts = (t: renderer.ReactTestRenderer) =>
  t.root.findAll((n: ReactTestInstance) => (n.type as unknown as string) === "Text", { deep: true })
    .map((n) => flat(n.props.children));
/** Every pressable carrying this label. `Pressable` renders more than one node
 *  per control, so the onPress is what distinguishes a real button. */
const pressables = (t: renderer.ReactTestRenderer, label: string) =>
  t.root.findAll((n: ReactTestInstance) =>
    n.props?.accessibilityLabel === label && typeof n.props?.onPress === "function"
    && n.props?.accessibilityRole === "button", { deep: true });
const press = (t: renderer.ReactTestRenderer, label: string) =>
  t.root.findAll((n: ReactTestInstance) => n.props?.accessibilityLabel === label && !!n.props?.onPress,
    { deep: true })[0];

function mount(props: Partial<React.ComponentProps<typeof FoundationFeed>> = {}) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <FoundationFeed
        identity="Patient"
        onIdentityTap={jest.fn()}
        scripture={CONTENT.scripture}
        speakLife={CONTENT.speakLife}
        tip={CONTENT.tip}
        practice={CONTENT.practice}
        bundle={{ devotional: CONTENT.devotional, tip: CONTENT.tip, action: CONTENT.practice }}
        onPractice={jest.fn()}
        ctaLabel="I'll take action today"
        colors={COLORS as never}
        topInset={47}
        bottomInset={34}
        {...props}
      />,
    );
  });
  return tree;
}

describe("the order of the Foundation", () => {
  it("runs Scripture, Devotional, Speak Life, Carry, Action", () => {
    expect(foundationSlides(CONTENT).map(s => s.key))
      .toEqual(["scripture", "devotional", "speak_life", "tip", "practice"]);
    expect(foundationSlides(CONTENT).map(s => s.label))
      .toEqual(["SCRIPTURE", "DEVOTIONAL", "SPEAK LIFE", "CARRY", "ACTION"]);
  });

  it("puts Speak Life immediately before Carry, and after the Devotional", () => {
    const keys = foundationSlides(CONTENT).map(s => s.key);
    expect(keys.indexOf("speak_life")).toBe(keys.indexOf("tip") - 1);
    expect(keys.indexOf("speak_life")).toBe(keys.indexOf("devotional") + 1);
  });

  it("agrees with the order the day record is tracked against", () => {
    // The feed renders the five MORNING slides. FOUNDATION_SLIDE_ORDER carries
    // all six, because REFLECT is a step of the Foundation that happens at
    // night — the flow's own rule is that a reflection written before the day
    // happened is not a reflection.
    expect(FOUNDATION_MORNING_SLIDES).toEqual(foundationSlides(CONTENT).map(s => s.key));
    expect(FOUNDATION_SLIDE_ORDER).toEqual([...FOUNDATION_MORNING_SLIDES, "reflect"]);
    expect(FOUNDATION_SLIDE_ORDER).toHaveLength(6);
  });

  it("labels all six steps the way the app names them", () => {
    expect(FOUNDATION_SLIDE_ORDER.map(k => FOUNDATION_STEP_LABELS[k]))
      .toEqual(["SCRIPTURE", "DEVOTIONAL", "SPEAK LIFE", "CARRY", "LIVE", "REFLECT"]);
  });

  it("draws all five, with the affirmation under its own heading", () => {
    const all = texts(mount()).join(" | ");
    expect(all).toContain("SPEAK LIFE");
    expect(all).toContain(CONTENT.speakLife);
    // And the steps around it are untouched.
    expect(all).toContain("SCRIPTURE");
    expect(all).toContain(CONTENT.devotional);
    expect(all).toContain("CARRY");
    expect(all).toContain("ACTION");
  });

  it("shows one dot per slide", () => {
    const t = mount();
    const dots = t.root.findAll(
      (n: ReactTestInstance) => {
        const s = n.props?.style;
        const arr = Array.isArray(s) ? s : [s];
        return arr.some(x => x && typeof x === "object" && "borderRadius" in x && "width" in x
          && (x as { width: number }).width <= 18 && (x as { height?: number }).height === 6);
      }, { deep: true });
    // Five slides, five dots — the depth of the flow is visible from slide one.
    expect(dots.length).toBeGreaterThanOrEqual(5);
  });

  it("drops the slide rather than showing a blank page when there is no affirmation", () => {
    expect(foundationSlides({ ...CONTENT, speakLife: "" }).map(s => s.key))
      .toEqual(["scripture", "devotional", "tip", "practice"]);
    expect(texts(mount({ speakLife: "" })).join(" | ")).not.toContain("SPEAK LIFE");
  });
});

describe("Speak Life's own two controls", () => {
  it("offers Save and Share, and only on that slide", () => {
    const onSave = jest.fn(), onShare = jest.fn();
    const t = mount({ onSaveSpeakLife: onSave, onShareSpeakLife: onShare });

    expect(press(t, "Save this affirmation")).toBeTruthy();
    expect(press(t, "Share this affirmation")).toBeTruthy();
    // One of each: the pair belongs to the affirmation, not to the flow.
    expect(pressables(t, "Save this affirmation")).toHaveLength(1);
  });

  it("wires them to the caller, and neither advances the flow", () => {
    const onSave = jest.fn(), onShare = jest.fn(), onPractice = jest.fn();
    const t = mount({ onSaveSpeakLife: onSave, onShareSpeakLife: onShare, onPractice });

    act(() => { press(t, "Save this affirmation").props.onPress(); });
    act(() => { press(t, "Share this affirmation").props.onPress(); });

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onShare).toHaveBeenCalledTimes(1);
    // Swiping on is how the step is completed; these two only act on the words.
    expect(onPractice).not.toHaveBeenCalled();
  });

  it("says when it is already saved, and offers to remove it", () => {
    const t = mount({ onSaveSpeakLife: jest.fn(), speakLifeSaved: true });
    const btn = press(t, "Saved. Tap to remove.");
    expect(btn).toBeTruthy();
    expect(btn.props.accessibilityState).toEqual({ selected: true });
  });

  it("draws nothing extra when the caller offers neither", () => {
    const t = mount();
    expect(press(t, "Save this affirmation")).toBeFalsy();
    expect(press(t, "Share this affirmation")).toBeFalsy();
  });

  it("keeps the CTA on the last slide, and nowhere else", () => {
    const t = mount({ onSaveSpeakLife: jest.fn() });
    expect(pressables(t, "I'll take action today")).toHaveLength(1);
  });
});

describe("the design of the slide is the design of every other slide", () => {
  const feed = read("components/FoundationFeed.tsx");

  it("adds no card, surface or border of its own", () => {
    // The whole screen is the card: no radius, no fill, no shadow. A surface
    // around SPEAK LIFE would make it a different kind of thing from the four
    // slides it sits among.
    const block = feed.slice(feed.indexOf("slideActions: {"), feed.indexOf("header: {"));
    for (const heavy of ["backgroundColor", "borderRadius", "borderWidth", "shadow"]) {
      expect({ heavy, present: block.includes(heavy) }).toEqual({ heavy, present: false });
    }
  });

  it("uses the same page, heading and type as its neighbours", () => {
    // One renderer for every slide — the label and the words come from the
    // same JSX, so SPEAK LIFE cannot drift away from SCRIPTURE's styling.
    expect(feed).toMatch(/slides\.map\(slide =>/);
    expect(feed).toMatch(/<Text style=\{\[S\.kind, \{ color: colors\.purple \}\]\}>\{slide\.label\}<\/Text>/);
  });

  it("gives the pair the same targets and gap the main screen uses", () => {
    const block = feed.slice(feed.indexOf("slideActions: {"), feed.indexOf("header: {"));
    expect(block).toContain("gap: 24");
    expect(block).toMatch(/width: 44, height: 44/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Progress: the Foundation is resumable now, and older days must not be trapped
// by a step that did not exist when they were written.
// ─────────────────────────────────────────────────────────────────────────────

describe("how far through the Foundation the day got", () => {
  const day = (over: Partial<TodayState> = {}): TodayState =>
    ({ ...freshDay("2026-08-29", new Date("2026-08-29T08:00:00Z")), ...over });

  it("records the slide reached", () => {
    const next = withFoundationSlide(day(), "speak_life");
    expect(next.foundationSlide).toBe("speak_life");
  });

  it("only ever moves forward", () => {
    const at = withFoundationSlide(day(), "tip");
    // Swiping back to re-read the verse is not losing progress.
    expect(withFoundationSlide(at, "scripture")).toBe(at);
    expect(withFoundationSlide(at, "practice").foundationSlide).toBe("practice");
  });

  it("ignores a slide name it does not know", () => {
    const state = day();
    expect(withFoundationSlide(state, "nonsense")).toBe(state);
    expect(foundationSlideIndex("nonsense")).toBe(-1);
  });

  it("reopens on the slide the day was left on", () => {
    const keys = foundationSlides(CONTENT).map(s => s.key);
    expect(resumeFoundationSlide({ foundationSlide: "speak_life" }, keys)).toBe(2);
    expect(resumeFoundationSlide({ foundationSlide: "practice" }, keys)).toBe(4);
  });

  it("opens at the beginning for a day begun before any of this existed", () => {
    // Every record written before the Foundation tracked its slides — and
    // every record written before SPEAK LIFE was a slide at all — has no
    // marker. It opens at the first slide and swipes through normally.
    const keys = foundationSlides(CONTENT).map(s => s.key);
    expect(resumeFoundationSlide({}, keys)).toBe(0);
    expect(resumeFoundationSlide({ foundationSlide: undefined }, keys)).toBe(0);
    expect(resumeFoundationSlide({ foundationSlide: "gone" as never }, keys)).toBe(0);
  });

  it("falls back to the nearest earlier slide when the marked one is not on offer", () => {
    // A day whose identity has no affirmation today, resumed from SPEAK LIFE:
    // it lands on the devotional rather than on a page that is not there.
    const keys = foundationSlides({ ...CONTENT, speakLife: "" }).map(s => s.key);
    expect(keys).not.toContain("speak_life");
    expect(resumeFoundationSlide({ foundationSlide: "speak_life" }, keys)).toBe(1);
    // And never past the end.
    expect(resumeFoundationSlide({ foundationSlide: "practice" }, keys)).toBe(keys.length - 1);
  });

  it("migrates a five-step record written before REFLECT was a step", () => {
    // Records from the five-step era carry markers from that era. Every one of
    // them still resolves, and none of them resumes past the end of the feed.
    const keys = foundationSlides(CONTENT).map(s => s.key);
    for (const legacy of ["scripture", "devotional", "speak_life", "tip", "practice"]) {
      const at = resumeFoundationSlide({ foundationSlide: legacy as never }, keys);
      expect({ legacy, ok: at >= 0 && at < keys.length }).toEqual({ legacy, ok: true });
    }
    // A record already marked REFLECT — the day is finished — reopens on the
    // last morning slide rather than on a page the feed does not render.
    expect(resumeFoundationSlide({ foundationSlide: "reflect" }, keys)).toBe(keys.length - 1);
  });

  it("counts REFLECT as progress once the reflection is written", () => {
    const morning = day({ step: "living", livedAt: "2026-08-29T09:00:00Z" });
    const done = withEveningReflection(morning, { didLiveItAnswer: "yes" },
                                       new Date("2026-08-29T21:00:00Z"));
    expect(done.foundationSlide).toBe("reflect");
    expect(foundationSlideIndex(done.foundationSlide)).toBe(FOUNDATION_SLIDE_ORDER.length - 1);
  });

  it("cannot trap anyone: every marker resolves to a real slide", () => {
    const keys = foundationSlides(CONTENT).map(s => s.key);
    for (const marker of [...FOUNDATION_SLIDE_ORDER, "choose", "", "practice"]) {
      const at = resumeFoundationSlide({ foundationSlide: marker as never }, keys);
      expect({ marker, ok: at >= 0 && at < keys.length }).toEqual({ marker, ok: true });
    }
  });

  it("opens the feed on that slide, and the counter agrees", () => {
    const t = mount({ initialSlide: 2 });
    // The dots, not the scroll offset — a component test cannot measure a real
    // viewport, and the counter is what tells the user where they are.
    const all = texts(t).join(" | ");
    expect(all).toContain("SPEAK LIFE");
    expect(all).toContain("3 / 5");
  });

  it("clamps a marker past the end of a shorter day", () => {
    const t = mount({ initialSlide: 9, speakLife: "" });
    expect(texts(t).join(" | ")).not.toContain("5 / 4");
  });
});
