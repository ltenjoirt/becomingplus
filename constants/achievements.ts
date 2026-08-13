// Centralized achievement/badge definitions — the single source of truth for
// what badges exist and when they're earned. Previously this list lived
// inline inside app/(tabs)/us.tsx with no way for other screens (or a
// "newly unlocked" celebration) to reference it.

export type Badge = {
  id:    string;
  emoji: string;
  label: string;
  desc:  string;
};

export const ACHIEVEMENTS: Badge[] = [
  { id: "streak_7",       emoji: "🔥", label: "7-Day Streak",   desc: "7 days of consistent activity" },
  { id: "goal_getter",    emoji: "💪", label: "Goal Getter",    desc: "Completed your first goal" },
  { id: "challenge_won",  emoji: "🏆", label: "Challenge Won",  desc: "Won your first challenge" },
  { id: "date_night",     emoji: "❤️", label: "Date Night",     desc: "Completed your first date plan" },
  { id: "streak_30",      emoji: "🌟", label: "Month Strong",   desc: "30 days of consistent activity" },
  { id: "goal_crusher",   emoji: "🎯", label: "Goal Crusher",   desc: "Completed 5 shared goals" },
  { id: "streak_100",     emoji: "🔗", label: "Unstoppable",    desc: "100-day streak together" },
  { id: "streak_365",     emoji: "💍", label: "Becoming+ Legend",       desc: "365-day streak — legendary" },
  { id: "verse_master",   emoji: "📖", label: "Verse Master",   desc: "Completed 5 Verse Duels together" },
  { id: "bible_scholar",  emoji: "📚", label: "Bible Scholar",  desc: "Completed 5 Bible Trivia duels" },
  { id: "chore_champion", emoji: "🧹", label: "Chore Champion", desc: "Won 3 Chore Races" },
];

export type AchievementStats = {
  streakPersonal:      number;
  goalsCompleted:      number;
  challengesWonCount:  number;
  datesCompletedCount: number;
  verseDuelsCompleted: number;
  triviaCompleted:     number;
  choreRacesWon:       number;
};

export function isEarned(id: string, s: AchievementStats): boolean {
  switch (id) {
    case "streak_7":       return s.streakPersonal >= 7;
    case "goal_getter":    return s.goalsCompleted >= 1;
    case "challenge_won":  return s.challengesWonCount >= 1;
    case "date_night":     return s.datesCompletedCount >= 1;
    case "streak_30":      return s.streakPersonal >= 30;
    case "goal_crusher":   return s.goalsCompleted >= 5;
    case "streak_100":     return s.streakPersonal >= 100;
    case "streak_365":     return s.streakPersonal >= 365;
    case "verse_master":   return s.verseDuelsCompleted >= 5;
    case "bible_scholar":  return s.triviaCompleted >= 5;
    case "chore_champion": return s.choreRacesWon >= 3;
    default:               return false;
  }
}

export function computeEarnedBadgeIds(s: AchievementStats): string[] {
  return ACHIEVEMENTS.filter(b => isEarned(b.id, s)).map(b => b.id);
}
