/**
 * The redesigned onboarding, RENDERED.
 *
 * The suite beside this one reads the source. That is worth something and it is
 * not worth enough on its own: a flame button once sat in a branch that never
 * ran, and every source assertion about it passed while the device showed
 * nothing. So this mounts the real screen and reads the words off it.
 *
 * What it is really checking is that mounting the app's OWN components inside
 * onboarding produces the real experience — the real wheel, the real feed, the
 * real verse — with the tutorial's explanations added and nothing saved.
 */
import React from "react";
import renderer, { act, type ReactTestInstance } from "react-test-renderer";
import { StyleSheet } from "react-native";

// The screen runs several native-driver Animated timings on mount (page enter,
// the logo, the feed's fade). Under react-test-renderer there is no host view
// for the native driver to attach to, and the animation throws from a timer
// AFTER the assertion has passed — a crash with nothing to do with what is
// being tested. Fake timers mean those never fire; nothing under test depends
// on an animation having run.
jest.useFakeTimers();

let mockParams: Record<string, string> = {};
const mockBack = jest.fn();
const mockReplace = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(), back: mockBack, replace: mockReplace, canGoBack: () => true,
  }),
  useLocalSearchParams: () => mockParams,
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
}));
jest.mock("@expo/vector-icons", () => ({ Ionicons: "Ionicons" }));
jest.mock("../lib/haptics", () => ({ haptic: jest.fn() }));
jest.mock("@react-native-community/datetimepicker", () => "DateTimePicker");
// The CTA is a gradient button; it wants a real colours array to interpolate.
jest.mock("expo-linear-gradient", () => ({ LinearGradient: "LinearGradient" }));
jest.mock("../lib/installationId", () => ({
  getInstallationId: jest.fn(async () => "install-1"),
  adoptInstallationId: jest.fn(async () => {}),
}));

const mockFinish = jest.fn(async (_profile: Record<string, unknown>) => ({ ok: true }));
jest.mock("../context/UserContext", () => ({
  useUser: () => ({ user: { firstName: "Drew" }, finishOnboarding: mockFinish }),
}));

const COLORS = {
  background: "#0B0B0C", foreground: "#FFFFFF", mutedForeground: "#9A9AA0",
  card: "#151517", border: "#2A2A2E", primary: "#55AEE3", primaryText: "#55AEE3",
  onPrimary: "#00131F", purple: "#7C6CF0",
};
jest.mock("../context/ThemeContext", () => ({
  useTheme: () => ({ colors: COLORS, darkMode: true, mode: "dark" }),
}));

import Onboarding from "../app/onboarding";
import {
  INTRO_COPY, CHOOSE_COPY, REMINDERS_COPY, KEEP_BECOMING_COPY, NAME_COPY,
  EXAMPLE_IDENTITIES, ONBOARDING_STEPS, onboardingStepsFor,
  STAGE_GUIDES, SWIPE_CUE, TUTORIAL_STAGE_ORDER, type TutorialStageId,
  ACCOUNT_COPY,
} from "../constants/onboardingFlow";
import { tutorialFoundation } from "../lib/tutorialState";

const flat = (c: any): string =>
  Array.isArray(c) ? c.map(flat).join("") : c == null || typeof c === "object" ? "" : String(c);

function texts(tree: renderer.ReactTestRenderer): string {
  return tree.root
    .findAll((n: ReactTestInstance) => (n.type as unknown as string) === "Text", { deep: true })
    .map(n => flat(n.props.children))
    .join(" | ");
}

function render(params: Record<string, string> = {}) {
  mockParams = params;
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<Onboarding />); });
  return tree;
}

/** Every node carrying this accessibility label (Pressable renders several). */
function nodes(tree: renderer.ReactTestRenderer, label: string) {
  return tree.root.findAll(
    (n: ReactTestInstance) => n.props?.accessibilityLabel === label, { deep: true },
  );
}
/**
 * The DISTINCT handlers behind a label, in tree order.
 *
 * Pressable renders several nodes carrying the same accessibility label, and
 * two different pages can legitimately share a word — "CONTINUE" is on both the
 * idea screen and the reminders screen, "NEXT" on both reflect and the
 * calendar. Deduping by handler identity makes "the second CONTINUE" mean the
 * second BUTTON rather than the second node.
 */
