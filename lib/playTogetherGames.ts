import { PlayGameType } from "../context/GameSessionContext";
import { WOULD_YOU_RATHER } from "./playTogetherContent/wouldYouRather";
import { THIS_OR_THAT } from "./playTogetherContent/thisOrThat";
import { NEVER_HAVE_I_EVER } from "./playTogetherContent/neverHaveIEver";
import { MOST_LIKELY_TO } from "./playTogetherContent/mostLikelyTo";

// Shared metadata for Play Together's 5 instant conversation games — used by
// the launch point (app/grow-together-category.tsx), the setup screen
// (app/play-game-setup.tsx), and the universal session screen
// (app/play-game-session.tsx).

export const PLAY_GAME_META: Record<PlayGameType, {
  label: string; icon: string; emoji: string; color: string; total: number;
  // One sentence shown on the setup screen — not the in-game intro copy.
  description: string;
  // Truth or Dare has no structured picks to compare, so it skips the
  // Answer Separately / Play Together setup screen entirely and launches
  // straight in, same as before.
  hasComparison: boolean;
}> = {
  would_you_rather:  {
    label: "Would You Rather", icon: "shuffle-outline", emoji: "🤔", color: "#6366F1",
    total: WOULD_YOU_RATHER.length, hasComparison: true,
    description: "Pick between two options each round, then see how many you both chose the same.",
  },
  this_or_that: {
    label: "This or That", icon: "swap-horizontal-outline", emoji: "⚡️", color: "#F97316",
    total: THIS_OR_THAT.length, hasComparison: true,
    description: "Quick-fire picks — see how many of your instincts match.",
  },
  never_have_i_ever: {
    label: "Never Have I Ever", icon: "hand-right-outline", emoji: "🙊", color: "#EC4899",
    total: NEVER_HAVE_I_EVER.length, hasComparison: true,
    description: "Answer honestly, then compare what you have — and haven't — done.",
  },
  most_likely: {
    label: "Most Likely To...", icon: "podium-outline", emoji: "🏆", color: "#22C55E",
    total: MOST_LIKELY_TO.length, hasComparison: true,
    description: "Vote on who's more likely for each prompt, then see where you agree.",
  },
  truth_or_dare: {
    label: "Truth or Dare (Relationship Edition)", icon: "flame-outline", emoji: "🔥", color: "#EF4444",
    total: 5, hasComparison: false,
    description: "Truths and dares built to bring you closer — no comparing answers, just doing them together.",
  },
};

export const PLAY_GAME_ORDER: PlayGameType[] = ["would_you_rather", "this_or_that", "never_have_i_ever", "most_likely", "truth_or_dare"];
