import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

/**
 * Tracks the OS-level "Reduce Motion" accessibility setting. Any animated
 * component that isn't essential to understanding the UI (decorative
 * flames, trophies, breathing/glow loops, etc.) should check this and fall
 * back to a static presentation when it's true, per Apple's Human Interface
 * Guidelines and Android's equivalent.
 */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then(v => { if (mounted) setReduced(v); }).catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", v => setReduced(v));
    return () => { mounted = false; sub.remove(); };
  }, []);

  return reduced;
}
