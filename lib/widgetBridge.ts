// ─────────────────────────────────────────────────────────────────────────────
// Handing the snapshot to the Lock Screen widget.
//
// The widget extension is a separate process with its own sandbox, so the only
// way to reach it is a container both sides can open: an APP GROUP. The app
// writes a few hundred bytes of JSON into the group's UserDefaults; WidgetKit
// reads it and redraws.
//
// ── Why this is written to be absent-safe ────────────────────────────────────
//
// The native side only exists once the widget target has been generated and the
// app rebuilt (see targets/widget/README.md). Until then — and always, on
// Android and in tests — `storage()` returns null and every call here is a
// no-op. Nothing in the Foundation flow may fail because a widget is missing;
// the widget is a view of the day, never a participant in it.
//
// ── Why it de-duplicates ─────────────────────────────────────────────────────
//
// `save()` fires on every step of the flow, and several of those change nothing
// the widget shows. WidgetKit budgets reloads, so spending one to redraw the
// same words is a real cost — `syncWidget` compares against what it last wrote
// and returns early when they match.
// ─────────────────────────────────────────────────────────────────────────────

import { Platform } from "react-native";
import {
  snapshotsEqual, widgetSnapshotFor, EMPTY_SNAPSHOT,
  type WidgetSnapshot,
} from "./widgetSnapshot";
import { carryPromptsFor } from "./carryFeed";
import type { TodayState } from "./todayFlow";

/** The App Group both the app and the widget extension are members of. */
export const APP_GROUP = "group.com.andrewmckenzie.becomingplus";

/** The single key inside it. One snapshot, overwritten — never a history. */
export const WIDGET_KEY = "todaysFoundation";

/** The WidgetKit kind, as declared by the widget's own Swift. */
export const WIDGET_KIND = "BecomingFoundationWidget";

type ExtensionStorage = {
  set: (key: string, value: string | null) => void;
  reloadWidget?: (kind?: string) => void;
};

let cached: ExtensionStorage | null | undefined;

/**
 * The shared-storage bridge, if this build has one.
 *
 * Resolved lazily and remembered, including the "not here" answer, so a missing
 * native module costs one failed require rather than one per save.
 */
export function storage(): ExtensionStorage | null {
  if (cached !== undefined) return cached;
  cached = null;
  if (Platform.OS !== "ios") return cached;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require("@bacons/apple-targets");
    const Storage = mod?.ExtensionStorage;
    if (Storage) {
      const instance = new Storage(APP_GROUP);
      cached = {
        set: (k, v) => instance.set(k, v),
        reloadWidget: (kind?: string) => mod.ExtensionStorage?.reloadWidget?.(kind),
      };
    }
  } catch {
    // Not installed, or not a build that has the target. Expected until the
    // widget is generated; never an error the user should see.
  }
  return cached;
}

/** Test seam. Passing null restores "no native storage". */
export function setWidgetStorage(s: ExtensionStorage | null): void {
  cached = s;
}

let lastWritten: WidgetSnapshot = { ...EMPTY_SNAPSHOT };

/** Test seam — forgets what was last written. */
export function resetWidgetCache(): void {
  lastWritten = { ...EMPTY_SNAPSHOT };
}

/** What the widget currently holds, as far as this process knows. */
export function lastWidgetSnapshot(): WidgetSnapshot {
  return lastWritten;
}

/**
 * Write a snapshot, and ask WidgetKit to redraw.
 *
 * Returns whether anything was actually written — false means the widget
 * already shows this, or there is no widget to write to.
 */
export function syncWidget(next: WidgetSnapshot): boolean {
  if (snapshotsEqual(next, lastWritten)) return false;
  const store = storage();
  // The snapshot is still remembered when there is no native side, so that
  // installing the widget mid-session does not replay every earlier state.
  lastWritten = next;
  if (!store) return false;
  try {
    store.set(WIDGET_KEY, JSON.stringify(next));
    store.reloadWidget?.(WIDGET_KIND);
    return true;
  } catch {
    return false;                    // a failed widget write is never fatal
  }
}

/**
 * The convenience the app actually calls: today's record → the widget.
 *
 * The Carry prompts are assembled HERE rather than inside the snapshot, and
 * from `lib/carryFeed` — the same function the Today screen renders from, given
 * the same identity and the same date key. That is the whole reason the Lock
 * Screen and the app say the same thing: there is one feed, and the widget gets
 * the first few lines of it rather than a supply of its own.
 */
export function syncWidgetFromDay(
  state: TodayState | null | undefined,
  todayKey: string,
): boolean {
  const carry = state?.date === todayKey && state.identity
    ? carryPromptsFor({ identity: state.identity, dateKey: todayKey,
                        excludePassageId: state.scriptureId })
    : [];
  return syncWidget(widgetSnapshotFor(state, todayKey, carry));
}
