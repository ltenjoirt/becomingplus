// ── Start Over navigation — single, guarded "hop into the replacement" ────────
// When a session is Started Over it's marked { abandoned:true, replacedBy:newId }.
// BOTH partners' open session screens must move into newId exactly ONCE. The old
// bug navigated twice on the initiator (the restart handler AND the auto-hop
// effect both called router.replace), which left it on a dead zombie screen.
// This pure decision is the ONE source of truth used by the auto-hop effect AND
// the manual "Join New Game" button, guarded so it can never fire twice for the
// same session.

export type AbandonState = { abandoned?: boolean; replacedBy?: string | null } | null | undefined;

// The session id to navigate into, or null to stay put.
//   • not abandoned                        → null (keep playing)
//   • abandoned, no replacement (Delete)   → null (show "game ended" → Back to Games)
//   • abandoned + replacement              → replacedBy … unless we already hopped
//     away from this exact session (guard against duplicate navigation).
export function replacementTarget(
  session: AbandonState,
  currentSessionId: string | null,
  alreadyHoppedFrom: string | null,
): string | null {
  if (!session?.abandoned) return null;
  const rb = session.replacedBy;
  if (!rb || rb === currentSessionId) return null;
  if (alreadyHoppedFrom != null && alreadyHoppedFrom === currentSessionId) return null;
  return rb;
}

// Is this a Start-Over-with-replacement (auto-hop / show "Join New Game") vs a
// plain Delete (no replacement → only "Back to Games")?
export function isReplaced(session: AbandonState): boolean {
  return !!(session?.abandoned && session?.replacedBy);
}
