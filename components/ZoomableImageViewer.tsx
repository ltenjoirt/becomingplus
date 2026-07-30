import React, { useEffect, useRef } from "react";
import { Animated, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { GestureDetector, Gesture, GestureHandlerRootView } from "react-native-gesture-handler";
import { Ionicons } from "@expo/vector-icons";

// ── ZoomableImageViewer (Phase 4E) ────────────────────────────────────────────
// A dependency-free full-screen photo viewer: pinch-to-zoom, pan while zoomed,
// double-tap to zoom in/out, single-tap to reset-or-dismiss. Built on the
// already-installed react-native-gesture-handler modern Gesture API (no
// Reanimated) — the gesture callbacks run on the JS thread and drive plain RN
// Animated values (useNativeDriver:false, required to setValue mid-gesture). The
// image is always read-only. Reused for both the "You" and partner photos.
// ──────────────────────────────────────────────────────────────────────────────

const MIN = 1, MAX = 5, DOUBLE_TAP_SCALE = 2.5;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function ZoomableImageViewer({ uri, label, onClose }: { uri: string | null; label?: string; onClose: () => void }) {
  const scale = useRef(new Animated.Value(1)).current;
  const tx = useRef(new Animated.Value(0)).current;
  const ty = useRef(new Animated.Value(0)).current;
  const cur  = useRef({ scale: 1, tx: 0, ty: 0 }).current; // JS mirror of the animated values
  const base = useRef({ scale: 1, tx: 0, ty: 0 }).current; // committed values between gestures

  const reset = (animated = true) => {
    cur.scale = 1; cur.tx = 0; cur.ty = 0; base.scale = 1; base.tx = 0; base.ty = 0;
    if (animated) {
      Animated.parallel([
        Animated.spring(scale, { toValue: 1, useNativeDriver: false, bounciness: 0 }),
        Animated.spring(tx, { toValue: 0, useNativeDriver: false, bounciness: 0 }),
        Animated.spring(ty, { toValue: 0, useNativeDriver: false, bounciness: 0 }),
      ]).start();
    } else { scale.setValue(1); tx.setValue(0); ty.setValue(0); }
  };

  // Reset transform whenever a new image is opened.
  useEffect(() => { if (uri) reset(false); /* eslint-disable-next-line */ }, [uri]);

  const pinch = Gesture.Pinch()
    .onUpdate(e => { cur.scale = clamp(base.scale * e.scale, MIN, MAX); scale.setValue(cur.scale); })
    .onEnd(() => { base.scale = cur.scale; if (cur.scale <= MIN) reset(); });

  const pan = Gesture.Pan()
    .averageTouches(true)
    .onUpdate(e => {
      if (cur.scale <= MIN) return;               // pan only while zoomed
      cur.tx = base.tx + e.translationX; cur.ty = base.ty + e.translationY;
      tx.setValue(cur.tx); ty.setValue(cur.ty);
    })
    .onEnd(() => { base.tx = cur.tx; base.ty = cur.ty; });

  const doubleTap = Gesture.Tap().numberOfTaps(2).maxDelay(260)
    .onEnd(() => {
      if (cur.scale > MIN) { reset(); return; }
      cur.scale = DOUBLE_TAP_SCALE; base.scale = DOUBLE_TAP_SCALE;
      Animated.spring(scale, { toValue: DOUBLE_TAP_SCALE, useNativeDriver: false, bounciness: 0 }).start();
    });

  // Single tap: reset if zoomed, otherwise dismiss. Made exclusive with the
  // double-tap so a double never triggers a close.
  const singleTap = Gesture.Tap().numberOfTaps(1)
    .onEnd(() => { if (cur.scale > MIN) reset(); else onClose(); });

  const composed = Gesture.Simultaneous(pinch, pan, Gesture.Exclusive(doubleTap, singleTap));

  return (
    <Modal visible={!!uri} transparent animationType="fade" onRequestClose={onClose}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <View style={S.overlay}>
          <GestureDetector gesture={composed}>
            <Animated.View style={S.canvas}>
              <Animated.Image
                source={{ uri: uri ?? "" }}
                resizeMode="contain"
                accessible accessibilityRole="image" accessibilityLabel={label ? `${label}, full screen` : "Full-screen photo"}
                style={[S.img, { transform: [{ translateX: tx }, { translateY: ty }, { scale }] }]}
              />
            </Animated.View>
          </GestureDetector>

          <Pressable style={S.close} onPress={onClose} hitSlop={14} accessibilityRole="button" accessibilityLabel="Close full-screen photo">
            <Ionicons name="close" size={26} color="#fff" />
          </Pressable>
          <Text style={S.hint} accessibilityElementsHidden>Pinch or double-tap to zoom · tap to close</Text>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const S = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.94)" },
  canvas: { flex: 1, alignItems: "center", justifyContent: "center" },
  img: { width: "100%", height: "100%" },
  close: { position: "absolute", top: 52, right: 20, width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.16)", alignItems: "center", justifyContent: "center" },
  hint: { position: "absolute", bottom: 44, alignSelf: "center", fontSize: 13, fontWeight: "600", color: "rgba(255,255,255,0.7)" },
});
