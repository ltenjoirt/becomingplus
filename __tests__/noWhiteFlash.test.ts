import fs from "fs";
import path from "path";

// ─────────────────────────────────────────────────────────────────────────────
// No white frame between screens.
//
// The bug: tapping "Build Today's Foundation" on the dark closing onboarding
// screen showed a white flash before the dark Foundation screen appeared. Both
// screens paint colors.background correctly — the white came from the layers
// BETWEEN them:
//
//   1. The root <Stack> had no contentStyle, so a native-stack screen took its
//      card background from the navigation theme, and Expo Router's default is
//      the LIGHT one. Every screen that navigator mounted was near-white for
//      the frames before the screen itself drew.
//   2. AppShell's wrapper and both wrappers in the tabs layout were unpainted
//      while animating opacity — a translucent view shows what is behind it.
//   3. The root had no painted ground at all, so any gap fell through to the
//      window's own white background.
//   4. The font gate, StartupScreen and DeletionLoadingScreen were hardcoded to
//      light colours, so in dark mode they were full-screen pale frames.
//
// What is protected: every layer between the app background and a screen is
// painted explicitly, and no root-level container relies on a default.
// ─────────────────────────────────────────────────────────────────────────────

const read = (rel: string) => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");
const code = (rel: string) =>
  read(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

describe("the navigators paint their own cards", () => {
  it("gives the root stack an explicit content background", () => {
    const src = code("app/_layout.tsx");
    expect(src).toMatch(/contentStyle:\s*\{\s*backgroundColor:\s*colors\.background\s*\}/);
    // The bare form that caused the flash must not come back.
    expect(src).not.toMatch(/<Stack screenOptions=\{\{ headerShown: false \}\} \/>/);
  });

  it("gives the tab scenes one too", () => {
    const src = code("app/(tabs)/_layout.tsx");
    expect(src).toMatch(/sceneStyle:\s*\{\s*backgroundColor:\s*colors\.background\s*\}/);
  });
});

describe("nothing translucent sits over an unpainted view", () => {
  // An Animated.View at opacity < 1 reveals whatever is behind it. Each of
  // these animates opacity, so each must carry its own background.
  const cases: [string, RegExp][] = [
    ["app/_layout.tsx",      /<Animated\.View style=\{\{ flex: 1, backgroundColor: colors\.background, opacity: contentFade \}\}>/],
    ["app/(tabs)/_layout.tsx", /<Animated\.View style=\{\{ flex: 1, backgroundColor: colors\.background, opacity: contentOp \}\}>/],
  ];

  for (const [file, rx] of cases) {
    it(`paints the fading wrapper in ${file}`, () => {
      expect(code(file)).toMatch(rx);
    });
  }

  it("paints the tabs outer wrapper", () => {
    expect(code("app/(tabs)/_layout.tsx"))
      .toMatch(/<View style=\{\{ flex: 1, backgroundColor: colors\.background \}\}>/);
  });
});

describe("the root has a painted ground", () => {
  const src = () => code("app/_layout.tsx");

  it("wraps the app in a themed root view", () => {
    expect(src()).toContain("function ThemedRoot");
    expect(src()).toMatch(/<View style=\{\{ flex: 1, backgroundColor: colors\.background \}\}>\{children\}<\/View>/);
    expect(src()).toMatch(/<ThemedRoot>/);
  });

  it("puts every loading state inside it", () => {
    // The font gate used to return early ABOVE the providers, where no theme
    // could reach it — the first thing a launch drew was hardcoded near-white.
    expect(src()).toMatch(/\{fontsLoaded \? <DeletionGate \/> : <FontGate \/>\}/);
    expect(src()).not.toMatch(/if \(!fontsLoaded\) \{/);
  });
});

describe("no root-level container is hardcoded light", () => {
  it("themes the hold-here screens", () => {
    const src = code("app/_layout.tsx");
    for (const fn of ["function StartupScreen", "function DeletionLoadingScreen", "function FontGate"]) {
      const body = src.slice(src.indexOf(fn), src.indexOf(fn) + 700);
      expect({ fn, usesTheme: body.includes("useTheme()") }).toEqual({ fn, usesTheme: true });
      expect({ fn, hardcodedLight: /backgroundColor: "#(FFFFFF|FCFBF9|fff)/i.test(body) })
        .toEqual({ fn, hardcodedLight: false });
    }
  });

  it("leaves exactly one deliberate white — the branded splash", () => {
    // assets/becoming-splash.png is opaque white artwork, so its container has
    // to be white or the lockup would sit in a white box on a dark screen.
    // It is a designed screen, not a transition artifact.
    const src = code("app/_layout.tsx");
    const whites = src.match(/backgroundColor: "#FFFFFF"/g) ?? [];
    expect(whites).toHaveLength(1);
    const splash = src.slice(src.indexOf("function SplashScreen"));
    expect(splash).toContain('backgroundColor: "#FFFFFF"');
  });
});

describe("the destination is painted before it has content", () => {
  it("today paints its own root, and loads inside it", () => {
    const src = code("app/today.tsx");
    // The paint moved one level in when Today's Foundation became a sheet: the
    // OUTER container has to stay transparent so the Carry screen shows through
    // as it is dragged down, and the sheet itself carries the background. The
    // guarantee is unchanged — something opaque is painted before any async
    // branch renders, so a loading frame can never be a white one.
    const sheetIdx = src.indexOf("backgroundColor: colors.background,");
    expect(sheetIdx).toBeGreaterThan(-1);
    expect(src.slice(sheetIdx - 200, sheetIdx)).toContain("Animated.View");
    // The async branch renders INSIDE that painted sheet, never instead of it.
    expect(src.indexOf("loading ?")).toBeGreaterThan(sheetIdx);
  });

  it("keeps the sheet's own ground opaque, and only the card transparent", () => {
    // `transparentModal` is what lets Carry show through during the drag. If
    // the screen itself were also transparent, every frame of it would be.
    expect(code("app/_layout.tsx")).toContain('presentation: "transparentModal"');
    // The root stays transparent; `box-none` only stops it capturing touches,
    // which is what kept Carry frozen when this route lingered a few frames.
    // The sheet inside it still paints its own opaque background.
    expect(code("app/today.tsx")).toMatch(/<View style=\{\{ flex: 1 \}\} pointerEvents="box-none">/);
    expect(code("app/today.tsx")).toMatch(/backgroundColor: colors\.background,\s*\n\s*transform: \[\{ translateY: sheetY \}\]/);
  });

  it("onboarding paints its root too, so the screen it leaves is dark as well", () => {
    expect(code("app/onboarding.tsx")).toMatch(/root:\s*\{ flex: 1, backgroundColor: c\.background \}/);
  });
});

describe("the swap between trees cross-fades rather than cuts", () => {
  const src = () => code("app/_layout.tsx");

  it("fades content in over the painted ground when the destination changes", () => {
    const body = src();
    expect(body).toMatch(/contentFade\.setValue\(0\)/);
    expect(body).toMatch(/duration: 200/);
    expect(body).toMatch(/\}, \[destination, splashDone\]\)/);
  });

  it("only ever animates opacity, so the fade stays on the native driver", () => {
    const body = src();
    const fade = body.slice(body.indexOf("contentFade.setValue(0)"), body.indexOf("contentFade.setValue(0)") + 260);
    expect(fade).toContain("useNativeDriver: true");
  });
});
