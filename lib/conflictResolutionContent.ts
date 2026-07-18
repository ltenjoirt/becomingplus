// ── Conflict Resolution — content bank ────────────────────────────────────────
// One guided, linear flow (not a menu of exercises) — the phone is a neutral
// coach only: no blame, no AI taking sides, no score keeping. It just paces a
// couple through a calmer conversation after a disagreement.

export type ConflictStep = {
  id:           string;
  title:        string;
  instruction:  string;
  durationSec?: number;   // present for steps that should hold a moment (breathing, timed sharing)
  breathing?:   boolean;  // shows the calming breathing animation instead of a plain timer
  optional?:    boolean;  // shows a "Skip This Step" affordance
};

export const CONFLICT_RESOLUTION_STEPS: ConflictStep[] = [
  {
    id: "pause-breathe", title: "Pause & Breathe",
    instruction: "Before anything else, just breathe together for a moment.",
    durationSec: 30, breathing: true,
  },
  {
    id: "how-feeling", title: "How Are You Feeling?",
    instruction: "Each of you: name the feeling underneath the frustration — not the story, just the feeling.",
  },
  {
    id: "what-happened", title: "What Happened?",
    instruction: "Take turns sharing what happened, from your own perspective, using \"I\" statements — not \"you always\" or \"you never\".",
    durationSec: 90,
  },
  {
    id: "what-heard", title: "What Did You Hear Your Partner Say?",
    instruction: "Reflect back what you heard, in your own words — no defending, no correcting yet. Just show them you heard it.",
  },
  {
    id: "what-need", title: "What Do You Need?",
    instruction: "Each of you: name one thing you need right now — from your partner, or for yourself.",
  },
  {
    id: "find-solution", title: "Find a Solution Together",
    instruction: "Brainstorm one small, concrete step forward you can both agree on right now.",
  },
  {
    id: "forgiveness", title: "Forgiveness",
    instruction: "Take a moment to let it go. If you're ready, say it out loud: \"I forgive you.\"",
    durationSec: 20,
  },
  {
    id: "prayer", title: "Prayer Together",
    instruction: "If it's meaningful to you, take a moment to pray together — for your relationship, or for each other.",
    optional: true,
  },
  {
    id: "hug", title: "Hug Reminder",
    instruction: "End with a hug. Physical connection helps you both reset.",
    durationSec: 20,
  },
];
