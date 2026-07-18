// ═══════════════════════════════════════════════════════════════════════════════
// US+ DESIGN TOKEN SYSTEM
// Version: 3.0 — Locked Brand Identity
//
// These values are PERMANENT brand tokens. Do not modify the usplus theme.
// Do not generate colors dynamically. Every value is explicit and intentional.
//
// Official Us+ brand gradient: Coral (#FF5E7E) → Pink (#FF4FA3) → Purple (#8B5CF6)
// Official Us+ background:     Warm cream (#FFF9F6)
// Official Us+ foreground:     Deep charcoal (#13232F)
// Official Us+ secondary text: Muted gray (#667085)
// ═══════════════════════════════════════════════════════════════════════════════

export type ThemeId =
  | "usplus"       // Us+ Classic — default brand theme
  | "midnight"     // Midnight — premium dark
  | "oceanBlue"    // Ocean Blue — cool professional
  | "modernNeutral" // Modern Neutral — cream & teal
  // Backward-compat (persisted in AsyncStorage, not shown in picker)
  | "sunsetGlow"
  | "midnightBlue"
  | "ocean"
  | "obsidian"
  | "her"
  | "him";

export type ThemeColors = {
  background:      string; // Page background
  foreground:      string; // Primary text
  card:            string; // Card surface
  surface:         string; // Secondary surface (inputs, tags)
  border:          string; // Dividers, outlines
  mutedForeground: string; // Secondary text, placeholders
  primary:         string; // Brand primary — CTA buttons, active states
  accent:          string; // Brand accent — gradient step 2
  secondary:       string; // Tertiary UI elements
  purple:          string; // Purple/violet accent
  gold:            string; // Achievement, premium moments
  progress:        string; // Progress bars, filled sliders — follows theme brand
  gradient:        [string, string, string]; // Official 3-stop brand gradient
};

export type Theme = {
  id:      ThemeId;
  name:    string;
  tagline: string;
  emoji:   string;
  icon:    string; // Ionicons name — used in the Appearance picker
  light:   ThemeColors;
  dark:    ThemeColors;
};

// ═══════════════════════════════════════════════════════════════════════════════
// THEME 1 — US+ CLASSIC (Default)
//
// This is the official Us+ brand identity. DO NOT CHANGE THESE VALUES.
// Coral → Pink → Purple gradient, warm cream background, charcoal text.
// Warm, romantic, premium. Think Apple-quality with relationship app warmth.
// ═══════════════════════════════════════════════════════════════════════════════
const usplus: Theme = {
  id:      "usplus",
  name:    "Us+ Classic",
  tagline: "The original brand",
  emoji:   "❤️",
  icon:    "heart-outline",
  light: {
    background:      "#FFF9F6", // warm cream — inviting, never stark white
    foreground:      "#13232F", // deep charcoal — rich, legible
    card:            "#FFFFFF",
    surface:         "#FFF1EC", // warm blush surface
    border:          "#F0E4DC", // soft warm border
    mutedForeground: "#667085", // muted gray
    primary:         "#FF5E7E", // coral — brand signature, step 1
    accent:          "#FF4FA3", // pink — brand signature, step 2
    secondary:       "#8B5CF6", // purple — brand signature, step 3
    purple:          "#8B5CF6", // same as secondary — the Us+ violet
    gold:            "#FFD700",
    progress:        "#FF5E7E", // progress follows brand coral
    gradient:        ["#FF5E7E", "#FF4FA3", "#8B5CF6"],
  },
  dark: {
    background:      "#121316", // charcoal — premium depth, no purple tint
    foreground:      "#F2EFF8", // near-white with warmth, not pure white
    card:            "#1B1D22", // lifted charcoal surface
    surface:         "#252830", // inputs, tags, secondary surfaces
    border:          "#2D2F38", // subtle — visible but never harsh
    mutedForeground: "#747289", // muted lavender-gray
    primary:         "#FF5E7E", // coral — brand stays, naturally premium on dark
    accent:          "#FF4FA3", // pink brand
    secondary:       "#9370F0", // slightly softened purple
    purple:          "#9370F0",
    gold:            "#D4A540", // warm gold, not garish
    progress:        "#FF5E7E",
    gradient:        ["#FF5E7E", "#FF4FA3", "#9370F0"],
  },
};

