// ── Communication Exercises — content bank ────────────────────────────────────
// Short, guided, in-person exercises. The phone only narrates steps and (when
// relevant) keeps time — there is no chat, no typing, no AI. Couples talk;
// the app just paces the moment.

import { Ionicons } from "@expo/vector-icons";

export type ExerciseStep = {
  instruction:  string;
  durationSec?: number; // present when this step should show a countdown
};

export type CommunicationExercise = {
  id:           string;
  label:        string;
  icon:         keyof typeof Ionicons.glyphMap;
  color:        string;
  description:  string;
  estMinutes:   number;
  intro:        string;
  steps:        ExerciseStep[];
};

export const COMMUNICATION_EXERCISES: CommunicationExercise[] = [
  {
    id: "active-listening", label: "Active Listening", icon: "ear-outline", color: "#14B8A6", estMinutes: 5,
    description: "Practice truly hearing each other, one turn at a time.",
    intro: "One of you speaks, the other only listens — no interrupting, no fixing, just presence.",
    steps: [
      { instruction: "Decide who will speak first." },
      { instruction: "Speaker: share what's on your mind. Listener: just listen — no comments yet.", durationSec: 120 },
      { instruction: "Listener: reflect back what you heard, in your own words." },
      { instruction: "Now switch roles.", durationSec: 120 },
      { instruction: "New listener: reflect back what you heard." },
    ],
  },
  {
    id: "speaker-listener", label: "Speaker / Listener", icon: "swap-horizontal-outline", color: "#6366F1", estMinutes: 6,
    description: "A structured way to talk about something sensitive without it becoming an argument.",
    intro: "One partner holds the floor at a time. Use \"I feel...\" statements, not \"You always...\".",
    steps: [
      { instruction: "Speaker: share what's on your mind, using \"I\" statements.", durationSec: 180 },
      { instruction: "Listener: paraphrase back what you heard — no defending, no rebutting." },
      { instruction: "Speaker: confirm — did they get it right?" },
      { instruction: "Switch roles.", durationSec: 180 },
      { instruction: "New listener: paraphrase back what you heard." },
    ],
  },
  {
    id: "appreciation", label: "Appreciation Exercise", icon: "heart-outline", color: "#EC4899", estMinutes: 4,
    description: "Take turns naming what you appreciate about each other.",
    intro: "Nothing to fix here — just say the good things out loud.",
    steps: [
      { instruction: "Partner 1: share three things you appreciate about your partner right now.", durationSec: 90 },
      { instruction: "Partner 2: share three things you appreciate about your partner right now.", durationSec: 90 },
      { instruction: "Sit for a moment in that feeling before you move on." },
    ],
  },
  {
    id: "weekly-check-in", label: "Weekly Check-In", icon: "calendar-outline", color: "#22C55E", estMinutes: 8,
    description: "A regular rhythm for staying connected — what's working, what needs attention.",
    intro: "Talk through each prompt together, out loud, at your own pace.",
    steps: [
      { instruction: "What was the best part of our week?" },
      { instruction: "What was the hardest part of our week?" },
      { instruction: "Is there anything unresolved between us right now?" },
      { instruction: "What do we need more of this week — time, help, affection, space?" },
      { instruction: "What's one thing we're looking forward to together?" },
    ],
  },
  {
    id: "five-minute-gratitude", label: "Five Minute Gratitude", icon: "sunny-outline", color: "#EAB308", estMinutes: 5,
    description: "Five minutes, that's it — just naming what you're grateful for, together.",
    intro: "Take turns sharing anything you're grateful for — each other, your life, anything at all.",
    steps: [
      { instruction: "Take turns sharing what you're grateful for. Keep going until time is up.", durationSec: 300 },
    ],
  },
  {
    id: "repair-conversation", label: "Repair Conversation", icon: "bandage-outline", color: "#F97316", estMinutes: 7,
    description: "For after a disagreement — a structured way to reconnect and repair.",
    intro: "Slow down. This isn't about winning — it's about understanding each other again.",
    steps: [
      { instruction: "Both of you: take a slow breath together.", durationSec: 30 },
      { instruction: "Whoever was hurt: share how you felt, without blame.", durationSec: 120 },
      { instruction: "Other partner: reflect back what you heard — no defending yet." },
      { instruction: "Other partner: share your side, if you'd like.", durationSec: 120 },
      { instruction: "Both: name one thing you'll each do differently next time." },
      { instruction: "End with a hug, or another small gesture of care." },
    ],
  },
];

export function getExercise(id: string): CommunicationExercise | undefined {
  return COMMUNICATION_EXERCISES.find(e => e.id === id);
}
