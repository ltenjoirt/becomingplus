import { useEffect, useMemo } from "react";
import type { RoutinesDoc } from "./routines";
import type { HydrationDoc } from "./hydration";
import { planMyLifeReminders, reconcileMyLifeReminders } from "./reminders";

/**
 * Keep the device's My Life reminders matching what is saved.
 *
 * Runs when a My Life screen mounts and whenever the PLAN changes (a time, a
 * day, a switch) — not on every tick of a checkbox. It never asks for
 * permission; the switch that turns a reminder on does that, once.
 */
export function useMyLifeReminderSync(routines: RoutinesDoc, hydration: HydrationDoc, ready: boolean) {
  const signature = useMemo(
    () => JSON.stringify(planMyLifeReminders(routines, hydration).map(p => [p.id, p.hour, p.minute])),
    [routines, hydration],
  );
  useEffect(() => {
    if (!ready) return;
    void reconcileMyLifeReminders(routines, hydration).catch(() => {});
    // `signature` captures everything about the plan that matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, ready]);
}
