import type { FreeTextPrompt } from "../../components/FreeTextRevealGame";
import { FINISH_SENTENCE_PROMPTS } from "./finishTheSentencePrompts";

// Finish the Sentence — the flat id/text bank the game reads.
//
// It is DERIVED from the structured prompt library (finishTheSentencePrompts),
// so growing the game only means adding prompt objects there — the model/service
// keep working unchanged (they draw from this list by id and dedupe per session).
// Category metadata + filtering helpers are re-exported for a future picker.
export const FINISH_THE_SENTENCE: FreeTextPrompt[] = FINISH_SENTENCE_PROMPTS.map(
  p => ({ id: p.id, prompt: p.text }),
);

export {
  FINISH_SENTENCE_PROMPTS,
  FINISH_SENTENCE_CATEGORIES,
  promptsByCategory,
  promptIdsByCategory,
} from "./finishTheSentencePrompts";
export type { FinishSentencePrompt, FinishSentenceCategory } from "./finishTheSentencePrompts";
