import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, AppState, Image, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { GameRulesButton } from "./GameRulesButton";
import { GAME_RULES } from "../constants/gameRules";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { GameSession, useGameSessionActions } from "../context/GameSessionContext";
import { buildSessionQuestionIds, PLAY_GAME_META } from "../lib/playTogetherGames";
import { photoPromptText } from "../constants/photoPrompts";
import { PhotoSubmission } from "../lib/creativeGame";
import { useCreativeGameFlow } from "./useCreativeGameFlow";
import { PhotoPromptReveal } from "./PhotoPromptReveal";
import { SelectedPhoto, validatePicked, getSelection, setSelection, clearSelection } from "../lib/photoSelection";
import {
  PhotoPromptDraft, getPhotoPromptDraft, persistSelectedPhoto, deletePhotoDraft,
  savePhotoDraftMeta, draftToSelectedPhoto, validateDraftFile,
} from "../lib/photoPromptDraft";

// ── Photo Prompt (Phase 4D) — submission, upload & partner sync ───────────────
// Builds on 4B (camera/library selection + preview) and 4C (durable local
// draft). This phase adds submission via the SAME Creative Game Engine used by
// Draw Together (useCreativeGameFlow): optimize an upload copy → upload the JPEG
// to the couple-scoped Storage path → save URL+metadata to the answers doc →
// mark this partner complete (which fires the existing waiting/results-ready
// push once BOTH submit). After success the local draft is deleted and the
// screen locks to a read-only "Photo Submitted" state; a failure keeps the draft
// intact for retry. Reveal (side-by-side, reactions) is Phase 4E — NOT built
// here; both-submitted only shows that results are ready.
// ──────────────────────────────────────────────────────────────────────────────

const ACCENT = "#EC4899", ACCENT2 = "#F977B6";

interface Props {
  visible:     boolean;
  session:     GameSession | null;
  myCode:      string;
  myName:      string;
  partnerName: string;
  hasPartner:  boolean;
  onClose:     () => void;
  onPlayAgain?: () => void;
  onGameCompleted?: () => void;
}

export function PhotoPromptGameScreen(props: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const S = useMemo(() => makeStyles(colors), [colors]);
  const promptId = props.session?.questionIds[0];

  return (
    <Modal visible={props.visible} animationType="slide" onRequestClose={props.onClose} presentationStyle="fullScreen">
      {!props.session || !promptId ? (
        <View style={[S.root, { backgroundColor: colors.background, alignItems: "center", justifyContent: "center", padding: 28, gap: 14 }]}>
          <Ionicons name="alert-circle-outline" size={44} color={colors.mutedForeground} />
          <Text style={{ fontSize: 17, fontWeight: "800", color: colors.foreground, textAlign: "center" }}>
            {props.session ? "This photo prompt couldn't be loaded." : "This session couldn't be found."}
          </Text>
          <Pressable onPress={props.onClose} style={{ paddingVertical: 12, paddingHorizontal: 24 }}>
            <Text style={{ fontSize: 15, fontWeight: "800", color: ACCENT }}>Back to Play Together</Text>
          </Pressable>
        </View>
      ) : (
        <Content {...props} session={props.session} promptId={promptId} colors={colors} insets={insets} S={S} />
      )}
    </Modal>
  );
}

// Module-level so they keep stable identity across the screen's many re-renders
// (busy state, submit progress) instead of remounting the nav / overlay Modal
// each time.
function PhotoHeader({ colors, S, insetsTop, onLeft, isBack }: {
  colors: FullThemeColors; S: ReturnType<typeof makeStyles>; insetsTop: number; onLeft: () => void; isBack: boolean;
}) {
  return (
    <View style={[S.nav, { paddingTop: insetsTop + 8 }]}>
      <Pressable onPress={onLeft} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel={isBack ? "Back" : "Close"}>
        <Ionicons name={isBack ? "arrow-back" : "close"} size={isBack ? 22 : 24} color={colors.foreground} />
      </Pressable>
      <Text style={[S.navTitle, { color: colors.foreground }]}>Photo Prompt</Text>
      <GameRulesButton rules={GAME_RULES.photo_prompt} title="Photo Prompt" color={ACCENT} />
    </View>
  );
}

