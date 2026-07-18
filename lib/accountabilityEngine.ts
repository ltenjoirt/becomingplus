export type Nudge = {
  goalId: string;
  title:  string;
  body:   string;
  type:   string;
};

type GoalSnap = {
  id:               string;
  type:             string;
  title:            string;
  emoji:            string;
  progress:         number;
  lastActivityDate?: string;
  currentStreak?:   number;
  targetAmount?:    number;
  currentAmount?:   number;
  nextDateNight?:   string | null;
};

export function generateNudges(goals: GoalSnap[]): Nudge[] {
  const nudges: Nudge[] = [];

  for (const goal of goals) {
    if (goal.progress >= 100) continue;

    const daysSince = goal.lastActivityDate
      ? Math.floor((Date.now() - new Date(goal.lastActivityDate).getTime()) / 86_400_000)
      : null;

    switch (goal.type) {
      case "savings": {
        const target    = goal.targetAmount ?? 0;
        const current   = goal.currentAmount ?? 0;
        const remaining = target - current;
        const pct       = target > 0 ? (current / target) * 100 : 0;
        if (remaining > 0 && pct >= 75) {
          nudges.push({
            goalId: goal.id, type: "goal_accountability",
            title: `${goal.emoji} So close!`,
            body:  `You're $${remaining.toLocaleString()} away from your "${goal.title}" goal.`,
          });
        } else if (daysSince !== null && daysSince >= 14) {
          nudges.push({
            goalId: goal.id, type: "goal_accountability",
            title: `${goal.emoji} Don't forget your savings goal`,
            body:  `It's been ${daysSince} days since you contributed to "${goal.title}". Every bit counts!`,
          });
        }
        break;
      }
      case "walk": {
        if (daysSince !== null && daysSince >= 4) {
          nudges.push({
            goalId: goal.id, type: "goal_accountability",
            title: `${goal.emoji} Time to walk!`,
            body:  `You haven't logged a walk in ${daysSince} day${daysSince !== 1 ? "s" : ""}. Get those steps in!`,
          });
        }
        break;
      }
      case "date-night": {
        const next = goal.nextDateNight;
        if (next) {
          const daysUntil = Math.floor((new Date(next).getTime() - Date.now()) / 86_400_000);
          if (daysUntil >= 0 && daysUntil <= 2) {
            nudges.push({
              goalId: goal.id, type: "goal_accountability",
              title: `${goal.emoji} Date night coming up!`,
              body: daysUntil === 0
                ? `Your Date Night is today! Make it count 💑`
                : `"${goal.title}" is in ${daysUntil} day${daysUntil !== 1 ? "s" : ""}. Plan something special!`,
            });
          }
        } else if (daysSince !== null && daysSince >= 14) {
          nudges.push({
            goalId: goal.id, type: "goal_accountability",
            title: `${goal.emoji} Date night overdue`,
            body:  `It's been ${daysSince} days since your last date night. Schedule one this week!`,
          });
        }
        break;
      }
      case "prayer":
      case "meditation": {
        if (daysSince !== null && daysSince >= 3) {
          const streak = goal.currentStreak ?? 0;
          nudges.push({
            goalId: goal.id, type: "goal_accountability",
            title: `${goal.emoji} Your streak needs you!`,
            body: streak > 0
              ? `You haven't checked in on "${goal.title}" in ${daysSince} days. Your ${streak}-day streak is at risk!`
              : `You haven't done "${goal.title}" in ${daysSince} days. Get back on track!`,
          });
        }
        break;
      }
      default: {
        if (daysSince !== null && daysSince >= 7) {
          nudges.push({
            goalId: goal.id, type: "goal_accountability",
            title: `${goal.emoji} Goal check-in`,
            body:  `"${goal.title}" is at ${goal.progress}%. You haven't updated it in ${daysSince} days — keep going!`,
          });
        }
        break;
      }
    }
  }

  return nudges;
}
