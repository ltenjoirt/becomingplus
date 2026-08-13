import React, { useEffect, useState } from "react";
import { DevFloatingButton } from "../components/dev/DevFloatingButton";
import { DevMenuSheet } from "../components/dev/DevMenuSheet";
import { DevDebugLabels } from "../components/dev/DevDebugLabels";
import { initDevClock } from "../lib/devClock";

// ─────────────────────────────────────────────────────────────────────────────
// Development Tools overlay — Phase 1
//
// A single global overlay mounted ONCE near the root layout. It renders the app
// (children) plus a draggable floating dev button, the dev menu sheet, and the
// optional debug-label readout — so all three are reachable from every screen
// without a single line of per-screen code.
//
// PRODUCTION SAFETY: the entire overlay is hard-gated on __DEV__. In production /
// TestFlight / App Store / release builds (__DEV__ === false) this collapses to a
// pure passthrough — it renders children and NOTHING else, so there is zero dev
// footprint and the app behaves exactly as if this provider didn't exist. Metro's
// dead-code elimination also strips the __DEV__ branch from release bundles.
// ─────────────────────────────────────────────────────────────────────────────

export function DevToolsProvider({ children }: { children: React.ReactNode }) {
  // Guard at the very top: never mount any dev UI outside development.
  if (!__DEV__) return <>{children}</>;
  return <DevToolsOverlay>{children}</DevToolsOverlay>;
}

// Split into a child component so hooks only ever run in development (the __DEV__
// guard above returns before any hook is called in production).
function DevToolsOverlay({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);

  // Load any persisted simulated-clock offset for this dev session.
  useEffect(() => { initDevClock(); }, []);

  return (
    <>
      {children}
      {/* Overlay, not an edit to any screen — see DevDebugLabels. */}
      <DevDebugLabels />
      <DevFloatingButton onPress={() => setMenuOpen(true)} />
      <DevMenuSheet visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
}
