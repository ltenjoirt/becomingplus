import type { RoundPrompt } from "../../components/RoundRevealGame";

// 20 "Would You Rather" pairs — no promptPrefix embedded in the labels since
// RoundRevealGame renders "Would you rather..." once above both options.
export const WOULD_YOU_RATHER: RoundPrompt[] = [
  { id: "wyr1",  left: { emoji: "🏖",  label: "Live at the beach forever" },        right: { emoji: "🌲", label: "Live in the mountains forever" } },
  { id: "wyr2",  left: { emoji: "🌅",  label: "Always wake up early" },             right: { emoji: "🌙", label: "Always stay up late" } },
  { id: "wyr3",  left: { emoji: "✈️",  label: "Travel the world together" },        right: { emoji: "🏡", label: "Build your dream home together" } },
  { id: "wyr4",  left: { emoji: "🍕",  label: "Never eat pizza again" },            right: { emoji: "🍫", label: "Never eat chocolate again" } },
  { id: "wyr5",  left: { emoji: "📖",  label: "Read each other's minds" },          right: { emoji: "🔮", label: "See your future together" } },
  { id: "wyr6",  left: { emoji: "🎬",  label: "Only watch movies you love" },       right: { emoji: "🎮", label: "Only play games you love" } },
  { id: "wyr7",  left: { emoji: "💰",  label: "Have more money, less time" },       right: { emoji: "⏰", label: "Have more time, less money" } },
  { id: "wyr8",  left: { emoji: "🐶",  label: "Be dog people forever" },            right: { emoji: "🐱", label: "Be cat people forever" } },
  { id: "wyr9",  left: { emoji: "🏙",  label: "Live in a big city" },               right: { emoji: "🌾", label: "Live in the quiet countryside" } },
  { id: "wyr10", left: { emoji: "🍳",  label: "Cook every meal together" },         right: { emoji: "🍽",  label: "Never have to cook again" } },
  { id: "wyr11", left: { emoji: "🎉",  label: "Throw a huge party every year" },     right: { emoji: "🕯",  label: "Have one quiet date night a month" } },
  { id: "wyr12", left: { emoji: "📱",  label: "Give up social media" },             right: { emoji: "📺", label: "Give up TV" } },
  { id: "wyr13", left: { emoji: "🚗",  label: "Take a spontaneous road trip" },      right: { emoji: "🗺",  label: "Plan a trip a year in advance" } },
  { id: "wyr14", left: { emoji: "😂",  label: "Always be laughing together" },       right: { emoji: "😌", label: "Always feel completely at peace" } },
  { id: "wyr15", left: { emoji: "🏋️",  label: "Work out together every day" },       right: { emoji: "🧘", label: "Meditate together every day" } },
  { id: "wyr16", left: { emoji: "🎂",  label: "Celebrate every small win" },         right: { emoji: "🎯", label: "Save celebrations for big milestones" } },
  { id: "wyr17", left: { emoji: "📚",  label: "Never run out of new things to learn" }, right: { emoji: "😴", label: "Never run out of energy" } },
  { id: "wyr18", left: { emoji: "🌧",  label: "Relax on a rainy day in" },          right: { emoji: "☀️", label: "Adventure on a sunny day out" } },
  { id: "wyr19", left: { emoji: "🎵",  label: "Only listen to one song forever" },   right: { emoji: "🎧", label: "Never listen to music again" } },
  { id: "wyr20", left: { emoji: "👴",  label: "Know exactly how your story ends" },  right: { emoji: "🎲", label: "Be surprised by everything" } },
];
