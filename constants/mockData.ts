// ── Daily Focus Templates ─────────────────────────────────────────────────────
// These are UI suggestion templates, not user data. Completion state is local.

export const TODAYS_FOCUS = [
  {
    id: "1",
    title: "Workout",
    subtitle: "Shared goal · 45 mins",
    icon: "barbell-outline",
    completed: false,
    iconColor: "#F0427A",
    iconBg: "#F0427A15",
    type: "workout" as const,
  },
  {
    id: "2",
    title: "Devotional",
    subtitle: "Morning reflection",
    icon: "book-outline",
    completed: false,
    iconColor: "#8B5CF6",
    iconBg: "#8B5CF615",
    type: "devotional" as const,
  },
  {
    id: "3",
    title: "Date Night",
    subtitle: "Scheduled for 7:00 PM",
    icon: "wine-outline",
    completed: false,
    iconColor: "#F4724A",
    iconBg: "#F4724A15",
    type: "date-night" as const,
  },
];

export const SOLO_FOCUS = [
  {
    id: "s1",
    title: "Workout",
    subtitle: "Personal fitness · 30 mins",
    icon: "barbell-outline",
    completed: false,
    iconColor: "#F97316",
    iconBg: "#F9731615",
    type: "workout" as const,
  },
  {
    id: "s2",
    title: "Reflection",
    subtitle: "Mindfulness & journaling",
    icon: "leaf-outline",
    completed: false,
    iconColor: "#10B981",
    iconBg: "#10B98115",
    type: "devotional" as const,
  },
  {
    id: "s3",
    title: "Personal Goal",
    subtitle: "Track your progress",
    icon: "trophy-outline",
    completed: false,
    iconColor: "#8B5CF6",
    iconBg: "#8B5CF615",
    type: "date-night" as const,
  },
];

// ── Quick Actions (UI buttons, not data) ──────────────────────────────────────

export const QUICK_ACTIONS = [
  { id: "1", label: "Ask\nCoach", icon: "sparkles-outline", gradient: true },
  { id: "2", label: "Create\nGoal", icon: "flag-outline", gradient: false },
  { id: "3", label: "Challenge", icon: "trophy-outline", gradient: false },
  { id: "4", label: "Saved\nMeals", icon: "bookmark-outline", gradient: false },
  { id: "5", label: "Project", icon: "folder-outline", gradient: false },
];

// ── Coach (AI chat) ────────────────────────────────────────────────────────────

export type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sender?: string;
  suggestions?: string[];
  plan?: {
    title: string;
    items: { icon: string; color: string; label: string }[];
  };
  meal?: {
    name:          string;
    description?:  string;
    emoji?:        string;
    categories:    string[];
    protein?:      number;
    calories?:     number;
    prepTime?:     string;
    ingredients:   string[];
    instructions:  string[];
  };
};

export const INITIAL_COACH_MESSAGES: Message[] = [];

export const COACH_SUGGESTIONS = [
  { id: "1", label: "Create grocery list", icon: "cart-outline" },
  { id: "2", label: "Help us save money", icon: "wallet-outline" },
  { id: "3", label: "Plan a date night", icon: "heart-outline" },
];
