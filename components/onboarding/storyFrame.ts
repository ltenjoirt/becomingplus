import { Dimensions } from "react-native";

const { width: screenWidth, height: screenHeight } = Dimensions.get("window");

// Universal illustration frame shared by every story screen (2-8), so no
// illustration is ever a different size or vertical position than another —
// this was the root cause of the inconsistency: each screen used to measure
// its own leftover space via onLayout, so a screen with more body copy left
// less room and got a smaller illustration than a screen with less copy.
// A single fixed frame, identical across every screen, removes that
// variable entirely.
//
// Sized at ~40% of screen height (up from an earlier, too-conservative 27%)
// so the artwork reads as the page's dominant visual element — "roughly the
// lower third of the screen" per the design spec — rather than a small
// decorative accent. This is the single lever that scales every already-
// normalized illustration up together; none of the source art was re-cropped
// to get here, so their relative proportions to each other are unchanged.
export const FRAME_HEIGHT = screenHeight * 0.40;
export const FRAME_WIDTH  = screenWidth;

// Fixed gaps immediately around the illustration frame — deliberately NOT
// flex-absorbed, so the artwork always sits a consistent, small distance
// from the body text above it and the Continue button below it, regardless
// of how much (or little) leftover vertical space a given device has.
export const GAP_TEXT_TO_ART     = 48; // ~40-60pt spec — text block -> illustration
export const GAP_ART_TO_BUTTON   = 36; // ~32-40pt spec — illustration -> Continue button

// Every page's content sits inside paddingHorizontal:32 (matches
// SCROLL_PADDING elsewhere) — screens whose illustration frame lives inside
// that padded column (rather than bleeding past it like Pages Two/Three)
// must fit within this narrower width, not the full screen width, or a
// tall/narrow crop can compute wider than the available column and overflow
// the screen edge.
export const CONTENT_WIDTH = FRAME_WIDTH - 64;

// Same header spacing everywhere (marginTop above the headline).
export const HEADER_MARGIN_TOP = 22;

// Reserved minimum height for the title+description block on every story
// screen. Headline/body copy differs in line count from screen to screen
// (2-3 headline lines, 2-6 body lines depending on the beat), which used to
// mean the illustration frame below it started at a different Y position on
// every screen even though the frame itself was a fixed height — the text
// block's own height was the un-standardized variable. Sized generously
// above the tallest current header (Page Four, ~240pt) and applied as a
// minHeight (never clips — a screen with more copy than this just pushes
// past it) so every screen's illustration frame anchors at the same
// vertical position in the common case.
export const HEADER_BLOCK_HEIGHT = 240;

/**
 * Fits a source crop's aspect ratio (width/height of the visible band) into
 * a box via "contain" scaling — touches either the box's width or height
 * boundary, whichever is more constraining. This is what guarantees every
 * illustration reads as equally large/prominent: each one is scaled to
 * maximally fill the *same* box, rather than each screen picking its own
 * arbitrary display width.
 */
export function fitFrame(cropAspect: number, maxWidth: number = FRAME_WIDTH, maxHeight: number = FRAME_HEIGHT) {
  let width = maxWidth;
  let height = width / cropAspect;
  if (height > maxHeight) {
    height = maxHeight;
    width = height * cropAspect;
  }
  return { width, height };
}
