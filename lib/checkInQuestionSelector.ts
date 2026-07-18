import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  CHECK_IN_QUESTIONS,
  PRIORITY_TO_CATEGORIES,
  QuestionCategory,
  CheckInQuestion,
} from "../constants/CheckInQuestions";

const RECENT_KEY = "usplus_ci_recent_q_v1";
const MAX_RECENT = 30;

async function getRecentIds(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(RECENT_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

async function addRecentId(id: string): Promise<void> {
  try {
    const recent = await getRecentIds();
    const updated = [...recent.filter(r => r !== id), id].slice(-MAX_RECENT);
    await AsyncStorage.setItem(RECENT_KEY, JSON.stringify(updated));
  } catch {}
}

function shuffled<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pickOne<T>(arr: T[]): T {
  return shuffled(arr)[0];
}

export async function selectDailyQuestion(
  priorities: string[],
  isFaith: boolean,
): Promise<CheckInQuestion> {
  const recent = await getRecentIds();

  // Full pool: exclude faith unless user has faith preference
  const pool = CHECK_IN_QUESTIONS.filter(q => isFaith || q.category !== "faith");

  // Derive categories from user's selected priorities
  const priorityCats = new Set<QuestionCategory>();
  for (const p of priorities) {
    for (const cat of (PRIORITY_TO_CATEGORIES[p] ?? [])) priorityCats.add(cat);
  }

  const priorityPool = pool.filter(q => priorityCats.has(q.category));
  const generalPool  = pool.filter(q => !priorityCats.has(q.category));

  // Prefer unseen questions; fall back to full category pool if exhausted
  const freshPriority = priorityPool.filter(q => !recent.includes(q.id));
  const freshGeneral  = generalPool.filter(q => !recent.includes(q.id));

  const candidatePriority = freshPriority.length > 0 ? freshPriority : priorityPool;
  const candidateGeneral  = freshGeneral.length > 0  ? freshGeneral  : generalPool;

  let chosen: CheckInQuestion;
  const usePriority = priorityCats.size > 0 && candidatePriority.length > 0 && Math.random() < 0.7;
  if (usePriority) {
    chosen = pickOne(candidatePriority);
  } else if (candidateGeneral.length > 0) {
    chosen = pickOne(candidateGeneral);
  } else {
    chosen = pickOne(pool);
  }

  await addRecentId(chosen.id);
  return chosen;
}
