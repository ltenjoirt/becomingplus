import fs from "fs";
import path from "path";

import {
  ONBOARDING_STEPS, TOTAL_ONBOARDING_STEPS, onboardingStepsFor, REPLAY_SKIPPED,
  EXAMPLE_IDENTITIES, ONBOARDING_DEMO, DEMO_DEFAULT,
  INTRO_COPY, CHOOSE_COPY, REMINDERS_COPY, KEEP_BECOMING_COPY,
  STAGE_GUIDES, SLIDE_STAGES, TUTORIAL_STAGE_ORDER, SWIPE_CUE, ACCOUNT_COPY,
} from "../constants/onboardingFlow";
import { tutorialFoundation, TUTORIAL_IDENTITY, isTutorialIdentity, TUTORIAL_STEPS }
  from "../lib/tutorialState";
import { bundleFor } from "../constants/identityBundles";
import { passageById } from "../constants/proverbs";
import { startupDestination, type StartupInputs } from "../lib/startupRouting";
import { IDENTITY_WORDS } from "../constants/todayContent";

// ─────────────────────────────────────────────────────────────────────────────
// The redesigned onboarding: a guided preview of the REAL Today's Foundation.
//
// The previous tour drew its own imitation of the daily flow, and drifted: it
// was still teaching a THOUGHT panel and three separate RECEIVE / CARRY / LIVE
// screens months after the app had one feed and a devotional. So the thing
// these tests protect is not the tour's appearance — it is the guarantee that
// there is only ONE implementation of the daily experience, and onboarding
// mounts it.
//
// Which creates the one real hazard, and the second thing these tests protect:
// a tutorial that renders the real components must not be able to write a real
// day. That is enforced structurally — lib/tutorialState imports no writer —
// and asserted here as the absence of any import that could reach one.
// ─────────────────────────────────────────────────────────────────────────────

const read = (rel: string) =>
  fs.readFileSync(path.join(__dirname, "..", rel), "utf8");
