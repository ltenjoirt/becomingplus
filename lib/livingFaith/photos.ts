import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { storage } from "../firebase";

// ── Living Your Faith — mission photo uploads ─────────────────────────────────
// Uploads a picked local image to Firebase Storage and returns its download URL.
// Path: livingFaith/{accountId}/{monthKey}/photo_{key}.jpg — couple + month scoped,
// mirroring the memories upload convention. Returns null on any failure so the
// caller can show a clean retry (never a technical error to the user).
// ──────────────────────────────────────────────────────────────────────────────

export async function uploadMissionPhoto(
  accountId: string, monthKey: string, uri: string, key: string,
): Promise<string | null> {
  try {
    const blob = await (await fetch(uri)).blob();
    const storageRef = ref(storage, `livingFaith/${accountId}/${monthKey}/photo_${key}.jpg`);
    await uploadBytes(storageRef, blob);
    return await getDownloadURL(storageRef);
  } catch {
    return null;
  }
}
