import React, { useEffect, useRef, useState } from "react";
import { View, Text, Pressable, StyleSheet, ActivityIndicator, Image } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as ImageManipulator from "expo-image-manipulator";
import { CameraView, useCameraPermissions } from "expo-camera";

// ─────────────────────────────────────────────────────────────────────────────
// Workout Proof — ONE-TAP dual capture that FEELS like a single photo.
//
// Front camera opens. The user taps the shutter ONCE → the selfie captures and is
// FROZEN full-screen instantly. Behind that frozen selfie the lens silently
// switches to the rear camera and, the moment the rear preview reports ready,
// auto-captures the surroundings — the user never sees the flip or a second
// preview. Both photos are captured LOCALLY first; the caller does all
// optimizing/uploading afterward (uploads run concurrently). If the rear capture
// fails, the selfie is kept and only the rear step is retried.
// ─────────────────────────────────────────────────────────────────────────────

export type CapturedPhoto = { uri: string; width?: number; height?: number };

const READY_TIMEOUT_MS     = 1500;  // MAX wait for a lens to report ready (returns early once ready)
const REAR_SETTLE_MS       = 120;   // minimal exposure/focus settle after rear reports ready
const REAR_RETRY_WARMUP_MS = 700;   // longer warmup before the single automatic retry
const CAPTURE_TIMEOUT_MS   = 6000;  // hard cap so takePictureAsync can't hang

