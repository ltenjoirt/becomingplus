import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { db } from "./firebase";

// Marriage Journey — a library of guided relationship topics, each a short
// 7-lesson mini-course. Lesson content is AI-generated on demand (mirrors
// context/DevotionalContext.tsx's proven pattern) and cached in Firestore,
// keyed by couple + topic + day so it never regenerates once created.
//
// Unlike Daily Devotional (which always shows "today's" content regardless
// of yesterday's completion), a Marriage Journey lesson only advances once
// BOTH partners finish the current one — day N+1 doesn't exist until day N
// is done. The day number itself lives on the Challenge doc as
// `sharedProgress + 1`; this file only handles the lesson content layer.

export type MarriageTopic =
  | "communication" | "trust" | "conflict_resolution" | "forgiveness"
  | "intimacy" | "parenting" | "finances" | "expectations" | "serving";

export const MARRIAGE_TOPICS: { id: MarriageTopic; label: string; icon: string; description: string }[] = [
  { id: "communication",       label: "Communication",       icon: "chatbubbles-outline",       description: "Learn to speak and listen with intention." },
  { id: "trust",                label: "Trust",                icon: "shield-checkmark-outline",  description: "Build a foundation of honesty and security." },
  { id: "conflict_resolution",  label: "Conflict Resolution",  icon: "git-compare-outline",       description: "Navigate disagreements with grace." },
  { id: "forgiveness",          label: "Forgiveness",          icon: "heart-half-outline",        description: "Release resentment and choose grace." },
  { id: "intimacy",             label: "Intimacy",             icon: "heart-circle-outline",       description: "Deepen your emotional and physical connection." },
  { id: "parenting",            label: "Parenting",            icon: "people-outline",             description: "Lead your family as a united team." },
  { id: "finances",             label: "Finances",             icon: "wallet-outline",             description: "Align your values and habits around money." },
  { id: "expectations",         label: "Expectations",         icon: "telescope-outline",          description: "Uncover and align what you each expect." },
  { id: "serving",              label: "Serving One Another",  icon: "gift-outline",               description: "Practice selfless love in daily life." },
];

export const MARRIAGE_JOURNEY_TOTAL_DAYS = 7;

export type MarriageLessonContent = {
  title:               string;
  heroSubtitle:         string; // one short sentence under the hero image
  keyIdeaIntro:         string; // "Key Idea" card, sentence 1
  keyIdeaHighlight:     string; // "Key Idea" card, sentence 2 — rendered in the accent color
  biblicalPerspective:  string[]; // 3-4 short sentences
  whatYoullLearn:       string[]; // 3 short checklist phrases
  reflectionQuestions:  string[]; // 2 questions, each rendered as its own card
  challengeSubtitle:    string; // "Today's Challenge" card subtitle
  challengeSteps:       string[]; // exactly 3 short illustrated steps
};

export type DailyMarriageLesson = {
  topic:       MarriageTopic;
  day:         number;
  coupleId:    string;
  content:     MarriageLessonContent;
  p1Done:      boolean;
  p2Done:      boolean;
  generatedAt: string;
};

function lessonDocId(coupleId: string, topic: MarriageTopic, day: number): string {
  return `${coupleId}_${topic}_${day}`;
}

function getLessonPrompt(topicLabel: string, day: number, total: number): string {
  return `Generate day ${day} of ${total} in a short, practical Christian marriage-strengthening course about ${topicLabel} for a couple. Return ONLY valid JSON:
{"title":"Short lesson title (3-6 words)","heroSubtitle":"One short sentence (under 18 words) capturing the lesson's core idea.","keyIdeaIntro":"One short sentence naming a common misconception or starting point.","keyIdeaHighlight":"One short, memorable sentence stating the real insight — this gets visually highlighted.","biblicalPerspective":["Short sentence 1, may reference scripture.","Short sentence 2.","Short sentence 3."],"whatYoullLearn":["Short phrase (3-6 words)","Short phrase (3-6 words)","Short phrase (3-6 words)"],"reflectionQuestions":["Reflection question 1 for the couple to discuss.","Reflection question 2 for the couple to discuss."],"challengeSubtitle":"One short sentence describing today's practical challenge related to ${topicLabel}.","challengeSteps":["Short step 1 (3-6 words)","Short step 2 (3-6 words)","Short step 3 (3-6 words)"]}`;
}

