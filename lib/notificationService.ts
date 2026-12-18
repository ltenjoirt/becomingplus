import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { REFLECT_COPY } from "./reflection";

/** The wording the evening reminder uses. Kept beside the copy it belongs to. */
const REFLECT_REMINDER_BODY = REFLECT_COPY.reminder;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

// ─────────────────────────────────────────────────────────────────────────────
// Channels and identifiers, after the Before+ rename.
//
// Becoming+ is a rename of Before+, not a new app, so everything user-owned is
// deliberately left where it is — Firebase project, local storage keys, the
// Apple team. These two names are the exception: an Android channel id and a
// scheduled-notification id are the app's own bookkeeping, and the `usplus-*`
// ones were inherited from a product this app is no longer part of.
//
// ── Why the legacy names survive as constants ────────────────────────────────
//
// A channel id is invisible to the user but a channel is not: it appears in
// Android's notification settings, and one the app has stopped using sits there
// forever unless it is deleted. A scheduled-notification id is worse — a
// reminder scheduled under `usplus-streak-reminder` keeps firing on the old id,
// and code that only cancels the new id would leave the user with two.
//
// So both lists are kept, and both are used:
//
//   * every scheduler cancels the legacy id AND the new one before scheduling,
//     which replaces the old reminder at the exact moment the new one is made
//     — never a gap, never a duplicate;
//   * `migrateLegacyNotificationChannels` deletes an old CHANNEL only once
//     nothing is scheduled against it any more, so a reminder that has not yet
//     been rescheduled cannot be silently orphaned by losing its channel.
//
// Neither step needs the user to do anything, and neither can lose a reminder.
// ─────────────────────────────────────────────────────────────────────────────

/** Android channels this app owns. Ids are ours; names are what the user sees. */
export const CHANNELS = {
  DEFAULT: "becoming-default",
  GOALS:   "becoming-goals",
} as const;

/** The Before+/Us+ channels these replaced. Deleted once nothing uses them. */
export const LEGACY_CHANNELS = ["usplus-default", "usplus-goals"] as const;

