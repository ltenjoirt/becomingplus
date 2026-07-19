import { getFunctions, httpsCallable } from "firebase/functions";
import { app } from "./firebase";

// Shared client for the `callClaude` Firebase Cloud Function — the ONLY
// path any AI feature in this app should use to reach Claude. The Anthropic
// API key lives only in Firebase Secret Manager and is read server-side
// inside the Cloud Function; it is never present in client code or bundles.

export type ClaudeContentBlock =
  | { type: "text"; text: string }
  | { type: "image"; source: { type: "base64"; media_type: string; data: string } };

export type AskClaudeParams = {
  prompt:     string | ClaudeContentBlock[];
  system?:    string;
  model?:     string;
  maxTokens?: number;
  timeoutMs?: number; // defaults to the Firebase SDK's own callable timeout
};

type CallClaudeResponse = { text: string };

const functions = getFunctions(app);

export async function askClaude(params: AskClaudeParams): Promise<string> {
  const { timeoutMs, ...payload } = params;
  const callClaude = httpsCallable<Omit<AskClaudeParams, "timeoutMs">, CallClaudeResponse>(
    functions,
    "callClaude",
    timeoutMs ? { timeout: timeoutMs } : undefined,
  );
  const result = await callClaude(payload);
  return result.data.text;
}
