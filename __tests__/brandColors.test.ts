import fs from "fs";
import path from "path";
import {
  RAMP, AREA_TINTS, WHEEL_SHADES_LIGHT, WHEEL_SHADES_DARK, wheelShades, BECOMING_BLUE,
} from "../constants/brandRamp";
import { BECOMING_AREAS, BECOMING_AREA_IDS } from "../constants/becomingAreas";
import { WHEEL_CATEGORIES } from "../constants/growthWheelContent";

// ─────────────────────────────────────────────────────────────────────────────
// The Becoming+ brand rule, enforced.
//
//   Becoming+ = blue + black + white + gray. Nothing else.
//
// This file exists because a rule that lives only in a design doc is a rule the
// codebase drifts away from. Adding a pink to a screen now fails here.
// ─────────────────────────────────────────────────────────────────────────────

const LIGHT_BG = "#FCFBF9";
const DARK_CARD = "#1B1D22";
const DARK_BG  = "#121316";

function rgb(hex: string) {
  const h = hex.replace("#", "");
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
}
function luminance(hex: string) {
  const c = rgb(hex).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(a: string, b: string) {
  const [la, lb] = [luminance(a), luminance(b)];
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
/** Hue in degrees and saturation, for deciding whether a colour is on-brand. */
function hueSat(hex: string): [number, number] {
  const [r, g, b] = rgb(hex);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  const l = (max + min) / 2;
  if (d === 0) return [0, 0];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (max === r)      h = 60 * (((g - b) / d) % 6);
  else if (max === g) h = 60 * ((b - r) / d + 2);
  else                h = 60 * ((r - g) / d + 4);
  return [(h + 360) % 360, s];
}
/**
 * Grays/black/white, or the blue family.
 *
 * Neutrality is judged by RGB CHROMA (max - min), not HSL saturation: at
 * extreme lightness HSL saturation is unstable — #FCFBF9, the brand off-white,
 * computes s = 0.33 despite being visually white. Chroma is stable everywhere.
 */
function isBrandColor(hex: string): boolean {
  const [r, g, b] = rgb(hex);
  const chroma = Math.max(r, g, b) - Math.min(r, g, b);
  if (chroma < 0.10) return true;          // gray / black / white
  const [h] = hueSat(hex);
  return h >= 185 && h <= 238;             // the blue family
}

describe("the ramp is the single source of categorical colour", () => {
  it("is entirely blue, black, white or gray", () => {
    const offBrand = Object.entries(RAMP).filter(([, v]) => !isBrandColor(v));
    expect(offBrand).toEqual([]);
  });

  it("uses the Becoming+ blue as its core rung", () => {
    expect(RAMP.blue40).toBe(BECOMING_BLUE);
    expect(BECOMING_BLUE).toBe("#55AEE3");
  });
});

describe("area tints work in BOTH themes", () => {
  it("gives every area a ramp tint", () => {
    expect(AREA_TINTS).toHaveLength(BECOMING_AREA_IDS.length);
    for (const a of BECOMING_AREAS) expect(AREA_TINTS).toContain(a.tint);
  });

  it("is readable on the light page and on a dark card", () => {
    // A single value has to satisfy both, which is why these are a close family
    // rather than widely separated hues.
    for (const t of AREA_TINTS) {
      expect(contrast(t, LIGHT_BG)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t, DARK_CARD)).toBeGreaterThanOrEqual(3.0);
    }
  });

  it("contains no rainbow — every tint is on-brand", () => {
    for (const t of AREA_TINTS) expect(isBrandColor(t)).toBe(true);
  });
});

describe("the Growth Wheel is monochromatic but readable", () => {
  it("has a shade per area in both themes", () => {
    expect(WHEEL_SHADES_LIGHT).toHaveLength(BECOMING_AREA_IDS.length);
    expect(WHEEL_SHADES_DARK).toHaveLength(BECOMING_AREA_IDS.length);
    expect(wheelShades(false)).toBe(WHEEL_SHADES_LIGHT);
    expect(wheelShades(true)).toBe(WHEEL_SHADES_DARK);
  });

  it("is not a rainbow", () => {
    for (const s of [...WHEEL_SHADES_LIGHT, ...WHEEL_SHADES_DARK]) {
      expect(isBrandColor(s)).toBe(true);
    }
  });

  it("is not all one flat blue either", () => {
    // The brief asked for differentiation, not uniformity.
    expect(new Set(WHEEL_SHADES_LIGHT).size).toBeGreaterThanOrEqual(10);
  });

  it("keeps NEIGHBOURING segments distinguishable", () => {
    for (const shades of [WHEEL_SHADES_LIGHT, WHEEL_SHADES_DARK]) {
      for (let i = 0; i < shades.length; i++) {
        const next = shades[(i + 1) % shades.length];
        expect(contrast(shades[i], next)).toBeGreaterThanOrEqual(1.6);
      }
    }
  });

  it("keeps every segment visible against its own page", () => {
    for (const s of WHEEL_SHADES_LIGHT) expect(contrast(s, LIGHT_BG)).toBeGreaterThanOrEqual(1.35);
    for (const s of WHEEL_SHADES_DARK)  expect(contrast(s, DARK_BG)).toBeGreaterThanOrEqual(1.35);
  });

  it("has retired the old rainbow wheel categories", () => {
    for (const c of WHEEL_CATEGORIES) expect(isBrandColor(c.color)).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// The lock: no off-brand hex may appear in an active surface.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Status colours that are deliberately NOT brand colours.
 *
 * `#DC2626` marks SAFETY warnings in Non-Negotiables — the "does this describe
 * abuse?" guidance. Red is the universally understood signal for that, and
 * recolouring a safety warning to match a brand palette would make it read as
 * decoration. This is exactly the accessibility exemption the brand rule allows.
 */
const ALLOWED_STATUS_COLORS = ["#DC2626"];

const ACTIVE_SURFACES = [
  "app/(tabs)/index.tsx", "app/(tabs)/goals.tsx", "app/(tabs)/me.tsx",
  "app/(tabs)/journey.tsx", "app/(tabs)/wisdom.tsx",
  "app/today.tsx", "app/speak-life.tsx", "app/connect.tsx",
  "app/becoming-statement.tsx", "app/recalibrate.tsx",
  "app/journey-area.tsx", "app/journey-lesson.tsx", "app/grow-section.tsx",
  "app/proverb.tsx", "app/growth-wheel.tsx", "app/inspiration.tsx",
  "app/challenge-yourself.tsx", "app/challenge-personal-best.tsx",
  "app/challenge-hard-thing.tsx", "app/challenge-do-it-now.tsx",
  "app/challenge-beat-yesterday.tsx", "app/challenge-history.tsx",
  "components/ChallengeKit.tsx", "app/onboarding.tsx",
  "components/FoundationStaircase.tsx", "components/OrdinaryDaysAssembly.tsx",
  "app/inspiration-detail.tsx", "app/saved-inspirations.tsx", "app/daily-recap.tsx",
  "components/BottomTabBar.tsx", "components/GrowthWheelChart.tsx",
  "components/ExpandableCalendar.tsx", "components/TodaysInspirationCard.tsx",
  "components/ProverbOfTheDayCard.tsx", "components/PreparationScreen.tsx",
  "components/SpinWheel.tsx",
  "constants/Themes.ts", "constants/Colors.ts", "constants/semanticTokens.ts",
  "constants/brandRamp.ts", "constants/becomingAreas.ts", "constants/coreAreas.ts",
  "constants/growthWheelContent.ts", "constants/inspiration/index.ts",
  "lib/activeJourneys.ts", "lib/inspiration.ts", "lib/calendarGrid.ts",
  "lib/dailyInspiration.ts", "lib/dayRecap.ts", "lib/selfChallenge.ts",
  "lib/reflectionTime.ts",
  "constants/challengeContent.ts", "constants/onboardingFlow.ts",
];

describe("no off-brand colour reaches an active surface", () => {
  it("finds only blue, black, white, gray — plus declared status colours", () => {
    const offenders: string[] = [];
    for (const rel of ACTIVE_SURFACES) {
      const file = path.join(__dirname, "..", rel);
      if (!fs.existsSync(file)) continue;
      const hexes = new Set(fs.readFileSync(file, "utf8").match(/#[0-9A-Fa-f]{6}/g) ?? []);
      for (const hex of hexes) {
        const h = hex.toUpperCase();
        if (ALLOWED_STATUS_COLORS.includes(h)) continue;
        if (!isBrandColor(hex)) offenders.push(`${rel}: ${hex}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