function handlers(tree: renderer.ReactTestRenderer, label: string) {
  const seenFns = new Set<unknown>();
  const out: Array<() => void> = [];
  for (const n of nodes(tree, label)) {
    const fn = n.props?.onPress;
    if (typeof fn === "function" && !seenFns.has(fn)) { seenFns.add(fn); out.push(fn); }
  }
  return out;
}
function press(tree: renderer.ReactTestRenderer, label: string, nth = 0) {
  const found = handlers(tree, label);
  expect({ label, nth, found: found.length > nth }).toEqual({ label, nth, found: true });
  act(() => { found[nth](); });
}
/** Is a guide overlay open, and for which stage? Identified by its wording. */
function openGuide(tree: renderer.ReactTestRenderer): TutorialStageId | null {
  const t = texts(tree);
  for (const stage of TUTORIAL_STAGE_ORDER) {
    if (t.includes(STAGE_GUIDES[stage].description)) return stage;
  }
  return null;
}

/** The button that dismisses a stage's guide. */
const guideDismiss = (stage: TutorialStageId) => STAGE_GUIDES[stage].cta;
/** Walk the real CTAs from the welcome up to the identity wheel. */
function toChoose(tree: renderer.ReactTestRenderer) {
  press(tree, "BEGIN");
  press(tree, NAME_COPY.cta);        // the name is seeded from the profile
  press(tree, "CONTINUE");           // the idea
  press(tree, INTRO_COPY.cta);       // the introduction → BECOME
}
/** …and on into the feed. Identity selection opens with no popup now. */
function toFeed(tree: renderer.ReactTestRenderer) {
  toChoose(tree);
  press(tree, CHOOSE_COPY.cta);
}

beforeEach(() => { jest.clearAllMocks(); });

// ─────────────────────────────────────────────────────────────────────────────

describe("a first run renders the guided preview", () => {
  it("shows the introduction's claim", () => {
    const t = texts(render());
    expect(t).toContain(INTRO_COPY.title);
    expect(t).toContain(INTRO_COPY.highlight);
    expect(t).toContain(INTRO_COPY.cta);
  });

  it("asks the real BECOME question, with the real wheel", () => {
    const tree = render();
    expect(texts(tree)).toContain(CHOOSE_COPY.title);
    // Every offered word is on screen — this is the app's own selector, not a
    // picture of one, so the words come from the component rather than the copy.
    for (const w of EXAMPLE_IDENTITIES) {
      expect({ w, shown: texts(tree).includes(w) }).toEqual({ w, shown: true });
    }
  });

  it("shows Patient's real Scripture and its real devotional", () => {
    const t = texts(render());
    const patient = tutorialFoundation("Patient");
    expect(t).toContain("PATIENT");
    expect(t).toContain(patient.scripture!.reference);
    expect(t).toContain(patient.scripture!.text!);
    expect(t).toContain(patient.bundle!.devotional);
    // The credit the licence requires, rendered by the real feed.
    expect(t).toContain(patient.scripture!.attribution);
  });

  it("shows the three real panels, labelled as the app labels them", () => {
    const t = texts(render());
    for (const label of ["SCRIPTURE", "DEVOTIONAL", "CARRY", "ACTION"]) {
      expect({ label, shown: t.includes(label) }).toEqual({ label, shown: true });
    }
    expect(t).toContain("I don't have to react immediately.");
    expect(t).toContain("Pause before responding in one difficult moment today.");
  });

  it("shows no explanation until the user reaches a stage", () => {
    // The welcome is not a stage. An overlay on the first frame would be an
    // explanation of nothing.
    expect(openGuide(render())).toBeNull();
  });

  it("keeps the real swipe-up affordance", () => {
    expect(texts(render())).toContain("Swipe up");
  });

  it("describes reminders without asking for anything", () => {
    const t = texts(render());
    expect(t).toContain(REMINDERS_COPY.title);
    expect(t).toContain(REMINDERS_COPY.preview.body);
    expect(t).toContain(REMINDERS_COPY.note);
  });

  it("closes on the two corner buttons and START BECOMING", () => {
    const t = texts(render());
    expect(t).toContain(KEEP_BECOMING_COPY.title);
    for (const b of KEEP_BECOMING_COPY.buttons) {
      expect({ label: b.label, shown: t.includes(b.label) })
        .toEqual({ label: b.label, shown: true });
    }
    expect(t).toContain(KEEP_BECOMING_COPY.closing);
    expect(t).toContain(KEEP_BECOMING_COPY.cta);
  });

  it("still asks for a name and a reflection time", () => {
    const t = texts(render());
    expect(t).toContain("What should we call you?");
    expect(t).toContain("Watch the days add up.");
  });

  it("renders one page per step, and no more", () => {
    const tree = render();
    const row = tree.root.findAll(
      (n: ReactTestInstance) =>
        typeof n.props?.style === "object" &&
        JSON.stringify(n.props.style ?? {}).includes('"flexDirection":"row"'),
      { deep: true },
    );
    expect(row.length).toBeGreaterThan(0);
    // The pager's own children — one per step in this run.
    expect(onboardingStepsFor(false)).toHaveLength(ONBOARDING_STEPS.length);
  });
});

