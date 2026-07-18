// Us+ brand palette — used throughout onboarding regardless of saved theme.
// Extracted from app/onboarding.tsx so every onboarding page component (including
// the untouched OnboardingPageOne) shares the exact same values.
export const ONBOARDING_BRAND = {
  // Solid white — deliberately NOT the main app's warm cream. Onboarding
  // uses a plain white/black background pair regardless of the app's own
  // selectable light/dark theme (see the color-system refinement request);
  // don't reintroduce a cream/tinted background here.
  background:      "#FFFFFF",
  foreground:      "#13232F", // deep charcoal
  card:            "#FFFFFF",
  surface:         "#FFF1EC",
  border:          "#F0E4DC",
  mutedForeground: "#667085",
  primary:         "#FF5E7E", // Us+ coral
  accent:          "#FF4FA3", // Us+ pink
  secondary:       "#8B5CF6", // Us+ purple
  purple:          "#8B5CF6",
  gold:            "#FFD700",
  gradient:        ["#FF5E7E", "#FF4FA3", "#8B5CF6"] as [string, string, string],
};