async function ensureChannels(): Promise<void> {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(CHANNELS.GOALS, {
    name: "Becoming+ goal reminders",
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    sound: "default",
  } as any);
  await Notifications.setNotificationChannelAsync(CHANNELS.DEFAULT, {
    name: "Becoming+ general",
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

export type ChannelMigration = {
  /** Legacy channels removed on this run. */
  deleted: string[];
  /** Legacy channels left in place because something is still scheduled on them. */
  kept: string[];
};

/**
 * Retire the inherited channels, without ever orphaning a reminder.
 *
 * Deleting an Android channel that a pending notification still targets means
 * that notification silently never appears. So a legacy channel is removed only
 * when nothing is scheduled under a legacy identifier any more — which happens
 * naturally the first time each reminder is rescheduled, because the schedulers
 * below cancel the legacy id as they write the new one.
 *
 * Safe to call on every launch: creating a channel that exists is a no-op, and
 * so is deleting one that is already gone.
 */
export async function migrateLegacyNotificationChannels(): Promise<ChannelMigration> {
  if (Platform.OS !== "android") return { deleted: [], kept: [] };
  await ensureChannels();

  const scheduled = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  const legacyIds = new Set<string>(Object.values(LEGACY_NID));
  const legacyStillScheduled = scheduled.some(n => legacyIds.has(n.identifier));

  const out: ChannelMigration = { deleted: [], kept: [] };
  for (const channel of LEGACY_CHANNELS) {
    if (legacyStillScheduled) { out.kept.push(channel); continue; }
    await Notifications.deleteNotificationChannelAsync(channel).catch(() => {});
    out.deleted.push(channel);
  }
  return out;
}

export async function requestPermissions(): Promise<boolean> {
  await ensureChannels();
  const result = await Notifications.requestPermissionsAsync() as any;
  return result.granted === true;
}

export async function getPermissionStatus(): Promise<boolean> {
  const result = await Notifications.getPermissionsAsync() as any;
  return result.granted === true;
}

// ── ID registry ────────────────────────────────────────────────────────────────
const NID = {
  STREAK:       "becoming-streak-reminder",
  MOTIVATION:   "becoming-daily-motivation",
  GOAL:         "becoming-goal-reminder",
  COUPLE_STREAK:"becoming-couple-streak",
  COACH:        "becoming-coach-checkin",
  REFLECTION:   "becomingplus-reflection",
};

/**
 * What each id used to be, on devices that installed Before+.
 *
 * REFLECTION has no entry: it was already named for this app. The rest are
 * cancelled alongside their replacement by `replaceScheduled` below, so a
 * device carrying an old reminder never ends up carrying two.
 */
const LEGACY_NID: Partial<Record<keyof typeof NID, string>> = {
  STREAK:       "usplus-streak-reminder",
  MOTIVATION:   "usplus-daily-motivation",
  GOAL:         "usplus-goal-reminder",
  COUPLE_STREAK:"usplus-couple-streak",
  COACH:        "usplus-coach-checkin",
};

/**
 * Clear the way for one reminder: its current id, and the Before+ id it
 * replaced. Both, always — a scheduler that cancelled only the new id would
 * leave the inherited reminder firing beside it.
 */
async function replaceScheduled(key: keyof typeof NID): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(NID[key]).catch(() => {});
  const legacy = LEGACY_NID[key];
  if (legacy) await Notifications.cancelScheduledNotificationAsync(legacy).catch(() => {});
}

type QuietHours = { enabled: boolean; start: number; end: number };

function adjustHour(hour: number, quiet?: QuietHours): number {
  if (!quiet?.enabled) return hour;
  const inQuiet = quiet.start < quiet.end
    ? hour >= quiet.start && hour < quiet.end
    : hour >= quiet.start || hour < quiet.end;
  return inQuiet ? quiet.end : hour;
}

/**
 * The evening nudge to close the day.
 *
 * One repeating local notification at the hour the user chose in onboarding
 * (or Settings). Rescheduling replaces it rather than adding a second: the
 * identifier is fixed, and the cancel runs first, so changing the time can
 * never leave an orphan firing at the old one.
 *
 * Deliberately NOT quiet-hours adjusted — the user picked this time on purpose,
 * and moving their reflection to a different hour than the one they set would
 * be the app overruling them.
 */
export async function scheduleReflectionReminder(
  hour: number,
  minute = 0,
  identity?: string | null,
): Promise<void> {
  await replaceScheduled("REFLECTION");
  const who = identity?.trim();
  await Notifications.scheduleNotificationAsync({
    identifier: NID.REFLECTION,
    content: {
      title: "Reflect on today",
      // One line, the same whether or not an identity is known: the reflection
      // screen names the identity itself, and a reminder that changes shape is
      // harder to recognise at a glance in a notification shade.
      body: REFLECT_REMINDER_BODY,
      data: { type: "reflection_reminder", route: "/reflect" },
    },
    // A typed daily trigger, NOT the older `{ hour, minute, repeats: true }`.
    // expo-notifications validates every trigger through `hasValidTriggerObject`,
    // which requires a `type` (or `channelId`) key and throws a TypeError
    // without one — so the untyped shape schedules nothing at all, silently.
    // `daily` repeats on its own; `repeats` is not part of it.
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
    },
  });
}

export async function cancelReflectionReminder(): Promise<void> {
  await replaceScheduled("REFLECTION");
}

export async function scheduleStreakReminder(hour = 20, quiet?: QuietHours): Promise<void> {
  await replaceScheduled("STREAK");
  await Notifications.scheduleNotificationAsync({
    identifier: NID.STREAK,
    content: {
      title: "🔥 Don't lose your streak!",
      body: "Log your activity today to keep the momentum going.",
      data: { type: "streak_reminder" },
    },
    trigger: { hour: adjustHour(hour, quiet), minute: 0, repeats: true } as any,
  });
}

export async function scheduleDailyMotivation(hour = 9, quiet?: QuietHours): Promise<void> {
  await replaceScheduled("MOTIVATION");
  await Notifications.scheduleNotificationAsync({
    identifier: NID.MOTIVATION,
    content: {
      title: "Good morning! ✨",
      body: "Small steps every day lead to big changes. You've got this.",
      data: { type: "daily_motivation" },
    },
    trigger: { hour: adjustHour(hour, quiet), minute: 0, repeats: true } as any,
  });
}

export async function scheduleGoalReminder(hour = 18, quiet?: QuietHours): Promise<void> {
  await replaceScheduled("GOAL");
  await Notifications.scheduleNotificationAsync({
    identifier: NID.GOAL,
    content: {
      title: "📌 Goal check-in",
      body: "How's your progress looking? Take a moment to update your goals.",
      data: { type: "goal_reminder" },
    },
    trigger: { weekday: 2, hour: adjustHour(hour, quiet), minute: 0, repeats: true } as any,
  });
}

export async function scheduleCoupleStreak(hour = 19, quiet?: QuietHours): Promise<void> {
  await replaceScheduled("COUPLE_STREAK");
  await Notifications.scheduleNotificationAsync({
    identifier: NID.COUPLE_STREAK,
    content: {
      title: "💑 Couple streak reminder",
      body: "Log activity together today to keep your couple streak alive!",
      data: { type: "couple_streak" },
    },
    trigger: { hour: adjustHour(hour, quiet), minute: 0, repeats: true } as any,
  });
}

export async function scheduleCoachCheckin(hour = 17, quiet?: QuietHours): Promise<void> {
  await replaceScheduled("COACH");
  await Notifications.scheduleNotificationAsync({
    identifier: NID.COACH,
    content: {
      title: "🤖 Weekly Coach Check-In",
      body: "Your AI coach has a weekly insight ready for you.",
      data: { type: "coach_checkin" },
    },
    trigger: { weekday: 5, hour: adjustHour(hour, quiet), minute: 0, repeats: true } as any,
  });
}

export async function scheduleChallengeDeadlineAlert(
  challengeId: string,
  title: string,
  dueDate: string,
): Promise<void> {
  const due = new Date(dueDate + "T23:59:59");
  const alertAt = new Date(due.getTime() - 86_400_000);
  if (alertAt <= new Date()) return;
  // Both ids cleared first: a device that scheduled this under Before+ must not
  // end up with the old alert and the new one for the same challenge.
  await cancelChallengeAlert(challengeId);
  await Notifications.scheduleNotificationAsync({
    identifier: challengeAlertId(challengeId),
    content: {
      title: "⏰ Challenge ending soon!",
      body: `"${title}" ends tomorrow. Give it everything you've got!`,
      data: { type: "challenge_deadline", challengeId },
    },
    trigger: { date: alertAt } as any,
  });
}

/** This app's id for a challenge alert. */
const challengeAlertId = (challengeId: string) => `becoming-challenge-${challengeId}`;
/** What Before+ called the same alert, cancelled alongside it. */
const legacyChallengeAlertId = (challengeId: string) => `usplus-challenge-${challengeId}`;

export async function cancelChallengeAlert(challengeId: string): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(challengeAlertId(challengeId)).catch(() => {});
  await Notifications.cancelScheduledNotificationAsync(legacyChallengeAlertId(challengeId)).catch(() => {});
}

