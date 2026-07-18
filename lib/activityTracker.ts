import type { Goal } from "../context/GoalsContext";

export type ActivityType =
  | "devotional"         // completing scripture / devotional reading
  | "prayer"             // completing a prayer together
  | "walk"               // logging a walk
  | "workout"            // any fitness activity
  | "dateNight"          // completing a date (triggers confirmation flow separately)
  | "savingsDeposit"     // adding money toward a savings goal
  | "taskCompleted"      // completing a household/shared task
  | "challengeCompleted";// completing a challenge

// Tags that each activity type matches against on custom goals
const ACTIVITY_TAG_MAP: Record<ActivityType, string[]> = {
  devotional:         ["devotional", "devotion", "bible", "scripture", "faith", "reading", "worship", "study"],
  prayer:             ["prayer", "pray", "faith"],
  walk:               ["walk", "walking", "steps"],
  workout:            ["fitness", "workout", "exercise", "gym", "run", "running", "strength"],
  dateNight:          ["date", "romance", "relationship", "together"],
  savingsDeposit:     ["saving", "savings", "money", "financial"],
  taskCompleted:      ["chore", "household", "task", "clean", "home", "workload"],
  challengeCompleted: ["challenge", "compete", "fitness", "workout", "goal"],
};

/**
 * Returns true if completing this activity type should auto-check-in this goal.
 *
 * Matching priority:
 *  1. Custom `tags` on the goal (if any) — checked against the activity's tag map
 *  2. Goal type + title keyword matching
 *
 * dateNight and savingsDeposit are excluded from auto-check-in (they require
 * partner confirmation / explicit amounts respectively).
 */
export function goalMatchesActivity(goal: Goal, activity: ActivityType): boolean {
  if (goal.archived || goal.paused) return false;

  // 1. Tags-based matching (custom goals with explicit tags)
  if (goal.tags && goal.tags.length > 0) {
    const relevantTags = ACTIVITY_TAG_MAP[activity] ?? [];
    if (goal.tags.some(t => relevantTags.includes(t.toLowerCase()))) {
      // Savings and dateNight still need their own flows even if tagged
      if (activity === "savingsDeposit" || activity === "dateNight") return false;
      return true;
    }
  }

  // 2. Type + title keyword matching
  switch (activity) {
    case "devotional":
      return (
        (goal.type === "prayer" || goal.type === "meditation") &&
        /devotion|scripture|bible|faith|reading|worship|study/i.test(goal.title)
      ) || (
        goal.type === "standard" &&
        /devotion|scripture|bible|faith/i.test(goal.title)
      );

    case "prayer":
      return (
        (goal.type === "prayer" || goal.type === "meditation") &&
        /pray/i.test(goal.title)
      ) || (
        goal.type === "standard" &&
        /pray/i.test(goal.title)
      );

    case "walk":
      return goal.type === "walk";

    case "workout":
      return (
        (goal.type === "standard" || goal.type === "meditation") &&
        /workout|fitness|exercise|gym|run/i.test(goal.title)
      );

    case "challengeCompleted":
      return (
        goal.type === "standard" &&
        /challenge|compete|fitness|workout/i.test(goal.title)
      );

    case "taskCompleted":
      return (
        goal.type === "standard" &&
        /chore|household|task|clean/i.test(goal.title)
      );

    // These activity types use dedicated confirmation/amount flows — not auto-check-in
    case "dateNight":
    case "savingsDeposit":
      return false;

    default:
      return false;
  }
}
