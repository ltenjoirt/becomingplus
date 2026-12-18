import fs from "fs";
import path from "path";
import {
  ONBOARDING_STEPS, TOTAL_ONBOARDING_STEPS, SYSTEM_STAGES, FOCUS_OPTIONS,
  EXAMPLE_IDENTITIES, HIGHLIGHTED_IDENTITY, REFLECT_PREVIEW, ONBOARDING_DEMO,
  DEMO_DEFAULT, demoFoundationFor,
  areasForFocus, faithPreferenceFor, INTENTION_PLACEHOLDERS, SLIDE_STAGES,
  INTRO_COPY, CHOOSE_COPY, REMINDERS_COPY, KEEP_BECOMING_COPY, STAGE_GUIDES,
} from "../constants/onboardingFlow";
import { ALL_PASSAGES, passageById } from "../constants/proverbs";
import { STEP_ORDER } from "../lib/todayFlow";
import { startupDestination, type StartupInputs } from "../lib/startupRouting";
import { tutorialFoundation, TUTORIAL_IDENTITY } from "../lib/tutorialState";
import { themesForIdentity, matchesGenuinely } from "../lib/identityScripture";
import { IDENTITY_THEMES } from "../constants/identityScripture";
import { IDENTITY_WORDS } from "../constants/todayContent";
import {
  PREFERRED_TRANSLATION_ID, DEFAULT_TRANSLATION_ID, canEmbedText, translation,
} from "../constants/bibleTranslations";
import { BECOMING_AREA_IDS, migrateGrowthAreas } from "../constants/becomingAreas";
import { faithEnabled } from "../constants/onboardingContent";

// ─────────────────────────────────────────────────────────────────────────────
// Onboarding.
//
// It has one job beyond looking good: the user should finish understanding the
// daily loop, and the answers they gave should actually steer the app. What is
// protected here is that the loop is taught in order, that the selections reach
// real personalization, and that nobody is shown this twice.
// ─────────────────────────────────────────────────────────────────────────────

