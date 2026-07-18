import { doc, setDoc } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "./firebase";

// Writes a completed Family Night into the app-wide Memories feature
// (app/memories.tsx's `coupleMemories` collection) — reuses that feature's
// exact fetch→blob→uploadBytes→getDownloadURL upload pattern rather than
// inventing a separate photo store for Family Night.

export async function saveFamilyNightMemory(params: {
  coupleId:     string;
  createdBy:    string;
  title:        string;
  dateStr:      string;      // "2026-7-20"
  favoritePart?: string;
  photoUri?:    string;      // local URI from expo-image-picker
}): Promise<void> {
  const id = `mem_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;

  let photoUrls: string[] | null = null;
  if (params.photoUri) {
    try {
      const blob = await (await fetch(params.photoUri)).blob();
      const storageRef = ref(storage, `memories/${params.coupleId}/${id}/photo_0.jpg`);
      await uploadBytes(storageRef, blob);
      photoUrls = [await getDownloadURL(storageRef)];
    } catch { photoUrls = null; }
  }

  const dateObj = new Date(params.dateStr + "T00:00:00");
  await setDoc(doc(db, "coupleMemories", id), {
    id, title: params.title, emoji: "👨‍👩‍👧‍👦", category: "family",
    note:      params.favoritePart?.trim() || null,
    photoUrls,
    date:      params.dateStr,
    dateLabel: dateObj.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
    createdAt: new Date().toISOString(), coupleId: params.coupleId, createdBy: params.createdBy,
  }).catch(() => {});
}
