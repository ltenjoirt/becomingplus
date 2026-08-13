import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export async function requestPermissions(): Promise<boolean> {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("usplus-goals", {
      name: "Becoming+ Goal Reminders",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      sound: "default",
    } as any);
    await Notifications.setNotificationChannelAsync("usplus-default", {
      name: "Becoming+",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const result = await Notifications.requestPermissionsAsync() as any;
  return result.granted === true;
}

export async function getPermissionStatus(): Promise<boolean> {
  const result = await Notifications.getPermissionsAsync() as any;
  return result.granted === true;
}

// ── ID registry ────────────────────────────────────────────────────────────────
const NID = {
  STREAK:       "usplus-streak-reminder",
  MOTIVATION:   "usplus-daily-motivation",
  GOAL:         "usplus-goal-reminder",
  COUPLE_STREAK:"usplus-couple-streak",
  COACH:        "usplus-coach-checkin",
  REFLECTION:   "becomingplus-reflection",
};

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
  await Notifications.cancelScheduledNotificationAsync(NID.REFLECTION).catch(() => {});
  const who = identity?.trim();
  await Notifications.scheduleNotificationAsync({
    identifier: NID.REFLECTION,
    content: {
      title: "Close the day",
      // Names the identity when there is one — a reminder about the day they
      // actually built lands differently from a generic prompt.
      body: who ? `You chose ${who} today. How did you live it?` : "How did today go?",
      data: { type: "reflection_reminder" },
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
  await Notifications.cancelScheduledNotificationAsync(NID.REFLECTION).catch(() => {});
}

export async function scheduleStreakReminder(hour = 20, quiet?: QuietHours): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(NID.STREAK).catch(() => {});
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
  await Notifications.cancelScheduledNotificationAsync(NID.MOTIVATION).catch(() => {});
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
  await Notifications.cancelScheduledNotificationAsync(NID.GOAL).catch(() => {});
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
  await Notifications.cancelScheduledNotificationAsync(NID.COUPLE_STREAK).catch(() => {});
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
  await Notifications.cancelScheduledNotificationAsync(NID.COACH).catch(() => {});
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
  await Notifications.scheduleNotificationAsync({
    identifier: `usplus-challenge-${challengeId}`,
    content: {
      title: "⏰ Challenge ending soon!",
      body: `"${title}" ends tomorrow. Give it everything you've got!`,
      data: { type: "challenge_deadline", challengeId },
    },
    trigger: { date: alertAt } as any,
  });
}

export async function cancelChallengeAlert(challengeId: string): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(`usplus-challenge-${challengeId}`).catch(() => {});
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
  await Notifications.scheduleNotificationAsync({
    identifier: `usplus-family-night-${eventId}`,
    content: {
      title: "👨‍👩‍👧‍👦 Family Night tonight!",
      body: `"${title}" is on the calendar for today — get ready!`,
      data: { type: "family_night_reminder", eventId },
    },
    trigger: { date: reminderAt } as any,
  });
}

export async function cancelFamilyNightReminder(eventId: string): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(`usplus-family-night-${eventId}`).catch(() => {});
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
  const nid  = `usplus-goal-${goal.id}`;
  await Notifications.cancelScheduledNotificationAsync(nid).catch(() => {});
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

  const channelId = Platform.OS === "android" ? "usplus-goals" : undefined;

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

export async function cancelGoalReminder(goalId: string): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(`usplus-goal-${goalId}`).catch(() => {});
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
