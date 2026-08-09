import { db } from "./firebase";
import {
  doc, getDoc, setDoc, updateDoc, deleteDoc,
  collection, onSnapshot, arrayUnion, arrayRemove,
  type Unsubscribe,
} from "./trackedListeners";
import { InspirationItem } from "../constants/InspirationContent";

export type SavedInspirationDoc = {
  id:           string;
  type:         InspirationItem["type"];
  content:      string;
  reference:    string;
  question:     string;
  savedBy:      string[];   // accountId of each user who saved
  savedAt:      number;     // first save (ms)
  lastSavedAt:  number;     // most recent save (ms)
  favoritedBy:  string[];   // accountId of each user who favorited
};

export type SaveResult = "saved" | "already_saved";

/** Deterministic doc ID from content — stable across devices. */
export function makeInspirationId(content: string): string {
  let h = 5381;
  for (let i = 0; i < content.length; i++) {
    h = ((h << 5) + h) + content.charCodeAt(i);
    h = h & h; // force int32
  }
  return "insp_" + Math.abs(h).toString(36);
}

function colRef(accountId: string) {
  return collection(db, "users", accountId, "savedInspirations");
}

function docRef(accountId: string, id: string) {
  return doc(db, "users", accountId, "savedInspirations", id);
}

export async function saveToLibrary(
  accountId: string,
  userId:   string,
  item:     InspirationItem,
): Promise<SaveResult> {
  const id  = makeInspirationId(item.content);
  const ref = docRef(accountId, id);
  const snap = await getDoc(ref);
  const now = Date.now();

  if (snap.exists()) {
    const data = snap.data() as SavedInspirationDoc;
    if (data.savedBy.includes(userId)) return "already_saved";
    await updateDoc(ref, { savedBy: arrayUnion(userId), lastSavedAt: now });
    return "saved";
  }

  const record: SavedInspirationDoc = {
    id, type: item.type,
    content:   item.content,
    reference: item.reference,
    question:  item.question,
    savedBy:     [userId],
    savedAt:     now,
    lastSavedAt: now,
    favoritedBy: [],
  };
  await setDoc(ref, record);
  return "saved";
}

export async function removeFromLibrary(
  accountId: string,
  docId:    string,
  userId:   string,
): Promise<void> {
  const ref  = docRef(accountId, docId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;

  const data = snap.data() as SavedInspirationDoc;
  if (data.savedBy.filter(id => id !== userId).length === 0) {
    await deleteDoc(ref);
  } else {
    await updateDoc(ref, { savedBy: arrayRemove(userId) });
  }
}

export async function toggleFavoriteInLibrary(
  accountId: string,
  docId:    string,
  userId:   string,
): Promise<void> {
  const ref  = docRef(accountId, docId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;

  const data = snap.data() as SavedInspirationDoc;
  const isFav = data.favoritedBy.includes(userId);
  await updateDoc(ref, {
    favoritedBy: isFav ? arrayRemove(userId) : arrayUnion(userId),
  });
}

export function listenToSavedInspirations(
  accountId: string,
  onUpdate: (items: SavedInspirationDoc[]) => void,
): Unsubscribe {
  return onSnapshot(colRef(accountId), snap => {
    onUpdate(snap.docs.map(d => d.data() as SavedInspirationDoc));
  });
}
