import { useEffect, useState } from "react";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { collection, addDoc, serverTimestamp, query, orderBy, onSnapshot, doc, setDoc, updateDoc, deleteDoc } from "firebase/firestore";
import { db, storage } from "./firebase";

// ─────────────────────────────────────────────────────────────────────────────
// Workout Proof — uploads the two proof photos (surroundings + selfie) to
// Firebase Storage and writes a proof record, associating it with the challenge,
// user, workout number, and timestamp. If ANY step throws, the caller must NOT
// count the workout (challenge progress only increments after this resolves).
//
// Storage: workoutProofs/{coupleId}/{challengeId}/{userCode}/{stamp}_w{n}_{env|selfie}.jpg
// Firestore: challenges/{challengeId}/workoutProofs/{proofId}
// (Both require the matching rules in firestore.rules / storage.rules — deploy.)
// ─────────────────────────────────────────────────────────────────────────────

async function uploadImage(path: string, uri: string): Promise<string> {
  const res  = await fetch(uri);        // local file URI → Blob (RN-safe path)
  const blob = await res.blob();
  const r    = ref(storage, path);
  await uploadBytes(r, blob, { contentType: "image/jpeg" });
  return getDownloadURL(r);
}

export type WorkoutProofInput = {
  challengeId:     string;
  coupleId:        string;   // path scope + couple-membership rule check
  userCode:        string;   // who logged it
  workoutNumber:   number;   // which workout this proves (1-based)
  surroundingsUri: string;   // rear-camera environment photo (already optimized)
  selfieUri:       string;   // front-camera selfie (already optimized)
};

export type WorkoutProofResult = { proofId: string; surroundingsUrl: string; selfieUrl: string };

export async function submitWorkoutProof(input: WorkoutProofInput): Promise<WorkoutProofResult> {
  const stamp = Date.now();
  const base  = `workoutProofs/${input.coupleId}/${input.challengeId}/${input.userCode}/${stamp}_w${input.workoutNumber}`;

  // Upload BOTH photos concurrently — if either fails, Promise.all rejects and we
  // throw BEFORE writing the record (so the caller never increments progress).
  const [surroundingsUrl, selfieUrl] = await Promise.all([
    uploadImage(`${base}_env.jpg`, input.surroundingsUri),
    uploadImage(`${base}_selfie.jpg`, input.selfieUri),
  ]);

  const docRef = await addDoc(collection(db, "challenges", input.challengeId, "workoutProofs"), {
    challengeId:   input.challengeId,
    userId:        input.userCode,
    coupleId:      input.coupleId,
    workoutNumber: input.workoutNumber,
    surroundingsUrl,
    selfieUrl,
    createdAt:     serverTimestamp(),
  });

  return { proofId: docRef.id, surroundingsUrl, selfieUrl };
}

// ── Reading proofs + saving them to Our Memories ─────────────────────────────

export type WorkoutProofRecord = {
  id:              string;
  challengeId:     string;
  userId:          string;   // the code of whoever logged this workout
  coupleId:        string;
  workoutNumber:   number;
  surroundingsUrl: string;
  selfieUrl:       string;
  createdAt?:      any;            // Firestore Timestamp (or null while pending)
  memoryId?:       string | null;  // set once added to Our Memories (shared marker)
};

// Live list of a challenge's workout proofs, ordered by workout number. Couple-
// only (via the challenges/{id}/workoutProofs rule). The caller filters to a
// specific participant (e.g. the partner) as needed.
export function useWorkoutProofs(challengeId: string | null): { proofs: WorkoutProofRecord[]; loading: boolean } {
  const [proofs, setProofs]   = useState<WorkoutProofRecord[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!challengeId) { setProofs([]); setLoading(false); return; }
    setLoading(true);
    let unsub: (() => void) | undefined;
    try {
      const q = query(collection(db, "challenges", challengeId, "workoutProofs"), orderBy("workoutNumber", "asc"));
      unsub = onSnapshot(q,
        snap => { setProofs(snap.docs.map(d => ({ id: d.id, ...(d.data() as any) }))); setLoading(false); },
        () => setLoading(false),
      );
    } catch { setLoading(false); }
    return () => { unsub?.(); };
  }, [challengeId]);
  return { proofs, loading };
}

