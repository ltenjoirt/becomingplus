// Claude API service for Goal Planning Assistant
// In production, proxy these calls through your backend to avoid exposing API keys.
const API_KEY = process.env.EXPO_PUBLIC_CLAUDE_API_KEY ?? "";
const MODEL   = "claude-opus-4-8";
const API_URL = "https://api.anthropic.com/v1/messages";

export type GoalPlan = {
  summary:    string;
  steps:      string[];
  milestones: string[];
};

type ContentBlock =
  | { type: "text"; text: string }
  | { type: "image"; source: { type: "base64"; media_type: string; data: string } };

async function callClaude(systemPrompt: string, userMessage: string | ContentBlock[], maxTokens = 1024): Promise<string> {
  if (!API_KEY) throw new Error("EXPO_PUBLIC_CLAUDE_API_KEY not set");
  const res = await fetch(API_URL, {
    method:  "POST",
    headers: {
      "Content-Type":      "application/json",
      "x-api-key":         API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model:      MODEL,
      max_tokens: maxTokens,
      system:     systemPrompt,
      messages:   [{ role: "user", content: userMessage }],
    }),
  });
  if (!res.ok) throw new Error(`Claude API error ${res.status}`);
  const data = await res.json();
  return (data.content?.[0]?.text as string) ?? "";
}

// ── Solo planning ─────────────────────────────────────────────────────────────

export async function generateSoloPlan(params: {
  goalTitle: string;
  goalType:  string;
  answers:   { question: string; answer: string }[];
}): Promise<GoalPlan> {
  const system = `You are a personal goal planning coach inside the Us+ app.
Your job is to create a concrete, actionable plan based on the user's goal and their answers.
Respond ONLY with valid JSON matching this schema:
{
  "summary": "2-3 sentence overview of the plan",
  "steps": ["step 1", "step 2", "step 3", "step 4", "step 5"],
  "milestones": ["milestone 1", "milestone 2", "milestone 3"]
}
Be specific and personalized. Steps should be actionable weekly habits. Milestones should be measurable checkpoints.`;

  const userMsg = `Goal: ${params.goalTitle} (type: ${params.goalType})

User's answers:
${params.answers.map(a => `Q: ${a.question}\nA: ${a.answer}`).join("\n\n")}

Create a personalized plan.`;

  const text = await callClaude(system, userMsg);
  const json = JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] ?? text);
  return {
    summary:    json.summary ?? "",
    steps:      Array.isArray(json.steps) ? json.steps : [],
    milestones: Array.isArray(json.milestones) ? json.milestones : [],
  };
}

// ── Couple brainstorm facilitation ────────────────────────────────────────────

export async function facilitateCoupleplan(params: {
  goalTitle: string;
  goalType:  string;
  p1Name:    string;
  p2Name:    string;
  p1Ideas:   string[];
  p2Ideas:   string[];
}): Promise<GoalPlan> {
  const system = `You are an AI facilitator for couples in the Us+ app.
Your job is to synthesize both partners' ideas into one shared plan.
Respond ONLY with valid JSON matching this schema:
{
  "summary": "2-3 sentence overview that acknowledges both partners' contributions",
  "steps": ["step 1", "step 2", "step 3", "step 4", "step 5"],
  "milestones": ["milestone 1", "milestone 2", "milestone 3"]
}
Steps should blend both partners' ideas. Be warm, encouraging, and specific.`;

  const userMsg = `Shared Goal: ${params.goalTitle} (type: ${params.goalType})

${params.p1Name}'s ideas:
${params.p1Ideas.map((idea, i) => `${i + 1}. ${idea}`).join("\n")}

${params.p2Name}'s ideas:
${params.p2Ideas.map((idea, i) => `${i + 1}. ${idea}`).join("\n")}

Create a shared plan that honors both perspectives.`;

  const text = await callClaude(system, userMsg);
  const json = JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] ?? text);
  return {
    summary:    json.summary ?? "",
    steps:      Array.isArray(json.steps) ? json.steps : [],
    milestones: Array.isArray(json.milestones) ? json.milestones : [],
  };
}

// ── Chore Race: photo verification ────────────────────────────────────────────

export type ChoreVerificationResult = {
  verified: boolean;
  note:     string; // one short sentence explaining the judgment
};

export async function verifyChorePhoto(params: {
  choreName:   string;
  photoBase64: string;
  mimeType?:   string;
}): Promise<ChoreVerificationResult> {
  const system = `You are verifying household chore completion from a photo inside the Us+ app.
Look at the photo and judge whether it plausibly shows the named chore has been completed. Be
generous — an imperfect angle, partial view, or minor mess elsewhere should still pass if the
chore itself looks substantially done. Only fail it if the photo clearly does not show the chore
done at all (e.g. wrong room, unrelated photo, or obviously untouched).
Respond ONLY with valid JSON matching this schema:
{ "verified": true|false, "note": "<one short, encouraging sentence>" }`;

  const userMsg: ContentBlock[] = [
    { type: "image", source: { type: "base64", media_type: params.mimeType ?? "image/jpeg", data: params.photoBase64 } },
    { type: "text", text: `Chore to verify: "${params.choreName}". Does this photo show it's been completed?` },
  ];

  const text = await callClaude(system, userMsg, 200);
  const json = JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] ?? text);
  return {
    verified: json.verified === true,
    note:     typeof json.note === "string" ? json.note : "",
  };
}

// ── Home Project: AI-generated roadmap ────────────────────────────────────────

export type HomeProjectPhase = {
  name:  string;   // e.g. "Phase 1"
  items: string[]; // checklist item labels for this phase
};

