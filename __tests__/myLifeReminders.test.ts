/**
 * My Life — reminders (Phase 2).
 *
 * Planned only from what is switched on; never more than the budget; only ever
 * cancels or schedules notifications with the My Life prefix; asks for
 * permission only when told to; and in a build without My Life, removes its
 * reminders and schedules nothing.
 */
const mockScheduled: { identifier: string }[] = [];
const mockSchedule = jest.fn(async (req: any) => { mockScheduled.push({ identifier: req.identifier }); });
const mockCancel = jest.fn(async (id: string) => {
  const i = mockScheduled.findIndex(n => n.identifier === id);
  if (i >= 0) mockScheduled.splice(i, 1);
});
let mockPermission = true;
const mockRequest = jest.fn(async () => true);
jest.mock("../lib/notificationService", () => ({
  Notifications: {
    getAllScheduledNotificationsAsync: async () => [...mockScheduled],
    cancelScheduledNotificationAsync: (id: string) => mockCancel(id),
    scheduleNotificationAsync: (r: any) => mockSchedule(r),
    SchedulableTriggerInputTypes: { DAILY: "daily", WEEKLY: "weekly" },
  },
  getPermissionStatus: async () => mockPermission,
  requestPermissions: () => mockRequest(),
}));
let mockEnabled = true;
jest.mock("../constants/myLifeFlag", () => ({ myLifeEnabled: () => mockEnabled }));

import { planMyLifeReminders, reconcileMyLifeReminders, MY_LIFE_PREFIX, MY_LIFE_REMINDER_ROUTES } from "../lib/myLife/reminders";
import { emptyRoutines, addHabit, updateHabit, setReminder } from "../lib/myLife/routines";
import { emptyHydration, setWaterReminder, MAX_WATER_REMINDERS } from "../lib/myLife/hydration";

function routinesOn() {
  let r = addHabit(emptyRoutines(), "morning", "Stretch", 1, "a");
  r = updateHabit(r, "morning", "a", { days: [1, 3, 5] }, 2);
  return setReminder(r, "morning", { enabled: true, hour: 7, minute: 15 }, 3);
}
const waterOn = () => setWaterReminder(emptyHydration(), { enabled: true, startHour: 9, endHour: 13, everyHours: 2 }, 1);

beforeEach(() => {
  mockScheduled.length = 0;
  mockSchedule.mockClear(); mockCancel.mockClear(); mockRequest.mockClear();
  mockPermission = true; mockEnabled = true;
});

describe("the plan", () => {
  it("is empty when nothing is switched on", () => {
    expect(planMyLifeReminders(emptyRoutines(), emptyHydration())).toEqual([]);
  });

  it("schedules a routine only on the weekdays it has habits", () => {
    const p = planMyLifeReminders(routinesOn(), emptyHydration());
    expect(p.map(x => [x.id, (x as any).weekday, x.hour, x.minute])).toEqual([
      [`${MY_LIFE_PREFIX}routine-morning-1`, 2, 7, 15],
      [`${MY_LIFE_PREFIX}routine-morning-3`, 4, 7, 15],
      [`${MY_LIFE_PREFIX}routine-morning-5`, 6, 7, 15],
    ]);
  });

  it("schedules water through the chosen window", () => {
    expect(planMyLifeReminders(emptyRoutines(), waterOn()).map(x => x.hour)).toEqual([9, 11, 13]);
  });

  it("stays within budget at its most", () => {
    let r = emptyRoutines();
    r = addHabit(r, "morning", "a", 1, "a"); r = addHabit(r, "evening", "b", 1, "b");
    r = setReminder(setReminder(r, "morning", { enabled: true }, 2), "evening", { enabled: true }, 3);
    const w = setWaterReminder(emptyHydration(), { enabled: true, startHour: 0, endHour: 23, everyHours: 1 }, 1);
    const p = planMyLifeReminders(r, w);
    expect(p.length).toBe(7 + 7 + MAX_WATER_REMINDERS);
    expect(p.length).toBeLessThanOrEqual(30);
    expect(p.every(x => x.id.startsWith(MY_LIFE_PREFIX))).toBe(true);
  });

  it("routes taps only to My Life screens", () => {
    for (const x of planMyLifeReminders(routinesOn(), waterOn())) expect(MY_LIFE_REMINDER_ROUTES).toContain(x.route);
  });
});

describe("reconciling", () => {
  it("never touches another feature's notifications", async () => {
    mockScheduled.push({ identifier: "becoming-identity-reminder-0" }, { identifier: "becoming-reflection" });
    mockScheduled.push({ identifier: `${MY_LIFE_PREFIX}water-7` });           // stale, ours
    const res = await reconcileMyLifeReminders(routinesOn(), waterOn());
    expect(mockCancel.mock.calls.map(c => c[0])).toEqual([`${MY_LIFE_PREFIX}water-7`]);
    expect(mockScheduled.map(n => n.identifier)).toEqual(expect.arrayContaining(["becoming-identity-reminder-0", "becoming-reflection"]));
    expect(res.scheduled).toBe(3 + 3);
  });

  it("is idempotent: running twice leaves one set", async () => {
    await reconcileMyLifeReminders(routinesOn(), waterOn());
    await reconcileMyLifeReminders(routinesOn(), waterOn());
    const ours = mockScheduled.filter(n => n.identifier.startsWith(MY_LIFE_PREFIX));
    expect(ours.length).toBe(6);
    expect(new Set(ours.map(n => n.identifier)).size).toBe(6);
  });

  it("uses a typed weekly or daily trigger", async () => {
    await reconcileMyLifeReminders(routinesOn(), waterOn());
    const triggers = mockSchedule.mock.calls.map(c => c[0].trigger.type);
    expect(triggers).toEqual(["weekly", "weekly", "weekly", "daily", "daily", "daily"]);
  });

  it("does not ask for permission just because a screen opened", async () => {
    mockPermission = false;
    const res = await reconcileMyLifeReminders(routinesOn(), waterOn());
    expect(mockRequest).not.toHaveBeenCalled();
    expect(res.scheduled).toBe(0);
  });

  it("asks once when the person switches a reminder on", async () => {
    mockPermission = false;
    await reconcileMyLifeReminders(routinesOn(), waterOn(), { ask: true });
    expect(mockRequest).toHaveBeenCalledTimes(1);
  });

  it("removes its reminders and schedules nothing where My Life is off", async () => {
    mockEnabled = false;
    mockScheduled.push({ identifier: `${MY_LIFE_PREFIX}routine-morning-1` }, { identifier: "becoming-identity-reminder-0" });
    const res = await reconcileMyLifeReminders(routinesOn(), waterOn(), { ask: true });
    expect(res.scheduled).toBe(0);
    expect(mockRequest).not.toHaveBeenCalled();
    expect(mockScheduled.map(n => n.identifier)).toEqual(["becoming-identity-reminder-0"]);
  });
});