// Add ONE workout proof to the shared Our Memories gallery. Idempotent: a
// deterministic memory id (from the proof id) + the proof's `memoryId` marker
// guarantee exactly one memory even on duplicate/simultaneous taps, and both
// partners see the saved state via the useWorkoutProofs subscription. Reuses the
// proof's existing couple-scoped Storage URLs — nothing is re-uploaded or made
// public.
// Extra context stored on the memory so the combined workout memory card/detail
// can render fully WITHOUT the live challenge/proof (device-agnostic, works for
// either partner). Reuses the proof's existing Storage URLs — nothing re-uploaded.
export type WorkoutMemoryMeta = {
  title:           string;   // e.g. "Obama's Workout 2"
  challengeTitle:  string;   // e.g. "3-Day Workout Streak"
  target:          number;   // challenge target (Y in "Workout X of Y")
  submittedByName: string;   // display name of who did the workout
};

export async function addWorkoutProofToMemory(
  proof: WorkoutProofRecord, createdBy: string, meta: WorkoutMemoryMeta,
): Promise<string> {
  if (proof.memoryId) return proof.memoryId;   // already saved — never duplicate
  const memId = `mem_wp_${proof.id}`;
  const now = new Date();
  await setDoc(doc(db, "coupleMemories", memId), {
    id:        memId,
    title:     meta.title,
    emoji:     "💪",
    category:  "challenge",
    // Marks this as a COMBINED workout proof memory (one workout = one memory:
    // selfie main + surroundings inset), so Memories renders the combined card +
    // detail instead of a two-slide photo pager.
    source:    "workout_proof",
    note:      null,
    // Selfie first (photoUrls[0] = the grid's main image); both kept, no re-upload.
    photoUrls: [proof.selfieUrl, proof.surroundingsUrl].filter(Boolean),
    // Explicit references so the combined card/detail is self-contained.
    proofId:         proof.id,
    challengeId:     proof.challengeId,
    selfieUrl:       proof.selfieUrl,
    surroundingsUrl: proof.surroundingsUrl,
    submittedBy:     proof.userId,
    submittedByName: meta.submittedByName,
    workoutNumber:   proof.workoutNumber,
    workoutTarget:   meta.target,
    challengeTitle:  meta.challengeTitle,
    date:      `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`,
    dateLabel: now.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
    createdAt: now.toISOString(),
    coupleId:  proof.coupleId,
    createdBy,
  });
  // Mark the proof so BOTH partners show "Added to Our Memories".
  await updateDoc(doc(db, "challenges", proof.challengeId, "workoutProofs", proof.id), { memoryId: memId }).catch(() => {});
  return memId;
}

// Inverse of addWorkoutProofToMemory — un-save a workout proof from Our Memories.
// Deletes ONLY the shared coupleMemories doc and clears the proof's `memoryId`
// marker. The workout proof record and BOTH Storage photos are left completely
// untouched (this never deletes the original proof or images). Both partners see
// the un-saved state via the useWorkoutProofs subscription (memoryId → null).
// Accepts either a full proof (fitness screen) or a minimal ref built from a saved
// memory (Memories detail): { id = proofId, challengeId, memoryId = memory doc id }.
export async function removeWorkoutProofFromMemory(
  ref: { id: string; challengeId?: string; memoryId?: string | null },
): Promise<void> {
  const memId = ref.memoryId || `mem_wp_${ref.id}`;
  await deleteDoc(doc(db, "coupleMemories", memId)).catch(() => {});
  if (ref.challengeId && ref.id) {
    await updateDoc(doc(db, "challenges", ref.challengeId, "workoutProofs", ref.id), { memoryId: null }).catch(() => {});
  }
}
