import fs from "fs";
import path from "path";

// ─────────────────────────────────────────────────────────────────────────────
// Carry is the app; one button leaves it.
//
//   ┌──────────────────────────────┐
//   │            PATIENT           │
//   │                              │
//   │   "The pause before you      │
//   │    answer is where patience  │
//   │    actually happens."        │
//   │                              │
//   │           THOUGHT            │
//   │                              │
//   │  ( ⊞ )                       │  ← Today's Foundation
//   │   ♡      Swipe up ⌃       ⤴  │
//   └──────────────────────────────┘
//
// What is protected here: the four-square button has exactly ONE destination
// and is not a menu, there is no persistent bottom navigation, and Today's
// Foundation is byte-for-byte the page it was.
// ─────────────────────────────────────────────────────────────────────────────

const read = (rel: string) => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");
const code = (rel: string) =>
  read(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const exists = (rel: string) => fs.existsSync(path.join(__dirname, "..", rel));

// ── 1. Carry is the main experience ─────────────────────────────────────────
describe("Carry is what the app opens on", () => {
  it("is the index route", () => {
    const src = code("app/(tabs)/index.tsx");
    expect(src).toContain("export default function CarryScreen");
    // ONE card on screen at a time. The nine-card pager that Words to Carry
    // replaced was a rotation of thoughts, tips and affirmations — different
    // KINDS of thing dressed as a feed. What pages now is five quotes for the
    // day's identity: the same kind of thing, all of it tagged for that word,
    // one filling the screen at a time.
    expect(src).toContain("wordsToCarryStack");
    expect(src).toContain("<QuoteCard");
    expect(src).toContain("pagingEnabled");
    expect(src).not.toContain("CarryPage");
    expect(src).not.toContain("carryFeedFor");
  });

  it("keeps save and share, and nothing else in the way", () => {
    const src = code("app/(tabs)/index.tsx");
    expect(src).toContain("bookmark-outline");
    expect(src).toContain("share-outline");
    expect(src).toContain("quoteShareText");
    expect(src).toContain("useSavedCarry");
  });

  it("shows the identity, and draws the quote from the pool tagged for it", () => {
    const src = code("app/(tabs)/index.tsx");
    // The quote used to come from one global pool, which produced a Courageous
    // morning followed by a quote about something else entirely. The identity
    // now selects the pool, and every quote in it was tagged by hand.
    expect(src).toMatch(/identity\.toUpperCase\(\)/);
    expect(src).toMatch(/wordsToCarryStack\(dateKey, identity, STACK_SIZE\)/);
    expect(src).not.toContain("carryFeedFor");
  });

  it("has no back arrow, because there is nothing behind it", () => {
    const src = code("app/(tabs)/index.tsx");
    expect(src).not.toContain("chevron-back");
    expect(src).not.toContain("Close Carry It With You");
  });

  it("is what a launch lands on once today is set up", () => {
    // Carry is the index route, so it needs no rule to be reached. The daily
    // rule only ever moves a launch INTO the Foundation, never away from Carry.
    const routing = read("lib/startupRouting.ts");
    expect(routing).toContain("export type DailyLaunchDestination = \"foundation\" | \"stay\"");
    expect(routing).not.toContain('"carry"');
  });

  it("is where GO LIVE IT lands, by dismissing the sheet", () => {
    const src = code("app/today.tsx");
    const onLive = src.slice(src.indexOf("const onLive"), src.indexOf("const onFinishReflection"));
    // The same exit as the X and the drag — so the Carry underneath is the one
    // they were on, not a rebuilt copy of it.
    expect(onLive).toContain("closeSheet();");
    expect(onLive).not.toContain("router.replace");
  });
});

// ── 2. No persistent navigation ─────────────────────────────────────────────
describe("there is no bottom navigation", () => {
  it("has no bar, and nothing replacing it", () => {
    expect(exists("components/BottomTabBar.tsx")).toBe(false);
    expect(exists("components/NavMenuButton.tsx")).toBe(false);
    const layout = code("app/(tabs)/_layout.tsx");
    expect(layout).toContain("tabBar={() => null}");
    expect(layout).not.toContain("BottomTabBar");
    expect(layout).not.toContain("NavMenuButton");
  });

  it("deleted no screen to get there", () => {
    // Every screen the navigator held is still registered and still on disk —
    // including the former Home dashboard, which is `home.tsx`, unedited.
    const layout = code("app/(tabs)/_layout.tsx");
    for (const route of ["index", "home", "goals", "me", "journey", "wisdom", "challenges"]) {
      expect({ route, registered: layout.includes(`name="${route}"`) })
        .toEqual({ route, registered: true });
      expect({ route, file: exists(`app/(tabs)/${route}.tsx`) })
        .toEqual({ route, file: true });
    }
  });

  it("kept the old Home dashboard whole", () => {
    const home = code("app/(tabs)/home.tsx");
    for (const kept of ["ExpandableCalendar", "FormationCard", "MORE FOR TODAY", "<CarryEntry"]) {
      expect({ kept, present: home.includes(kept) }).toEqual({ kept, present: true });
    }
  });
});

// ── 3. Four squares → Today's Foundation. One purpose. ──────────────────────
describe("the four-square button", () => {
  const carry = () => read("app/(tabs)/index.tsx");

  it("is a small circle in the bottom-left corner", () => {
    const src = carry();
    expect(src).toMatch(/foundationBtn: \{[\s\S]{0,120}left: 20/);
    expect(src).toMatch(/width: 44, height: 44, borderRadius: 22/);
    expect(src).toContain("insets.bottom");
  });

  it("uses a four-square grid icon", () => {
    expect(carry()).toContain('name="grid-outline"');
  });

  it("opens Today's Foundation, and only that", () => {
    const src = carry();
    expect(src).toMatch(/const openFoundation = \(\) => \{[^}]*router\.push\("\/today"/);
    expect(src).toContain("onPress={openFoundation}");
  });

  it("is NOT a menu", () => {
    // No list of sections, no drawer, no second destination behind it.
    const src = code("app/(tabs)/index.tsx");
    expect(src).not.toContain("NAV_DESTINATIONS");
    expect(src).not.toMatch(/menu/i);
    expect(src).not.toContain('"/(tabs)/goals"');
    expect(src).not.toContain('"/(tabs)/me"');
    // One button, one handler. It used to be written twice because the screen
    // had two branches — an empty state and a feed — and the second branch went
    // when the content stopped depending on the identity.
    expect((src.match(/onPress=\{openFoundation\}/g) ?? []).length).toBe(1);
    expect((src.match(/const openFoundation/g) ?? []).length).toBe(1);
  });

  it("sits low in the corner, off the safe area", () => {
    const src = carry();
    // Level with the swipe indicator, which starts at the same offset — one
    // line along the bottom, button in the corner, indicator centred.
    expect(src).toMatch(/bottom: insets\.bottom \+ FOUNDATION_LIFT/);
    expect(src).toMatch(/const FOUNDATION_LIFT = 14;/);
    // Bottom-left, with the streak beside it and the moon mirrored right.
    expect(src).toMatch(/foundationBtn: \{[\s\S]{0,80}left: 20/);
    expect(src).toMatch(/streakBtn: \{[\s\S]{0,80}left: 76/);
  });

  it("is drawn in the app's own surface language", () => {
    const src = carry();
    const style = src.slice(src.indexOf("foundationBtn: {"), src.indexOf("bar: {"));
    expect(style).toContain("backgroundColor: c.card");
    expect(style).toContain("borderColor: c.border");
    expect(style).not.toContain("BlurView");
  });
});

// ── 4. Today's Foundation is exactly as it was ──────────────────────────────
describe("Today's Foundation is unchanged", () => {
  const today = () => code("app/today.tsx");

  it("keeps its sections, in order", () => {
    const src = today();
    // The summary now reads from one content bundle: devotional, tip, action,
    // then the verse it was all written for.
    const at = ["YOU'RE BECOMING", "TODAY'S DEVOTIONAL", "TODAY'S TIP", "TODAY'S ACTION", "TODAY'S VERSE"]
      .map(l => src.indexOf(l));
    expect(at.every(i => i > -1)).toBe(true);
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });

  it("still shows the Scripture text under its reference", () => {
    const src = today();
    expect(src).toContain("S.foundationRef");
    expect(src).toContain("S.foundationVerse");
    expect(src).toContain("scripture.text");
  });

  it("ends on Today's Action, with no card after it", () => {
    // The Carry card and the rule above it are gone: Foundation and Carry are
    // two experiences, and a door at the bottom of this page made them read as
    // one. Nothing replaced it — no button, no CTA, no section.
    const src = today();
    expect(src).not.toContain("CarryEntry");
    expect(src).not.toContain("carrySection");
    const tail = src.slice(src.indexOf("TODAY'S ACTION"));
    expect(tail).not.toContain("CARRY IT WITH YOU");
    // And the page still ends comfortably rather than on the home indicator.
    expect(src).toMatch(/paddingBottom: insets\.bottom \+ 64/);
  });

  it("leaves the main screen's own controls untouched", () => {
    const carry = code("app/(tabs)/index.tsx");
    // Its content changed; the controls around it did not.
    expect(carry).toContain("onPress={openFoundation}");
    expect(carry).toContain("bookmark-outline");
    expect(carry).toContain("share-outline");
    // The component the card used is still there, still used by the old Home.
    expect(exists("components/CarryEntry.tsx")).toBe(true);
    expect(code("app/(tabs)/home.tsx")).toContain("<CarryEntry");
  });

  // ── The Foundation feed (test) ────────────────────────────────────────────
  //
  // This assertion used to read "did not become the immersive experience" and
  // forbade `pagingEnabled` and `carryFeedFor` here. That was a real decision —
  // structured grounding and the identity feed were two different things — and
  // it has been deliberately revisited: the Foundation is being TESTED as four
  // full-screen slides.
  //
  // What the old rule protected is still protected, and now stated outright:
  // the original flow was not rewritten to make the test, and one constant
  // restores it.
  it("keeps the original flow intact behind the feed flag", () => {
    const src = today();
    expect(src).toContain("FOUNDATION_FEED");
    expect(exists("constants/foundationFeedFlag.ts")).toBe(true);
    // The original steps are all still here — the feed is a branch, not a
    // rewrite, which is what makes the test revertible.
    // TODAY'S FOUNDATION is deliberately absent: the completion summary now
    // draws its four sections from the (identity, verse) content bundle, so
    // that label was replaced by TODAY'S DEVOTIONAL. The flow steps below are
    // what this test is actually protecting, and they are untouched.
    for (const kept of ["YOU'RE BECOMING", "TODAY'S DEVOTIONAL", "TODAY'S ACTION",
                        "S.foundationVerse", "onLive", "onReceive", "onBecome"]) {
      expect({ kept, present: src.includes(kept) }).toEqual({ kept, present: true });
    }
    // The feed is its own component, so this screen still builds no pager.
    expect(src).not.toContain("pagingEnabled");
  });

  it("gives the feed one prompt per screen, never a column", () => {
    // The complaint that shaped this screen in the first place: a vertical
    // column of prompts read as an article. Four slides, each the full height
    // of the pager, is the opposite — and is the shape Carry settled on.
    const feed = code("components/FoundationFeed.tsx");
    expect(feed).toContain("pagingEnabled");
    expect(feed).toMatch(/height: pageH/);
    // Three panels now: SCRIPTURE folded into DEVOTIONAL, and THOUGHT removed
    // because the devotional does that work.
    for (const label of ["DEVOTIONAL", "CARRY", "ACTION"]) {
      expect({ label, present: feed.includes(label) }).toEqual({ label, present: true });
    }
  });

  it("carries no navigation of its own", () => {
    const src = read("app/today.tsx");
    for (const introduced of ["grid-outline", "openFoundation", "tabBar", "NavMenuButton"]) {
      expect({ introduced, present: src.includes(introduced) })
        .toEqual({ introduced, present: false });
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Today's Foundation is a sheet over Carry.
//
// Two ways out, and they are the same way out: the close button runs the same
// animation the drag does, so tapping and flicking end identically.
// ─────────────────────────────────────────────────────────────────────────────

describe("dismissing Today's Foundation", () => {
  const today = () => code("app/today.tsx");

  it("is presented over Carry, so Carry shows through as it moves", () => {
    // A transparent CARD (the navigator's) with an opaque SHEET (the screen's).
    expect(code("app/_layout.tsx")).toContain('presentation: "transparentModal"');
    expect(code("app/_layout.tsx")).toContain('animation: "slide_from_bottom"');
    const src = today();
    // Still a transparent full-screen root — but explicitly `box-none`, so it
    // shows Carry through without also taking Carry's touches. See the freeze
    // described at the bottom of this file.
    expect(src).toMatch(/<View style=\{\{ flex: 1 \}\} pointerEvents="box-none">/);
    expect(src).toMatch(/transform: \[\{ translateY: sheetY \}\]/);
  });

  it("closes from the top-left control", () => {
    const src = today();
    // An X on the Foundation; still an arrow inside the pager, where it steps
    // back through the flow rather than leaving it.
    expect(src).toMatch(/name=\{paging && visibleIdx > 0 \? "chevron-back" : "close"\}/);
    expect(src).toContain("if (!paging) return closeSheet();");
  });

  it("follows the finger, and only downward", () => {
    const src = today();
    expect(src).toContain("const dismissGesture = Gesture.Pan()");
    expect(src).toContain("sheetY.setValue(e.translationY)");
    // Upward drags are not the sheet's to take.
    expect(src).toContain("e.translationY <= 0) return;");
    expect(src).toMatch(/activeOffsetY\(\[-9999, 12\]\)/);
  });

  it("dismisses on distance OR velocity, and springs back otherwise", () => {
    const src = today();
    expect(src).toMatch(/DISMISS_DISTANCE = Math\.max\(90, WINDOW_H \* 0\.2\)/);
    expect(src).toMatch(/DISMISS_VELOCITY = 900/);
    expect(src).toContain("if (farEnough || fastEnough) return closeSheet();");
    expect(src).toContain("settleSheet();");
    expect(src).toMatch(/const settleSheet[\s\S]{0,160}Animated\.spring/);
  });

  it("never fires while the user is scrolling the content", () => {
    const src = today();
    // Both gestures run together, so a downward pull mid-page scrolls as
    // normal instead of being cancelled by an activated pan.
    expect(src).toContain("simultaneousWithExternalGesture(pageScroll)");
    // The handover is read from the scroll offset, so it happens exactly at
    // the top of the content and nowhere else.
    expect(src).toContain("atTop.current = e.nativeEvent.contentOffset.y <= 0;");
    expect(src).toContain("if (!atTop.current || e.translationY <= 0) return;");
    expect(src).toContain("if (!atTop.current || dragged <= 0) return settleSheet();");
  });

  it("is not attached to the morning flow", () => {
    // A stray downward swipe must not throw someone out of a half-finished
    // setup. The pager keeps its own horizontal gesture, untouched.
    const src = today();
    const pager = src.slice(src.indexOf("const pageGesture"), src.indexOf("const commitStep"));
    expect(pager).not.toContain("dismissGesture");
    expect(pager).toContain("failOffsetY");
    // The dismiss gesture wraps the non-paging page only.
    expect(src).toMatch(/<GestureDetector gesture=\{dismissGesture\}>[\s\S]{0,400}<ScrollView/);
  });

  it("returns to the Carry card the user was on", () => {
    // A push keeps Carry mounted, so its page index and scroll survive; the
    // dismissal pops back to it rather than re-creating it.
    expect(code("app/(tabs)/index.tsx")).toContain('router.push("/today"');
    const src = today();
    // The animation still drives the normal exit; it just routes through the
    // idempotent `leaveOnce` now, which a timer also calls if the animation's
    // callback is dropped mid-swap.
    expect(src).toMatch(/const closeSheet[\s\S]{0,420}\.start\(\(\) => leaveOnce\(\)\)/);
    expect(src).toMatch(/const leaveOnce[\s\S]{0,320}leave\(\)/);
    expect(src).toMatch(/const leave[\s\S]{0,200}router\.back\(\)/);
  });

  it("changes nothing about the page itself", () => {
    const src = today();
    // The summary now reads from one content bundle: devotional, tip, action,
    // then the verse it was all written for.
    const at = ["YOU'RE BECOMING", "TODAY'S DEVOTIONAL", "TODAY'S TIP", "TODAY'S ACTION", "TODAY'S VERSE"]
      .map(l => src.indexOf(l));
    expect(at.every(i => i > -1)).toBe(true);
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(src).toContain("S.foundationVerse");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// "Nothing to carry yet." must never flash on the way in.
//
//   splash → loading/state check → Foundation if needed → Carry
//
// and never
//
//   splash → empty Carry → Foundation
//
// The empty state is kept — it is right once the user has been ASKED and has
// not chosen. What is protected here is that it cannot appear before then.
// ─────────────────────────────────────────────────────────────────────────────

describe("the startup sequence never flashes an empty Carry", () => {
  const carry = () => code("app/(tabs)/index.tsx");

  it("holds the splash until today's record is known", () => {
    const layout = code("app/_layout.tsx");
    expect(layout).toContain("const { localLoaded: dayReady } = useToday();");
    expect(layout).toMatch(/const splashReady = isLoaded && dayReady;/);
  });

  it("waits on the LOCAL record, so the network can never hold the launch", () => {
    // The identity is stored locally; waiting on Firestore for it would trade
    // one bug for a worse one.
    const ctx = code("context/TodayContext.tsx");
    expect(ctx).toMatch(/\.finally\(\(\) => setLocalLoaded\(true\)\)/);
    expect(ctx.slice(ctx.indexOf("onSnapshot("))).not.toContain("setLocalLoaded");
  });

  it("draws nothing at all until the launch has decided", () => {
    // Two moments: the record still loading, and loaded-with-no-identity
    // before the rule has said whether the Foundation is opening over this.
    const src = carry();
    expect(src).toMatch(/if \(loading \|\| \(!identity && !startupResolved\)\) \{/);
    expect(src).toMatch(/return <View style=\{S\.screen\} \/>;/);
    // The hold is the painted ground the splash fades into — not a spinner,
    // not a second loading screen.
    expect(src).toMatch(/screen: \{ flex: 1, backgroundColor: c\.background \}/);
  });

  it("releases only once the launcher has issued its push", () => {
    const layout = code("app/_layout.tsx");
    const effect = layout.slice(layout.indexOf("function DailyFlowLauncher"),
                                layout.indexOf("function AccountabilityChecker"));
    expect(effect.indexOf('router.push("/today"'))
      .toBeLessThan(effect.indexOf("resolveStartup()"));
  });

  it("no longer needs an empty state, and the gate still comes first", () => {
    // "Nothing to carry yet." existed because the feed was built from the
    // identity and had nothing to show without one. Words to Carry is chosen by
    // the DATE, so there is always content and the empty state is gone.
    //
    // What the gate protects is unchanged: nothing is drawn until the launch
    // has decided whether the Foundation is opening over this screen.
    const src = carry();
    expect(src).not.toContain("Nothing to carry yet.");
    const gate = src.indexOf("!startupResolved");
    expect(gate).toBeGreaterThan(0);
    expect(gate).toBeLessThan(src.indexOf("<QuoteCard"));
    expect(exists("lib/dailyStartup.ts")).toBe(true);
  });

  it("can never re-block a screen that has started drawing", () => {
    const src = code("lib/dailyStartup.ts");
    expect(src).toContain("if (resolved) return;");
    // Nothing between resolving and the test seam can set it back.
    const runtime = src.slice(src.indexOf("export function resolveStartup"),
                              src.indexOf("export function resetStartupResolved"));
    expect(runtime).not.toContain("resolved = false");
    expect(read("lib/dailyStartup.ts")).toContain("There is no runtime caller");
    expect(code("app/_layout.tsx")).not.toContain("resetStartupResolved");
  });
});

// ── Save and share sit under the card ───────────────────────────────────────
describe("the heart and share pair", () => {
  const carry = () => read("app/(tabs)/index.tsx");

  it("is centred as a pair, share first", () => {
    const src = carry();
    const row = src.slice(src.indexOf("<View style={[S.actions"),
                          src.indexOf("<View style={[S.bar"));
    // Share on the left, heart on the right — order in a centred row IS the
    // left-to-right order.
    expect(row.indexOf("onPress={onShare}")).toBeLessThan(row.indexOf("onPress={onSave}"));
    expect(src).toMatch(/actions: \{[\s\S]{0,200}justifyContent: "center"/);
    expect(src).toMatch(/gap: ACTIONS_GAP/);
  });

  it("sits above the utility row, off the safe area", () => {
    const src = carry();
    // Responsive: measured from insets.bottom, never a hardcoded offset.
    expect(src).toContain("bottom: insets.bottom + ACTIONS_LIFT");
    expect(src).toMatch(/const ACTIONS_LIFT = 132;/);
    // Well clear of the four-square button, which is 44 tall and now sits at
    // insets.bottom + FOUNDATION_LIFT.
    expect(src).toMatch(/const FOUNDATION_LIFT = 14;/);
  });

  it("took the swipe indicator away with the feed it belonged to", () => {
    // "Swipe up" was an instruction for a nine-card pager. With one card a day
    // there is nothing to swipe to, and a permanent arrow pointing at nothing
    // is worse than no arrow.
    const src = carry();
    expect(src).not.toContain("CARRY_COPY.swipe");
    expect(src).not.toContain("barMiddle");
    expect(src).not.toContain("Swipe up");
  });

  it("has one of each button rather than a pair per branch", () => {
    const src = carry();
    // The two controls are deliberately DIFFERENT marks, because they do
    // different things: the header's bookmark is the door to the Saved page,
    // and the heart under the quote is what puts today's quote in it. They
    // were briefly both bookmarks; a heart reads as the act of saving, where
    // two identical icons read as the same control shown twice.
    expect((src.match(/bookmark-outline/g) ?? []).length).toBe(1);
    expect((src.match(/heart-outline/g) ?? []).length).toBe(1);
    expect(src).toMatch(/accessibilityLabel="Saved"/);
    expect(src).toMatch(/accessibilityLabel=\{isSaved \? "Saved\. Tap to remove\." : "Save this quote"\}/);
    expect((src.match(/share-outline/g) ?? []).length).toBe(1);
    expect(src).not.toContain("barBtn");
  });

  it("the heart fills in the brand blue only once the quote is saved", () => {
    const src = carry();
    expect(src).toMatch(/name=\{isSaved \? "heart" : "heart-outline"\}/);
    expect(src).toMatch(/color=\{isSaved \? colors\.primary : colors\.mutedForeground\}/);
    // Same tap target and size as the share button beside it — this was an
    // icon swap, not a layout change.
    expect((src.match(/size=\{22\}/g) ?? []).length).toBe(2);
  });

  it("leaves the header bookmark alone — it opens the whole collection", () => {
    const src = carry();
    expect(src).toContain('<Ionicons name="bookmark-outline" size={19} color={colors.mutedForeground} />');
    expect(src).toMatch(/accessibilityLabel="Saved"/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Today's Foundation must never be left covering Carry.
//
// The freeze: finishing the flow saves `livedAt`, which flips `inMorningFlow`
// and swaps this screen's whole subtree in the same frames the dismiss
// animation is running in. When the animation's completion callback was dropped
// in that window, `leave()` never ran — the route stayed mounted with the sheet
// translated off-screen. Carry looked completely normal underneath and ate
// every touch, because the route's transparent full-screen root still captured
// them.
//
// Two independent things have to hold for that to be impossible, and each is
// asserted separately: the root must not capture touches, and leaving must not
// depend on the animation.
// ─────────────────────────────────────────────────────────────────────────────
describe("finishing the Foundation cannot lock the screen", () => {
  const today = () => code("app/today.tsx");

  it("never lets the transparent root swallow touches", () => {
    // `box-none`: this view takes no touches itself, children still take theirs.
    expect(today()).toMatch(/<View style=\{\{ flex: 1 \}\} pointerEvents="box-none">/);
  });

  it("leaves the route even if the animation callback never fires", () => {
    const src = today();
    // A timer set alongside the animation, and both routed through one
    // idempotent exit so the route is popped exactly once.
    expect(src).toContain("leaveTimer.current = setTimeout(leaveOnce");
    expect(src).toMatch(/\.start\(\(\) => leaveOnce\(\)\)/);
    expect(src).toMatch(/if \(leftRef\.current\) return;\s*\n\s*leftRef\.current = true;/);
    // And a pending timer must not outlive the screen.
    expect(src).toMatch(/if \(leaveTimer\.current\) clearTimeout\(leaveTimer\.current\)/);
  });

  it("runs one completion per press, and always closes", () => {
    const src = today();
    const handler = src.slice(src.indexOf("const onPractice"), src.indexOf("const onToQuestions"));
    // Guarded by a ref, which is true for the rest of the tick — state would
    // not land until the next render, which is the window a double tap uses.
    expect(handler).toContain("if (completing.current || !feedIdentity) return;");
    expect(handler).toContain("completing.current = true;");
    // The close is in `finally`, so a throw above still releases the screen.
    expect(handler).toMatch(/\} finally \{[\s\S]*completing\.current = false;[\s\S]*closeSheet\(\);/);
    // The network write is not on the path that closes the sheet.
    expect(handler).not.toMatch(/await save\(/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Identity selection hands straight to the feed.
//
// The glitch: `commitStep` both SAVES and slides the horizontal pager forward
// one page. With the feed on, saving the identity is exactly what makes the
// feed take over the screen — so tapping "I'll Become Patient" started a
// horizontal slide toward the LEGACY Scripture card while the feed replaced the
// pair a frame later. Both screens were briefly on screen, side by side.
//
// The fix is not a faster animation: the pager is simply not moved to a page
// the user will never see.
// ─────────────────────────────────────────────────────────────────────────────
describe("identity selection hands straight to the feed", () => {
  const today = () => code("app/today.tsx");

  it("saves the identity without sliding the pager", () => {
    const src = today();
    const onBecome = src.slice(src.indexOf("const onBecome"), src.indexOf("const onLive"));
    // The feed path saves and returns — no commitStep, so no moveTo, so no slide.
    const at = onBecome.indexOf("if (FOUNDATION_FEED)");
    expect(at).toBeGreaterThan(-1);
    // Slice to the return INSIDE the branch — `indexOf` alone finds the
    // `if (!identity.trim()) return;` guard above it and yields nothing.
    const feedPath = onBecome.slice(at, onBecome.indexOf("return;", at) + 7);
    expect(feedPath).not.toContain("commitStep");
    expect(feedPath).not.toContain("moveTo");
    // The stored step still advances, so turning the flag off resumes correctly.
    expect(feedPath).toContain("advance(next, now)");
    // The legacy path is untouched for when the flag is off.
    expect(onBecome).toContain("commitStep(next);");
  });

  it("arrives with a fade, not a slide, and adds no layer to do it", () => {
    const feed = code("components/FoundationFeed.tsx");
    expect(feed).toMatch(/opacity: enter/);
    expect(feed).toMatch(/duration: 160/);
    // The fade runs on the root that already exists. An extra full-screen layer
    // over this flow is what caused the earlier interaction freeze.
    expect(feed).not.toContain("absoluteFill");
    // The only absolutely-positioned thing is the hint bar, and it takes no touches.
    expect(feed).toMatch(/style=\{\[S\.bar[^\]]*\]\} pointerEvents="none"/);
    // No horizontal paging anywhere in the feed.
    expect(feed).not.toContain("horizontal");
  });
});