export function WorkoutProofCamera({ onCaptured, onCancel, sessionKey = 0 }: {
  onCaptured: (p: { selfie: CapturedPhoto; surroundings: CapturedPhoto }) => void;
  onCancel:   () => void;
  sessionKey?: number;   // bumped per workout → forces a fresh CameraView instance
}) {
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const camRef     = useRef<CameraView>(null);
  const busyRef    = useRef(false);   // capture lock — released in finally, always
  const readyRef   = useRef(false);   // set by onCameraReady for the CURRENT lens
  const mountedRef = useRef(true);    // false after unmount → abort any async work
  const timersRef  = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const selfieRef  = useRef<CapturedPhoto | null>(null);   // kept so rear-retry never re-takes the selfie
  const [facing, setFacing] = useState<"front" | "back">("front");
  const [phase,  setPhase]  = useState<"selfie" | "capturing" | "error">("selfie");
  const [frozenSelfie, setFrozenSelfie] = useState<string | null>(null);   // shown over the rear preview

  // Lifecycle reset on unmount — stop async work, clear timers, release refs.
  useEffect(() => {
    mountedRef.current = true;
    readyRef.current   = false;
    busyRef.current    = false;
    selfieRef.current  = null;
    return () => {
      mountedRef.current = false;
      readyRef.current   = false;
      busyRef.current    = false;
      selfieRef.current  = null;
      timersRef.current.forEach(clearTimeout);
      timersRef.current.clear();
    };
  }, []);

  // Tracked, cancelable sleep (cleared on unmount).
  const sleep = (ms: number) => new Promise<void>(res => {
    const t = setTimeout(() => { timersRef.current.delete(t); res(); }, ms);
    timersRef.current.add(t);
  });

  // Auto-prompt for camera access when the sheet opens.
  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) requestPermission();
  }, [permission]);

  // Capture with a hard timeout so a dead/not-ready lens can't freeze the flow.
  const takeOne = async (): Promise<CapturedPhoto> => {
    const cam = camRef.current;
    if (!cam) throw new Error("no-camera-ref");
    const shot = cam.takePictureAsync({ quality: 0.7, skipProcessing: false });
    const timeout = new Promise<never>((_, rej) => {
      const t = setTimeout(() => { timersRef.current.delete(t); rej(new Error("capture-timeout")); }, CAPTURE_TIMEOUT_MS);
      timersRef.current.add(t);
    });
    const r = await Promise.race([shot, timeout]);
    if (!r?.uri) throw new Error("no-photo");
    return { uri: r.uri, width: r.width, height: r.height };
  };

  // Wait until the current lens reports ready (onCameraReady) — polls quickly and
  // returns AS SOON AS ready; bails after maxMs so a device that doesn't re-fire
  // onCameraReady still proceeds (the retry-once below covers a too-early shot).
  const waitReady = async (maxMs: number) => {
    const start = Date.now();
    while (mountedRef.current && !readyRef.current && Date.now() - start < maxMs) await sleep(40);
  };

  // Rear capture — runs BEHIND the frozen selfie. Triggers off actual rear
  // readiness (not a fixed delay), with a single automatic retry. On success it
  // returns BOTH local photos; on failure it keeps the selfie and shows retry.
  const doRearCapture = async (selfie: CapturedPhoto) => {
    try {
      readyRef.current = false;
      setFacing("back");
      await waitReady(READY_TIMEOUT_MS);        // wait for the rear preview to be ready
      await sleep(REAR_SETTLE_MS);              // tiny exposure settle
      if (!mountedRef.current) return;

      let surroundings: CapturedPhoto;
      try {
        surroundings = await takeOne();
      } catch {
        await sleep(REAR_RETRY_WARMUP_MS);      // one warmup + retry
        if (!mountedRef.current) return;
        surroundings = await takeOne();
      }
      if (!mountedRef.current) return;

      try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } catch {}
      onCaptured({ selfie, surroundings });     // caller optimizes + uploads both, concurrently
    } catch {
      readyRef.current = false;
      if (mountedRef.current) setPhase("error");   // keep the frozen selfie; retry re-runs ONLY the rear
    }
  };

  // The ONE manual press: capture the selfie, freeze it, then silently grab the rear.
  const onShutter = async () => {
    if (busyRef.current || phase !== "selfie") return;
    busyRef.current = true;
    try {
      try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); } catch {}

      // Selfie — ensure the FRONT lens is actually ready, then capture.
      await waitReady(READY_TIMEOUT_MS);
      if (!mountedRef.current) return;
      let selfie: CapturedPhoto;
      try {
        selfie = await takeOne();
      } catch {
        readyRef.current = false;
        if (mountedRef.current) setPhase("selfie");   // selfie failed → let them tap again
        return;
      }
      if (!mountedRef.current) return;

      // FRONT-CAMERA MIRRORING: the live preview is mirrored (natural selfie), but
      // takePictureAsync returns the UN-mirrored image — so flip the selfie file
      // horizontally ONCE here. Every downstream surface (frozen preview, Review
      // Proof, upload, partner view, Memories) then shows this same mirrored file,
      // matching what the user saw. The rear/environment photo is NEVER flipped.
      try {
        const flipped = await ImageManipulator.manipulateAsync(
          selfie.uri,
          [{ flip: ImageManipulator.FlipType.Horizontal }],
          { compress: 1, format: ImageManipulator.SaveFormat.JPEG },
        );
        if (flipped?.uri) selfie = { uri: flipped.uri, width: flipped.width, height: flipped.height };
      } catch { /* fall back to the raw capture if the flip fails */ }
      if (!mountedRef.current) return;

      // Freeze the selfie on screen INSTANTLY — the rear flip happens behind it.
      selfieRef.current = selfie;
      setFrozenSelfie(selfie.uri);
      setPhase("capturing");

      await doRearCapture(selfie);
    } finally {
      busyRef.current = false;
    }
  };

  // Retry the REAR capture only — reuse the already-captured selfie (never lost).
  const retryRear = async () => {
    if (busyRef.current) return;
    const selfie = selfieRef.current;
    if (!selfie) { setFrozenSelfie(null); readyRef.current = false; setFacing("front"); setPhase("selfie"); return; }
    busyRef.current = true;
    setPhase("capturing");
    try { await doRearCapture(selfie); } finally { busyRef.current = false; }
  };

  // ── Permission gates ──
  if (!permission) {
    return <View style={[s.fill, s.center]}><ActivityIndicator color="#fff" /></View>;
  }
  if (!permission.granted) {
    return (
      <View style={[s.fill, s.center, { padding: 28 }]}>
        <Ionicons name="camera-outline" size={40} color="#fff" />
        <Text style={s.msg}>Camera access is needed to capture your workout proof.</Text>
        {permission.canAskAgain
          ? <Pressable style={s.btn} onPress={requestPermission}><Text style={s.btnTxt}>Allow Camera</Text></Pressable>
          : <Text style={s.sub}>Enable it in Settings, then try again.</Text>}
        <Pressable onPress={onCancel} hitSlop={12} style={{ marginTop: 18 }}><Text style={s.cancel}>Cancel</Text></Pressable>
      </View>
    );
  }

  const overlayVisible = (phase === "capturing" || phase === "error") && !!frozenSelfie;

  return (
    <View style={s.fill}>
      <CameraView
        key={`cam-${sessionKey}`}
        ref={camRef}
        style={StyleSheet.absoluteFill}
        facing={facing}
        onCameraReady={() => { readyRef.current = true; }}
      />

      {/* Frozen selfie — covers the rear preview so the flip is never seen. */}
      {overlayVisible && (
        <Image source={{ uri: frozenSelfie! }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      )}

      {/* Top bar (selfie phase only) */}
      {phase === "selfie" && (
        <View style={[s.top, { paddingTop: insets.top + 8 }]}>
          <Pressable onPress={onCancel} hitSlop={14} style={s.iconBtn}><Ionicons name="close" size={26} color="#fff" /></Pressable>
          <Text style={s.hint}>Take your workout selfie</Text>
          <View style={s.iconBtn} />
        </View>
      )}

      {/* Very subtle "saving" chip over the frozen selfie — NOT a full loading screen. */}
      {phase === "capturing" && (
        <View style={[s.savingChip, { top: insets.top + 16 }]}>
          <ActivityIndicator color="#fff" size="small" />
          <Text style={s.savingTxt}>Saving…</Text>
        </View>
      )}

      {/* Bottom controls */}
      {phase === "selfie" && (
        <View style={[s.bottom, { paddingBottom: insets.bottom + 24 }]}>
          <Text style={s.tip}>Tap once — we'll grab your surroundings automatically.</Text>
          <Pressable onPress={onShutter} style={s.shutterOuter} accessibilityRole="button" accessibilityLabel="Capture proof">
            <View style={s.shutterInner} />
          </Pressable>
        </View>
      )}
      {phase === "error" && (
        <View style={[s.bottom, { paddingBottom: insets.bottom + 24 }]}>
          <Text style={s.tip}>Couldn't grab your surroundings. Your selfie is saved — try the second shot again.</Text>
          <Pressable onPress={retryRear} style={s.btn}><Text style={s.btnTxt}>Retry</Text></Pressable>
          <Pressable onPress={onCancel} hitSlop={12} style={{ marginTop: 14 }}><Text style={s.cancel}>Cancel</Text></Pressable>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  fill:   { flex: 1, backgroundColor: "#000" },
  center: { alignItems: "center", justifyContent: "center", gap: 14 },
  top:    { position: "absolute", top: 0, left: 0, right: 0, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 12 },
  iconBtn:{ width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  hint:   { color: "#fff", fontSize: 14, fontWeight: "800" },
  bottom: { position: "absolute", bottom: 0, left: 0, right: 0, alignItems: "center", gap: 16, paddingHorizontal: 24 },
  tip:    { color: "#fff", fontSize: 13, fontWeight: "600", textAlign: "center", opacity: 0.95 },
  shutterOuter: { width: 78, height: 78, borderRadius: 39, borderWidth: 4, borderColor: "#fff", alignItems: "center", justifyContent: "center" },
  shutterInner: { width: 60, height: 60, borderRadius: 30, backgroundColor: "#fff" },
  savingChip: { position: "absolute", alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "rgba(0,0,0,0.5)", borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8 },
  savingTxt: { color: "#fff", fontSize: 13, fontWeight: "700" },
  msg:    { color: "#fff", fontSize: 15, fontWeight: "700", textAlign: "center", lineHeight: 21 },
  sub:    { color: "#fff", fontSize: 13, opacity: 0.8, textAlign: "center" },
  cancel: { color: "#fff", fontSize: 14, fontWeight: "700", opacity: 0.85 },
  btn:    { backgroundColor: "#fff", borderRadius: 14, paddingHorizontal: 26, paddingVertical: 13 },
  btnTxt: { color: "#000", fontSize: 15, fontWeight: "800" },
});
