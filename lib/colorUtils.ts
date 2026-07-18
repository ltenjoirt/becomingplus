// Small, dependency-free hex color helpers shared by any feature that needs
// to derive a darker/lighter shade of an existing brand or category color
// at runtime, rather than hand-picking and hardcoding a second hex value
// that has to be kept in sync with the first by hand.

/** Darkens a "#RRGGBB" hex color by multiplying each channel by `factor`
 *  (0-1). Used to turn a bright accent color into a deeper, more premium
 *  solid-card shade while staying deterministically derived from the one
 *  source color, in both light and dark theme. */
export function darkenHex(hex: string, factor: number): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const toHex = (n: number) => clamp(n).toString(16).padStart(2, "0");
  return `#${toHex(r * factor)}${toHex(g * factor)}${toHex(b * factor)}`;
}
