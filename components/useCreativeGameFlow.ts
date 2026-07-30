import { useEffect, useRef, useState } from "react";
import { GameSession, useGameSessionActions } from "../context/GameSessionContext";
import {
  CreativeSubmission, uploadDrawing, parseSubmission, RENDER_VERSION,
  PhotoSubmission, uploadPhoto, parsePhotoSubmission, SUBMISSION_VERSION,
} from "../lib/creativeGame";
import { optimizeForUpload, deleteOptimized } from "../lib/photoOptimize";

// ── useCreativeGameFlow — the reusable Creative Game Engine ───────────────────
// The media-submission counterpart to useRevealGameFlow, built on the SAME
// existing session engine (shared sessions, completion tracking, delayed
// reveal, notifications, finalize, reactions). Any creative game — Draw
// Together now, Photo Prompt later — plugs in by supplying its own capture UI
// (a canvas, a photo picker) and calling submit(base64, w, h). Everything else
// — hidden-until-both-submit, duplicate-session prevention, resume, results
// notification — is shared here and in GameSessionContext.
//
// Phases (each partner, independently):
//   draw    → I haven't submitted yet
//   pending → I submitted; partner hasn't (free to leave)
//   reveal  → both submitted (results ready). This hook LOADS both submissions
//             for the reveal but does NOT finalize automatically — the reveal
//             screen (Phase 3E) calls finalize() when it opens. Phase 3D only
//             prepares this state and does not render the reveal.
// ──────────────────────────────────────────────────────────────────────────────

export type CreativePhase = "draw" | "pending" | "reveal";

export function useCreativeGameFlow(opts: {
  session:     GameSession;
  myCode:      string;
  myName:      string;
  questionId:  string;          // the shared prompt id (session.questionIds[0])
  onGameCompleted?: () => void;
}) {
  const { session, myCode, myName, questionId, onGameCompleted } = opts;
  const { submitAnswer, getAnswers, markParticipantComplete, finalizeSession } = useGameSessionActions();

  const otherCode = session.participantIds.find(id => id !== myCode);
  const mySubmitted = session.completedBy.includes(myCode);
  const partnerSubmitted = !!otherCode && session.completedBy.includes(otherCode);
  const bothSubmitted = mySubmitted && (!otherCode || partnerSubmitted);
  const phase: CreativePhase = !mySubmitted ? "draw" : !bothSubmitted ? "pending" : "reveal";

  const [mySubmission, setMySubmission] = useState<CreativeSubmission | null>(null);
  const [partnerSubmission, setPartnerSubmission] = useState<CreativeSubmission | null>(null);
  const [revealLoading, setRevealLoading] = useState(false);

  // Load both submissions once results unlock (for Phase 3E's reveal). No
  // finalize here — that's an explicit action the reveal screen takes.
  useEffect(() => {
    if (phase !== "reveal" || !otherCode) return;
    let cancelled = false;
    setRevealLoading(true);
    Promise.all([getAnswers(session.id, myCode), getAnswers(session.id, otherCode)]).then(([mine, theirs]) => {
      if (cancelled) return;
      setMySubmission(parseSubmission(mine[questionId]));
      setPartnerSubmission(parseSubmission(theirs[questionId]));
      setRevealLoading(false);
    }).catch(() => setRevealLoading(false));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, otherCode, session.id]);

  // Upload the rendered image → save the submission (URL + metadata, never bytes)
  // → mark this partner complete (which flips the session to "results ready" and
  // fires the existing "results are ready" push once both are in). Returns
  // { ok:false } on ANY failure so the caller keeps the drawing + offers retry;
  // the partner is NOT marked complete unless upload AND the DB write succeed.
  const submit = async (base64Png: string, w: number, h: number): Promise<{ ok: boolean; error?: string }> => {
    try {
      let downloadURL = "", storagePath = "";
      if (otherCode) {
        const up = await uploadDrawing(session.coupleId, session.id, myCode, base64Png);
        downloadURL = up.downloadURL; storagePath = up.storagePath;
      }
      const sub: CreativeSubmission = {
        downloadURL, storagePath, imageWidth: w, imageHeight: h,
        renderVersion: RENDER_VERSION, submittedAt: new Date().toISOString(), status: "submitted",
      };
      const ok = await submitAnswer(session.id, questionId, myCode, JSON.stringify(sub));
      if (!ok) return { ok: false, error: "save-failed" };
      await markParticipantComplete(session.id, myCode, {
        waiting: { title: `${myName} finished their drawing.`, body: "Your turn — draw the same prompt to reveal both." },
        ready:   { title: "Your Draw Together results are ready.", body: "Open Play Together to see both drawings." },
      });
      return { ok: true };
    } catch {
      return { ok: false, error: "upload-failed" };
    }
  };

  // Photo Prompt submit (Phase 4D) — optimize an upload copy → upload the JPEG →
  // save the submission (URL + metadata, never bytes) → mark this partner
  // complete (fires the existing waiting/results-ready push). Reuses the exact
  // same completion + notification path as drawings. The optimized temp file is
  // always cleaned up; the caller's durable draft is left untouched so a failure
  // loses nothing and a retry is idempotent (same storage path + answers doc).
  const submitPhoto = async (
    fileUri: string, srcW?: number, srcH?: number,
  ): Promise<{ ok: boolean; error?: string; submission?: PhotoSubmission }> => {
    let optimizedUri: string | null = null;
    try {
      const opt = await optimizeForUpload(fileUri, srcW, srcH);
      optimizedUri = opt.uri;
      let storagePath = "", downloadURL = "";
      if (otherCode) {
        const up = await uploadPhoto(session.coupleId, session.id, myCode, opt.uri);
        storagePath = up.storagePath; downloadURL = up.downloadURL;
      }
      const sub: PhotoSubmission = {
        userId: myCode, storagePath, downloadURL, mimeType: "image/jpeg",
        width: opt.width, height: opt.height,
        submittedAt: new Date().toISOString(), status: "submitted", submissionVersion: SUBMISSION_VERSION,
      };
      const ok = await submitAnswer(session.id, questionId, myCode, JSON.stringify(sub));
      if (!ok) { await deleteOptimized(optimizedUri); return { ok: false, error: "save-failed" }; }
      await markParticipantComplete(session.id, myCode, {
        waiting: { title: `${myName} submitted their photo.`, body: "Your turn — add your photo to reveal both." },
        ready:   { title: "Your Photo Prompt reveal is ready.", body: "Open Play Together to see both photos." },
      });
      await deleteOptimized(optimizedUri);
      return { ok: true, submission: sub };
    } catch {
      if (optimizedUri) await deleteOptimized(optimizedUri);
      return { ok: false, error: "upload-failed" };
    }
  };

  // Load a single partner's stored photo submission (for the read-only submitted
  // view + reveal). Reuses the existing answers subcollection.
  const loadPhotoSubmission = async (userId: string): Promise<PhotoSubmission | null> => {
    const ans = await getAnswers(session.id, userId);
    return parsePhotoSubmission(ans[questionId]);
  };

  // Explicit finalize (records history/stats, marks the session terminal). The
  // reveal screen (Phase 3E) calls this when it opens; guarded/idempotent.
  const finalizedRef = useRef(false);
  const finalize = async (summary: string) => {
    if (finalizedRef.current) return;
    finalizedRef.current = true;
    await finalizeSession(session.id, summary).then(() => onGameCompleted?.()).catch(() => {});
  };

  return { phase, otherCode, mySubmitted, partnerSubmitted, bothSubmitted, mySubmission, partnerSubmission, revealLoading, submit, submitPhoto, loadPhotoSubmission, finalize };
}