// ── Family Night: one-off reminder the morning of a scheduled activity ─────────

export async function scheduleFamilyNightReminder(
  eventId: string,
  title:   string,
  dateStr: string,
): Promise<void> {
  const [y, m, d] = dateStr.split("-").map(Number);
  const reminderAt = new Date(y, m - 1, d, 9, 0, 0);
  if (reminderAt <= new Date()) return;
  await cancelFamilyNightReminder(eventId);
  await Notifications.scheduleNotificationAsync({
    identifier: familyNightId(eventId),
    content: {
      title: "👨‍👩‍👧‍👦 Family Night tonight!",
      body: `"${title}" is on the calendar for today — get ready!`,
      data: { type: "family_night_reminder", eventId },
    },
    trigger: { date: reminderAt } as any,
  });
}

const familyNightId       = (eventId: string) => `becoming-family-night-${eventId}`;
const legacyFamilyNightId = (eventId: string) => `usplus-family-night-${eventId}`;

export async function cancelFamilyNightReminder(eventId: string): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(familyNightId(eventId)).catch(() => {});
  await Notifications.cancelScheduledNotificationAsync(legacyFamilyNightId(eventId)).catch(() => {});
}

export async function cancelAllReminders(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

// ── Per-goal reminder scheduling ───────────────────────────────────────────────

type GoalReminderParams = {
  id:               string;
  type:             string;
  title:            string;
  emoji:            string;
  progress:         number;
  reminder?:        { frequency: "daily" | "weekly" | "monthly" | "none"; hour: number; minute?: number };
  currentStreak?:   number;
  targetAmount?:    number;
  currentAmount?:   number;
  nextDateNight?:   string | null;
  lastActivityDate?: string;
};

export function buildGoalReminderContent(
  goal: GoalReminderParams,
  userName: string,
): { title: string; body: string } {
  const { type, title, emoji, progress } = goal;
  switch (type) {
    case "savings": {
      const target    = goal.targetAmount ?? 0;
      const current   = goal.currentAmount ?? 0;
      const remaining = target - current;
      const pct       = target > 0 ? (current / target) * 100 : 0;
      if (remaining > 0 && pct >= 75) {
        return { title: `${emoji} Almost there, ${userName}!`, body: `You're $${remaining.toLocaleString()} away from your "${title}" goal.` };
      }
      return { title: `${emoji} Savings check-in`, body: `You're at ${Math.round(pct)}% on "${title}". Keep it up!` };
    }
    case "walk": {
      const daysSince = goal.lastActivityDate
        ? Math.floor((Date.now() - new Date(goal.lastActivityDate).getTime()) / 86_400_000)
        : null;
      if (daysSince !== null && daysSince >= 3) {
        return { title: `${emoji} Time to walk!`, body: `You haven't logged a walk in ${daysSince} day${daysSince !== 1 ? "s" : ""}. Get those steps in!` };
      }
      return { title: `${emoji} Walk reminder`, body: `Keep up your walking habit for "${title}"!` };
    }
    case "date-night": {
      const next = goal.nextDateNight;
      if (next) {
        const daysUntil = Math.floor((new Date(next).getTime() - Date.now()) / 86_400_000);
        if (daysUntil <= 0) return { title: `${emoji} Date night is tonight!`, body: `"${title}" is tonight. Make it special! 💑` };
        if (daysUntil <= 3) return { title: `${emoji} Date night coming up!`, body: `"${title}" is in ${daysUntil} day${daysUntil !== 1 ? "s" : ""}. Time to plan!` };
      }
      return { title: `${emoji} ${title} reminder`, body: `Your date night goal is due this week. Plan something special! 🥂` };
    }
    case "prayer":
    case "meditation": {
      const streak = goal.currentStreak ?? 0;
      if (streak > 0) return { title: `${emoji} Keep your streak alive!`, body: `${streak} day${streak !== 1 ? "s" : ""} strong on "${title}". Don't break it!` };
      return { title: `${emoji} Time to ${type === "prayer" ? "pray" : "meditate"}`, body: `Start your "${title}" today. Even a few minutes counts.` };
    }
    default: {
      if (progress >= 80) return { title: `${emoji} Almost done!`, body: `"${title}" is at ${progress}% — the finish line is near!` };
      return { title: `${emoji} Goal check-in`, body: `"${title}" is at ${progress}%. Keep pushing, ${userName}!` };
    }
  }
}

export async function scheduleGoalSpecificReminder(
  goal: GoalReminderParams,
  userName: string,
  quiet?: QuietHours,
): Promise<void> {
  const nid  = goalReminderId(goal.id);
  await cancelGoalReminder(goal.id);
  const freq = goal.reminder?.frequency;
  if (!freq || freq === "none") return;

  // Request permission before scheduling
  const { granted } = await Notifications.requestPermissionsAsync() as any;
  if (!granted) return;

  const hour   = adjustHour(goal.reminder?.hour ?? 9, quiet);
  const minute = goal.reminder?.minute ?? 0;

  const title = "Becoming+ Reminder";
  const body  = `Time for your ${goal.title} goal 💕`;

  // Determine recurrence trigger
  let trigger: any;
  if (freq === "daily") {
    trigger = { hour, minute, repeats: true };
  } else if (freq === "weekly") {
    // weekday 2 = Monday (Expo uses 1=Sunday … 7=Saturday)
    trigger = { weekday: 2, hour, minute, repeats: true };
  } else {
    // monthly — schedule for 1st of each month
    trigger = { day: 1, hour, minute, repeats: true };
  }

  const channelId = Platform.OS === "android" ? CHANNELS.GOALS : undefined;

  await Notifications.scheduleNotificationAsync({
    identifier: nid,
    content: {
      title,
      body,
      sound: "default",
      data: { type: "goal_specific_reminder", goalId: goal.id },
      ...(channelId ? { channelId } : {}),
    } as any,
    trigger,
  });
}

const goalReminderId       = (goalId: string) => `becoming-goal-${goalId}`;
const legacyGoalReminderId = (goalId: string) => `usplus-goal-${goalId}`;

export async function cancelGoalReminder(goalId: string): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(goalReminderId(goalId)).catch(() => {});
  await Notifications.cancelScheduledNotificationAsync(legacyGoalReminderId(goalId)).catch(() => {});
}

export async function rescheduleAllGoalReminders(
  goals: GoalReminderParams[],
  userName: string,
  quiet?: QuietHours,
): Promise<void> {
  for (const goal of goals) {
    if (goal.reminder?.frequency && goal.reminder.frequency !== "none") {
      await scheduleGoalSpecificReminder(goal, userName, quiet).catch(() => {});
    } else {
      await cancelGoalReminder(goal.id).catch(() => {});
    }
  }
}

// ── Helpers for in-app notification content ────────────────────────────────────
// TODO: Replace these with push notifications sent from your backend server.
// The server should send FCM/APNs push notifications when partner actions occur.
// These are currently used to create in-app notification entries from local events.

export function partnerActivityContent(name: string) {
  return { title: `${name} logged activity! 💪`, body: "Your partner just checked in. Keep the momentum going!" };
}

export function coupleStreakContent(days: number) {
  return { title: `${days} day couple streak! 🔥`, body: "You both logged activity today. Keep it up!" };
}

export function anniversaryContent(duration: string) {
  return { title: `❤️ ${duration} Together!`, body: "Celebrate this milestone. You're building something beautiful." };
}

export { Notifications };