// ═══════════════════════════════════════════════════════════════════════════════
// THEME 2 — MIDNIGHT
//
// Premium dark mode. Charcoal backgrounds — never flat black, always depth.
// White typography. Us+ signature gradient for all primary buttons.
// Same colors for light and dark — Midnight is always dark.
// ═══════════════════════════════════════════════════════════════════════════════
const midnightColors: ThemeColors = {
  background:      "#121316",
  foreground:      "#FFFFFF",  // pure white for Midnight's premium identity
  card:            "#1B1D22",
  surface:         "#252830",
  border:          "#2D2F38",
  mutedForeground: "#808090",
  primary:         "#FF5E7E",
  accent:          "#FF4FA3",
  secondary:       "#8B5CF6",
  purple:          "#9370F0",
  gold:            "#D4A540",
  progress:        "#FF5E7E",
  gradient:        ["#FF5E7E", "#FF4FA3", "#8B5CF6"],
};

const midnight: Theme = {
  id:      "midnight",
  name:    "Midnight",
  tagline: "Premium dark mode",
  emoji:   "🌙",
  icon:    "moon",
  light:   midnightColors, // Midnight is always dark — same values for both
  dark:    midnightColors,
};

// ═══════════════════════════════════════════════════════════════════════════════
// THEME 3 — OCEAN BLUE
//
// Cool, clean, modern. Deep blue with sky-blue accents.
// For users who prefer a professional, uncluttered aesthetic.
// ═══════════════════════════════════════════════════════════════════════════════
const oceanBlue: Theme = {
  id:      "oceanBlue",
  name:    "Ocean Blue",
  tagline: "Cool & professional",
  emoji:   "🌊",
  icon:    "water-outline",
  light: {
    background:      "#F2F7FF",
    foreground:      "#0A1628",
    card:            "#FFFFFF",
    surface:         "#E4EFFF",
    border:          "#C0D4F8",
    mutedForeground: "#4A6080",
    primary:         "#1A6FE8", // clean confident blue
    accent:          "#4A90E2",
    secondary:       "#2563EB",
    purple:          "#6366F1",
    gold:            "#F59E0B",
    progress:        "#1A6FE8",
    gradient:        ["#1A6FE8", "#4A90E2", "#6366F1"],
  },
  dark: {
    background:      "#121316",
    foreground:      "#DDE8FF", // cool blue-tinted near-white
    card:            "#1B1D22",
    surface:         "#252830",
    border:          "#2D2F38",
    mutedForeground: "#5F6F98", // muted slate-blue
    primary:         "#3D82E0", // restrained confident blue
    accent:          "#6AA0F0", // soft periwinkle
    secondary:       "#2A5EC8",
    purple:          "#6B72E8", // indigo accent
    gold:            "#B08030", // muted warm gold
    progress:        "#3D82E0",
    gradient:        ["#1A6FE8", "#3D82E0", "#6B72E8"],
  },
};