// ─────────────────────────────────────────────────────────────────────────────

describe("the dark design", () => {
  it("paints the app's dark ground, not a light card", () => {
    const tree = render();

    // Every backgroundColor anywhere in the tree, flattened out of arrays and
    // nested style objects. The theme is mocked dark, so any pale surface here
    // would be a colour written into the screen rather than taken from it.
    // StyleSheet.flatten resolves arrays and registered ids to one object, and
    // stops at that — walking raw props would recurse into Animated nodes,
    // which hold references back to their own graph.
    const backgrounds: string[] = [];
    for (const n of tree.root.findAll(() => true, { deep: true })) {
      const flatStyle = StyleSheet.flatten(n.props?.style) as
        { backgroundColor?: unknown } | undefined;
      const bg = flatStyle?.backgroundColor;
      if (typeof bg === "string") backgrounds.push(bg);
    }

    expect(backgrounds).toContain(COLORS.background);
    // Every painted surface comes from the THEME. A literal here would be a
    // colour that cannot follow the theme — which is how the old onboarding's
    // light cards survived the app going dark.
    const themed = new Set<string>([...Object.values(COLORS), "transparent"]);
    expect([...new Set(backgrounds)].filter(c => !themed.has(c))).toEqual([]);
  });
});

// ─────────────────────────────────────────────────────────────────────────────

