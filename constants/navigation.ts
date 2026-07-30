// ─────────────────────────────────────────────────────────────────────────────
// Us+ bottom navigation — ONE source of truth for the floating tab bar geometry.
//
// The tab bar (components/GlassTabBar) is rendered ONCE at the tab-navigator
// level and positioned relative to the device viewport via the safe-area bottom
// inset — never relative to any screen's ScrollView/content. These constants are
// the only place its size/position and every screen's scroll clearance are
// defined, so the bar is pixel-identical on all five tabs and content always
// clears it by the same amount. Do not hardcode screen-specific values.
// ─────────────────────────────────────────────────────────────────────────────

/** Height of the floating glass capsule. */
export const NAV_HEIGHT = 60;

/** One consistent visual gap between the capsule and the safe-area bottom edge. */
export const NAV_BOTTOM_GAP = 10;

/** Capsule inset from the left/right screen edges. */
export const SCREEN_HORIZONTAL_MARGIN = 16;

/**
 * Bottom padding a scrollable screen must ADD to `insets.bottom` so its content
 * can scroll fully above the fixed bar without being hidden behind it:
 *   bar bottom gap + bar height + a little breathing room above the bar.
 * (= 10 + 60 + 34 = 104 — matches the value screens already used, now shared.)
 */
export const NAV_CLEARANCE = NAV_BOTTOM_GAP + NAV_HEIGHT + 34;