/** Source with comments stripped — so prose about a thing is never the thing. */
const code = (rel: string) =>
  read(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const onboarding = () => code("app/onboarding.tsx");

// ── 1. It teaches the real thing, not a drawing of it ───────────────────────

describe("onboarding mounts the real Today's Foundation", () => {
  it("uses the app's own components rather than a second copy", () => {
    const s = onboarding();
    expect(s).toContain('from "../components/IdentityList"');
    expect(s).toContain('from "../components/FoundationFeed"');
    expect(s).toContain("<IdentityList");
    expect(s).toContain("<FoundationFeed");
  });

  it("draws no light cards of its own any more", () => {
    // The old tour's Scripture / truth / action cards and identity chips. Their
    // styles are gone, which is what makes a silent revival impossible.
    const s = onboarding();
    for (const gone of ["S.card", "S.cardVerse", "S.cardTruth", "S.cardAction",
                        "S.chip", "S.chips", "S.demoIdentity"]) {
      expect({ gone, present: s.includes(gone) }).toEqual({ gone, present: false });
    }
  });

  it("teaches the panels the app actually has", () => {
    // THOUGHT was removed from the daily flow; the devotional does that work.
    // A guide for a panel the app does not have would teach a screen the user
    // will never meet.
    expect(Object.keys(SLIDE_STAGES))
      .toEqual(["scripture", "devotional", "speak_life", "tip", "practice"]);
    // CARRY has no popup of its own: the panel is labelled, so the guide it
    // maps to has already been seen by the time the slide is reached.
    expect(SLIDE_STAGES.tip).toBe("receive");
    const feed = code("components/FoundationFeed.tsx");
    for (const key of Object.keys(SLIDE_STAGES)) {
      expect({ key, inFeed: feed.includes(`key: "${key}"`) })
        .toEqual({ key, inFeed: true });
    }
    // Every stage the tutorial names has a guide, and no guide is orphaned.
    expect(Object.keys(STAGE_GUIDES).sort()).toEqual([...TUTORIAL_STAGE_ORDER].sort());
    // Only the stages that still explain something have a guide.
    expect(TUTORIAL_STAGE_ORDER).toEqual(["receive", "live"]);
  });

  it("keeps the real swipe-up feed, with its own affordance", () => {
    const feed = code("components/FoundationFeed.tsx");
    expect(feed).toContain("pagingEnabled");
    expect(feed).toContain("Swipe up");
  });
});

// ── 2. The explanations are onboarding-only ─────────────────────────────────

describe("the guided explanations", () => {
  it("are an overlay, not a line of footer text", () => {
    // They began as muted text in the feed's bottom bar. That bar is a ROW, so
    // the note and the swipe cue were laid out side by side — which pushed the
    // cue into the corner and clipped it — and a footnote under the content is
    // the easiest thing on a screen to miss.
    const feed = code("components/FoundationFeed.tsx");
    expect(feed).not.toContain("notes");
    expect(feed).not.toContain("S.note");
    expect(code("app/onboarding.tsx")).toContain("<TutorialGuide");
  });

  it("dim the stage and block everything behind them", () => {
    const guide = code("components/TutorialGuide.tsx");
    expect(guide).toContain("accessibilityViewIsModal");
    expect(guide).toMatch(/backgroundColor: "rgba\(0,0,0,0\.\d+\)"/);
    // The scrim is not a dismiss target: a stray tap must not skip an
    // explanation the user has not read.
    // Self-closing, and not wrapped in anything pressable.
    expect(guide).toContain("<View style={S.scrim} />");
    expect(guide).not.toContain("<Pressable style={S.scrim}");
  });

  it("stop the pager and the feed from moving while one is open", () => {
    const s = code("app/onboarding.tsx");
    expect(s).toContain(".enabled(!guide)");
    expect(s).toContain("scrollEnabled={!guide}");
  });

  it("gives a guide exactly one button, which is the only way on", () => {
    // A guide carries an explanation, so it must be acknowledged rather than
    // tapped past. Its single Pressable is the button.
    const guide = code("components/TutorialGuide.tsx");
    expect(guide.match(/<Pressable/g)).toHaveLength(1);
    expect(guide).toContain("accessibilityLabel={guide.cta}");
  });


  it("keep the button reachable when the words are long", () => {
    // The description scrolls INSIDE the card; the button is a sibling of that
    // scroll view, so it cannot be pushed off a small screen.
    const guide = code("components/TutorialGuide.tsx");
    expect(guide.indexOf("</ScrollView>")).toBeLessThan(guide.indexOf("<Pressable"));
    expect(guide).toContain('maxHeight: "56%"');
    expect(guide).toContain("paddingBottom: bottomInset");
  });

  it("say what the brief asked them to say", () => {
    expect(STAGE_GUIDES.receive.description)
      .toBe("Start with today's Scripture. Then swipe up to read the devotional.");
    expect(STAGE_GUIDES.live.description)
      .toBe("Turn today's identity into one small action you can practice.");
    for (const g of Object.values(STAGE_GUIDES)) {
      expect(["SHOW ME", "GOT IT"]).toContain(g.cta);
    }
  });

  it("are shown once each, and cannot stack", () => {
    const s = code("app/onboarding.tsx");
    // One overlay at a time, and a stage is only opened while it is unseen.
    expect(s).toContain("const [guide, setGuide] = useState<TutorialStageId | null>(null)");
    expect(s).toContain("if (!stage || seen.includes(stage)) return;");
    // Session state on the screen — so a replay shows them all again with no
    // flag to reset, and backgrounding the app does not lose the progress.
    expect(s).toContain("const [seen, setSeen] = useState<TutorialStageId[]>([])");
    expect(s).not.toMatch(/AsyncStorage|updateUser\(/);
  });

  it("leave the development-tools button out of production entirely", () => {
    // Not a positioning fix: the whole overlay is compiled out of release
    // builds, so it cannot sit over onboarding content in production.
    const dev = code("providers/DevToolsProvider.tsx");
    expect(dev).toContain("if (!__DEV__) return <>{children}</>;");
  });

  it("never reach the daily flow", () => {
    const today = code("app/today.tsx");
    expect(today).not.toContain("TutorialGuide");
    expect(today).not.toContain("guidedCue");
    expect(today).not.toContain("STAGE_GUIDES");
    // The daily flow DOES listen to the slide now — not to open an
    // explanation, but to remember how far through the Foundation the user
    // read, so closing the app mid-way reopens where they left it.
    const feedUse = today.slice(today.indexOf("<FoundationFeed"));
    const props = feedUse.slice(0, feedUse.indexOf("/>"));
    expect(props).toContain("onSlideChange={onFeedSlide}");
    expect(today).toMatch(/const onFeedSlide = \(key: string\) => \{[\s\S]{0,200}withFoundationSlide/);
  });
});

// ── 2b. The swipe cue ───────────────────────────────────────────────────────

describe("the swipe cue", () => {
  const feed = () => code("components/FoundationFeed.tsx");

  it("sits on its own centred row, not beside the indicators", () => {
    // The bar was a row, which is what put the cue in the corner. The dots are
    // at the TOP of the feed and stay there; nothing else shares this space.
    const bar = feed().slice(feed().indexOf("bar: {"), feed().indexOf("cue: {"));
    expect(bar).toContain('flexDirection: "column"');
    expect(bar).toContain('alignItems: "center"');
    expect(feed()).not.toContain("barMiddle");
    expect(feed()).toContain('cueText: {');
  });

  it("stays inside the bottom safe area", () => {
    expect(feed()).toContain("paddingBottom: bottomInset + 14");
  });

  it("says what to do, and animates the direction it means", () => {
    expect(SWIPE_CUE).toBe("Swipe up to continue");
    const cue = feed().slice(feed().indexOf("function SwipeCue"));
    expect(cue).toContain("Animated.loop");
    expect(cue).toContain('name="chevron-up"');
    // Upward: the chevron ends higher than it starts.
    expect(cue).toContain("outputRange: [6, -10]");
    expect(cue).toContain("useNativeDriver: true");
  });

  it("gets out of the way once the user starts, and comes back if they stall", () => {
    expect(feed()).toContain("onScrollBeginDrag={hideCue}");
    expect(feed()).toContain("onScrollEndDrag={restoreCue}");
    expect(feed()).toMatch(/setTimeout\(\(\) => setCueHidden\(false\), \d+\)/);
  });

  it("cannot swallow a touch meant for the content", () => {
    const bar = feed().slice(feed().indexOf("<View style={[S.bar"));
    expect(bar.slice(0, 200)).toContain('pointerEvents="none"');
  });

  it("is only loud during the tutorial", () => {
    // The daily flow keeps the quiet "Swipe up" — by then the gesture is known.
    expect(feed()).toContain("guided ? SWIPE_CUE : \"Swipe up\"");
    expect(code("app/onboarding.tsx")).toContain("guidedCue");
  });
});

// ── 3. Patient is sample data, and cannot become a real day ─────────────────

describe("the tutorial cannot start a real day", () => {
  const tutorial = () => code("lib/tutorialState.ts");

  it("imports nothing that could write one", () => {
    // The isolation IS this list. Everything that could persist a day is a
    // context, a store or a writer, and none of them are imported — so there is
    // no code path from the tutorial to a saved record to get wrong.
    for (const forbidden of [
      "TodayContext", "useToday", "UserContext", "useUser", "AsyncStorage",
      "firebase", "setDoc", "todayFlow", "identityStreak", "StreakContext",
      "Notifications", "notificationService", "identityReminderService",
    ]) {
      expect({ forbidden, imported: tutorial().includes(forbidden) })
        .toEqual({ forbidden, imported: false });
    }
  });

  it("reads only the shipped content library", () => {
    const imports = [...tutorial().matchAll(/from "([^"]+)"/g)].map(m => m[1]).sort();
    expect(imports).toEqual([
      // The SPEAK LIFE affirmations, so the tutorial teaches that step from the
      // same table the daily Foundation draws it from rather than from words
      // written twice.
      "../constants/carryContent",
      "../constants/onboardingFlow",
      "../constants/proverbs",
      // The app's own content resolver, so the tutorial cannot show a panel the
      // daily flow would fill differently — and cannot show a blank one.
      "./dailyContent",
      // Resolves a typed word to the identity the tables are keyed by.
      "./identityScripture",
      "./proverbOfTheDay",
    ]);
    // It reaches no writer THROUGH any of them either.
    for (const rel of ["lib/dailyContent.ts", "constants/carryContent.ts", "lib/identityScripture.ts"]) {
      const mod = code(rel);
      for (const forbidden of ["TodayContext", "AsyncStorage", "firebase", "setDoc"]) {
        expect({ rel, forbidden, imported: mod.includes(forbidden) })
          .toEqual({ rel, forbidden, imported: false });
      }
    }
  });

  it("holds the sample in local state that resets on every open", () => {
    const s = onboarding();
    expect(s).toContain("const [demoIdentity, setDemoIdentity] = useState<DemoIdentity>(TUTORIAL_IDENTITY)");
    expect(TUTORIAL_IDENTITY).toBe("Patient");
  });

  it("never sends the sample to the profile writer", () => {
    const s = onboarding();
    const finish = s.slice(s.indexOf("const finish = async"), s.indexOf("const last ="));
    expect(finish).not.toContain("demoIdentity");
    expect(finish).not.toContain("demo.");
    expect(finish).toContain("finishOnboarding(");
  });

  it("drops the sample before it hands off, and again on a replay", () => {
    const s = onboarding();
    expect(s.match(/setDemoIdentity\(TUTORIAL_IDENTITY\)/g)?.length).toBe(2);
  });
});

// ── 4. No notification is requested or scheduled ────────────────────────────

describe("the reminders step only describes reminders", () => {
  it("imports no notification code at all", () => {
    const s = onboarding();
    for (const forbidden of [
      "expo-notifications", "identityReminderService", "notificationService",
      "requestPermissions", "scheduleNotificationAsync", "planReminders",
      "reminderChoice",
    ]) {
      expect({ forbidden, present: s.includes(forbidden) })
        .toEqual({ forbidden, present: false });
    }
  });

  it("says so, and shows a real reminder as its example", () => {
    expect(REMINDERS_COPY.preview.body)
      .toBe("You're becoming patient. Slow down and listen before responding.");
    expect(REMINDERS_COPY.note).toMatch(/stay off until you turn them on/i);
  });
});

// ── 5. The sample is coherent, and it is the library's ──────────────────────

describe("the sample Foundation", () => {
  it("gives every demo identity a real bundle for the verse it shows", () => {
    // The devotional has to be ABOUT the passage printed beneath it. Fetching
    // both from one (identity, verse) bundle is what makes that structural
    // rather than a thing to proofread.
    for (const word of EXAMPLE_IDENTITIES) {
      const f = tutorialFoundation(word);
      expect({ word, source: f.source }).toEqual({ word, source: "bundle" });
      expect({ word, devotional: f.bundle?.devotional })
        .toEqual({ word, devotional: bundleFor(word, ONBOARDING_DEMO[word].scriptureId)!.devotional });
    }
  });

  it("shows the verse the bundle was written for", () => {
    for (const word of EXAMPLE_IDENTITIES) {
      const f = tutorialFoundation(word);
      const p = passageById(ONBOARDING_DEMO[word].scriptureId)!;
      expect({ word, ref: f.scripture?.reference }).toEqual({ word, ref: p.reference });
      expect(f.scripture?.attribution).toBeTruthy();
    }
  });

  it("carries the sample thought and action the brief specified", () => {
    const patient = tutorialFoundation("Patient");
    expect(patient.bundle?.tip).toBe("I don't have to react immediately.");
    expect(patient.bundle?.action)
      .toBe("Pause before responding in one difficult moment today.");
  });

  it("changes the whole Foundation when the word changes", () => {
    const a = tutorialFoundation("Patient");
    const b = tutorialFoundation("Honest");
    expect(a.scripture?.reference).not.toBe(b.scripture?.reference);
    expect(a.bundle?.devotional).not.toBe(b.bundle?.devotional);
    expect(a.bundle?.tip).not.toBe(b.bundle?.tip);
    expect(a.bundle?.action).not.toBe(b.bundle?.action);
  });

  it("offers only words the real BECOME step can honour", () => {
    for (const w of EXAMPLE_IDENTITIES) expect(IDENTITY_WORDS).toContain(w);
    expect(EXAMPLE_IDENTITIES).toContain(TUTORIAL_IDENTITY);
    expect(DEMO_DEFAULT).toBe(TUTORIAL_IDENTITY);
    expect(isTutorialIdentity("Patient")).toBe(true);
    expect(isTutorialIdentity("Reliable")).toBe(false);
    expect(isTutorialIdentity(null)).toBe(false);
  });

  it("falls back to a real devotional rather than a blank panel", () => {
    // Not reachable from EXAMPLE_IDENTITIES today — every one is bundled. It is
    // the floor under a seventh word being added later.
    const f = tutorialFoundation("Generous");
    expect(f.bundle?.devotional).toBeTruthy();
    expect(f.source).toBe("sample");
  });

  it("names its steps in the order the feed shows them", () => {
    expect(TUTORIAL_STEPS).toEqual(["become", "receive", "carry", "live", "reflect"]);
  });
});

// ── 6. Replay ───────────────────────────────────────────────────────────────

describe("replaying the tutorial from Settings", () => {
  it("is offered, and pushes the same screen rather than a copy", () => {
    const settings = code("app/settings.tsx");
    expect(settings).toContain("Replay how Becoming+ works");
    expect(settings).toContain('go("/onboarding?replay=1")');
  });

  it("drops only the setup steps, and keeps everything that teaches", () => {
    const replay = onboardingStepsFor(true);
    // "account" joins them: a replay must not ask for an account again.
    expect(REPLAY_SKIPPED).toEqual(["name", "reflectionTime", "account"]);
    expect(replay).toHaveLength(TOTAL_ONBOARDING_STEPS - 3);
    for (const taught of ["become", "foundation", "reminders", "reflect", "ready"]) {
      expect({ taught, kept: replay.includes(taught as never) })
        .toEqual({ taught, kept: true });
    }
    for (const skipped of REPLAY_SKIPPED) expect(replay).not.toContain(skipped);
    // A first run still shows everything.
    expect(onboardingStepsFor(false)).toEqual(ONBOARDING_STEPS);
  });

  it("changes nothing when it closes", () => {
    const s = onboarding();
    const close = s.slice(s.indexOf("const close = ()"), s.indexOf("const finish = async"));
    // No writer, no completion flag, no reset — it navigates and nothing else.
    for (const forbidden of ["finishOnboarding", "onboardingCompleted", "updateUser",
                             "false", "reset"]) {
      expect({ forbidden, present: close.includes(forbidden) })
        .toEqual({ forbidden, present: false });
    }
    expect(close).toContain("router.back()");
  });

  it("can be left from any step, not only the last one", () => {
    const s = onboarding();
    const bar = s.slice(s.indexOf("<View style={S.topBar}>"), s.indexOf("</KeyboardAvoidingView>"));
    expect(bar).toContain("isReplay &&");
    expect(bar).toContain('accessibilityLabel="Close"');
  });

  it("cannot be started twice by a fast double tap", () => {
    // State is not readable until React re-renders, so two synchronous taps
    // would both have seen `finishing === false`. Both paths guard on a ref.
    const s = onboarding();
    expect(s).toContain("const inFlight = useRef(false)");
    expect(s.match(/if \(inFlight\.current\) return;/g)).toHaveLength(2);
    // Released again when the write FAILED, so the user can retry.
    expect(s).toContain("inFlight.current = false;");
  });
});

// ── 7. Existing users ───────────────────────────────────────────────────────

describe("existing users are not sent back through it", () => {
  const go = (over: Partial<StartupInputs>) => startupDestination({
    isLoaded: true, onboardingComplete: true,
    profileOnboardingCompleted: true, hasFirstName: true, ...over,
  });

  it("treats either profile completion key as proof", () => {
    expect(go({}).destination).toBe("today");
    expect(go({ profileOnboardingCompleted: false, onboardingCompletedAt: "2026-08-28T09:00:00Z" })
      .destination).toBe("today");
  });

  it("does not require the local flag, which can legitimately be missing", () => {
    // Storage cleared, app reinstalled, or a second device: the profile is the
    // durable record and the local flag is a cache of it.
    expect(go({ onboardingComplete: false }).destination).toBe("today");
  });

  it("still shows it exactly once to everyone who has not seen it", () => {
    expect(go({ onboardingComplete: false, profileOnboardingCompleted: false })
      .destination).toBe("onboarding");
    // The old Us+ wizard: local flag set, Becoming+ profile flag never written.
    expect(go({ profileOnboardingCompleted: false }).destination).toBe("onboarding");
  });

  it("never decides on daily state, a streak or a reminder", () => {
    const rule = code("lib/startupRouting.ts");
    const inputs = rule.slice(rule.indexOf("export type StartupInputs"),
                              rule.indexOf("export type StartupDecision"));
    for (const forbidden of ["identity", "streak", "reminder", "foundation", "date"]) {
      expect({ forbidden, present: inputs.toLowerCase().includes(forbidden) })
        .toEqual({ forbidden, present: false });
    }
  });
});

// ── 8. The copy the brief specified ─────────────────────────────────────────

describe("the guided preview's words", () => {
  it("are the ones asked for", () => {
    expect(INTRO_COPY.title).toBe("It's not about who you are.");
    expect(INTRO_COPY.highlight).toBe("It's about who you're becoming.");
    expect(INTRO_COPY.description).toContain("Choose one identity each day.");
    expect(CHOOSE_COPY.title).toBe("Who do you need to be today?");
    expect(REMINDERS_COPY.title).toBe("Carry it beyond the app.");
    expect(KEEP_BECOMING_COPY.closing)
      .toBe("Return each day, choose intentionally, and keep becoming.");
    expect(KEEP_BECOMING_COPY.cta).toBe("START BECOMING");
  });

  it("carry no emojis anywhere", () => {
    const all = JSON.stringify([INTRO_COPY, CHOOSE_COPY, STAGE_GUIDES,
                                REMINDERS_COPY, KEEP_BECOMING_COPY, SWIPE_CUE]);
    expect(all).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
  });

  it("show the corner buttons the app really draws", () => {
    const home = read("app/(tabs)/index.tsx");
    for (const b of KEEP_BECOMING_COPY.buttons) {
      expect({ icon: b.icon, drawn: home.includes(`name="${b.icon}"`) })
        .toEqual({ icon: b.icon, drawn: true });
    }
    // Described, not re-implemented: no second navigation bar.
    expect(onboarding()).not.toMatch(/router\.push\("\/streak"|router\.push\("\/today"/);
  });
});

// ── 9. Handing off into the real app ────────────────────────────────────────

describe("finishing", () => {
  it("goes straight to the first real identity selector", () => {
    const s = onboarding();
    expect(s).toMatch(/finish = async \(destination = "\/today\?step=become"\)/);
    // Not Home, and not the feed — either would be the flash the brief forbids.
    expect(s).not.toMatch(/router\.replace\("\/\(tabs\)/);
  });

  it("writes completion once, through the existing writer", () => {
    const s = onboarding();
    expect(s.match(/finishOnboarding\(/g)).toHaveLength(1);
    expect(s).toContain("onboardingCompleted: true");
    expect(s).toContain("onboardingCompletedAt:");
    expect(s).not.toMatch(/setDoc|AsyncStorage/);
  });

  it("keeps the name the user typed", () => {
    const s = onboarding();
    const finish = s.slice(s.indexOf("const finish = async"), s.indexOf("const last ="));
    expect(finish).toContain("cleanFirstName(firstName)");
    expect(finish).toContain("firstName: first");
  });
});

// ── The account offer ───────────────────────────────────────────────────────
//
// An account is optional in Becoming+, and this step is the one place that
// could quietly stop being true. The rule it has to keep: all three routes
// complete onboarding identically, and the choice decides only where the user
// lands afterwards.

describe("Save your journey", () => {
  const screen = () => code("app/onboarding.tsx");

  it("is the last step, immediately before the first real identity", () => {
    expect(ONBOARDING_STEPS[ONBOARDING_STEPS.length - 1]).toBe("account");
    expect(ONBOARDING_STEPS[ONBOARDING_STEPS.length - 2]).toBe("ready");
  });

  it("says what the brief asked it to say", () => {
    expect(ACCOUNT_COPY.title).toBe("Save your journey");
    expect(ACCOUNT_COPY.description).toBe(
      "Create an account to protect your progress and continue your journey on " +
      "another device. You can also continue without one.");
    expect(ACCOUNT_COPY.guest).toBe("Continue without an account");
  });

  it("completes onboarding on every route, and only ever once", () => {
    // The failure this prevents: an account route that navigates away without
    // writing completion, so the user returns to the start of onboarding.
    const s = screen();
    expect(s).toContain('finish("/create-account?next=today")');
    expect(s).toContain('finish("/sign-in?next=app")');
    expect(s).toContain("onPress={() => finish()}");
    // One writer, one guard.
    expect(s.match(/finishOnboarding\(/g)).toHaveLength(1);
    expect(s).toContain("if (inFlight.current) return;");
  });

  it("finishes BEFORE it navigates, because it must", () => {
    // While onboarding is on screen AppShell renders it directly with no
    // <Stack>, so /create-account is unreachable until completion swaps the
    // navigator in. Writing first is also what stops a cancelled sign-up from
    // landing back at the start of onboarding.
    const body = screen().slice(screen().indexOf("const finish = async"));
    expect(body.indexOf("finishOnboarding(")).toBeLessThan(body.indexOf("router.replace(destination"));
  });

  it("does not ask a guest for an account a second time", () => {
    // Not during onboarding, and not on a replay.
    expect(REPLAY_SKIPPED).toContain("account");
    expect(onboardingStepsFor(true)).not.toContain("account");
  });

  it("keeps the guest option visible rather than hidden in small print", () => {
    const s = screen();
    // Accent colour and a real size — not mutedForeground at 12pt.
    expect(s).toMatch(/accountGuestText: \{[^}]*fontSize: 16/);
    expect(s).toMatch(/accountGuestText: \{[^}]*color: c\.primaryText/);
    expect(s).toMatch(/accountGuest: \{[^}]*height: 52/);
  });

  it("leaves a guest a way in later, from Settings", () => {
    const settings = code("app/settings.tsx");
    expect(settings).toContain('go("/create-account")');
    expect(settings).toContain('go("/sign-in")');
  });

  it("carries a guest's progress into an account they create later", () => {
    // Progress is keyed by accountId — a locally generated installation id —
    // and creating a Firebase Auth user does not change it. So the transfer is
    // structural: there is nothing to migrate because nothing was rekeyed.
    const ctx = code("context/UserContext.tsx");
    expect(ctx).toContain("onIdTokenChanged");
    // The auth listener must never reassign accountId from the Firebase uid.
    expect(ctx).not.toMatch(/accountId\s*[:=]\s*u\.uid/);
    expect(ctx).not.toMatch(/accountId\s*[:=]\s*user\.uid/);
  });

  it("sends the account screens somewhere sensible when they finish", () => {
    // Without `next` they behave exactly as Settings expects — router.back().
    for (const rel of ["app/create-account.tsx", "app/sign-in.tsx"]) {
      const s = code(rel);
      expect({ rel, honoursNext: s.includes('if (next === "today")') })
        .toEqual({ rel, honoursNext: true });
      expect({ rel, keepsDefault: s.includes("if (router.canGoBack()) { router.back(); return; }") })
        .toEqual({ rel, keepsDefault: true });
    }
  });
});

// ── The pages that explain themselves ───────────────────────────────────────
//
// Identity selection, CARRY, Reflect and Keep Becoming lost their popups. Each
// was describing a page that already said what it was — a labelled panel, a
// titled screen — so the overlay repeated the page rather than adding to it,
// and cost a dim and a tap on the way in.

describe("pages with no popup in front of them", () => {
  const screen = () => code("app/onboarding.tsx");

  it("keeps a guide only where one still explains something", () => {
    expect(TUTORIAL_STAGE_ORDER).toEqual(["receive", "live"]);
    for (const gone of ["choose", "carry", "reminders", "reflect", "keepBecoming"]) {
      expect({ gone, present: gone in STAGE_GUIDES }).toEqual({ gone, present: false });
    }
  });

  it("opens identity selection, Reflect and Keep Becoming with nothing to dismiss", () => {
    // stageAt is what decides whether an overlay appears. These positions must
    // not be listed in it at all.
    const fn = screen().slice(screen().indexOf("const stageAt ="), screen().indexOf("useEffect(() => {", screen().indexOf("const stageAt =")));
    expect(fn).not.toContain('at("become")');
    expect(fn).not.toContain('at("reflect")');
    expect(fn).not.toContain('at("ready")');
    expect(fn).not.toContain('at("reminders")');
    // The only one that remains: the Foundation feed's own slides.
    expect(fn).toContain('at("foundation")');
  });

  it("gives CARRY no popup of its own", () => {
    // Its slide maps to a stage already seen by the time it is reached, so
    // swiping onto CARRY dims nothing and asks for nothing.
    expect(SLIDE_STAGES.tip).toBe("receive");
    expect(SLIDE_STAGES.tip).not.toBe("carry" as never);
  });

  it("has no centered-modal variant left to bring back", () => {
    const guide = code("components/TutorialGuide.tsx");
    for (const gone of ["variant", "centeredCard", "centeredTitle", "rootCentered"]) {
      expect({ gone, present: guide.includes(gone) }).toEqual({ gone, present: false });
    }
  });

  it("stores no tutorial state that could survive a reinstall", () => {
    // `seen` is ordinary component state: gone on unmount, never written to
    // disk or to the profile, so a removed popup cannot reappear after a
    // reinstall, a sign-in, or clearing local progress.
    const s = screen();
    expect(s).toContain("const [seen, setSeen] = useState<TutorialStageId[]>([])");
    expect(s).not.toMatch(/AsyncStorage|SecureStore|updateUser\(/);
    const keys = read("lib/becomingLocalKeys.ts");
    for (const t of ["tutorial", "guide", "seenStage", "popup"]) {
      expect({ t, stored: keys.toLowerCase().includes(t) }).toEqual({ t, stored: false });
    }
  });

  it("labels the flow RECEIVE, CARRY, ACTION consistently", () => {
    const feed = code("components/FoundationFeed.tsx");
    expect(feed).toContain('label: "SCRIPTURE"');
    expect(feed).toContain('label: "DEVOTIONAL"');
    expect(feed).toContain('label: "CARRY"');
    expect(feed).toContain('label: "ACTION"');
    // The old panel name is gone from the Foundation feed. (The Carry FEED is a
    // different surface and keeps its own TIP card kind.)
    expect(feed).not.toContain('label: "TIP"');
  });
});

// ── Navigation ──────────────────────────────────────────────────────────────

describe("every route target actually exists", () => {
  it("never navigates to a (tabs) group path", () => {
    // A group segment is not part of a URL: `/(tabs)/` matched no route, so
    // every replace to it failed with "The action 'REPLACE' ... was not handled
    // by any navigator" — visible in development on the identity screen.
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(path.join(__dirname, "..", dir), { withFileTypes: true })) {
        const rel = `${dir}/${e.name}`;
        if (e.isDirectory()) { walk(rel); continue; }
        if (!/\.tsx?$/.test(e.name)) continue;
        for (const m of read(rel).match(/["'`]\/\(tabs\)[^"'`]*["'`]/g) ?? []) {
          offenders.push(`${rel}: ${m}`);
        }
      }
    };
    ["app", "components", "lib"].forEach(walk);
    expect(offenders).toEqual([]);
  });

  it("sends the back-stop to the index route", () => {
    expect(code("app/today.tsx")).toContain('router.replace("/" as never)');
  });
});
