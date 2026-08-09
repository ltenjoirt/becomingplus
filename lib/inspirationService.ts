import { db } from "./firebase";
import {
  doc, getDoc, setDoc, updateDoc, arrayUnion,
  onSnapshot, Unsubscribe,
} from "./trackedListeners";
import { selectInspirationItem, selectRandomInspirationItem, InspirationItem, stripInspirationEmoji } from "../constants/InspirationContent";
import { localDateKey, localDayIndex } from "./dailyCycle";

// Emoji-free guard for records READ from Firestore — new writes are already
// clean (the generator sanitizes every pick), but a doc written before the
// no-emoji rule must still render clean on the card. Only text fields are
// touched; reactions (❤️ 🙏 😊 💬) and other metadata are left untouched.
function sanitizeRecord(rec: InspirationRecord): InspirationRecord {
  return {
    ...rec,
    content:   stripInspirationEmoji(rec.content),
    reference: stripInspirationEmoji(rec.reference),
    question:  stripInspirationEmoji(rec.question),
    fullPassage: rec.fullPassage != null ? stripInspirationEmoji(rec.fullPassage) : rec.fullPassage,
  };
}

export type InspirationReaction = "❤️" | "🙏" | "😊" | "💬";

export type InspirationRecord = {
  type:         InspirationItem["type"];
  content:      string;
  reference:    string;
  fullPassage?: string | null;
  question:     string;
  readBy:       string[];
  reactions:    Record<string, InspirationReaction>;
  savedBy:      string[];
  sharedAt?:    Record<string, number>; // userId → timestamp when they shared
  manualRefreshUsed?: boolean; // one manual re-roll allowed per couple per day
};

const todayStr = localDateKey;

function coupleRef(accountId: string, date: string) {
  return doc(db, "users", accountId, "dailyInspiration", date);
}

/**
 * Ensures today's inspiration record exists in Firestore.
 * The first caller (either partner) writes the document; subsequent calls
 * leave it unchanged via { merge: true } guard logic.
 */
export async function ensureTodayInspiration(
  accountId: string,
  faithCouple: boolean,
  priorities: string[] = [],
): Promise<InspirationRecord> {
  const date  = todayStr();
  const ref   = coupleRef(accountId, date);
  const snap  = await getDoc(ref);

  if (snap.exists()) return sanitizeRecord(snap.data() as InspirationRecord);

  const item: InspirationItem = selectInspirationItem(localDayIndex(), faithCouple, priorities);
  const record: InspirationRecord = {
    type:         item.type,
    content:      item.content,
    reference:    item.reference,
    fullPassage:  item.fullPassage ?? null,
    question:     item.question,
    readBy:       [],
    reactions:    {},
    savedBy:      [],
  };

  await setDoc(ref, record);
  return record;
}

/**
 * Manual "refresh" — re-rolls today's category/content once per couple per
 * day. Returns false without writing anything if today's allowance is
 * already used; the card should treat that as "not allowed right now."
 */
export async function refreshTodayInspiration(
  accountId: string,
  faithCouple: boolean,
  priorities: string[],
  currentType: InspirationItem["type"],
): Promise<boolean> {
  const ref  = coupleRef(accountId, todayStr());
  const snap = await getDoc(ref);
  const current = snap.exists() ? (snap.data() as InspirationRecord) : null;
  if (current?.manualRefreshUsed) return false;

  const item = selectRandomInspirationItem(faithCouple, priorities, currentType);
  await updateDoc(ref, {
    type:              item.type,
    content:           item.content,
    reference:         item.reference,
    fullPassage:       item.fullPassage ?? null,
    question:          item.question,
    manualRefreshUsed: true,
  });
  return true;
}

/** Subscribe to today's inspiration record. Returns an unsubscribe fn. */
export function listenToTodayInspiration(
  accountId: string,
  onUpdate: (record: InspirationRecord | null) => void,
): Unsubscribe {
  const ref = coupleRef(accountId, todayStr());
  return onSnapshot(ref, snap => {
    onUpdate(snap.exists() ? sanitizeRecord(snap.data() as InspirationRecord) : null);
  });
}

export async function markRead(accountId: string, userId: string): Promise<void> {
  await updateDoc(coupleRef(accountId, todayStr()), {
    readBy: arrayUnion(userId),
  }).catch(() => {});
}

export async function saveReaction(
  accountId:  string,
  userId:    string,
  reaction:  InspirationReaction,
): Promise<void> {
  await updateDoc(coupleRef(accountId, todayStr()), {
    [`reactions.${userId}`]: reaction,
  }).catch(() => {});
}

export async function saveInspiration(accountId: string, userId: string): Promise<void> {
  await updateDoc(coupleRef(accountId, todayStr()), {
    savedBy: arrayUnion(userId),
  }).catch(() => {});
}

export async function markShared(accountId: string, userId: string): Promise<void> {
  await updateDoc(coupleRef(accountId, todayStr()), {
    [`sharedAt.${userId}`]: Date.now(),
  }).catch(() => {});
}

/** Deterministic solo-mode selection (no Firestore, no accountId needed). */
export function getSoloInspiration(faithCouple: boolean, priorities: string[] = []): InspirationItem {
  return selectInspirationItem(localDayIndex(), faithCouple, priorities);
}

/** Solo-mode manual refresh — no Firestore, the caller is responsible for
 *  tracking the once-per-day allowance locally (see InspirationContext). */
export function refreshSoloInspiration(
  faithCouple: boolean,
  priorities: string[],
  currentType: InspirationItem["type"],
): InspirationItem {
  return selectRandomInspirationItem(faithCouple, priorities, currentType);
}
