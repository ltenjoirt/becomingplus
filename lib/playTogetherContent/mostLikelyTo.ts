import type { RoundPrompt } from "../../components/RoundRevealGame";

// "right" label is a placeholder resolved to the actual partner name at
// render time by MostLikelyToGameScreen (content banks can't know player
// names ahead of time).
export const PARTNER_PLACEHOLDER = "__PARTNER__";

const ME      = { emoji: "❤️", label: "Me" };
const PARTNER = { emoji: "❤️", label: PARTNER_PLACEHOLDER };

export const MOST_LIKELY_TO: RoundPrompt[] = [
  { id: "mlt1",  prompt: "Who's more likely to lose their keys? 🔑",                left: ME, right: PARTNER },
  { id: "mlt2",  prompt: "Who's more likely to fall asleep first on movie night? 😴", left: ME, right: PARTNER },
  { id: "mlt3",  prompt: "Who's more likely to burn dinner? 🔥",                     left: ME, right: PARTNER },
  { id: "mlt4",  prompt: "Who's more likely to cry at a wedding? 😭",                left: ME, right: PARTNER },
  { id: "mlt5",  prompt: "Who's more likely to plan the perfect surprise? 🎉",       left: ME, right: PARTNER },
  { id: "mlt6",  prompt: "Who's more likely to hit snooze five times? ⏰",           left: ME, right: PARTNER },
  { id: "mlt7",  prompt: "Who's more likely to start a random dance party? 💃",       left: ME, right: PARTNER },
  { id: "mlt8",  prompt: "Who's more likely to forget an anniversary? 📅",           left: ME, right: PARTNER },
  { id: "mlt9",  prompt: "Who's more likely to win an argument with logic alone? 🧠", left: ME, right: PARTNER },
  { id: "mlt10", prompt: "Who's more likely to spend way too much on a gift? 🎁",     left: ME, right: PARTNER },
  { id: "mlt11", prompt: "Who's more likely to take forever to get ready? 💄",        left: ME, right: PARTNER },
  { id: "mlt12", prompt: "Who's more likely to say 'I told you so'? 😏",             left: ME, right: PARTNER },
  { id: "mlt13", prompt: "Who's more likely to binge an entire show in one night? 📺", left: ME, right: PARTNER },
  { id: "mlt14", prompt: "Who's more likely to apologize first after a disagreement? 🤝", left: ME, right: PARTNER },
  { id: "mlt15", prompt: "Who's more likely to get lost even with GPS? 🗺",           left: ME, right: PARTNER },
  { id: "mlt16", prompt: "Who's more likely to plan a spontaneous trip? ✈️",          left: ME, right: PARTNER },
  { id: "mlt17", prompt: "Who's more likely to eat the last slice without asking? 🍕", left: ME, right: PARTNER },
  { id: "mlt18", prompt: "Who's more likely to remember every little detail? 🧩",     left: ME, right: PARTNER },
];