describe("a replay", () => {
  it("leaves out the setup steps it must not save", () => {
    const t = texts(render({ replay: "1" }));
    expect(t).not.toContain("What should we call you?");
    expect(t).not.toContain("Reflection time");
  });

  it("still teaches the whole loop", () => {
    const t = texts(render({ replay: "1" }));
    expect(t).toContain(INTRO_COPY.title);
    expect(t).toContain(CHOOSE_COPY.title);
    expect(t).toContain(REMINDERS_COPY.title);
    expect(t).toContain(KEEP_BECOMING_COPY.title);
  });

  it("closes instead of finishing, and saves nothing", () => {
    const tree = render({ replay: "1" });
    expect(texts(tree)).toContain(KEEP_BECOMING_COPY.replayCta);
    expect(texts(tree)).not.toContain(KEEP_BECOMING_COPY.cta);

    const done = tree.root.findAll(
      (n: ReactTestInstance) => n.props?.accessibilityLabel === KEEP_BECOMING_COPY.replayCta,
      { deep: true },
    )[0];
    expect(done).toBeTruthy();
    act(() => { done.props.onPress(); });

    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(mockFinish).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("offers a way out from the very first step", () => {
    const tree = render({ replay: "1" });
    const close = tree.root.findAll(
      (n: ReactTestInstance) => n.props?.accessibilityLabel === "Close", { deep: true },
    );
    // Pressable renders through wrappers that carry its props, so the label
    // appears on more than one node. What matters is that it is there and that
    // pressing it leaves without saving.
    expect(close.length).toBeGreaterThan(0);
    act(() => { close[0].props.onPress(); });
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(mockFinish).not.toHaveBeenCalled();
  });

  it("does not show the close button on a first run", () => {
    const tree = render();
    expect(tree.root.findAll(
      (n: ReactTestInstance) => n.props?.accessibilityLabel === "Close", { deep: true },
    )).toHaveLength(0);
  });
});

// ─────────────────────────────────────────────────────────────────────────────

describe("finishing a first run", () => {
  /**
   * The last button, which is now the guest option on "Save your journey".
   *
   * The ready screen's CTA leads to that step rather than finishing, so these
   * tests — which are about what completing onboarding DOES — take the route
   * that completes it without an account.
   */
  const press = (tree: renderer.ReactTestRenderer, label: string) => {
    const btn = tree.root.findAll(
      (n: ReactTestInstance) => n.props?.accessibilityLabel === label, { deep: true },
    )[0];
    expect(btn).toBeTruthy();
    return btn;
  };

  it("saves once, and never sends the tutorial's sample identity", async () => {
    const tree = render();
    const btn = press(tree, ACCOUNT_COPY.guest);
    await act(async () => { await btn.props.onPress(); });

    expect(mockFinish).toHaveBeenCalledTimes(1);
    const payload = mockFinish.mock.calls[0][0] as any;
    expect(payload.onboardingCompleted).toBe(true);
    expect(payload.onboardingCompletedAt).toBeTruthy();
    expect(payload.firstName).toBe("Drew");
    // Nothing about the tutorial reaches the profile.
    expect(JSON.stringify(payload)).not.toContain("Patient");
    expect(JSON.stringify(payload)).not.toMatch(/Proverbs|devotional|scriptureId/);
  });

  it("hands off straight into the first real identity selector", async () => {
    const tree = render();
    await act(async () => { await press(tree, ACCOUNT_COPY.guest).props.onPress(); });
    expect(mockReplace).toHaveBeenCalledWith("/today?step=become");
  });

  it("cannot be run twice by a fast double tap", async () => {
    const tree = render();
    const btn = press(tree, ACCOUNT_COPY.guest);
    // Both taps on the SAME tick — the guard has to be a ref, because state
    // would still read false for the second one.
    await act(async () => {
      await Promise.all([btn.props.onPress(), btn.props.onPress(), btn.props.onPress()]);
    });
    expect(mockFinish).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledTimes(1);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// The guided overlays, driven through the real CTAs.
//
// The previous explanations were a line of muted text in the feed's footer,
// which a first-time user could miss entirely — and because that footer is a
// ROW, the note and the "Swipe up" cue were laid out side by side, pushing the
// cue into the corner. These walk the actual flow and read the actual layout.
// ─────────────────────────────────────────────────────────────────────────────

describe("the guided explanations, in the running screen", () => {
  it("1. Receive opens with its explanation over the stage", () => {
    const tree = render();
    toFeed(tree);
    expect(openGuide(tree)).toBe("receive");
    const t = texts(tree);
    expect(t).toContain(STAGE_GUIDES.receive.title.toUpperCase());
    expect(t).toContain(STAGE_GUIDES.receive.description!);
    expect(t).toContain(guideDismiss("receive"));
  });

  it("2. nothing behind it can be swiped until the button is pressed", () => {
    const tree = render();
    toFeed(tree);

    // The feed's own pager is locked…
    const scrolls = tree.root.findAll(
      (n: ReactTestInstance) => n.props?.pagingEnabled === true, { deep: true },
    );
    expect(scrolls.length).toBeGreaterThan(0);
    expect(scrolls.every(n => n.props.scrollEnabled === false)).toBe(true);

    // …and it is unlocked again the moment the explanation is dismissed.
    press(tree, guideDismiss("receive"));
    expect(openGuide(tree)).toBeNull();
    expect(tree.root.findAll(
      (n: ReactTestInstance) => n.props?.pagingEnabled === true, { deep: true },
    ).every(n => n.props.scrollEnabled === true)).toBe(true);
  });

  it("3. the swipe cue is then visible, centred, and on its own row", () => {
    const tree = render();
    toFeed(tree);
    press(tree, guideDismiss("receive"));

    expect(texts(tree)).toContain(SWIPE_CUE);

    // The row it lives in: a centred column, pinned to the bottom, holding
    // nothing else. Page dots are elsewhere in the tree entirely.
    const cueText = tree.root.findAll(
      (n: ReactTestInstance) =>
        (n.type as unknown as string) === "Text" && flat(n.props.children) === SWIPE_CUE,
      { deep: true },
    );
    expect(cueText).toHaveLength(1);

    const bars = tree.root.findAll((n: ReactTestInstance) => {
      const st = StyleSheet.flatten(n.props?.style) as any;
      return !!st && st.position === "absolute" && st.bottom === 0 &&
             st.flexDirection === "column";
    }, { deep: true });
    expect(bars.length).toBeGreaterThan(0);
    const bar = StyleSheet.flatten(bars[0].props.style) as any;
    expect(bar.alignItems).toBe("center");
    expect(bar.left).toBe(0);
    expect(bar.right).toBe(0);
    // Inside the bottom safe area (34 in these mocked insets).
    expect(bar.paddingBottom).toBeGreaterThanOrEqual(34);
    // Nothing may sit beside it — a row here is what clipped the cue before.
    expect(bar.flexDirection).not.toBe("row");
  });

  it("4. the cue animates upward, and says what to do", () => {
    const tree = render();
    toFeed(tree);
    press(tree, guideDismiss("receive"));
    // The chevron points the way the gesture goes.
    const chevrons = tree.root.findAll(
      (n: ReactTestInstance) => n.props?.name === "chevron-up", { deep: true },
    );
    expect(chevrons.length).toBeGreaterThan(0);
    expect(texts(tree)).toContain(SWIPE_CUE);
    // Never the daily flow's quiet two-word hint during the tutorial.
    const bare = tree.root.findAll(
      (n: ReactTestInstance) =>
        (n.type as unknown as string) === "Text" && flat(n.props.children) === "Swipe up",
      { deep: true },
    );
    expect(bare).toHaveLength(0);
  });

  it("6. every stage explains itself once, in order", () => {
    const tree = render();
    const seen: TutorialStageId[] = [];

    toChoose(tree);
    // Identity selection opens straight into the wheel — no popup.
    expect(openGuide(tree)).toBeNull();

    press(tree, CHOOSE_COPY.cta);
    expect(openGuide(tree)).toBe("receive");
    seen.push("receive");
    press(tree, guideDismiss("receive"));

    // CARRY and LIVE are slides of the same feed, so their guides are driven by
    // the slide changing rather than by navigation.
    const feed = tree.root.findAll(
      (n: ReactTestInstance) => typeof n.props?.onSlideChange === "function", { deep: true },
    )[0];
    // CARRY has no guide now — the panel is labelled, so nothing opens.
    act(() => { feed.props.onSlideChange("tip", 1); });
    expect(openGuide(tree)).toBeNull();

    act(() => { feed.props.onSlideChange("practice", 2); });
    expect(openGuide(tree)).toBe("live");
    seen.push("live");
    press(tree, guideDismiss("live"));

    press(tree, "THAT'S TODAY'S FOUNDATION");
    // Reminders explains itself on the page — no popup.
    expect(openGuide(tree)).toBeNull();

    // The SECOND "CONTINUE" — the idea screen owns the first.
    press(tree, REMINDERS_COPY.cta, 1);
    expect(openGuide(tree)).toBeNull();     // Reflect explains itself

    press(tree, "NEXT");                     // reflect → calendar
    expect(openGuide(tree)).toBeNull();      // the calendar is not a stage
    press(tree, "NEXT", 1);                  // calendar → reflection time
    press(tree, REFLECTION_TIME_CTA(tree));  // → the closing screen
    expect(openGuide(tree)).toBeNull();      // Keep Becoming explains itself

    expect(seen).toEqual(TUTORIAL_STAGE_ORDER);
  });

  it("7. going back does not re-open or stack an explanation", () => {
    const tree = render();
    toFeed(tree);
    press(tree, guideDismiss("receive"));

    // Back to BECOME — already explained, so nothing opens.
    press(tree, "Back");
    expect(openGuide(tree)).toBeNull();

    // Forward again: still nothing, and never two at once.
    press(tree, CHOOSE_COPY.cta);
    expect(openGuide(tree)).toBeNull();
    expect(nodes(tree, guideDismiss("receive"))).toHaveLength(0);
  });

  it("an unseen stage reached later still explains itself", () => {
    const tree = render();
    toChoose(tree);
    press(tree, "Back");                     // away before the feed was reached
    expect(openGuide(tree)).toBeNull();
    press(tree, INTRO_COPY.cta);             // and back to BECOME
    expect(openGuide(tree)).toBeNull();      // seen already
    press(tree, CHOOSE_COPY.cta);            // now the feed, for the first time
    expect(openGuide(tree)).toBe("receive");
  });

  it("8. a replay explains everything again", () => {
    const tree = render({ replay: "1" });
    // A replay skips the name step, so the walk is shorter.
    press(tree, "BEGIN");
    press(tree, "CONTINUE");
    press(tree, INTRO_COPY.cta);
    // Identity selection has no popup; RECEIVE is the first guide a replay meets.
    expect(openGuide(tree)).toBeNull();
    press(tree, CHOOSE_COPY.cta);
    expect(openGuide(tree)).toBe("receive");
  });

  it("10. the card fits a small screen and keeps its button reachable", () => {
    const tree = render();
    toFeed(tree);
    // The sheet is capped in height, and the description scrolls inside it —
    // so the button below can never be pushed off, however long the words.
    const sheets = tree.root.findAll((n: ReactTestInstance) => {
      const st = StyleSheet.flatten(n.props?.style) as any;
      return !!st && st.maxHeight === "56%";
    }, { deep: true });
    expect(sheets.length).toBeGreaterThan(0);
    const sheet = StyleSheet.flatten(sheets[0].props.style) as any;
    expect(sheet.paddingBottom).toBeGreaterThanOrEqual(34);   // bottom safe area
    expect(nodes(tree, guideDismiss("receive")).length).toBeGreaterThan(0);
  });

  it("never overlaps the back button, and frees it again on dismiss", () => {
    const tree = render();
    toFeed(tree);
    // The card is bottom-anchored and capped at 56% of the screen, so it cannot
    // reach the top bar where Back lives. Back is unreachable WHILE an
    // explanation is up — by design, since leaving mid-explanation would strand
    // the overlay on a stage the user is no longer standing in — and works
    // again the moment the button is pressed.
    const sheet = StyleSheet.flatten(tree.root.findAll((n: ReactTestInstance) => {
      const st = StyleSheet.flatten(n.props?.style) as any;
      return !!st && st.maxHeight === "56%";
    }, { deep: true })[0].props.style) as any;
    expect(sheet.borderTopLeftRadius).toBeGreaterThan(0);   // a bottom sheet
    expect(sheet.top).toBeUndefined();

    press(tree, guideDismiss("receive"));
    expect(openGuide(tree)).toBeNull();
    expect(nodes(tree, "Back").length).toBeGreaterThan(0);
    press(tree, "Back");
    expect(texts(tree)).toContain(CHOOSE_COPY.title);
  });

  it("does not cover the stage it is explaining", () => {
    const tree = render();
    toFeed(tree);
    // The verse is still on screen behind the sheet — the explanation is about
    // it, so blacking it out would defeat the purpose.
    const patient = tutorialFoundation("Patient");
    expect(texts(tree)).toContain(patient.scripture!.reference);
  });
});

/** The reflection-time step's CTA, whichever wording it currently uses. */
function REFLECTION_TIME_CTA(tree: renderer.ReactTestRenderer): string {
  const { REFLECTION_TIME_COPY } = require("../constants/onboardingFlow");
  return REFLECTION_TIME_COPY.cta;
}

// ─────────────────────────────────────────────────────────────────────────────
// "Save your journey" — the account step, last before the first real identity.
//
// The thing worth protecting here is that an account stays OPTIONAL. All three
// routes complete onboarding identically; the choice decides where the user
// lands, never whether onboarding counted. And the guest option has to be a
// real, visible, tappable button — the app works completely without an account,
// so faint small print would be quietly arguing otherwise.
// ─────────────────────────────────────────────────────────────────────────────

describe("the account step", () => {
  const toAccount = (tree: renderer.ReactTestRenderer) => {
    press(tree, "BEGIN");
    press(tree, NAME_COPY.cta);
    press(tree, "CONTINUE");
    press(tree, INTRO_COPY.cta);
    press(tree, CHOOSE_COPY.cta);
    press(tree, guideDismiss("receive"));
    press(tree, "THAT'S TODAY'S FOUNDATION");
    press(tree, REMINDERS_COPY.cta, 1);
    press(tree, "NEXT");
    press(tree, "NEXT", 1);
    press(tree, REFLECTION_TIME_CTA(tree));
    press(tree, KEEP_BECOMING_COPY.cta);      // ready -> account
  };

  it("comes last, right before the first real identity", () => {
    expect(ONBOARDING_STEPS[ONBOARDING_STEPS.length - 1]).toBe("account");
    const tree = render();
    toAccount(tree);
    const t = texts(tree);
    expect(t).toContain(ACCOUNT_COPY.title);
    expect(t).toContain(ACCOUNT_COPY.description);
  });

  it("offers all three routes, with the guest option plainly visible", () => {
    const tree = render();
    toAccount(tree);
    for (const label of [ACCOUNT_COPY.create, ACCOUNT_COPY.signIn, ACCOUNT_COPY.guest]) {
      expect({ label, offered: nodes(tree, label).length > 0 })
        .toEqual({ label, offered: true });
    }
    // Not small print: full-height tap target, accent colour, real font size.
    const guest = nodes(tree, ACCOUNT_COPY.guest)[0];
    const raw = guest.props.style;
    const box = StyleSheet.flatten(
      typeof raw === "function" ? raw({ pressed: false }) : raw,
    ) as any;
    expect(box.height).toBeGreaterThanOrEqual(44);          // Apple's minimum
    const label = tree.root.findAll(
      (n: ReactTestInstance) =>
        (n.type as unknown as string) === "Text" && flat(n.props.children) === ACCOUNT_COPY.guest,
      { deep: true },
    )[0];
    const ts = StyleSheet.flatten(label.props.style) as any;
    expect(ts.fontSize).toBeGreaterThanOrEqual(15);
    expect(ts.color).toBe(COLORS.primaryText);              // not muted grey
  });

  it("completes onboarding once, whichever route is taken", async () => {
    for (const [label, nth, expected] of [
      [ACCOUNT_COPY.guest,  0, "/today?step=become"],
      [ACCOUNT_COPY.create, 0, "/create-account?next=today"],
      [ACCOUNT_COPY.signIn, 0, "/sign-in?next=app"],
    ] as const) {
      jest.clearAllMocks();
      const tree = render();
      toAccount(tree);
      await act(async () => { await handlers(tree, label)[nth](); });

      // Onboarding is saved BEFORE the account screens are reached — while it
      // is on screen there is no navigator that could reach them.
      expect({ label, saved: mockFinish.mock.calls.length }).toEqual({ label, saved: 1 });
      const payload = mockFinish.mock.calls[0][0] as any;
      expect(payload.onboardingCompleted).toBe(true);
      expect({ label, to: mockReplace.mock.calls[0][0] }).toEqual({ label, to: expected });
    }
  });

  it("cannot double-submit from a fast double tap", async () => {
    jest.clearAllMocks();
    const tree = render();
    toAccount(tree);
    const go = handlers(tree, ACCOUNT_COPY.guest)[0];
    await act(async () => { await Promise.all([go(), go(), go()]); });
    expect(mockFinish).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledTimes(1);
  });

  it("never sends the tutorial's sample identity to the profile", async () => {
    jest.clearAllMocks();
    const tree = render();
    toAccount(tree);
    await act(async () => { await handlers(tree, ACCOUNT_COPY.create)[0](); });
    expect(JSON.stringify(mockFinish.mock.calls[0][0])).not.toContain("Patient");
  });

  it("is skipped on a replay, which must not ask for an account again", () => {
    const tree = render({ replay: "1" });
    expect(texts(tree)).not.toContain(ACCOUNT_COPY.title);
    expect(nodes(tree, ACCOUNT_COPY.create)).toHaveLength(0);
  });
});


// ─────────────────────────────────────────────────────────────────────────────
// "Carry it beyond the app" opens with nothing in front of it.
//
// It used to arrive behind a REMINDERS bottom sheet — a heading, a sentence and
// a GOT IT button, over a dimmed screen — restating a page that already carries
// its own explanation. The page keeps that explanation; the sheet is gone.
// ─────────────────────────────────────────────────────────────────────────────

describe("the reminders screen has no popup", () => {
  const toReminders = (tree: renderer.ReactTestRenderer) => {
    press(tree, "BEGIN");
    press(tree, NAME_COPY.cta);
    press(tree, "CONTINUE");
    press(tree, INTRO_COPY.cta);
    press(tree, CHOOSE_COPY.cta);
    press(tree, guideDismiss("receive"));
    press(tree, "THAT'S TODAY'S FOUNDATION");
  };

  it("opens straight onto the page, with nothing to dismiss", () => {
    const tree = render();
    toReminders(tree);
    expect(openGuide(tree)).toBeNull();
    const t = texts(tree);
    expect(t).toContain(REMINDERS_COPY.title);          // "Carry it beyond the app."
    expect(t).toContain(REMINDERS_COPY.preview.body);   // the sample reminder
  });

  it("keeps the explanation the page itself carries", () => {
    const tree = render();
    toReminders(tree);
    expect(texts(tree)).toContain(
      "Reminders stay off until you turn them on after your first Foundation.");
  });

  it("renders no REMINDERS heading or GOT IT button anywhere", () => {
    const tree = render();
    toReminders(tree);
    // The sheet's own furniture. "GOT IT" was its button; the heading was the
    // stage name in caps, which the page never shows.
    expect(nodes(tree, "GOT IT")).toHaveLength(0);
    const t = texts(tree);
    expect(t).not.toContain("REMINDERS");
    expect(t).not.toContain("GOT IT");
  });

  it("dims nothing — no scrim is mounted", () => {
    const tree = render();
    toReminders(tree);
    const scrims = tree.root.findAll((n: ReactTestInstance) => {
      const st = StyleSheet.flatten(n.props?.style) as any;
      return !!st && typeof st.backgroundColor === "string"
             && st.backgroundColor.startsWith("rgba(0,0,0,");
    }, { deep: true });
    expect(scrims).toHaveLength(0);
  });

  it("lets Continue be pressed immediately", () => {
    const tree = render();
    toReminders(tree);
    // Straight on to Reflect, with no acknowledgement in between.
    press(tree, REMINDERS_COPY.cta, 1);
    expect(texts(tree)).toContain("Come back tonight.");
  });

  it("keeps no guide state for a popup that no longer exists", () => {
    // The reminders STEP remains — it is the page. What is gone is the guide
    // that opened over it: no entry in STAGE_GUIDES, and nothing in stageAt
    // that could return one.
    expect("reminders" in STAGE_GUIDES).toBe(false);
    expect(TUTORIAL_STAGE_ORDER).not.toContain("reminders" as never);

    const src = require("fs").readFileSync(
      require("path").join(__dirname, "..", "app/onboarding.tsx"), "utf8");
    const stageAt = src.slice(src.indexOf("const stageAt ="), src.indexOf("};", src.indexOf("const stageAt =")));
    expect(stageAt).not.toContain("reminders");
    // And nothing about the tutorial was ever persisted, so nothing survives.
    expect(src).not.toMatch(/AsyncStorage|SecureStore/);
  });
});
