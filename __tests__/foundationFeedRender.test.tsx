/**
 * Today's Foundation feed, RENDERED — in daily use and in the tutorial.
 *
 * This component is shared: app/today.tsx mounts it for a real day and
 * app/onboarding.tsx mounts the same one for the guided preview. The guided
 * work changed its bottom bar, its swipe cue and its props, which means a
 * mistake there lands on the daily flow as readily as on the tutorial — and
 * nothing was rendering it directly.
 *
 * The bar is the specific thing worth pinning. It used to be a flexDirection
 * "row" holding whatever the caller put in it, which laid the cue out beside
 * the onboarding note and pushed it into the corner where it clipped.
 */
import React from "react";
import renderer, { act, type ReactTestInstance } from "react-test-renderer";
import { StyleSheet } from "react-native";

jest.useFakeTimers();
jest.mock("@expo/vector-icons", () => ({ Ionicons: "Ionicons" }));
jest.mock("../lib/haptics", () => ({ haptic: jest.fn() }));

import { FoundationFeed, foundationSlides } from "../components/FoundationFeed";
import type { FullThemeColors } from "../context/ThemeContext";
import { SWIPE_CUE, STAGE_GUIDES } from "../constants/onboardingFlow";

const COLORS = {
  background: "#0B0B0C", foreground: "#FFFFFF", mutedForeground: "#9A9AA0",
  card: "#151517", border: "#2A2A2E", primary: "#55AEE3", primaryText: "#55AEE3",
  onPrimary: "#00131F", purple: "#7C6CF0",
};

const SCRIPTURE = {
  reference: "Proverbs 14:29", text: "He who is slow to anger has great understanding.",
  translationId: "web", abbreviation: "WEB",
  attribution: "World English Bible (public domain)", isPreferred: false,
};
const BUNDLE = {
  devotional: "Proverbs ties being slow to anger directly to understanding.",
  tip: "I don't have to react immediately.",
  action: "Pause before responding in one difficult moment today.",
};

const flat = (c: any): string =>
  Array.isArray(c) ? c.map(flat).join("") : c == null || typeof c === "object" ? "" : String(c);

function texts(tree: renderer.ReactTestRenderer): string {
  return tree.root
    .findAll((n: ReactTestInstance) => (n.type as unknown as string) === "Text", { deep: true })
    .map(n => flat(n.props.children)).join(" | ");
}

function render(extra: Record<string, unknown> = {}) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <FoundationFeed
        identity="Patient"
        onIdentityTap={jest.fn()}
        scripture={SCRIPTURE}
        bundle={BUNDLE}
        tip={BUNDLE.tip}
        practice={BUNDLE.action}
        onPractice={jest.fn()}
        ctaLabel="I'll take action today"
        colors={COLORS as unknown as FullThemeColors}
        topInset={47}
        bottomInset={34}
        {...extra}
      />,
    );
  });
  return tree;
}

/** The absolutely-positioned bottom bar the cue lives in. */
function bar(tree: renderer.ReactTestRenderer) {
  const found = tree.root.findAll((n: ReactTestInstance) => {
    const st = StyleSheet.flatten(n.props?.style) as any;
    return !!st && st.position === "absolute" && st.bottom === 0 && st.left === 0;
  }, { deep: true });
  expect(found.length).toBeGreaterThan(0);
  return StyleSheet.flatten(found[0].props.style) as any;
}

// ── The daily flow ──────────────────────────────────────────────────────────

