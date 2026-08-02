import React from "react";
import { Animated, Image, StyleSheet, View, ViewStyle } from "react-native";
import { useTheme, FullThemeColors } from "../../context/ThemeContext";

// ── Finish the Sentence — premium card + flip card (Phases 4–6) ───────────────
// The card face is restrained: the official Us+ logo, centered, on the theme's
// card surface with a thin themed border and a soft brand glow. The FLIP card
// adds a second face — the prompt chooser (Phase 6) — revealed by flipping the
// card in place, so drawing and choosing happen on the card itself.
//
// Every color comes from a centralized theme token (card / border / brandGlow /
// brandLogoPlate). The logo sits on the brandLogoPlate medallion so the dark
// wordmark stays legible on the dark card surface. No hardcoded colors, no mode
// conditionals here — both faces render correctly in light and dark.
// ──────────────────────────────────────────────────────────────────────────────

// Two brand-logo variants so the wordmark stays crisp on either card surface:
// the original navy "Us" reads on the LIGHT card; a white-"Us" variant reads on
// the DARK card. The heart/smile/+ colors are identical in both.
const LOGO = require("../../assets/logo.png");
const LOGO_WHITE_US = require("../../assets/logo-us-white.png");

export const FTS_CARD_WIDTH  = 212;
export const FTS_CARD_HEIGHT = 292;

function shellStyle(colors: FullThemeColors, width: number, height: number): ViewStyle {
  return {
    width, height, borderRadius: width * 0.12,
    backgroundColor: colors.card, borderColor: colors.border, shadowColor: colors.brandGlow,
  };
}

// The logo face — the Us+ logo floating directly on the card (no plate/medallion),
// centered, sized to fill the card cleanly. Uses the white-"Us" variant on the
// dark card for contrast, the original on the light card — same size/placement.
function LogoFace({ width }: { width: number }) {
  const { darkMode } = useTheme();
  const logoSize = Math.round(width * 0.62);
  return (
    <Image
      source={darkMode ? LOGO_WHITE_US : LOGO}
      style={{ width: logoSize, height: logoSize }}
      resizeMode="contain"
      fadeDuration={0}
    />
  );
}

// A plain, static premium card (logo face only).
export function FinishSentenceCard({
  width = FTS_CARD_WIDTH, height = FTS_CARD_HEIGHT, style,
}: { width?: number; height?: number; style?: ViewStyle | ViewStyle[] }) {
  const { colors } = useTheme();
  return (
    <View style={[S.card, shellStyle(colors, width, height), style as ViewStyle]}>
      <LogoFace width={width} />
    </View>
  );
}

// A two-faced flip card. `flip` is a 0→1 Animated value the caller drives:
// 0 = logo face up (front), 1 = chooser face up (back). Two dimmed deck layers
// peek behind the front and fade out as the card flips, so the draw target reads
// as a real deck. `back` is the chooser content rendered on the reverse face.
export function FinishSentenceFlipCard({
  flip, width = FTS_CARD_WIDTH, height = FTS_CARD_HEIGHT, back, faceUp = "front",
}: { flip: Animated.Value; width?: number; height?: number; back: React.ReactNode; faceUp?: "front" | "back" }) {
  const { colors } = useTheme();
  const shell = shellStyle(colors, width, height);

  const frontRotate = flip.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "180deg"] });
  const backRotate  = flip.interpolate({ inputRange: [0, 1], outputRange: ["180deg", "360deg"] });
  const deckOpacity = flip.interpolate({ inputRange: [0, 0.4], outputRange: [1, 0], extrapolate: "clamp" });

  const deckLayer = (i: number) => (
    <Animated.View
      key={i}
      pointerEvents="none"
      style={[
        S.card, shell, S.absCard,
        { transform: [{ translateY: -i * 7 }, { scale: 1 - i * 0.05 }], opacity: Animated.multiply(deckOpacity, 1 - i * 0.18) },
      ]}
    />
  );

  return (
    <View style={{ width, height: height + 18, alignItems: "center", justifyContent: "flex-end" }}>
      {deckLayer(2)}
      {deckLayer(1)}
      {/* Front — logo. Hidden back face must not capture touches while front-up. */}
      <Animated.View
        pointerEvents={faceUp === "front" ? "auto" : "none"}
        style={[
          S.card, shell, S.absCard,
          { backfaceVisibility: "hidden", transform: [{ perspective: 1000 }, { rotateY: frontRotate }] },
        ]}
      >
        <LogoFace width={width} />
      </Animated.View>
      {/* Back — chooser content */}
      <Animated.View
        pointerEvents={faceUp === "back" ? "auto" : "none"}
        style={[
          S.card, shell, S.absCard, S.backFace,
          { backfaceVisibility: "hidden", transform: [{ perspective: 1000 }, { rotateY: backRotate }] },
        ]}
      >
        {back}
      </Animated.View>
    </View>
  );
}

const S = StyleSheet.create({
  card: {
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    shadowOpacity: 0.22,
    shadowRadius: 26,
    shadowOffset: { width: 0, height: 14 },
    elevation: 12,
  },
  absCard: { position: "absolute", top: 0 },
  backFace: { alignItems: "stretch", justifyContent: "flex-start", paddingHorizontal: 20, paddingTop: 28, paddingBottom: 28 },
});