// Cached lessons may still be in the old (pre-redesign) shape — {title,
// teaching, reflectionQuestions, actionStep} — and freshly-generated JSON
// can occasionally drop a field. Normalizing on every read means the lesson
// screen never has to special-case either case.
// Exported so every read path — not just fetchOrGenerateLesson — can
// normalize raw Firestore data before it reaches a screen. See
// marriage-journey.tsx's live onSnapshot listener, which reads the same
// document independently of fetchOrGenerateLesson and was the actual gap:
// it set raw snapshot data straight into state, unnormalized.
export function normalizeLessonContent(raw: Record<string, unknown> | null | undefined): MarriageLessonContent {
  const r = raw ?? {};
  const legacyTeaching = Array.isArray(r.teaching) ? (r.teaching as string[]) : [];

  const heroSubtitle = typeof r.heroSubtitle === "string" ? r.heroSubtitle
    : legacyTeaching[0] ?? "Great relationships grow through small, intentional moments.";

  const keyIdeaIntro = typeof r.keyIdeaIntro === "string" ? r.keyIdeaIntro
    : legacyTeaching[0] ?? "Real connection starts with showing up for each other.";

  const keyIdeaHighlight = typeof r.keyIdeaHighlight === "string" ? r.keyIdeaHighlight
    : "It's making your partner feel understood.";

  const biblicalPerspective = Array.isArray(r.biblicalPerspective) && r.biblicalPerspective.length
    ? (r.biblicalPerspective as string[])
    : legacyTeaching.length > 1 ? legacyTeaching.slice(1)
    : ["\"Let every person be quick to hear, slow to speak, slow to become angry.\" — James 1:19"];

  const whatYoullLearn = Array.isArray(r.whatYoullLearn) && r.whatYoullLearn.length
    ? (r.whatYoullLearn as string[])
    : ["Why this matters for your marriage", "How it strengthens your connection", "A simple exercise you'll practice today"];

  const reflectionQuestions = Array.isArray(r.reflectionQuestions) && r.reflectionQuestions.length >= 2
    ? (r.reflectionQuestions as string[])
    : ["What's one thing your partner does that makes you feel closest to them?", "Where do you notice this coming up most in your relationship right now?"];

  const challengeSubtitle = typeof r.challengeSubtitle === "string" ? r.challengeSubtitle
    : typeof r.actionStep === "string" ? r.actionStep
    : "Spend a few intentional minutes on this together today.";

  const challengeSteps = Array.isArray(r.challengeSteps) && r.challengeSteps.length >= 3
    ? (r.challengeSteps as string[]).slice(0, 3)
    : ["One partner shares", "The other listens fully", "Switch roles"];

  return {
    title: typeof r.title === "string" ? r.title : "Today's Lesson",
    heroSubtitle, keyIdeaIntro, keyIdeaHighlight, biblicalPerspective,
    whatYoullLearn, reflectionQuestions, challengeSubtitle, challengeSteps,
  };
}

async function generateLessonContent(topicLabel: string, day: number, total: number): Promise<MarriageLessonContent | null> {
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type":      "application/json",
        "x-api-key":         process.env.EXPO_PUBLIC_ANTHROPIC_API_KEY ?? "",
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model:      "claude-haiku-4-5-20251001",
        max_tokens: 1000,
        messages:   [{ role: "user", content: getLessonPrompt(topicLabel, day, total) }],
      }),
    });

    const json = await res.json();
    const raw  = (json.content?.[0]?.text as string) ?? "{}";
    const cleaned = raw.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    return normalizeLessonContent(JSON.parse(cleaned));
  } catch {
    return null;
  }
}

// Reads the cached lesson for this couple/topic/day, generating and storing
// it once if it doesn't exist yet. Never regenerates an existing lesson.
export async function fetchOrGenerateLesson(
  coupleId: string, topic: MarriageTopic, topicLabel: string, day: number, total: number,
): Promise<DailyMarriageLesson | null> {
  const id  = lessonDocId(coupleId, topic, day);
  const ref = doc(db, "marriage_lessons", id);

  const snap = await getDoc(ref).catch(() => null);
  if (snap?.exists()) {
    const data = snap.data() as DailyMarriageLesson;
    return { ...data, content: normalizeLessonContent(data.content as unknown as Record<string, unknown>) };
  }

  const content = await generateLessonContent(topicLabel, day, total);
  if (!content) return null;

  const lesson: DailyMarriageLesson = {
    topic, day, coupleId, content,
    p1Done: false, p2Done: false,
    generatedAt: new Date().toISOString(),
  };
  await setDoc(ref, lesson).catch(() => {});
  return lesson;
}

export async function markLessonDone(coupleId: string, topic: MarriageTopic, day: number, isP1: boolean): Promise<void> {
  const id  = lessonDocId(coupleId, topic, day);
  const ref = doc(db, "marriage_lessons", id);
  await updateDoc(ref, isP1 ? { p1Done: true } : { p2Done: true }).catch(() => {});
}
