// Design system constants — single source of truth for spacing, radii, shadows, typography.
// Import from here rather than hard-coding values in components.

export const D = {
  // ── Spacing ────────────────────────────────────────────────────────────────
  space: {
    xs:   4,
    sm:   8,
    md:  12,
    base:16,
    lg:  20,
    xl:  24,
    xxl: 32,
    section: 28,   // gap between home screen sections
  },

  // ── Border Radius ──────────────────────────────────────────────────────────
  radius: {
    sm:   8,
    md:  12,
    lg:  16,
    card:20,
    xl:  24,
    hero:28,
    full:99,
  },

  // ── Shadows ────────────────────────────────────────────────────────────────
  shadow: {
    none: {},
    card: {
      shadowColor:   "#000",
      shadowOffset:  { width: 0, height: 4 },
      shadowOpacity: 0.04,
      shadowRadius:  14,
      elevation:     2,
    },
    cardMd: {
      shadowColor:   "#000",
      shadowOffset:  { width: 0, height: 6 },
      shadowOpacity: 0.06,
      shadowRadius:  18,
      elevation:     4,
    },
    button: {
      shadowColor:   "#000",
      shadowOffset:  { width: 0, height: 8 },
      shadowOpacity: 0.18,
      shadowRadius:  16,
      elevation:     8,
    },
  },

  // ── Typography ─────────────────────────────────────────────────────────────
  text: {
    // Display
    hero:    { fontSize: 50, fontWeight: "800" as const, letterSpacing: -1 },
    h1:      { fontSize: 26, fontWeight: "800" as const, letterSpacing: -0.5 },
    h2:      { fontSize: 22, fontWeight: "800" as const, letterSpacing: -0.4 },
    h3:      { fontSize: 18, fontWeight: "700" as const, letterSpacing: -0.2 },
    // Body
    body:    { fontSize: 15, fontWeight: "500" as const, lineHeight: 22 },
    bodyLg:  { fontSize: 16, fontWeight: "500" as const, lineHeight: 24 },
    bodySm:  { fontSize: 13, fontWeight: "500" as const, lineHeight: 19 },
    // Labels
    label:   { fontSize: 12, fontWeight: "700" as const, lineHeight: 17 },
    labelSm: { fontSize: 11, fontWeight: "700" as const },
    caption: { fontSize: 10, fontWeight: "600" as const },
    // Overline (all-caps section labels)
    overline:{ fontSize: 11, fontWeight: "800" as const, textTransform: "uppercase" as const, letterSpacing: 0.8 },
    // Buttons
    btn:     { fontSize: 15, fontWeight: "700" as const },
    btnSm:   { fontSize: 13, fontWeight: "700" as const },
  },

  // ── Button heights ─────────────────────────────────────────────────────────
  btn: {
    height:   52,  // primary full-width button
    heightMd: 44,  // standard action button
    heightSm: 36,  // small/chip button
  },

  // ── Icon sizes ─────────────────────────────────────────────────────────────
  icon: {
    xs: 14,
    sm: 16,
    md: 20,
    lg: 24,
    xl: 28,
  },

  // ── Progress bar heights ───────────────────────────────────────────────────
  progress: {
    thin:   4,
    base:   8,
    thick: 12,
  },

  // ── Card dimensions ────────────────────────────────────────────────────────
  iconBox: {
    sm: { size: 32, radius: 10 },
    md: { size: 40, radius: 12 },
    lg: { size: 48, radius: 14 },
    xl: { size: 56, radius: 16 },
  },
} as const;

// ── Status badge color map ─────────────────────────────────────────────────────
export type StatusVariant = "complete" | "waiting" | "ready" | "locked" | "paused" | "warning";

export const STATUS_COLORS: Record<StatusVariant, { bg: string; text: string; dot: string }> = {
  complete: { bg: "#22C55E18", text: "#22C55E", dot: "#22C55E" },
  waiting:  { bg: "#F59E0B18", text: "#F59E0B", dot: "#F59E0B" },
  ready:    { bg: "#3B82F618", text: "#3B82F6", dot: "#3B82F6" },
  locked:   { bg: "#64748B18", text: "#64748B", dot: "#64748B" },
  paused:   { bg: "#F59E0B12", text: "#F59E0B", dot: "#F59E0B" },
  warning:  { bg: "#EF444418", text: "#EF4444", dot: "#EF4444" },
};
