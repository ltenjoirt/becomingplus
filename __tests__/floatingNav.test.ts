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
    expect(src).toContain("carryFeedFor");
    // One prompt at a time, vertical swipe.
    expect(src).toContain("pagingEnabled");
    expect(src).toMatch(/<CarryPage[\s\S]{0,120}height=\{pageH\}/);
  });

  it("keeps heart and share, and nothing else in the way", () => {
    const src = code("app/(tabs)/index.tsx");
    expect(src).toContain("heart-outline");
    expect(src).toContain("share-outline");
    expect(src).toContain("carryShareText");
    expect(src).toContain("useSavedCarry");
  });

  it("shows the identity, and content selected by it", () => {
    const src = code("app/(tabs)/index.tsx");
    expect(src).toMatch(/identity\.toUpperCase\(\)/);
    expect(src).toMatch(/carryFeedFor\(\{\s*\n?\s*identity,/);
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
    // It is present in both of Carry's states — before the Foundation exists
    // and after — and both press the SAME single-destination handler.
    expect((src.match(/onPress=\{openFoundation\}/g) ?? []).length).toBe(2);
    expect((src.match(/const openFoundation/g) ?? []).length).toBe(1);
  });

  it("sits low in the corner, off the safe area", () => {
    const src = carry();
    // Level with the swipe indicator, which starts at the same offset — one
    // line along the bottom, button in the corner, indicator centred.
    expect(src).toMatch(/bottom: insets\.bottom \+ FOUNDATION_LIFT/);
    expect(src).toMatch(/const FOUNDATION_LIFT = 14;/);
    expect(src).toContain("paddingBottom: insets.bottom + 14");
    // Left of the indicator, and the indicator cannot take its taps.
    expect(src).toMatch(/foundationBtn: \{[\s\S]{0,80}left: 20/);
    expect(src).toMatch(/S\.bar[\s\S]{0,60}pointerEvents="none"/);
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
    const at = ["YOU'RE BECOMING", "TODAY'S FOUNDATION", "CARRYING", "TODAY'S ACTION"]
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

  it("leaves the Carry experience itself untouched", () => {
    const carry = code("app/(tabs)/index.tsx");
    expect(carry).toContain("pagingEnabled");
    expect(carry).toContain("carryFeedFor");
    expect(carry).toContain("heart-outline");
    // The component the card used is still there, still used by the old Home.
    expect(exists("components/CarryEntry.tsx")).toBe(true);
    expect(code("app/(tabs)/home.tsx")).toContain("<CarryEntry");
  });

  it("did not become the immersive experience", () => {
    // Two different experiences: structured grounding, and the identity feed.
    const src = today();
    expect(src).not.toContain("pagingEnabled");
    expect(src).not.toContain("carryFeedFor");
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
    expect(src).toMatch(/<View style=\{\{ flex: 1 \}\}>/);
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
    expect(src).toMatch(/const closeSheet[\s\S]{0,320}\.start\(\(\) => leave\(\)\)/);
    expect(src).toMatch(/const leave[\s\S]{0,200}router\.back\(\)/);
  });

  it("changes nothing about the page itself", () => {
    const src = today();
    const at = ["YOU'RE BECOMING", "TODAY'S FOUNDATION", "CARRYING", "TODAY'S ACTION"]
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

  it("keeps the empty state for when it is the right answer", () => {
    // Dismissing the Foundation without choosing leaves a genuinely empty day,
    // and then this screen should say so. The screen was not redesigned — it
    // is gated, not replaced.
    const src = carry();
    expect(src).toContain("Nothing to carry yet.");
    expect(src).toContain("BUILD TODAY'S FOUNDATION");
    // And the gate sits BEFORE it, so it can only be reached after the launch
    // has decided.
    expect(src.indexOf("!startupResolved")).toBeLessThan(src.indexOf("Nothing to carry yet."));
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

  it("left the swipe indicator where it was", () => {
    const src = carry();
    // The row lost two 44-tall buttons, so the middle carries that height
    // itself rather than letting the indicator drop.
    expect(src).toMatch(/barMiddle: \{[\s\S]{0,160}height: 44/);
    expect(src).toContain("paddingBottom: insets.bottom + 14");
    expect(src).toContain("CARRY_COPY.swipe");
  });

  it("does not swallow taps meant for the buttons above it", () => {
    // The indicator is decorative and now spans the width, so it must not
    // sit over the pair as a touch target.
    expect(carry()).toMatch(/S\.bar, \{ paddingBottom: insets\.bottom \+ 14 \}\]\} pointerEvents="none"/);
  });

  it("moved the buttons rather than adding new ones", () => {
    const src = carry();
    expect((src.match(/heart-outline/g) ?? []).length).toBe(1);
    expect((src.match(/share-outline/g) ?? []).length).toBe(1);
    expect(src).not.toContain("barBtn");
  });
});