// Transient full-screen overlay — "Preparing photo…" (copying) / "Submitting…"
// (upload). Module-level so the Modal doesn't remount on every parent render.
function BusyOverlay({ show, label, colors, S }: {
  show: boolean; label: string; colors: FullThemeColors; S: ReturnType<typeof makeStyles>;
}) {
  return (
    <Modal visible={show} transparent animationType="fade">
      <View style={S.overlayCentered}>
        <View style={[S.prepCard, { backgroundColor: colors.card }]}>
          <ActivityIndicator size="small" color={ACCENT} />
          <Text style={[S.prepText, { color: colors.foreground }]}>{label}</Text>
        </View>
      </View>
    </Modal>
  );
}

function Content(props: Props & { session: GameSession; promptId: string; colors: FullThemeColors; insets: any; S: ReturnType<typeof makeStyles> }) {
  const { session, myCode, myName, partnerName, onClose, promptId, colors, insets, S } = props;
  const promptText = photoPromptText(promptId);
  const coupleId = session.coupleId;
  const router = useRouter();

  // The Creative Game Engine (shared with Draw Together) tracks who has
  // submitted, fires the results-ready push, and performs the upload + save.
  const flow = useCreativeGameFlow({ session, myCode, myName, questionId: promptId, onGameCompleted: props.onGameCompleted });
  const mySubmitted = flow.mySubmitted;
  const { startSession } = useGameSessionActions();

  // Play Again — a brand-NEW session with a fresh prompt. The finished session is
  // never overwritten (findActiveSession excludes completed sessions too).
  const playAgain = async () => {
    const id = await startSession("photo_prompt", PLAY_GAME_META.photo_prompt.label, "separate", buildSessionQuestionIds("photo_prompt"));
    if (id) router.replace({ pathname: "/play-game-session", params: { sessionId: id } } as any);
  };

  const inMem = getSelection(myCode, session.id);        // freshest in-session state, if any
  const [photo, setPhoto] = useState<SelectedPhoto | null>(inMem);
  const [restoring, setRestoring] = useState<boolean>(!inMem && !mySubmitted); // skip restore if already submitted
  const [recovery, setRecovery] = useState<null | "file-missing" | "corrupt">(null);
  const draftRef = useRef<PhotoPromptDraft | null>(null);
  const [permUi, setPermUi] = useState<null | "camera" | "library">(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedSub, setSubmittedSub] = useState<PhotoSubmission | null>(null);
  // Submit is disabled until the preview image actually loads (req 4).
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgLoadError, setImgLoadError] = useState(false);
  useEffect(() => { setImgLoaded(false); setImgLoadError(false); }, [photo?.localUri]);

  // ── Restore a durable draft on open (no flicker: start in a loading state,
  // never an empty selection first). In-memory selection, when present, is the
  // freshest and is never overwritten by older stored metadata. Skipped once
  // this partner has submitted (the draft is gone by then). ──
  const restore = useCallback(async () => {
    if (mySubmitted || getSelection(myCode, session.id)) { setRestoring(false); return; }
    setRestoring(true); setRecovery(null);
    const res = await getPhotoPromptDraft(myCode, session.id, coupleId);
    if (res.status === "ok") {
      draftRef.current = res.draft;
      const sel = draftToSelectedPhoto(res.draft);
      setSelection(sel); setPhoto(sel); setRecovery(null);
    } else if (res.status === "file-missing") {
      draftRef.current = res.draft; setPhoto(null); setRecovery("file-missing");
    } else if (res.status === "corrupt") {
      draftRef.current = null; setPhoto(null); setRecovery("corrupt");
    }
    setRestoring(false);
  }, [myCode, session.id, coupleId, mySubmitted]);

  useEffect(() => { let alive = true; (async () => { if (alive) await restore(); })(); return () => { alive = false; }; }, [restore]);

  // Once submitted, load this partner's stored photo for the read-only view
  // (covers a fresh app start into the waiting/ready state).
  useEffect(() => {
    if (!mySubmitted || submittedSub) return;
    let alive = true;
    flow.loadPhotoSubmission(myCode).then(s => { if (alive && s) setSubmittedSub(s); }).catch(() => {});
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mySubmitted, submittedSub]);

  // Flush metadata when the app leaves the foreground. The image file is never
  // recopied here — only the (already-saved) draft metadata is re-persisted.
  useEffect(() => {
    const sub = AppState.addEventListener("change", s => {
      if ((s === "background" || s === "inactive") && draftRef.current) void savePhotoDraftMeta(draftRef.current);
    });
    return () => sub.remove();
  }, []);

  // Copy the picked image into durable storage, then swap in the durable URI.
  // On failure the previous photo/draft is left untouched.
  const persistAndCommit = useCallback(async (picked: SelectedPhoto) => {
    setPreparing(true);
    const res = await persistSelectedPhoto(picked, coupleId, draftRef.current);
    setPreparing(false);
    if (!res.ok) { setError(res.error); return; }
    draftRef.current = res.draft;
    const durable = draftToSelectedPhoto(res.draft);
    setSelection(durable); setPhoto(durable);
    setError(null); setPermUi(null); setRecovery(null);
  }, [coupleId]);

  const takePhoto = async () => {
    if (busy || preparing) return; setBusy(true); setError(null);
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) { setPermUi("camera"); return; }
      const r = await ImagePicker.launchCameraAsync({ mediaTypes: "images" as any, allowsEditing: false, quality: 1, exif: false });
      if (r.canceled) return; // keep whatever was selected before
      const v = validatePicked(r.assets[0], { source: "camera", sessionId: session.id, userId: myCode, promptId });
      if (v.ok) await persistAndCommit(v.photo); else setError(v.error);
    } catch { setError("Couldn't open the camera. Please try again."); }
    finally { setBusy(false); }
  };

  const chooseLibrary = async () => {
    if (busy || preparing) return; setBusy(true); setError(null);
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) { setPermUi("library"); return; } // "limited" reports granted → allowed
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: "images" as any, allowsEditing: false, quality: 1, selectionLimit: 1, exif: false });
      if (r.canceled) return;
      const v = validatePicked(r.assets[0], { source: "library", sessionId: session.id, userId: myCode, promptId });
      if (v.ok) await persistAndCommit(v.photo); else setError(v.error);
    } catch { setError("Couldn't open your photos. Please try again."); }
    finally { setBusy(false); }
  };

  const openSettings = () => { Linking.openSettings().catch(() => {}); };

  // Safe exit — never trap the user. If there's an unsubmitted photo (or an
  // upload in flight), confirm first; the photo is kept as a durable draft either
  // way, so leaving loses nothing. With no photo, close straight away.
  const guardedClose = () => {
    if (submitting || (photo && !mySubmitted)) { setConfirmExit(true); return; }
    onClose();
  };

  // ── Submit (Phase 4D): validate → optimize+upload+save+complete → drop draft.
  // Double-tap-safe. On any failure the durable draft is kept for retry (retry
  // is idempotent — same storage object + answers doc), so the photo is never
  // lost and never uploaded twice.
  const doSubmit = async () => {
    setConfirmSubmit(false);
    if (submitting || mySubmitted) return;                       // no double-submit
    const draft = draftRef.current;
    if (!session.participantIds.includes(myCode)) { setSubmitError("You're not part of this session."); return; }
    if (!photo || !draft || !promptId) { setSubmitError("Your photo couldn't be found. Please choose it again."); return; }
    const fileOk = await validateDraftFile(draft.localFileUri);  // local file still exists & loads
    if (!fileOk.ok) { setRecovery("file-missing"); return; }

    setSubmitting(true); setSubmitError(null);
    const res = await flow.submitPhoto(draft.localFileUri, draft.width, draft.height);
    if (!res.ok) {
      setSubmitting(false);
      setSubmitError("Your photo couldn't be submitted. It's still saved — tap Submit Photo to try again.");
      return;                                                    // KEEP the draft
    }
    // Full success (upload + Firestore + completion). Now — and only now — retire
    // the local draft + in-memory selection. Keep the overlay up (don't clear
    // `submitting`) until the live session flips mySubmitted and the read-only
    // submitted screen replaces this one — avoids a flash of the deleted draft.
    if (res.submission) setSubmittedSub(res.submission);
    await deletePhotoDraft(myCode, session.id).catch(() => {});
    clearSelection(myCode, session.id);
    draftRef.current = null;
  };

  // Header + BusyOverlay are module-level components (see below) — kept out of
  // this render body so they don't remount (and restart the overlay animation)
  // on every state change during submission.
  const Header = ({ back }: { back?: () => void }) => (
    <PhotoHeader colors={colors} S={S} insetsTop={insets.top} onLeft={back ?? guardedClose} isBack={!!back} />
  );
  const PreparingOverlay = () => <BusyOverlay show={preparing} label="Preparing photo…" colors={colors} S={S} />;

  // ── REVEAL (both submitted, results ready) — Phase 4E ─────────────────────────
  // Opening an active Photo Prompt with results ready lands straight here, never
  // back on the picker/submit screen. finalize() runs only once BOTH have viewed.
  if (flow.phase === "reveal") {
    return (
      <PhotoPromptReveal
        session={session} myCode={myCode} partnerName={partnerName}
        promptId={promptId} promptText={promptText}
        onFinalize={() => flow.finalize(`You both shared: ${promptText}`)}
        onPlayAgain={playAgain}
        onClose={onClose}
      />
    );
  }

  // ── SUBMITTED, waiting on partner (locked, read-only) ─────────────────────────
  // Photo is locked: no replace/remove/camera/gallery/submit. No countdown, no
  // spinner, no waiting room — the results-ready push brings both users back.
  if (mySubmitted) {
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>
        <Header />
        <ScrollView contentContainerStyle={S.center}>
          {submittedSub?.downloadURL ? (
            <View style={[S.submittedImageWrap, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
              <Image source={{ uri: submittedSub.downloadURL }} style={StyleSheet.absoluteFill} resizeMode="contain" accessible accessibilityLabel="Your submitted photo" />
            </View>
          ) : (
            <Ionicons name="checkmark-circle" size={54} color={ACCENT} />
          )}
          <View style={[S.submittedChip, { backgroundColor: ACCENT + "15" }]}>
            <Ionicons name="lock-closed" size={13} color={ACCENT} />
            <Text style={[S.submittedChipText, { color: ACCENT }]}>Photo Submitted</Text>
          </View>
          <Text style={[S.title, { color: colors.foreground, textAlign: "center" }]}>Your photo has been submitted.</Text>
          <Text style={[S.instruction, { color: colors.mutedForeground }]}>
            We'll reveal both photos once {partnerName} finishes. We'll let you both know — no need to wait here.
          </Text>
          <View style={{ width: "100%", gap: 10, marginTop: 8 }}>
            <Pressable style={S.primaryWrap} onPress={() => router.replace("/play-together" as any)} accessibilityRole="button" accessibilityLabel="Back to Play Together">
              <LinearGradient colors={[ACCENT, ACCENT2]} style={S.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}><Text style={S.primaryTxt}>Back to Play Together</Text></LinearGradient>
            </Pressable>
            <Pressable style={S.doneBtn} onPress={() => router.replace("/(tabs)" as any)} accessibilityRole="button" accessibilityLabel="Return home"><Text style={[S.doneTxt, { color: colors.mutedForeground }]}>Return Home</Text></Pressable>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ── RESTORING (durable draft lookup) — lightweight, no flicker ──
  if (restoring) {
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>
        <Header />
        <View style={S.loadingWrap}>
          <ActivityIndicator size="large" color={ACCENT} />
          <Text style={[S.loadingText, { color: colors.mutedForeground }]}>Restoring your photo…</Text>
        </View>
      </View>
    );
  }

  // ── RECOVERY (metadata exists but the file is missing / corrupt) ──
  if (recovery) {
    const missing = recovery === "file-missing";
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>
        <Header />
        <ScrollView contentContainerStyle={S.center}>
          <Ionicons name="image-outline" size={46} color={colors.mutedForeground} />
          <Text style={[S.title, { color: colors.foreground, textAlign: "center" }]}>Your saved photo could not be restored.</Text>
          <Text style={[S.instruction, { color: colors.mutedForeground }]}>Choose another photo or take a new one for this prompt — your session and prompt stay the same.</Text>
          <View style={{ width: "100%", gap: 10, marginTop: 8 }}>
            <Pressable style={[S.primaryWrap, (busy || preparing) && { opacity: 0.6 }]} disabled={busy || preparing} onPress={chooseLibrary} accessibilityRole="button" accessibilityLabel="Choose another photo">
              <LinearGradient colors={[ACCENT, ACCENT2]} style={S.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}><Ionicons name="images-outline" size={18} color="#fff" /><Text style={S.primaryTxt}>Choose Another Photo</Text></LinearGradient>
            </Pressable>
            <Pressable style={[S.secondary, { borderColor: colors.border + "80" }, (busy || preparing) && { opacity: 0.6 }]} disabled={busy || preparing} onPress={takePhoto} accessibilityRole="button" accessibilityLabel="Take a new photo"><Ionicons name="camera-outline" size={18} color={colors.foreground} /><Text style={[S.secondaryTxt, { color: colors.foreground }]}>Take a New Photo</Text></Pressable>
            {missing && (
              <Pressable style={S.doneBtn} onPress={() => void restore()} accessibilityRole="button" accessibilityLabel="Try again"><Text style={[S.doneTxt, { color: colors.mutedForeground }]}>Try Again</Text></Pressable>
            )}
          </View>
          {error && <Text style={S.errText}>{error}</Text>}
        </ScrollView>
        <PreparingOverlay />
      </View>
    );
  }

  // ── PERMISSION DENIED ──
  if (permUi) {
    const isCam = permUi === "camera";
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>
        <Header back={() => setPermUi(null)} />
        <ScrollView contentContainerStyle={S.center}>
          <Ionicons name={isCam ? "camera-outline" : "images-outline"} size={46} color={colors.mutedForeground} />
          <Text style={[S.title, { color: colors.foreground, textAlign: "center" }]}>{isCam ? "Camera access is needed to take a photo." : "Photo access is needed to choose a photo."}</Text>
          <View style={{ width: "100%", gap: 10, marginTop: 8 }}>
            <Pressable style={S.primaryWrap} onPress={isCam ? takePhoto : chooseLibrary} accessibilityRole="button" accessibilityLabel="Try again">
              <LinearGradient colors={[ACCENT, ACCENT2]} style={S.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}><Text style={S.primaryTxt}>Try Again</Text></LinearGradient>
            </Pressable>
            <Pressable style={[S.secondary, { borderColor: colors.border + "80" }]} onPress={openSettings} accessibilityRole="button" accessibilityLabel="Open settings"><Text style={[S.secondaryTxt, { color: colors.foreground }]}>Open Settings</Text></Pressable>
            <Pressable style={[S.secondary, { borderColor: colors.border + "80" }]} onPress={() => { setPermUi(null); isCam ? chooseLibrary() : takePhoto(); }} accessibilityRole="button" accessibilityLabel={isCam ? "Choose from library" : "Take photo"}><Text style={[S.secondaryTxt, { color: colors.foreground }]}>{isCam ? "Choose From Library" : "Take Photo"}</Text></Pressable>
            <Pressable style={S.doneBtn} onPress={() => setPermUi(null)}><Text style={[S.doneTxt, { color: colors.mutedForeground }]}>Cancel</Text></Pressable>
          </View>
        </ScrollView>
        <PreparingOverlay />
      </View>
    );
  }

  // ── PREVIEW ──
  if (photo) {
    const ar = photo.width && photo.height && photo.width > 0 && photo.height > 0 ? photo.width / photo.height : undefined;
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>
        <Header />
        <View style={{ flex: 1, paddingHorizontal: 16, paddingTop: 4 }}>
          <View style={[S.promptChip, { backgroundColor: ACCENT + "12", borderColor: ACCENT + "2A" }]}>
            <Ionicons name="camera" size={13} color={ACCENT} />
            <Text style={[S.promptText, { color: colors.foreground }]} numberOfLines={2}>{promptText}</Text>
          </View>
          <View style={S.notSubmitted}>
            <Ionicons name="lock-open-outline" size={13} color={colors.mutedForeground} />
            <Text style={[S.notSubmittedText, { color: colors.mutedForeground }]}>Not submitted — retake or choose a different photo before submitting.</Text>
          </View>
          <View style={[S.imageWrap, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}>
            <Image
              source={{ uri: photo.localUri }}
              style={StyleSheet.absoluteFill}
              resizeMode="contain"
              accessible accessibilityLabel="Your selected photo"
              onLoad={() => { setImgLoaded(true); setImgLoadError(false); }}
              onError={() => { setImgLoaded(false); setImgLoadError(true); }}
            />
            {!imgLoaded && !imgLoadError && (
              <View style={S.imgLoadingOverlay}><ActivityIndicator size="small" color={ACCENT} /></View>
            )}
          </View>
          {imgLoadError && <Text style={[S.errText, { marginTop: 10 }]}>This photo couldn't be loaded. Retake or choose a different one.</Text>}
          {submitError && <Text style={[S.errText, { marginTop: 10 }]}>{submitError}</Text>}
        </View>

        <View style={[S.footer, { paddingBottom: insets.bottom + 14, gap: 10 }]}>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Pressable style={[S.secondary, { flex: 1, borderColor: colors.border + "80" }, (submitting || busy || preparing) && { opacity: 0.5 }]} disabled={submitting || busy || preparing} onPress={takePhoto} accessibilityRole="button" accessibilityLabel="Retake photo"><Ionicons name="camera-outline" size={17} color={colors.foreground} /><Text style={[S.secondaryTxt, { color: colors.foreground }]}>Retake Photo</Text></Pressable>
            <Pressable style={[S.secondary, { flex: 1, borderColor: colors.border + "80" }, (submitting || busy || preparing) && { opacity: 0.5 }]} disabled={submitting || busy || preparing} onPress={chooseLibrary} accessibilityRole="button" accessibilityLabel="Choose a different photo"><Ionicons name="images-outline" size={17} color={colors.foreground} /><Text style={[S.secondaryTxt, { color: colors.foreground }]}>Choose Different</Text></Pressable>
          </View>
          <Pressable style={[S.primaryWrap, (submitting || !imgLoaded) && { opacity: 0.6 }]} disabled={submitting || !imgLoaded} onPress={() => setConfirmSubmit(true)} accessibilityRole="button" accessibilityLabel={submitError ? "Retry submitting photo" : "Submit photo"}>
            <LinearGradient colors={[ACCENT, ACCENT2]} style={S.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}><Ionicons name={submitError ? "refresh" : "cloud-upload-outline"} size={18} color="#fff" /><Text style={S.primaryTxt}>{submitting ? "Submitting…" : submitError ? "Retry" : "Submit Photo"}</Text></LinearGradient>
          </Pressable>
        </View>

        <Modal visible={confirmSubmit} transparent animationType="fade" onRequestClose={() => setConfirmSubmit(false)}>
          <View style={S.overlayCentered}>
            <View style={[S.confirmCard, { backgroundColor: colors.card }]}>
              <Text style={[S.confirmTitle, { color: colors.foreground }]}>Submit this photo?</Text>
              <Text style={[S.confirmSub, { color: colors.mutedForeground }]}>After submitting you won't be able to replace it.</Text>
              <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
                <Pressable style={[S.secondary, { flex: 1, borderColor: colors.border + "80" }]} onPress={() => setConfirmSubmit(false)}><Text style={[S.secondaryTxt, { color: colors.foreground }]}>Cancel</Text></Pressable>
                <Pressable style={[S.secondary, { flex: 1, borderColor: ACCENT, backgroundColor: ACCENT + "14" }]} onPress={doSubmit}><Text style={[S.secondaryTxt, { color: ACCENT }]}>Submit</Text></Pressable>
              </View>
            </View>
          </View>
        </Modal>

        <Modal visible={confirmExit} transparent animationType="fade" onRequestClose={() => setConfirmExit(false)}>
          <View style={S.overlayCentered}>
            <View style={[S.confirmCard, { backgroundColor: colors.card }]}>
              <Text style={[S.confirmTitle, { color: colors.foreground }]}>{submitting ? "Leave while uploading?" : "Leave without submitting?"}</Text>
              <Text style={[S.confirmSub, { color: colors.mutedForeground }]}>
                {submitting
                  ? "Your upload is still in progress. Your photo is saved, so you can come back and submit again."
                  : "Your photo is saved as a draft — you can come back to this prompt and submit it anytime."}
              </Text>
              <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
                <Pressable style={[S.secondary, { flex: 1, borderColor: colors.border + "80" }]} onPress={() => setConfirmExit(false)}><Text style={[S.secondaryTxt, { color: colors.foreground }]}>Keep Editing</Text></Pressable>
                <Pressable style={[S.secondary, { flex: 1, borderColor: ACCENT, backgroundColor: ACCENT + "14" }]} onPress={() => { setConfirmExit(false); onClose(); }}><Text style={[S.secondaryTxt, { color: ACCENT }]}>Leave</Text></Pressable>
              </View>
            </View>
          </View>
        </Modal>

        <BusyOverlay show={preparing} label="Preparing photo…" colors={colors} S={S} />
        <BusyOverlay show={submitting} label="Submitting photo…" colors={colors} S={S} />
      </View>
    );
  }

  // ── ENTRY / photoSelection ──
  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <Header />
      <ScrollView contentContainerStyle={S.center}>
        <Text style={{ fontSize: 60 }}>📸</Text>
        <View style={[S.promptCard, { backgroundColor: ACCENT + "12", borderColor: ACCENT + "2A" }]}>
          <Text style={[S.promptLabel, { color: ACCENT }]}>TODAY'S PROMPT</Text>
          <Text style={[S.promptBig, { color: colors.foreground }]}>{promptText}</Text>
        </View>
        <Text style={[S.instruction, { color: colors.mutedForeground }]}>Take one photo that best matches today's prompt. You'll reveal your photos together after both of you submit.</Text>
        {error && <Text style={S.errText}>{error}</Text>}
        <View style={{ width: "100%", gap: 12, marginTop: 4 }}>
          <Pressable style={[S.primaryWrap, (busy || preparing) && { opacity: 0.6 }]} disabled={busy || preparing} onPress={takePhoto} accessibilityRole="button" accessibilityLabel="Take photo">
            <LinearGradient colors={[ACCENT, ACCENT2]} style={S.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}><Ionicons name="camera" size={18} color="#fff" /><Text style={S.primaryTxt}>Take Photo</Text></LinearGradient>
          </Pressable>
          <Pressable style={[S.secondary, { borderColor: colors.border + "80" }, (busy || preparing) && { opacity: 0.6 }]} disabled={busy || preparing} onPress={chooseLibrary} accessibilityRole="button" accessibilityLabel="Choose from library">
            <Ionicons name="images-outline" size={18} color={colors.foreground} /><Text style={[S.secondaryTxt, { color: colors.foreground }]}>Choose From Library</Text>
          </Pressable>
        </View>
      </ScrollView>
      <PreparingOverlay />
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: c.border + "30" },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navTitle: { flex: 1, fontSize: 16, fontWeight: "700", textAlign: "center" },

  center: { flexGrow: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28, paddingVertical: 28, gap: 16 },
  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14 },
  loadingText: { fontSize: 14, fontWeight: "600" },
  prepCard: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, paddingVertical: 16, paddingHorizontal: 22 },
  prepText: { fontSize: 15, fontWeight: "700" },
  title: { fontSize: 18, fontWeight: "800", lineHeight: 24 },
  promptCard: { width: "100%", borderRadius: 18, borderWidth: 1, paddingHorizontal: 22, paddingVertical: 20, gap: 6 },
  promptLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 0.6 },
  promptBig: { fontSize: 21, fontWeight: "800", lineHeight: 28 },
  instruction: { fontSize: 14.5, fontWeight: "500", lineHeight: 21, textAlign: "center" },
  errText: { fontSize: 13.5, fontWeight: "700", color: "#EF4444", textAlign: "center" },

  promptChip: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 9, marginBottom: 8 },
  promptText: { flex: 1, fontSize: 14.5, fontWeight: "700", lineHeight: 19 },
  notSubmitted: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 10 },
  notSubmittedText: { fontSize: 12.5, fontWeight: "600" },
  imageWrap: { flex: 1, borderRadius: 16, borderWidth: 1, overflow: "hidden" },
  imgLoadingOverlay: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
  devNote: { fontSize: 12.5, fontWeight: "600", textAlign: "center", marginTop: 10 },
  submittedImageWrap: { width: "100%", height: 260, borderRadius: 16, borderWidth: 1, overflow: "hidden" },
  submittedChip: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  submittedChipText: { fontSize: 12.5, fontWeight: "800", letterSpacing: 0.3 },

  footer: { paddingHorizontal: 16, paddingTop: 8 },
  primaryWrap: { borderRadius: 16, overflow: "hidden", width: "100%" },
  primary: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16 },
  primaryTxt: { fontSize: 16, fontWeight: "800", color: "#fff" },
  secondary: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 16, borderWidth: 1.5, paddingVertical: 15 },
  secondaryTxt: { fontSize: 15, fontWeight: "800" },
  doneBtn: { marginTop: 6, paddingVertical: 10, alignItems: "center" },
  doneTxt: { fontSize: 14, fontWeight: "700" },

  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 34, gap: 10 },
  sheetTitle: { fontSize: 17, fontWeight: "800", marginBottom: 4 },
  sheetBtn: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1.5, borderRadius: 14, paddingVertical: 15, paddingHorizontal: 16 },
  sheetBtnText: { fontSize: 15, fontWeight: "700" },
  overlayCentered: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center", paddingHorizontal: 28 },
  confirmCard: { width: "100%", borderRadius: 22, padding: 22, gap: 10 },
  confirmTitle: { fontSize: 19, fontWeight: "800" },
  confirmSub: { fontSize: 14, lineHeight: 20 },
});