const read = (rel: string) => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");
const code = (rel: string) =>
  read(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const screen = () => read("app/onboarding.tsx");

describe("it teaches one loop, in order", () => {
  it("has twelve steps", () => {
    // Thirteen, less "personalize" — "What are you trying to become better at?"
    // was removed once the daily flow began asking that directly, per day —
    // and less two more: RECEIVE, CARRY and LIVE were three drawn pages and are
    // now one, "foundation", which mounts the real feed they were imitating.
    expect(TOTAL_ONBOARDING_STEPS).toBe(12);
    expect(ONBOARDING_STEPS).toHaveLength(12);
    expect(new Set(ONBOARDING_STEPS).size).toBe(12);
    expect(ONBOARDING_STEPS).not.toContain("personalize");
  });

  it("asks for a first name straight after the welcome", () => {
    expect(ONBOARDING_STEPS[0]).toBe("welcome");
    expect(ONBOARDING_STEPS[1]).toBe("name");
    // Before every step that greets the user by name.
    expect(ONBOARDING_STEPS.indexOf("name"))
      .toBeLessThan(ONBOARDING_STEPS.indexOf("ready"));
  });

  it("walks BECOME → the Foundation → REFLECT in that order", () => {
    const order = ["become", "foundation", "reminders", "reflect"]
      .map(s => ONBOARDING_STEPS.indexOf(s as never));
    expect(order.every(i => i > 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("teaches the order the app actually runs", () => {
    // The demo and the daily flow must never disagree about what comes first.
    // BECOME is the one stage the tour still draws itself; RECEIVE, CARRY and
    // LIVE are the real feed's own slides, in the real feed's own order, which
    // is exactly why they can no longer be listed in the wrong one.
    expect(STEP_ORDER[0]).toBe("become");
    expect(ONBOARDING_STEPS.filter(s => (STEP_ORDER as string[]).includes(s)))
      .toEqual(["become"]);
    // CARRY no longer has a guide of its own — the panel is labelled, so its
    // slide maps to a stage already seen and nothing opens. SPEAK LIFE, which
    // joined the flow between the devotional and CARRY, is mapped the same way.
    expect(SLIDE_STAGES).toEqual({
      scripture: "receive", devotional: "receive", speak_life: "receive",
      tip: "receive", practice: "live",
    });
  });

  it("has no step called CHOOSE anywhere in the Foundation", () => {
    expect(ONBOARDING_STEPS).not.toContain("choose" as never);
    expect(SYSTEM_STAGES.map(s => s.name)).not.toContain("CHOOSE");
    // The word may appear as ordinary copy — the CHOOSE guide's own title is
    // "Choose your identity". What must not come back is a STEP by that name:
    // the Foundation's first stage is BECOME.
    const flowCopy = read("constants/onboardingFlow.ts");
    expect(flowCopy).not.toMatch(/"CHOOSE"/);
    expect(flowCopy).not.toMatch(/\bstep: "choose"/);
  });

  it("introduces the four stages before demonstrating them", () => {
    expect(SYSTEM_STAGES.map(s => s.name)).toEqual(["BECOME", "RECEIVE", "CARRY", "LIVE"]);
    expect(ONBOARDING_STEPS.indexOf("system")).toBeLessThan(ONBOARDING_STEPS.indexOf("become"));
  });

  it("ends on the personal steps, then the account offer", () => {
    // "account" is last on purpose: it is offered once the user has seen what
    // they would be saving, and immediately before the first real identity.
    expect(ONBOARDING_STEPS.slice(-4))
      .toEqual(["calendar", "reflectionTime", "ready", "account"]);
  });

  it("no longer asks what they want to become better at", () => {
    // The daily "Who do you need to be today?" asks it directly, and per day.
    // The step, the screen and its copy are all gone — no empty slot left.
    expect(ONBOARDING_STEPS).not.toContain("personalize");
    expect(screen()).not.toContain("What are you trying to become better at?");
    expect(screen()).not.toContain("FOCUS_OPTIONS");
    expect(screen()).not.toContain("toggleFocus");
    // The step before it now hands straight on to the next real screen.
    expect(screen()).toContain('to("reflectionTime")');
  });

  it("no longer asks them to finish a sentence", () => {
    // The intention step was removed from onboarding. The profile FIELD stays —
    // anyone who already answered keeps their words — but nothing collects one
    // any more, and the flow runs straight from personalize to the reminder.
    expect(ONBOARDING_STEPS).not.toContain("intention" as any);
    const s = screen();
    expect(s).not.toContain("Finish this sentence.");
    expect(s).not.toMatch(/INTENTION_PREFIX|INTENTION_PLACEHOLDERS|becomingIntention/);
  });

  it("leaves no gap where the step was", () => {
    // Every page index from 0 upward is present exactly once, and the last page
    // is addressed by `last` rather than a literal — so the progress bar, the
    // swipe bounds and the pages all agree.
    // Pages are addressed by STEP ID now — `idx === at("carry")` — so a step
    // can be inserted without silently pointing every later CTA at the wrong
    // page. What is checked is unchanged: every step has exactly one page, in
    // order, and each CTA hands on to the very next one.
    const s = screen();
    // "foundation" is the one step that is NOT a <Page>: it mounts the real
    // FoundationFeed full-bleed, because that component lays itself out against
    // the whole screen. It still occupies its slot in the row, in order.
    const ids = [...s.matchAll(/<Page [^>]*active=\{idx === at\("([^"]+)"\)\}/g)].map(m => m[1]);
    // "foundation" is the full-bleed feed rather than a <Page>; "ready" is no
    // longer the final step, so it is addressed by id like every other one.
    const paged = ONBOARDING_STEPS.filter(id => id !== "foundation");
    expect(ids).toEqual(paged);

    // The feed sits between the step before it and the step after it, so the
    // row's order still matches ONBOARDING_STEPS exactly.
    expect(s.indexOf('active={idx === at("become")}'))
      .toBeLessThan(s.indexOf("<FoundationFeed"));
    expect(s.indexOf("<FoundationFeed"))
      .toBeLessThan(s.indexOf('active={idx === at("reminders")}'));

    for (let n = 0; n < TOTAL_ONBOARDING_STEPS - 1; n++) {
      const next = ONBOARDING_STEPS[n + 1];
      expect({ from: ONBOARDING_STEPS[n], hasNext: s.includes(`to("${next}")`) })
        .toEqual({ from: ONBOARDING_STEPS[n], hasNext: true });
    }
  });

  it("carries the copy the brief specified", () => {
    // The lines still written into the screen itself.
    const s = screen();
    for (const line of [
      "You are becoming someone.",
      "Your days are shaping you.",
      "Most change doesn't happen all at once.",
      "Come back tonight.",
      "Watch the days add up.",
    ]) {
      expect({ line, present: s.includes(line) }).toEqual({ line, present: true });
    }

    // And the lines that moved into constants when the guided preview replaced
    // the drawn one. Asserted on the constants rather than on the file, so the
    // wording is checked once wherever the screen happens to render it.
    expect(INTRO_COPY.title).toBe("It's not about who you are.");
    expect(INTRO_COPY.highlight).toBe("It's about who you're becoming.");
    expect(CHOOSE_COPY.title).toBe("Who do you need to be today?");
    expect(CHOOSE_COPY.lead).toBe("Not forever.");
    expect(CHOOSE_COPY.leadStrong).toBe("Just today.");
    expect(REMINDERS_COPY.title).toBe("Carry it beyond the app.");
    expect(KEEP_BECOMING_COPY.closing)
      .toBe("Return each day, choose intentionally, and keep becoming.");
    expect(KEEP_BECOMING_COPY.cta).toBe("START BECOMING");
  });

  it("shows the three reflection questions it will actually ask", () => {
    expect(REFLECT_PREVIEW).toHaveLength(3);
    expect(REFLECT_PREVIEW[0]).toBe("Did you live the way you said you would?");
  });

  it("opens on the official wordmark, not a text label", () => {
    const s = screen();
    expect(s).toContain("becoming-wordmark");
    expect(s).toContain('resizeMode="contain"');
    // The retired tagline must not reach the UI. Comments stripped — the file
    // explains that it crops the tagline out.
    expect(code("app/onboarding.tsx")).not.toMatch(/BECOME YOUR IDEAL SELF/i);
  });

  it("keeps the wordmark's own proportions", () => {
    // Width set, height derived from the asset ratio — it cannot be stretched.
    expect(screen()).toMatch(/wordmark: \{ width: \d+, height: \d+ \/ 7\.6/);
  });

  it("uses a legible variant in both modes", () => {
    const s = screen();
    expect(s).toMatch(/darkMode\s*\?\s*require\("\.\.\/assets\/becoming-wordmark-light\.png"\)/);
    expect(s).toMatch(/require\("\.\.\/assets\/becoming-wordmark-dark\.png"\)/);
  });

  it("ships both cropped assets", () => {
    for (const f of ["assets/becoming-wordmark-light.png", "assets/becoming-wordmark-dark.png"]) {
      expect({ f, exists: fs.existsSync(path.join(__dirname, "..", f)) })
        .toEqual({ f, exists: true });
    }
  });

  it("does not read like a feature tour", () => {
    // Checked against the WORDS THE USER READS rather than the source. The
    // screen now imports lib/tutorialState by name, which is a fact about the
    // code and not about the writing; testing the file would have failed on an
    // identifier while leaving the actual copy unchecked.
    const s = [
      ...Object.values(INTRO_COPY), ...Object.values(CHOOSE_COPY),
      ...Object.values(STAGE_GUIDES).flatMap(g => [g.title, g.description]),
      REMINDERS_COPY.title,
      REMINDERS_COPY.note, REMINDERS_COPY.cta,
      REMINDERS_COPY.preview.body,
      KEEP_BECOMING_COPY.title, KEEP_BECOMING_COPY.closing, KEEP_BECOMING_COPY.cta,
      ...KEEP_BECOMING_COPY.buttons.flatMap(b => [b.label, b.line]),
      ...REFLECT_PREVIEW,
    ].join(" ");
    // /swipe up to/ is deliberately NOT here any more. The guided preview is
    // asked to teach the swipe in words — "then swipe up to continue" — because
    // a first-time user who does not find that gesture cannot use the app at
    // all. Instructing the one gesture the product depends on is not a feature
    // tour; listing features would be.
    for (const rx of [/tap the/i, /tutorial/i, /feature/i, /welcome to the app/i]) {
      expect({ rx: String(rx), matched: rx.test(s) }).toEqual({ rx: String(rx), matched: false });
    }
  });

  it("uses no emoji and no gradient", () => {
    const s = read("app/onboarding.tsx");
    expect(s).not.toMatch(/LinearGradient/);
    expect(s).not.toMatch(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
  });

  it("carries no couples language", () => {
    const s = code("app/onboarding.tsx") + JSON.stringify(FOCUS_OPTIONS);
    for (const rx of [/\bpartner/i, /\bcouple/i, /\bspouse/i, /\bmarriage/i, /\bfianc/i]) {
      expect({ rx: String(rx), matched: rx.test(s) }).toEqual({ rx: String(rx), matched: false });
    }
  });

  it("uses theme tokens only", () => {
    expect(read("app/onboarding.tsx").match(/#[0-9A-Fa-f]{6}/g)).toBeNull();
  });
});

describe("one pager, not twelve routes", () => {
  const s = () => code("app/onboarding.tsx");

  it("keeps a single position that every control writes", () => {
    expect(s()).toMatch(/const \[idx, setIdx\] = useState\(0\)/);
    expect(s()).toMatch(/const goTo = \(i: number\)/);
    expect(s()).toMatch(/width: W \* total/);
  });

  it("creates no extra routes", () => {
    const routes = fs.readdirSync(path.join(__dirname, "..", "app"))
      .filter(f => /onboarding/i.test(f));
    expect(routes).toEqual(["onboarding.tsx"]);
  });

  it("swipes both ways, tracking the finger", () => {
    expect(s()).toMatch(/\.onUpdate\(e => \{[\s\S]*?x\.setValue/);
    expect(s()).toMatch(/\.activeOffsetX\(/);
    expect(s()).toMatch(/\.failOffsetY\(/);
    expect(s()).toMatch(/e\.translationX < 0 \? idx \+ 1 : idx - 1/);
  });

  it("shows a back arrow only after the first screen", () => {
    expect(s()).toMatch(/\{idx > 0 && \(/);
  });

  it("shows progress without counting steps", () => {
    const src = screen();
    expect(src).toMatch(/trackFill/);
    expect(src).not.toMatch(/of \{TOTAL_ONBOARDING_STEPS\}/);
    expect(src).not.toMatch(/\$\{idx \+ 1\} of/);
  });

  it("holds selections above the pages so going back keeps them", () => {
    // `focus` is no longer editable in onboarding — the screen that set it is
    // gone — but it is still READ from the profile and written back, so an
    // existing user's answer survives re-running the flow.
    expect(s()).toMatch(/const focus = user\?\.becomingFocus \?\? \[\];/);
    expect(s()).toContain("becomingFocus: focus,");
    expect(s()).toMatch(/const \[reflectTime, setReflectTime\] = useState/);
  });
});

describe("the answers actually steer the app", () => {
  it("offers the twelve options plus an escape hatch", () => {
    expect(FOCUS_OPTIONS).toHaveLength(13);
    expect(FOCUS_OPTIONS.map(o => o.label)).toEqual([
      "Faith", "Discipline", "Relationships", "Family", "Friendship", "Work",
      "Purpose", "Character", "Health", "Confidence", "Communication",
      "Patience", "Something else",
    ]);
  });

  it("maps every option to a real growth area, or to none on purpose", () => {
    for (const o of FOCUS_OPTIONS) {
      if (o.area === null) {
        expect(o.id).toBe("something_else");
      } else {
        expect(BECOMING_AREA_IDS).toContain(o.area);
      }
    }
  });

  it("turns selections into areas the app already personalises by", () => {
    const areas = areasForFocus(["faith", "family", "work"]);
    expect(areas).toEqual(["faith", "family", "work"]);
    // Round-trips through the same migration every reader uses.
    expect(migrateGrowthAreas(areas)).toEqual(areas);
  });

  it("collapses the three options that have no area of their own", () => {
    // Confidence and Patience both steer character; it appears once.
    expect(areasForFocus(["confidence", "patience"])).toEqual(["character"]);
    expect(areasForFocus(["communication"])).toEqual(["relationships"]);
    expect(areasForFocus(["something_else"])).toEqual([]);
  });

  it("requires no selection at all", () => {
    expect(areasForFocus([])).toEqual([]);
    expect(() => faithPreferenceFor([])).not.toThrow();
  });

  it("keeps Scripture on for everyone and promotes it for Faith", () => {
    // RECEIVE opens on Proverbs for every user, so faith content must not be
    // silently switched off by not choosing Faith.
    expect(faithEnabled(faithPreferenceFor([]))).toBe(true);
    expect(faithPreferenceFor([])).toBe("sometimes");
    expect(faithPreferenceFor(["faith"])).toBe("yes");
  });

  it("stores the raw answer as well as what it steers", () => {
    const s = code("app/onboarding.tsx");
    expect(s).toMatch(/becomingFocus: focus/);
    expect(s).toMatch(/growthAreas: areasForFocus\(focus\)/);
  });

  it("persists through the existing writer, not a new one", () => {
    const s = code("app/onboarding.tsx");
    expect(s).toContain("finishOnboarding(");
    expect(s).not.toMatch(/setDoc|collection\(|AsyncStorage/);
    // The profile still CARRIES becomingIntention end to end, so an existing
    // answer survives a sync — onboarding just no longer writes one.
    expect(read("context/UserContext.tsx")).toContain("becomingIntention");
    expect(read("lib/accountService.ts")).toContain("becomingIntention");
  });
});

describe("finishing and returning", () => {
  it("marks onboarding complete and goes straight to RECEIVE", () => {
    const s = code("app/onboarding.tsx");
    expect(s).toMatch(/onboardingCompleted: true/);
    // The destination is a parameter now, defaulting to the first identity —
    // the account options override it, they never skip the completion write.
    expect(s).toMatch(/finish = async \(destination = "\/today\?step=become"\)/);
    expect(s).toMatch(/router\.replace\(destination as never\)/);
    // Not Home first.
    expect(s).not.toMatch(/router\.replace\("\/\(tabs\)/);
  });

  it("is never shown again once the profile records it", () => {
    // The root gate delegates to the shared rule, so assert the inputs it feeds
    // it — and then assert the RULE, by running it.
    const layout = code("app/_layout.tsx");
    expect(layout).toContain("startupDestination({");
    expect(layout).toContain("onboardingComplete,");
    expect(layout).toContain("profileOnboardingCompleted: user?.onboardingCompleted === true");
    expect(layout).toContain("onboardingCompletedAt: user?.onboardingCompletedAt");

    const go = (over: Partial<StartupInputs>) => startupDestination({
      isLoaded: true, onboardingComplete: true,
      profileOnboardingCompleted: true, hasFirstName: true, ...over,
    }).destination;

    // Finished: never again, and a lost local flag does not undo it — that is
    // storage cleared or a second device, not a person who never onboarded.
    expect(go({})).toBe("today");
    expect(go({ onboardingComplete: false })).toBe("today");
    // The timestamp is the same fact, and is enough on its own.
    expect(go({
      profileOnboardingCompleted: false,
      onboardingCompletedAt: "2026-08-28T09:00:00.000Z",
    })).toBe("today");
    // Blank is not a record of anything.
    expect(go({ profileOnboardingCompleted: false, onboardingCompletedAt: "  " }))
      .toBe("onboarding");

    // Never onboarded, and the old Us+ wizard, both still see it exactly once.
    expect(go({ onboardingComplete: false, profileOnboardingCompleted: false }))
      .toBe("onboarding");
    expect(go({ profileOnboardingCompleted: false })).toBe("onboarding");
  });

  it("can be replayed from the dev menu", () => {
    const dev = read("components/dev/DevTestingSection.tsx");
    expect(dev).toContain("Reset Onboarding");
    expect(dev).toContain("resetOnboardingOnly()");
  });

  it("shows the example identities and highlights one", () => {
    expect(EXAMPLE_IDENTITIES).toContain(HIGHLIGHTED_IDENTITY);
    expect(EXAMPLE_IDENTITIES).toHaveLength(6);
  });
});

// ── The demonstration is a demonstration ─────────────────────────────────────
//
// Screens 4–7 teach the loop with a fixed example. The user's first real
// Scripture belongs to their first real Foundation, which starts at BUILD
// TODAY'S FOUNDATION — not inside the tutorial that explains it.

describe("onboarding demonstrates the loop without running one", () => {
  const s = () => code("app/onboarding.tsx");

  it("never reaches for the daily Scripture engine", () => {
    for (const forbidden of [
      "proverbForDay", "chapterForDate", "receivedProverb", "scriptureForDisplay",
      "truthsForScripture", "proverbOfTheDay", "carryTruths",
      // The personalised daily draw, too: the demo is the same verse for
      // everyone, and reading the user's areas here would break that.
      "useFoundationScripture", "foundationScripture", "foundationScriptureFor",
    ]) {
      expect({ forbidden, present: s().includes(forbidden) })
        .toEqual({ forbidden, present: false });
    }
  });

  it("creates no history, streak or calendar data", () => {
    // Finishing onboarding writes the PROFILE — name, growth areas, reflection
    // time — and nothing else. A demo that recorded a day would give every new
    // user a Foundation they never actually built.
    const s = screen();
    for (const forbidden of [
      // Code paths, not the word — screen 9's copy says "not a streak for the
      // sake of a streak", which is exactly the right thing for it to say.
      "useStreak", "recordActivity", "calendarGrid", "dayRecap",
      "withEveningReflection", "withLived", "withActionDone",
    ]) {
      expect({ forbidden, present: s.includes(forbidden) })
        .toEqual({ forbidden, present: false });
    }
    // The demo identity is local state, never part of what is saved.
    expect(s).toContain("const [demoIdentity, setDemoIdentity]");
    const finish = s.slice(s.indexOf("const finish = async"), s.indexOf("const last ="));
    expect(finish).not.toContain("demoIdentity");
    expect(finish).not.toContain("demoFoundation");
  });

  it("cannot touch today's Foundation record", () => {
    // No day state, no writer, no step advance — there is no code path from
    // this screen to todayFlow/{date}.
    for (const forbidden of [
      "useToday", "todayFlow", "withScripture", "withTruth", "withIdentity",
      "withAction", "advance(", "TodayState",
    ]) {
      expect({ forbidden, present: s().includes(forbidden) })
        .toEqual({ forbidden, present: false });
    }
  });

  it("uses one fixed sample for every user on every date", () => {
    // No date, no engine: the same example whenever anyone installs.
    for (const word of EXAMPLE_IDENTITIES) {
      const demo = ONBOARDING_DEMO[word];
      expect(demo).toBeDefined();
      const passage = passageById(demo.scriptureId);
      expect({ word, resolves: !!passage }).toEqual({ word, resolves: true });
      expect(passage!.reference).toMatch(/^Proverbs \d+/);
      expect(demo.carry.length).toBeGreaterThan(10);
      expect(demo.action.length).toBeGreaterThan(20);
    }
    expect(DEMO_DEFAULT).toBe(HIGHLIGHTED_IDENTITY);
    expect(EXAMPLE_IDENTITIES).toContain(DEMO_DEFAULT);
    // Read from the library through lib/tutorialState, never retyped here.
    expect(screen()).toContain("tutorialFoundation");
  });

  // ── The four screens are one thought ───────────────────────────────────────
  //
  //   BECOME → RECEIVE → CARRY → LIVE
  //
  // The user picks the identity; everything after it is looked up from it.

  it("gives the demo Scripture that genuinely relates to the identity", () => {
    for (const word of EXAMPLE_IDENTITIES) {
      const passage = passageById(ONBOARDING_DEMO[word].scriptureId)!;
      const themes  = themesForIdentity(word);
      expect({ word, related: matchesGenuinely(passage, themes) })
        .toEqual({ word, related: true });
    }
  });

  it("gives a Carry statement that belongs to that Scripture", () => {
    for (const word of EXAMPLE_IDENTITIES) {
      const demo = ONBOARDING_DEMO[word];
      // One short sentence, in the user's voice, with no quote marks — it is
      // Becoming+'s takeaway and must never read as the verse itself.
      expect(demo.carry.length).toBeLessThanOrEqual(70);
      expect(demo.carry).not.toMatch(/^["“]/);
      expect(demo.carry.trim()).toMatch(/[.?]$/);
    }
    // The demo's own thread: the truth is carried on the TIP slide of the real
    // feed, beside the very passage it was drawn from — one bundle, so the
    // verse above it and the truth on it cannot come from different lessons.
    for (const word of EXAMPLE_IDENTITIES) {
      const f = tutorialFoundation(word);
      expect({ word, tip: f.bundle?.tip }).toEqual({ word, tip: ONBOARDING_DEMO[word].carry });
      expect({ word, ref: f.scripture?.reference })
        .toEqual({ word, ref: passageById(ONBOARDING_DEMO[word].scriptureId)!.reference });
    }
  });

  it("gives an action that practices the identity and the truth", () => {
    for (const word of EXAMPLE_IDENTITIES) {
      const demo = ONBOARDING_DEMO[word];
      expect(demo.action.trim()).toMatch(/[.]$/);
      expect(demo.action).not.toMatch(/^Be (more|less) /i);
    }
    // The ACTION slide is a consequence of the identity: change the word and
    // the action changes with it, which is the one thing these slides teach.
    for (const word of EXAMPLE_IDENTITIES) {
      expect({ word, action: tutorialFoundation(word).bundle?.action })
        .toEqual({ word, action: ONBOARDING_DEMO[word].action });
    }
    // And the feed names the identity above them all.
    expect(screen()).toContain("identity={demo.identity}");
  });

  it("changes the whole chain when a different identity is tapped", () => {
    const a = demoFoundationFor("Patient");
    const b = demoFoundationFor("Kind");
    expect(a.scriptureId).not.toBe(b.scriptureId);
    expect(a.carry).not.toBe(b.carry);
    expect(a.action).not.toBe(b.action);
    // Anything we hold no demo for falls back to the default rather than
    // showing a blank screen.
    expect(demoFoundationFor("zzz")).toEqual(demoFoundationFor(DEMO_DEFAULT));
  });

  it("gives the Foundation slides no way to choose", () => {
    // BECOME is the tutorial's one real choice. The feed after it presents;
    // it never asks a second question, and it offers no way to write an
    // identity of your own — that belongs to the first REAL Foundation.
    const s = screen();
    const feed = s.slice(s.indexOf("<FoundationFeed"), s.indexOf('at("reminders")'));
    for (const gone of ["TextInput", "writeOwn", "Write my own", "Something else",
                        "Choose one action"]) {
      expect({ gone, present: feed.includes(gone) }).toEqual({ gone, present: false });
    }
  });

  it("lets the user tap an identity on BECOME — the one real choice", () => {
    const s = screen();
    const become = s.slice(s.indexOf("01 — BECOME"), s.indexOf("<FoundationFeed"));
    // THE REAL WHEEL — the same component app/today.tsx mounts, pointed at
    // tutorial state. Its accessibility, its haptics and its snapping are the
    // app's own, which is the point: what is taught here is what is met later.
    expect(become).toContain("<IdentityList");
    expect(become).toContain("setDemoIdentity(w as DemoIdentity)");
    expect(become).toContain("options={EXAMPLE_IDENTITIES}");
    for (const word of EXAMPLE_IDENTITIES) expect(IDENTITY_THEMES).toHaveProperty(word);
  });

  it("offers identities the real BECOME step can honour", () => {
    for (const w of EXAMPLE_IDENTITIES) expect(IDENTITY_WORDS).toContain(w);
  });

  it("shows only Scripture the app may legally display, credited correctly", () => {
    // The demo quotes the shipped library by id, so the text is the app's own
    // proofread wording and no verse is retyped into onboarding.
    for (const word of EXAMPLE_IDENTITIES) {
      const passage = passageById(ONBOARDING_DEMO[word].scriptureId)!;
      expect(Object.keys(passage.text)).toContain(DEFAULT_TRANSLATION_ID);
      expect(screen()).not.toContain(passage.text[DEFAULT_TRANSLATION_ID]);
    }
    expect(canEmbedText(DEFAULT_TRANSLATION_ID)).toBe(true);
    expect(DEFAULT_TRANSLATION_ID).not.toBe(PREFERRED_TRANSLATION_ID);  // never NLT-labelled
    expect(translation(DEFAULT_TRANSLATION_ID)!.license).toBe("public-domain");
    // The credit is resolved from the registry, not written into the screen:
    // scriptureForDisplay carries the licence's own attribution, and the feed
    // renders it exactly as the daily flow does.
    expect(screen()).toContain("scripture={demo.scripture}");
    expect(screen()).not.toContain(translation(DEFAULT_TRANSLATION_ID)!.attribution);
    for (const word of EXAMPLE_IDENTITIES) {
      const got = tutorialFoundation(word).scripture!;
      expect({ word, credit: got.attribution })
        .toEqual({ word, credit: translation(got.translationId)!.attribution });
    }
  });

  it("cannot become the user's real Foundation", () => {
    // The demo quotes the library on purpose — same proofread wording — so
    // isolation is enforced by what onboarding CANNOT do, not by which verse it
    // shows: no writer, no day state, no engine (asserted above).
    expect(ALL_PASSAGES.map(p => p.id)).toContain(ONBOARDING_DEMO[DEMO_DEFAULT].scriptureId);
    expect(screen()).not.toContain("useToday");
    expect(screen()).not.toContain("withScripture");
  });
});

// ── The Foundation staircase ─────────────────────────────────────────────────

describe("the staircase says what the screen says", () => {
  const src = () => read("components/FoundationStaircase.tsx");
  const code_ = () =>
    src().replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

  it("is drawn, not shipped as a picture", () => {
    // A flat image could not light one step at a time, which is the whole point.
    expect(code_()).not.toMatch(/require\(.*\.png/);
    expect(code_()).toMatch(/STEP_WIDTHS\.map/);
  });

  it("widens toward the base", () => {
    const s = code_();
    expect(s).toMatch(/const TOP_W = \d+;/);
    expect(s).toMatch(/const BASE_W = \d+;/);
    const top = Number(s.match(/const TOP_W = (\d+)/)![1]);
    const base = Number(s.match(/const BASE_W = (\d+)/)![1]);
    expect(base).toBeGreaterThan(top);
  });

  it("lights bottom to top in four stages", () => {
    const s = code_();
    expect(s).toMatch(/const PER_STAGE = STEPS \/ 4/);
    expect(s).toMatch(/Array\.from\(\{ length: 4 \}/);
    // Index 0 is the widest step, so stage 0 is the bottom of the staircase.
    expect(src()).toMatch(/index 0 is the widest step/);
  });

  it("fades each stage rather than snapping it on", () => {
    const s = code_();
    const ms = Number(s.match(/const STAGE_MS = (\d+)/)![1]);
    expect(ms).toBeGreaterThanOrEqual(300);
    expect(ms).toBeLessThanOrEqual(450);
    expect(s).toMatch(/Easing\.out\(Easing\.cubic\)/);
  });

  it("starts dim rather than invisible", () => {
    const dim = Number(code_().match(/const DIM = ([\d.]+)/)![1]);
    expect(dim).toBeGreaterThan(0);
    expect(dim).toBeLessThan(0.3);
  });

  it("pulses once and settles — never loops", () => {
    const s = code_();
    expect(s).not.toContain("Animated.loop");
    expect(s).not.toMatch(/iterations:/);
    // Guarded so re-entering the page does not replay it.
    expect(s).toMatch(/if \(!active \|\| played\.current\) return;/);
  });

  it("runs on the native driver", () => {
    expect(code_()).toContain("useNativeDriver: true");
    expect(code_()).not.toMatch(/useNativeDriver:\s*false/);
  });

  it("stays legible in both modes and adds no other colour", () => {
    const s = src();
    expect(s).toContain("backgroundColor: c.foreground");
    expect(s).toContain("shadowColor: c.primary");
    expect(s.match(/#[0-9A-Fa-f]{6}/g)).toBeNull();
  });

  it("sits on the Foundation screen with no container around it", () => {
    const on = code("app/onboarding.tsx");
    expect(on).toContain("<FoundationStaircase");
    expect(on).toMatch(/active=\{idx === at\("system"\)\}/);
    // Above the headline, which is now the claim the whole app rests on.
    expect(on.indexOf("<FoundationStaircase"))
      .toBeLessThan(on.indexOf("{INTRO_COPY.title}"));
    // No card: the wrapper only positions it.
    expect(on).toMatch(/staircase: \{ alignSelf: "stretch", marginBottom: \d+ \}/);
  });

  it("is decorative, so screen readers skip it", () => {
    expect(src()).toContain("accessibilityElementsHidden");
    expect(src()).toContain('pointerEvents="none"');
  });

  it("stays compact enough to leave room for SHOW ME", () => {
    const s = code_();
    const steps = Number(s.match(/const STEPS = (\d+)/)![1]);
    const h = Number(s.match(/const STEP_H = (\d+)/)![1]);
    const gap = Number(s.match(/const GAP = (\d+)/)![1]);
    expect(steps * h + (steps - 1) * gap).toBeLessThanOrEqual(140);
  });
});

// ── Ordinary days, assembling ────────────────────────────────────────────────

describe("the pieces become a plus", () => {
  const src = () => read("components/OrdinaryDaysAssembly.tsx");
  const code_ = () =>
    src().replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

  it("is drawn, not an image or an illustration", () => {
    expect(code_()).not.toMatch(/require\(.*\.(png|jpg|svg)/);
    expect(code_()).toContain("CELLS.map");
  });

  it("builds a plus from the middle row and middle column", () => {
    const s = code_();
    expect(s).toMatch(/out\.push\(\{ col: MID_COL, row \}\)/);
    expect(s).toMatch(/if \(col !== MID_COL\) out\.push\(\{ col, row: MID_ROW \}\)/);
    // 5 cols + 7 rows - 1 shared centre = 11 pieces.
    const cols = Number(s.match(/const COLS = (\d+)/)![1]);
    const rows = Number(s.match(/const ROWS = (\d+)/)![1]);
    expect(cols + rows - 1).toBe(11);
  });

  it("makes every piece identical — none is the important one", () => {
    const s = code_();
    expect(s).toMatch(/piece: \{ position: "absolute", width: BW, height: BH \}/);
  });

  it("stands 130 to 170 points tall, as asked", () => {
    const s = code_();
    const rows = Number(s.match(/const ROWS = (\d+)/)![1]);
    const bh = Number(s.match(/const BH = (\d+)/)![1]);
    const gap = Number(s.match(/const GAP = (\d+)/)![1]);
    const h = rows * bh + (rows - 1) * gap;
    expect(h).toBeGreaterThanOrEqual(130);
    expect(h).toBeLessThanOrEqual(170);
  });

  it("runs for roughly two to two and a half seconds", () => {
    const s = code_();
    const piece = Number(s.match(/const PIECE_MS = (\d+)/)![1]);
    const stag = Number(s.match(/const STAGGER_MS = (\d+)/)![1]);
    const delay = Number(s.match(/const START_DELAY_MS = (\d+)/)![1]);
    const total = delay + 10 * stag + piece;
    expect(total).toBeGreaterThanOrEqual(2000);
    expect(total).toBeLessThanOrEqual(2500);
  });

  it("moves calmly — no bounce, no spin", () => {
    const s = code_();
    expect(s).toContain("Easing.out(Easing.cubic)");
    expect(s).not.toMatch(/Easing\.(bounce|elastic|back)/);
    expect(s).not.toMatch(/rotate|spin|scale:/);
  });

  it("starts scattered, grey, with a couple faintly lit", () => {
    const s = code_();
    expect(s).toMatch(/backgroundColor: c\.mutedForeground/);
    expect(s).toMatch(/opacity: 0\.22/);
    expect(s).toMatch(/const PRELIT = new Set\(\[/);
  });

  it("turns blue by fading a second layer, not by animating colour", () => {
    // backgroundColor cannot run on the native driver; opacity can.
    const s = code_();
    expect(s).toMatch(/opacity: p\.interpolate/);
    expect(s).not.toMatch(/backgroundColor: p\.interpolate/);
    expect(s).toContain("useNativeDriver: true");
    expect(s).not.toMatch(/useNativeDriver:\s*false/);
  });

  it("keeps its travel short enough to stay clear of the progress bar", () => {
    // A wide scatter threw pieces above the field for the first second.
    const s = code_();
    expect(s).toMatch(/\(col - MID_COL\) \* 8/);
    expect(s).toMatch(/\(row - MID_ROW\) \* 5/);
  });

  it("settles and stays — it never loops", () => {
    const s = code_();
    expect(s).not.toContain("Animated.loop");
    expect(s).not.toMatch(/iterations:/);
    expect(s).toMatch(/if \(!active \|\| played\.current\) return;/);
  });

  it("is deterministic, so every run is the same", () => {
    expect(code_()).not.toMatch(/Math\.random/);
  });

  it("sits above the headline on the ordinary-days screen", () => {
    const on = code("app/onboarding.tsx");
    expect(on).toContain("<OrdinaryDaysAssembly");
    expect(on).toMatch(/active=\{idx === at\("idea"\)\}/);
    expect(on.indexOf("<OrdinaryDaysAssembly"))
      .toBeLessThan(on.indexOf("Most change doesn't happen all at once."));
  });

  it("leaves the screen's copy exactly as it was", () => {
    const on = read("app/onboarding.tsx");
    for (const line of [
      "Most change doesn't happen all at once.", "It happens in ordinary days.",
      "What you believe.", "What you choose.", "How you respond.",
      "What you repeatedly do.", "Your days are shaping you.", "CONTINUE",
    ]) {
      expect({ line, present: on.includes(line) }).toEqual({ line, present: true });
    }
  });

  it("is decorative, so screen readers skip it", () => {
    expect(src()).toContain("accessibilityElementsHidden");
    expect(src()).toContain('pointerEvents="none"');
  });

  it("uses only the brand grey and blue", () => {
    expect(src().match(/#[0-9A-Fa-f]{6}/g)).toBeNull();
    expect(src()).toContain("backgroundColor: c.primary");
  });
});

// ── The closing screen's logo ────────────────────────────────────────────────

describe("the final screen carries the full logo", () => {
  const on = () => read("app/onboarding.tsx");

  it("reuses the official asset rather than rebuilding it from text", () => {
    const s = code("app/onboarding.tsx");
    expect(s).toContain("becoming-logo-light.png");
    expect(s).toContain("becoming-logo-dark.png");
    expect(s).toContain("<BrandLogo");
  });

  it("keeps the tagline on this screen", () => {
    // Cropped from the wordmark down THROUGH the tagline, unlike screen 1.
    for (const f of ["assets/becoming-logo-light.png", "assets/becoming-logo-dark.png"]) {
      expect({ f, exists: fs.existsSync(path.join(__dirname, "..", f)) })
        .toEqual({ f, exists: true });
    }
    // The wordmark-only crops still exist for the opening screen.
    expect(fs.existsSync(path.join(__dirname, "..", "assets/becoming-wordmark-light.png"))).toBe(true);
  });

  it("sits at 55–65% of the screen width and cannot distort", () => {
    const s = code("app/onboarding.tsx");
    expect(s).toMatch(/width=\{W \* 0\.6\}/);
    expect(s).toContain('resizeMode="contain"');
    // Height derived from the asset's own ratio.
    expect(s).toMatch(/height: width \/ 5\.5/);
  });

  it("appears above the existing copy, which is unchanged", () => {
    const s = code("app/onboarding.tsx");
    const logo = s.lastIndexOf("<BrandLogo");
    expect(logo).toBeGreaterThan(0);
    expect(logo).toBeLessThan(s.indexOf("{KEEP_BECOMING_COPY.title}"));
    // The closing screen now also shows the two corner buttons, because they
    // are the app's only navigation and a user who has not met them can open
    // the flow and not know how to leave it.
    // The icons named here are the ones app/(tabs)/index actually draws.
    expect(KEEP_BECOMING_COPY.buttons.map(b => b.icon)).toEqual(["grid-outline", "flame"]);
    const home = read("app/(tabs)/index.tsx");
    for (const b of KEEP_BECOMING_COPY.buttons) {
      expect({ icon: b.icon, onHome: home.includes(`name="${b.icon}"`) })
        .toEqual({ icon: b.icon, onHome: true });
    }
    expect(on()).toContain("{KEEP_BECOMING_COPY.closing}");
    expect(on()).toContain("KEEP_BECOMING_COPY.cta");
    // The screen is the lines and the button. The subtitle was removed on
    // purpose and nothing replaced it.
    expect(on()).not.toContain("Your first Foundation is waiting.");
  });

  it("fades and lifts once, then rests", () => {
    const s = code("app/onboarding.tsx");
    const block = s.slice(s.indexOf("function BrandLogo"), s.indexOf("function BrandLogo") + 1200);
    expect(block).toMatch(/duration: 6\d\d/);          // 500–700ms
    expect(block).toMatch(/outputRange: \[0\.96, 1\]/);
    expect(block).toMatch(/if \(!active \|\| played\.current\) return;/);
    expect(block).not.toContain("Animated.loop");
    expect(block).toContain("useNativeDriver: true");
  });

  it("has no card, border or glow behind it", () => {
    const s = code("app/onboarding.tsx");
    expect(s).toMatch(/finalLogo: \{ marginBottom: \d+ \}/);
    const block = s.slice(s.indexOf("function BrandLogo"), s.indexOf("function BrandLogo") + 1200);
    expect(block).not.toMatch(/shadow|borderWidth|backgroundColor/);
  });

  it("stays legible in both modes", () => {
    expect(code("app/onboarding.tsx")).toMatch(/dark=\{darkMode\}/);
  });
});
