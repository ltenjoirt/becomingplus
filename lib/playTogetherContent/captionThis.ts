import type { FreeTextPrompt } from "../../components/FreeTextRevealGame";

// Caption This — each round shows the SAME playful scene to both partners, who
// each write their own caption. The "image" is drawn locally from a stable
// emoji descriptor (no remote URL that could disappear); the round id lives in
// the session, so both partners always get the identical image — even after
// closing and reopening the app. A session draws 5 (see ROUNDS_PER_GAME).
//
// This array is the default "Classic" pack. Future packs can be added as more
// arrays and surfaced by pack id without changing the engine or the screen.
export const CAPTION_THIS: FreeTextPrompt[] = [
  { id: "cap1", prompt: "Caption this scene.", image: { emoji: "🐶🕶️🏖️", accent: "#8B5CF6", alt: "A dog in sunglasses, living its best beach life." } },
  { id: "cap2", prompt: "Caption this scene.", image: { emoji: "🐱📦😼", accent: "#FF4FA3", alt: "A cat that just knocked something over — and isn't sorry." } },
  { id: "cap3", prompt: "Caption this scene.", image: { emoji: "🍝🔥😅", accent: "#FF6B5B", alt: "A very ambitious dinner attempt." } },
  { id: "cap4", prompt: "Caption this scene.", image: { emoji: "🛒🌙🥱", accent: "#A855F7", alt: "A midnight grocery run." } },
  { id: "cap5", prompt: "Caption this scene.", image: { emoji: "🧳✈️⏰", accent: "#EC4899", alt: "Packing for a trip at the last possible minute." } },
  { id: "cap6", prompt: "Caption this scene.", image: { emoji: "☕😑📵", accent: "#8B5CF6", alt: "Before the first coffee. Do not speak." } },
  { id: "cap7", prompt: "Caption this scene.", image: { emoji: "🐿️🥜🤔", accent: "#FF4FA3", alt: "A squirrel that clearly has a plan." } },
  { id: "cap8", prompt: "Caption this scene.", image: { emoji: "🌧️☂️😂", accent: "#FF6B5B", alt: "Caught in the rain together." } },
];
