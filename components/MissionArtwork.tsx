import React from "react";
import Svg, {
  Defs, LinearGradient as SvgLinearGradient, RadialGradient, Stop,
  Rect, Circle, Path,
} from "react-native-svg";

// ─────────────────────────────────────────────────────────────────────────────
// MissionArtwork — a soft decorative band for the devotional Couple Challenge
// ("Today's Mission") card: a low sunrise over a layered mountain path with a
// faint trail winding toward it — quiet "action & purpose" imagery in the page's
// warm gold/amber palette. Drawn in code (no image assets), memoized, and meant
// to sit at low opacity behind the lower portion of the card so text stays clear.
// Purely presentational; contains no state and no emojis.
// ─────────────────────────────────────────────────────────────────────────────

function MissionArtworkBase({ darkMode }: { darkMode: boolean }) {
  const sun      = darkMode ? "#C79A4E" : "#EBB86A";
  const mtnBack  = darkMode ? "#8A6A32" : "#D9A441";
  const mtnMid   = darkMode ? "#6E5228" : "#C08A38";
  const mtnFront = darkMode ? "#54401F" : "#A9772F";
  const trail    = darkMode ? "#F0D8A0" : "#FFF3D6";
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 46" preserveAspectRatio="xMidYMax slice">
      <Defs>
        <RadialGradient id="msun" cx="50%" cy="50%" r="50%">
          <Stop offset="0"   stopColor={sun} stopOpacity="0.9" />
          <Stop offset="0.6" stopColor={sun} stopOpacity="0.35" />
          <Stop offset="1"   stopColor={sun} stopOpacity="0" />
        </RadialGradient>
        <SvgLinearGradient id="mfade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0"   stopColor="#000000" stopOpacity="0" />
          <Stop offset="1"   stopColor="#000000" stopOpacity="0" />
        </SvgLinearGradient>
      </Defs>

      <Rect x="0" y="0" width="100" height="46" fill="url(#mfade)" />

      {/* Rising sun */}
      <Circle cx="66" cy="22" r="20" fill="url(#msun)" />
      <Circle cx="66" cy="22" r="6"  fill={sun} opacity="0.7" />

      {/* Layered mountains */}
      <Path d="M0 30 Q 22 18 42 27 T 100 22 L100 46 L0 46 Z" fill={mtnBack}  opacity="0.85" />
      <Path d="M0 37 Q 26 27 50 34 T 100 31 L100 46 L0 46 Z" fill={mtnMid}   opacity="0.9" />
      <Path d="M0 43 Q 30 36 58 41 T 100 40 L100 46 L0 46 Z" fill={mtnFront} />

      {/* Faint trail winding toward the sun */}
      <Path d="M40 46 C 44 40 52 40 54 34 C 56 30 62 28 64 24"
            stroke={trail} strokeWidth="1.1" fill="none" opacity="0.5" strokeLinecap="round" />
    </Svg>
  );
}

export const MissionArtwork = React.memo(MissionArtworkBase);