// ═══════════════════════════════════════════════════════════════════════════════
// THEME 4 — MODERN NEUTRAL
//
// Warm cream backgrounds. Refined teal accents. White cards.
// Inspired by Apple Home, Notion, Linear — calm, premium, minimal.
// NOT bright green. NOT lime. Subtle teal gives it life without being loud.
// ═══════════════════════════════════════════════════════════════════════════════
const modernNeutral: Theme = {
  id:      "modernNeutral",
  name:    "Modern Neutral",
  tagline: "Cream & teal",
  emoji:   "🌿",
  icon:    "leaf-outline",
  light: {
    background:      "#FAFAF8", // warm cream
    foreground:      "#1A1C1A",
    card:            "#FFFFFF",
    surface:         "#F0F0EC", // sage-cream surface
    border:          "#E0E0DA",
    mutedForeground: "#7A8070",
    primary:         "#2A9D8F", // refined teal — calm, never neon
    accent:          "#48BEB2",
    secondary:       "#1A7D72",
    purple:          "#74C2BC", // soft teal-turquoise
    gold:            "#A89050",
    progress:        "#2A9D8F",
    gradient:        ["#1A7D72", "#2A9D8F", "#48BEB2"],
  },
  dark: {
    background:      "#121316",
    foreground:      "#DDE8E4", // cool sage-tinted near-white
    card:            "#1B1D22",
    surface:         "#252830",
    border:          "#2D2F38",
    mutedForeground: "#5E7068", // muted sage-gray
    primary:         "#36ADA0", // elegant restrained teal
    accent:          "#54C4BC", // lighter teal
    secondary:       "#289080", // deeper teal
    purple:          "#6CC0BC", // teal-turquoise
    gold:            "#9A8038", // muted warm gold
    progress:        "#36ADA0",
    gradient:        ["#289080", "#36ADA0", "#6CC0BC"],
  },
};

// ═══════════════════════════════════════════════════════════════════════════════
// BACKWARD-COMPAT THEMES
// Kept in the themes record so AsyncStorage-persisted selections still load.
// Not shown in the Appearance picker. Map to nearest current equivalent.
// ═══════════════════════════════════════════════════════════════════════════════

const sunsetGlow: Theme = {
  id:      "sunsetGlow",
  name:    "Sunset",
  tagline: "Warm & golden",
  emoji:   "🌅",
  icon:    "sunny-outline",
  light: {
    background:      "#FFFBF5", foreground: "#2D1B0A", card: "#FFFFFF",
    surface:         "#FFF3E0", border: "#F0D8B8", mutedForeground: "#8A6040",
    primary:         "#F97316", accent: "#FB923C", secondary: "#C2410C",
    purple:          "#D97706", gold: "#FBBF24", progress: "#22C55E",
    gradient:        ["#F97316", "#FB923C", "#FBBF24"],
  },
  dark: {
    background:      "#121316", foreground: "#F8EEE4", card: "#1B1D22",
    surface:         "#252830", border: "#2D2F38", mutedForeground: "#8A7060",
    primary:         "#FB923C", accent: "#FDBA74", secondary: "#EA580C",
    purple:          "#F59E0B", gold: "#D4A030", progress: "#FB923C",
    gradient:        ["#F97316", "#FB923C", "#D4A030"],
  },
};

const midnightBlue: Theme = {
  id:      "midnightBlue",
  name:    "Midnight Blue",
  tagline: "Bold & electric",
  emoji:   "🌙",
  icon:    "moon-outline",
  light: {
    background:      "#F0F5FF", foreground: "#061235", card: "#FFFFFF",
    surface:         "#E4ECFF", border: "#C4D0F0", mutedForeground: "#445580",
    primary:         "#1865F2", accent: "#5B8BF5", secondary: "#4338CA",
    purple:          "#6366F1", gold: "#F59E0B", progress: "#22C55E",
    gradient:        ["#1865F2", "#4338CA", "#6366F1"],
  },
  dark: {
    background:      "#121316", foreground: "#D8E4FF", card: "#1B1D22",
    surface:         "#252830", border: "#2D2F38", mutedForeground: "#4A5C82",
    primary:         "#3D80FF", accent: "#7B9FFF", secondary: "#5B55F0",
    purple:          "#9090FF", gold: "#B08030", progress: "#3D80FF",
    gradient:        ["#3D80FF", "#5B55F0", "#9090FF"],
  },
};