export type HomeProjectPlan = {
  estimatedTimeframe: string; // e.g. "2-3 weekends"
  estimatedBudget:    string; // e.g. "$150-$300"
  phases:             HomeProjectPhase[];
};

export async function generateHomeProjectPlan(projectName: string): Promise<HomeProjectPlan> {
  const system = `You are a home-improvement project planner inside the Us+ app, helping a couple
tackle a home project together. Given the project name, generate a complete, adaptive roadmap
personalized to that specific project (e.g. a deck gets construction steps, a garage gets
decluttering/storage steps, a room gets prep/supplies/painting/cleanup steps).
Respond ONLY with valid JSON matching this schema:
{
  "estimatedTimeframe": "short human-readable estimate, e.g. '2-3 weekends'",
  "estimatedBudget": "short human-readable estimate, e.g. '$150-$300'",
  "phases": [
    { "name": "Phase 1", "items": ["step 1", "step 2", "step 3"] },
    { "name": "Phase 2", "items": ["step 1", "step 2"] }
  ]
}
Generate 3-5 phases that flow logically from planning to shopping/materials to execution to
finishing touches, matching the example structure for "Build a Raised Garden Bed":
Phase 1 (Decide location, Measure space, Choose garden style), Phase 2 (Purchase lumber, Purchase
soil, Purchase plants, Buy screws), Phase 3 (Assemble frame, Fill with soil, Plant vegetables),
Phase 4 (Water schedule, Maintenance reminders). Each phase should have 2-5 concrete, actionable
checklist items. Be specific and personalized to the exact project named.`;

  const userMsg = `Project: ${projectName}\n\nGenerate the complete roadmap.`;

  const text = await callClaude(system, userMsg, 1536);
  const json = JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] ?? text);
  const phases: HomeProjectPhase[] = Array.isArray(json.phases)
    ? json.phases
        .filter((p: any) => p && typeof p.name === "string" && Array.isArray(p.items))
        .map((p: any) => ({ name: p.name, items: p.items.filter((i: any) => typeof i === "string") }))
    : [];
  return {
    estimatedTimeframe: typeof json.estimatedTimeframe === "string" ? json.estimatedTimeframe : "",
    estimatedBudget:    typeof json.estimatedBudget === "string" ? json.estimatedBudget : "",
    phases,
  };
}

// ── Family Movie Night: AI movie suggestions ──────────────────────────────────

export type MovieSuggestion = {
  title:  string;
  reason: string; // one short sentence on why it fits this family
};

export async function generateMovieSuggestions(params: {
  kidsAges:          string;   // free text, e.g. "6 and 9"
  streamingServices: string[]; // e.g. ["Disney+", "Netflix"]
  preferences?:      string;   // free text, e.g. "nothing too scary, loves animation"
}): Promise<MovieSuggestion[]> {
  const system = `You are a family movie-night curator inside the Us+ app. Given the kids' ages,
which streaming services the family has, and any preferences, suggest movies that are actually
available on one of the named services and age-appropriate for the youngest child mentioned.
Respond ONLY with valid JSON matching this schema:
{ "suggestions": [ { "title": "Movie Title", "reason": "one short sentence on why it fits" }, ... ] }
Suggest exactly 5 movies, ordered best-fit first. Vary tone/genre across the 5 rather than
suggesting five near-identical films.`;

  const userMsg = `Kids' ages: ${params.kidsAges || "not specified"}
Streaming services available: ${params.streamingServices.length > 0 ? params.streamingServices.join(", ") : "not specified"}
Family preferences: ${params.preferences?.trim() || "none given"}

Suggest 5 movies for tonight's Family Movie Night.`;

  const text = await callClaude(system, userMsg, 700);
  const json = JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] ?? text);
  const suggestions: MovieSuggestion[] = Array.isArray(json.suggestions)
    ? json.suggestions
        .filter((s: any) => s && typeof s.title === "string")
        .map((s: any) => ({ title: s.title, reason: typeof s.reason === "string" ? s.reason : "" }))
    : [];
  return suggestions;
}

// ── Pre-defined questions per goal type ───────────────────────────────────────

export function getSoloQuestions(goalType: string, goalTitle: string): string[] {
  switch (goalType) {
    case "savings":
      return [
        `What's your target amount for "${goalTitle}"?`,
        "What's your timeline? (e.g. 6 months, 1 year)",
        "How much can you realistically save per month?",
        "What's one expense you could reduce to hit this goal?",
      ];
    case "prayer":
    case "meditation":
      return [
        "How often do you want to practice? (e.g. daily, 5x/week)",
        "Morning or evening — when works best for you?",
        "How long per session? (e.g. 10 min, 20 min)",
        "What's your biggest obstacle to staying consistent?",
      ];
    case "walk":
      return [
        "How many times per week is your goal?",
        "How long per walk? (e.g. 20 min, 5K)",
        "What time of day works best?",
        "What's your biggest challenge with staying consistent?",
      ];
    case "date-night":
      return [
        "How often — weekly, biweekly, or monthly?",
        "What kinds of dates do you enjoy most?",
        "What's a realistic budget per date?",
        "What often gets in the way of date nights?",
      ];
    default:
      return [
        `What does success look like for "${goalTitle}"?`,
        "What's your timeline?",
        "What's the first concrete step you can take this week?",
        "What's your biggest obstacle?",
      ];
  }
}

export function getCoupleQuestions(goalType: string): string[] {
  switch (goalType) {
    case "savings":
      return ["How much should each of you contribute?", "How will you track progress?"];
    case "date-night":
      return ["Who plans the first date?", "How will you alternate planning?"];
    case "walk":
      return ["What days work for both of you?", "Any routes you'd love to explore?"];
    default:
      return ["How will you divide responsibilities?", "How will you hold each other accountable?"];
  }
}
