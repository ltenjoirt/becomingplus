/**
 * Start Over navigation — regression tests for the bug where the INITIATING
 * device was double-navigated (restart handler + auto-hop effect both replaced),
 * got dumped on a dead "your partner started a new game" screen, and its buttons
 * became unresponsive. The single guarded `replacementTarget` decision below is
 * now the ONE navigation authority for both the auto-hop effect and the manual
 * "Join New Game" button, so it can never fire twice.
 */
import { replacementTarget, isReplaced } from "../lib/gameSession/restartNav";

const OLD = "gs_old", NEW = "gs_new";

describe("replacementTarget — initiating-device Start Over", () => {
  it("hops the CURRENT session into its replacement (initiator + partner alike)", () => {
    // Neither device has hopped yet → both get the same target from the same doc.
    expect(replacementTarget({ abandoned: true, replacedBy: NEW }, OLD, null)).toBe(NEW);
  });

  it("is guarded: once we've hopped away from a session, it never targets again", () => {
    // Simulates the auto-hop effect having already navigated; a re-render (or the
    // manual button) must NOT navigate a second time → this is the fix.
    expect(replacementTarget({ abandoned: true, replacedBy: NEW }, OLD, OLD)).toBeNull();
  });

  it("does not navigate while the game is live", () => {
    expect(replacementTarget({ abandoned: false, replacedBy: null }, OLD, null)).toBeNull();
    expect(replacementTarget(null, OLD, null)).toBeNull();
  });

  it("Delete (abandoned, no replacement) does not navigate — stays for Back to Games", () => {
    expect(replacementTarget({ abandoned: true, replacedBy: null }, OLD, null)).toBeNull();
    expect(replacementTarget({ abandoned: true }, OLD, null)).toBeNull();
  });

  it("never targets itself (guards a replacedBy that points at the current id)", () => {
    expect(replacementTarget({ abandoned: true, replacedBy: OLD }, OLD, null)).toBeNull();
  });

  it("a DIFFERENT session id resets the guard (a later Start Over still hops)", () => {
    // We hopped away from OLD earlier; now viewing NEW which is itself abandoned
    // for NEW2 → must hop again (guard is keyed to the session, not a global flag).
    expect(replacementTarget({ abandoned: true, replacedBy: "gs_new2" }, NEW, OLD)).toBe("gs_new2");
  });
});

describe("isReplaced — which abandoned screen to show", () => {
  it("true only when there is a replacement (Start Over → neutral 'starting' + Join)", () => {
    expect(isReplaced({ abandoned: true, replacedBy: NEW })).toBe(true);
  });
  it("false for a plain Delete (→ 'game ended' + Back to Games only)", () => {
    expect(isReplaced({ abandoned: true, replacedBy: null })).toBe(false);
    expect(isReplaced({ abandoned: true })).toBe(false);
  });
  it("false while the game is live", () => {
    expect(isReplaced({ abandoned: false, replacedBy: NEW })).toBe(false);
    expect(isReplaced(null)).toBe(false);
  });
});

// Models the two navigation sources (auto-hop effect + manual Join button) going
// through the SAME guarded decision, proving they can't double-navigate.
describe("single-navigation guarantee (no double-nav trap)", () => {
  it("effect then manual Join → exactly one navigation", () => {
    let hoppedFrom: string | null = null;
    const navigations: string[] = [];
    const go = (session: any, current: string) => {
      const target = replacementTarget(session, current, hoppedFrom);
      if (!target) return;
      hoppedFrom = current;                 // mark hopped (mirrors hoppedFromRef)
      navigations.push(target);
    };
    const session = { abandoned: true, replacedBy: NEW };
    go(session, OLD);   // auto-hop effect fires
    go(session, OLD);   // a re-render fires the effect again
    go(session, OLD);   // user also taps "Join New Game"
    expect(navigations).toEqual([NEW]);   // only one navigation total
  });
});
