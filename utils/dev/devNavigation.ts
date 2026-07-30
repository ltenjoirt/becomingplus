import * as Clipboard from "expo-clipboard";
import { DEV_HOME_PATH } from "./devRoutes";

// ─────────────────────────────────────────────────────────────────────────────
// Development navigation helpers (Phase 2).
//
// Thin wrappers over the EXISTING Expo Router instance — no new navigation
// container, no changes to the production route structure. Every helper is
// hard-guarded on __DEV__ so it is inert (and stripped) in production.
// ─────────────────────────────────────────────────────────────────────────────

// Minimal shape of the expo-router router we depend on — decoupled so this file
// never has to import router internals. `navigate` is typed loosely (the real
// router narrows `href` to a typed-routes union; we pass verified path strings
// from the centralized config) so the live router is assignable here.
type DevRouter = {
  navigate: (href: any) => void;
  back: () => void;
  canGoBack?: () => boolean;
};

// Jump to a real route. Callers must have already confirmed the route is openable
// (see resolveDevRouteState) — this never appends invented params.
export function devNavigateTo(router: DevRouter, pathname: string): void {
  if (!__DEV__) return;
  try {
    router.navigate(pathname);
  } catch {
    // A dev jump must never crash the app.
  }
}

// Go to the ACTUAL existing Home route (the tabs index) — not a guessed path.
export function devGoHome(router: DevRouter): void {
  if (!__DEV__) return;
  try {
    router.navigate(DEV_HOME_PATH);
  } catch {
    /* no-op */
  }
}

// Use the app's real back behavior; fall back to Home only when the stack can't
// pop (so "Go Back" from the very first screen still does something sensible).
export function devGoBack(router: DevRouter): void {
  if (!__DEV__) return;
  try {
    if (router.canGoBack?.()) router.back();
    else router.navigate(DEV_HOME_PATH);
  } catch {
    /* no-op */
  }
}

// Copy a route string to the clipboard (dev convenience).
export async function devCopyRoute(value: string): Promise<boolean> {
  if (!__DEV__) return false;
  try {
    await Clipboard.setStringAsync(value);
    return true;
  } catch {
    return false;
  }
}