describe("the feed in ordinary daily use", () => {
  it("shows the day's three panels, labelled as the app labels them", () => {
    const t = texts(render());
    for (const label of ["PATIENT", "SCRIPTURE", "DEVOTIONAL", "CARRY", "ACTION"]) {
      expect({ label, shown: t.includes(label) }).toEqual({ label, shown: true });
    }
    expect(t).toContain(BUNDLE.devotional);
    expect(t).toContain(BUNDLE.tip);
    expect(t).toContain(BUNDLE.action);
  });

  it("puts the passage, its citation and its credit under the devotional", () => {
    const t = texts(render());
    expect(t).toContain(SCRIPTURE.text);
    expect(t).toContain(SCRIPTURE.reference);
    expect(t).toContain(SCRIPTURE.attribution);
  });

  it("keeps the quiet cue, and never the tutorial's loud one", () => {
    const t = texts(render());
    expect(t).toContain("Swipe up");
    expect(t).not.toContain(SWIPE_CUE);
  });

  it("shows no tutorial explanation of any kind", () => {
    const t = texts(render());
    for (const stage of Object.values(STAGE_GUIDES)) {
      if (!stage.description) continue;   // the centered variant has none
      expect({ stage: stage.title, leaked: t.includes(stage.description) })
        .toEqual({ stage: stage.title, leaked: false });
    }
  });

  it("gives the cue its own centred row, pinned inside the safe area", () => {
    // A row here is what clipped it: the cue was laid out beside whatever else
    // the caller put in this space.
    const b = bar(render());
    expect(b.flexDirection).toBe("column");
    expect(b.flexDirection).not.toBe("row");
    expect(b.alignItems).toBe("center");
    expect(b.left).toBe(0);
    expect(b.right).toBe(0);
    expect(b.paddingBottom).toBeGreaterThanOrEqual(34);
  });

  it("keeps the progress dots away from the cue", () => {
    // The dots are their own row near the top; the cue is pinned to the bottom.
    const tree = render();
    const dots = tree.root.findAll((n: ReactTestInstance) => {
      const st = StyleSheet.flatten(n.props?.style) as any;
      return !!st && st.borderRadius === 3 && st.width === 6;
    }, { deep: true });
    expect(dots.length).toBeGreaterThan(0);
    expect(bar(render()).position).toBe("absolute");
  });

  it("lets the cue be ignored rather than tapped", () => {
    const tree = render();
    const noTouch = tree.root.findAll(
      (n: ReactTestInstance) => n.props?.pointerEvents === "none", { deep: true },
    );
    expect(noTouch.length).toBeGreaterThan(0);
  });

  it("scrolls by default", () => {
    const pagers = render().root.findAll(
      (n: ReactTestInstance) => n.props?.pagingEnabled === true, { deep: true },
    );
    expect(pagers.length).toBeGreaterThan(0);
    expect(pagers.every(n => n.props.scrollEnabled !== false)).toBe(true);
  });

  it("reports the slide on screen, so a caller can follow along", () => {
    const onSlideChange = jest.fn();
    render({ onSlideChange });
    // Reported on mount, not only after a swipe — otherwise the first slide
    // would never be announced.
    expect(onSlideChange).toHaveBeenCalledWith("scripture", 0);
  });

  it("drops a slide rather than drawing an empty heading", () => {
    const slides = foundationSlides({
      scripture: SCRIPTURE, devotional: "", tip: BUNDLE.tip, practice: BUNDLE.action,
    });
    // The verse still has its own slide; only the missing devotional is gone.
    expect(slides.map(s => s.key)).toEqual(["scripture", "tip", "practice"]);
    for (const s of slides) expect(s.text.trim().length).toBeGreaterThan(0);
  });
});

// ── The tutorial ────────────────────────────────────────────────────────────

