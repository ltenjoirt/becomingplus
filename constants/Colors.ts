// Static fallback palette — used before ThemeContext mounts (splash, gates).
// Mirrors the Becoming+ LIGHT theme in constants/Themes.ts; keep them in step.
export const Colors = {
  background: "#FCFBF9",
  foreground: "#111820",
  primary: "#55AEE3",          // Becoming+ blue — dark content sits on this
  primaryForeground: "#111820",
  secondary: "#1B5E8C",
  secondaryForeground: "#FFFFFF",
  muted: "#F3F6F8",
  mutedForeground: "#64748B",
  accent: "#2673A8",           // deeper rung — white content sits on this
  accentForeground: "#FFFFFF",
  card: "#FFFFFF",
  border: "#E7EBEF",
  surface: "#F3F6F8",
  purple: "#1B5E8C",           // Scripture accent — a deep rung of the brand blue
  gold: "#7FA8C0",            // retired warm accent — now blue-gray
  green: "#55AEE3",           // retired — success now reads in brand blue
} as const;
