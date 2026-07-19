/**
 * Import function triggers from their respective submodules:
 *
 * import {onCall} from "firebase-functions/v2/https";
 * import {onDocumentWritten} from "firebase-functions/v2/firestore";
 *
 * See a full list of supported triggers at https://firebase.google.com/docs/functions
 */

import {setGlobalOptions} from "firebase-functions";
import {onCall, HttpsError} from "firebase-functions/https";
import {defineSecret} from "firebase-functions/params";
import * as logger from "firebase-functions/logger";
import Anthropic from "@anthropic-ai/sdk";

// Start writing functions
// https://firebase.google.com/docs/functions/typescript

// For cost control, you can set the maximum number of containers that can be
// running at the same time. This helps mitigate the impact of unexpected
// traffic spikes by instead downgrading performance. This limit is a
// per-function limit. You can override the limit for each function using the
// `maxInstances` option in the function's options, e.g.
// `onRequest({ maxInstances: 5 }, (req, res) => { ... })`.
// NOTE: setGlobalOptions does not apply to functions using the v1 API. V1
// functions should each use functions.runWith({ maxInstances: 10 }) instead.
// In the v1 API, each function can only serve one request per container, so
// this will be the maximum concurrent request count.
setGlobalOptions({maxInstances: 10});

// Read from Firebase Secret Manager — set via:
//   firebase functions:secrets:set ANTHROPIC_API_KEY
const anthropicApiKey = defineSecret("ANTHROPIC_API_KEY");

const DEFAULT_MODEL = "claude-haiku-4-5-20251001";
const MAX_TOKENS_CEILING = 4096;

type ClaudeContentBlock =
  | { type: "text"; text: string }
  | {
      type: "image";
      source: { type: "base64"; media_type: string; data: string };
    };

interface CallClaudeRequest {
  prompt: string | ClaudeContentBlock[];
  system?: string;
  model?: string;
  maxTokens?: number;
}

interface CallClaudeResponse {
  text: string;
}

/**
 * Reusable Claude proxy. Accepts a prompt (plain text or content blocks,
 * e.g. for image input) plus optional system/model/maxTokens, and returns
 * only the model's text response. The Anthropic API key never leaves this
 * function — it is read from Secret Manager and used only server-side.
 */
export const callClaude = onCall<
  CallClaudeRequest,
  Promise<CallClaudeResponse>
>(
  {secrets: [anthropicApiKey], maxInstances: 10},
  async (request) => {
    const data = request.data;

    if (
      !data ||
      (typeof data.prompt !== "string" && !Array.isArray(data.prompt)) ||
      (typeof data.prompt === "string" && data.prompt.trim().length === 0) ||
      (Array.isArray(data.prompt) && data.prompt.length === 0)
    ) {
      throw new HttpsError(
        "invalid-argument",
        "`prompt` is required and must be a non-empty string " +
          "or content-block array.",
      );
    }

    const maxTokens = Math.min(
      Math.max(1, Math.floor(data.maxTokens ?? 1024)),
      MAX_TOKENS_CEILING,
    );

    const client = new Anthropic({apiKey: anthropicApiKey.value()});

    try {
      const response = await client.messages.create({
        model: data.model?.trim() || DEFAULT_MODEL,
        max_tokens: maxTokens,
        ...(data.system ? {system: data.system} : {}),
        messages: [{role: "user", content: data.prompt as never}],
      });

      const textBlock = response.content.find(
        (block): block is Anthropic.TextBlock => block.type === "text",
      );

      return {text: textBlock?.text ?? ""};
    } catch (err) {
      logger.error("[callClaude] Anthropic API request failed", err);
      throw new HttpsError(
        "internal",
        "Failed to generate a response from Claude.",
      );
    }
  },
);