describe("the feed during the guided preview", () => {
  it("says what to do in full, and points the way", () => {
    const t = texts(render({ guidedCue: true }));
    expect(t).toContain(SWIPE_CUE);
    const chevrons = render({ guidedCue: true }).root.findAll(
      (n: ReactTestInstance) => n.props?.name === "chevron-up", { deep: true },
    );
    expect(chevrons.length).toBeGreaterThan(0);
    // Larger and in the accent colour, so a first-time user cannot miss it.
    expect(chevrons[0].props.size).toBeGreaterThan(15);
    expect(chevrons[0].props.color).toBe(COLORS.primary);
  });

  it("locks the pager while an explanation is open", () => {
    const pagers = render({ scrollEnabled: false }).root.findAll(
      (n: ReactTestInstance) => n.props?.pagingEnabled === true, { deep: true },
    );
    expect(pagers.length).toBeGreaterThan(0);
    expect(pagers.every(n => n.props.scrollEnabled === false)).toBe(true);
  });

  it("still keeps the cue on its own centred row", () => {
    const b = bar(render({ guidedCue: true }));
    expect(b.flexDirection).toBe("column");
    expect(b.alignItems).toBe("center");
    expect(b.paddingBottom).toBeGreaterThanOrEqual(34);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// RECEIVE reads verse first, devotional second.
//
// The two shared a screen for a while, with the passage set as supporting text
// beneath the explanation. That asked the reader to take in a reading of a
// verse they had not read yet, so they are two screens again — and the dots
// have to agree, because they are the only indication of how many are left.
// ─────────────────────────────────────────────────────────────────────────────

describe("the verse comes before the devotional", () => {
  it("orders every slide: verse, devotional, tip, action", () => {
    const slides = foundationSlides({
      scripture: SCRIPTURE, devotional: BUNDLE.devotional,
      tip: BUNDLE.tip, practice: BUNDLE.action,
    });
    expect(slides.map(s => s.key)).toEqual(["scripture", "devotional", "tip", "practice"]);
    // The flow is named consistently: RECEIVE -> CARRY -> ACTION -> REFLECT.
    expect(slides.map(s => s.label)).toEqual(["SCRIPTURE", "DEVOTIONAL", "CARRY", "ACTION"]);
  });

  it("puts the passage on the first slide and the devotional on the second", () => {
    const slides = foundationSlides({
      scripture: SCRIPTURE, devotional: BUNDLE.devotional,
      tip: BUNDLE.tip, practice: BUNDLE.action,
    });
    expect(slides[0].text).toBe(SCRIPTURE.text);
    expect(slides[0].reference).toContain(SCRIPTURE.reference);
    expect(slides[0].credit).toBe(SCRIPTURE.attribution);
    // The devotional stands alone — the verse had its own screen.
    expect(slides[1].text).toBe(BUNDLE.devotional);
    expect(slides[1].reference ?? null).toBeNull();
    expect(slides[1].credit ?? null).toBeNull();
  });

  it("shows a dot per Foundation step, including the one that happens tonight", () => {
    const tree = render();
    // Host nodes only: a composite and its host both carry the style prop, so
    // an unfiltered findAll counts every dot twice.
    const dots = tree.root.findAll((n: ReactTestInstance) => {
      if (typeof n.type !== "string") return false;
      const st = StyleSheet.flatten(n.props?.style) as any;
      return !!st && st.borderRadius === 3 && st.height === 6;
    }, { deep: true });
    // This render has no affirmation, so it has four morning slides — plus the
    // dimmed dot for REFLECT, which is a step of the Foundation the feed never
    // renders because it belongs to the evening.
    expect(dots).toHaveLength(5);
    const later = dots.filter((d: ReactTestInstance) =>
      (StyleSheet.flatten(d.props?.style) as any)?.opacity === 0.4);
    expect(later).toHaveLength(1);
    expect(later[0].props.accessibilityLabel).toMatch(/^REFLECT\./);
  });

  it("counts all six steps when the day has every one", () => {
    const tree = render({ speakLife: "I am becoming more patient with the people I love." });
    const dots = tree.root.findAll((n: ReactTestInstance) => {
      if (typeof n.type !== "string") return false;
      const st = StyleSheet.flatten(n.props?.style) as any;
      return !!st && st.borderRadius === 3 && st.height === 6;
    }, { deep: true });
    expect(dots).toHaveLength(6);
  });

  it("opens on the verse, not on the devotional", () => {
    const onSlideChange = jest.fn();
    const t = texts(render({ onSlideChange }));
    expect(onSlideChange).toHaveBeenCalledWith("scripture", 0);
    // Both are present in the tree; the ORDER is what this pins.
    expect(t.indexOf("SCRIPTURE")).toBeLessThan(t.indexOf("DEVOTIONAL"));
    expect(t.indexOf(SCRIPTURE.text)).toBeLessThan(t.indexOf(BUNDLE.devotional));
  });

  it("keeps the citation with the verse rather than the devotional", () => {
    const t = texts(render());
    expect(t.indexOf(SCRIPTURE.reference)).toBeLessThan(t.indexOf(BUNDLE.devotional));
  });

  it("still gives a citation-only passage its own slide", () => {
    // A translation that cannot be embedded leaves a reference and no text.
    const slides = foundationSlides({
      scripture: { ...SCRIPTURE, text: null },
      devotional: BUNDLE.devotional, tip: BUNDLE.tip, practice: BUNDLE.action,
    });
    expect(slides[0].key).toBe("scripture");
    expect(slides[0].text).toContain(SCRIPTURE.reference);
    expect(slides[0].credit).toBeNull();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Only the devotional page scrolls, and only when it must.
//
// Devotionals are now 180–250 word readings, which is more than one page holds
// at the smallest type size. Rather than shrink the words or split the flow,
// that one page scrolls inside itself. Every other page is unchanged, and the
// flow is still Verse → Devotional → Carry → Action → Reflect.
// ─────────────────────────────────────────────────────────────────────────────
describe("the devotional page carries a long reading", () => {
  const src = () =>
    require("fs").readFileSync(
      require("path").join(__dirname, "..", "components/FoundationFeed.tsx"), "utf8");

  it("scrolls the devotional page and nothing else", () => {
    const s = src();
    expect(s).toContain('const scrolls = slide.key === "devotional";');
    expect(s).toContain("{scrolls ? (");
    // The other pages still render the body directly, with no scroll wrapper.
    expect(s).toContain(") : Body}");
  });

  it("arms the scroll from measured overflow, never by assumption", () => {
    const s = src();
    expect(s).toContain("scrollEnabled={devoOverflows}");
    expect(s).toMatch(/setDevoOverflows\(devoViewportH > 0 && h > devoViewportH \+ 1\)/);
  });

  it("locks the pager while that inner scroll is being dragged", () => {
    // Two vertical scrolls competing for one gesture is how a swipe meant to
    // read the next paragraph becomes a swipe to the next slide.
    const s = src();
    expect(s).toContain("scrollEnabled={scrollEnabled && !devoDragging}");
    expect(s).toContain("onScrollBeginDrag={() => setDevoDragging(true)}");
    expect(s).toContain("onScrollEndDrag={() => setDevoDragging(false)}");
    expect(s).toContain("onMomentumScrollEnd={() => setDevoDragging(false)}");
  });

  it("keeps a short devotional centred, exactly as before", () => {
    const s = src();
    expect(s).toMatch(/devoScrollBody:\s*\{\s*flexGrow: 1, justifyContent: "center"/);
  });

  it("adds no Prayer page to the flow", () => {
    const s = src();
    expect(s).not.toMatch(/label: "PRAYER"/);
    expect(s).not.toMatch(/key: "prayer"/);
  });
});