const ocean: Theme = {
  id:      "ocean",
  name:    "Ocean Breeze",
  tagline: "Calm & minimal",
  emoji:   "🌊",
  icon:    "water-outline",
  light: {
    background:      "#F3FAFA", foreground: "#0A2828", card: "#FFFFFF",
    surface:         "#E4F4F4", border: "#B8D8D8", mutedForeground: "#3D6E70",
    primary:         "#0F766E", accent: "#0EA5E9", secondary: "#0284C7",
    purple:          "#2DD4BF", gold: "#F59E0B", progress: "#22C55E",
    gradient:        ["#0F766E", "#0EA5E9", "#0284C7"],
  },
  dark: {
    background:      "#121316", foreground: "#C0E8E8", card: "#1B1D22",
    surface:         "#252830", border: "#2D2F38", mutedForeground: "#407878",
    primary:         "#2DD4BF", accent: "#38BDF8", secondary: "#0EA5E9",
    purple:          "#5EEAD4", gold: "#B09030", progress: "#2DD4BF",
    gradient:        ["#0F766E", "#2DD4BF", "#38BDF8"],
  },
};

const obsidian: Theme = {
  id:      "obsidian",
  name:    "Obsidian",
  tagline: "Premium dark mode",
  emoji:   "🖤",
  icon:    "moon",
  light:   midnightColors,
  dark:    midnightColors,
};

const her: Theme = {
  id:      "her",
  name:    "Blossom",
  tagline: "Soft & radiant",
  emoji:   "🌸",
  icon:    "flower-outline",
  light: {
    background:      "#FFF5F8", foreground: "#2D0F1A", card: "#FFFFFF",
    surface:         "#FFEEF3", border: "#F0C0CC", mutedForeground: "#9A607A",
    primary:         "#E8577A", accent: "#F4A0B0", secondary: "#C45C8A",
    purple:          "#C884D4", gold: "#FFAB40", progress: "#22C55E",
    gradient:        ["#E8577A", "#F4A0B0", "#C884D4"],
  },
  dark: {
    background:      "#121316", foreground: "#F8E0EC", card: "#1B1D22",
    surface:         "#252830", border: "#2D2F38", mutedForeground: "#9A6080",
    primary:         "#F06080", accent: "#F4A8B8", secondary: "#D46898",
    purple:          "#CC8AE0", gold: "#C09040", progress: "#F06080",
    gradient:        ["#F06080", "#F4A8B8", "#CC8AE0"],
  },
};

const him: Theme = {
  id:      "him",
  name:    "Him",
  tagline: "Strong & clean",
  emoji:   "💪",
  icon:    "person-outline",
  light: {
    background:      "#F2F5F8", foreground: "#0D1B2A", card: "#FFFFFF",
    surface:         "#E8EEF5", border: "#C5D2DF", mutedForeground: "#586A7A",
    primary:         "#1565C0", accent: "#2196F3", secondary: "#37474F",
    purple:          "#5C6BC0", gold: "#F4B942", progress: "#22C55E",
    gradient:        ["#1565C0", "#2196F3", "#29B6F6"],
  },
  dark: {
    background:      "#121316", foreground: "#D0E0F4", card: "#1B1D22",
    surface:         "#252830", border: "#2D2F38", mutedForeground: "#506070",
    primary:         "#2196F3", accent: "#42A5F5", secondary: "#546E7A",
    purple:          "#7986CB", gold: "#C09030", progress: "#2196F3",
    gradient:        ["#1565C0", "#2196F3", "#42A5F5"],
  },
};

// ─── Exports ──────────────────────────────────────────────────────────────────

export const themes: Record<ThemeId, Theme> = {
  usplus, midnight, oceanBlue, modernNeutral,
  // Backward-compat — not shown in picker
  sunsetGlow, midnightBlue, ocean, obsidian, her, him,
};

// The 4 canonical themes shown in the Appearance picker
export const THEME_LIST: Theme[] = [
  usplus, midnight, oceanBlue, modernNeutral,
];
