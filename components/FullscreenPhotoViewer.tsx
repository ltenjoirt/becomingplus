import React, { useEffect, useRef } from "react";
import {
  Animated, Dimensions, Image, Modal, PanResponder, Pressable, StyleSheet, Text, View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

// Fullscreen photo viewer — dark backdrop, spring-in entrance, pinch-to-zoom
// (two-finger), swipe-down-to-dismiss (one-finger, only while not zoomed in).
// No expo-blur / reanimated in this project, so the backdrop is a plain dark
// overlay rather than a true blur, and gestures are hand-rolled with
// PanResponder + Animated (matches the existing drag-sheet pattern already
// used in app/(tabs)/index.tsx rather than pulling in a new dependency).

const { width: SW, height: SH } = Dimensions.get("window");
const IMAGE_SIZE = Math.min(SW - 48, SH * 0.55);
const MAX_SCALE = 4;
const DISMISS_DISTANCE = 120;
const DISMISS_VELOCITY = 1.1;

interface Props {
  visible: boolean;
  uri?:    string | null;
  name:    string;
  onClose: () => void;
}

export function FullscreenPhotoViewer({ visible, uri, name, onClose }: Props) {
  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const entranceScale   = useRef(new Animated.Value(0.85)).current;
  const pinchScale      = useRef(new Animated.Value(1)).current;
  const translate       = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;

  const lastPinchDistance = useRef<number | null>(null);
  const currentScale      = useRef(1);
  const isDismissDrag      = useRef(false);

  useEffect(() => {
    if (!visible) return;
    backdropOpacity.setValue(0);
    entranceScale.setValue(0.85);
    pinchScale.setValue(1);
    translate.setValue({ x: 0, y: 0 });
    currentScale.current = 1;
    Animated.parallel([
      Animated.timing(backdropOpacity, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.spring(entranceScale, { toValue: 1, speed: 16, bounciness: 6, useNativeDriver: true }),
    ]).start();
  }, [visible]);

  const dismiss = () => {
    Animated.parallel([
      Animated.timing(backdropOpacity, { toValue: 0, duration: 180, useNativeDriver: true }),
      Animated.timing(entranceScale, { toValue: 0.85, duration: 180, useNativeDriver: true }),
    ]).start(() => onClose());
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      // Claim immediately for any two-finger touch (a slow, symmetric pinch
      // can leave the first touch's own dx/dy tiny even though a pinch is
      // clearly in progress) — otherwise fall back to the drag threshold.
      onMoveShouldSetPanResponder: (evt, g) =>
        evt.nativeEvent.touches.length >= 2 || Math.abs(g.dx) > 4 || Math.abs(g.dy) > 4,

      onPanResponderMove: (evt, gesture) => {
        const touches = evt.nativeEvent.touches;

        if (touches.length === 2) {
          isDismissDrag.current = false;
          const [a, b] = touches;
          const dist = Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
          if (lastPinchDistance.current == null) lastPinchDistance.current = dist;
          const scale = Math.min(MAX_SCALE, Math.max(1, currentScale.current * (dist / lastPinchDistance.current)));
          pinchScale.setValue(scale);
          return;
        }

        lastPinchDistance.current = null;

        if (currentScale.current > 1.05) {
          translate.setValue({ x: gesture.dx, y: gesture.dy });
        } else {
          isDismissDrag.current = true;
          translate.setValue({ x: 0, y: Math.max(0, gesture.dy) });
          const progress = Math.min(1, Math.abs(gesture.dy) / 250);
          backdropOpacity.setValue(1 - progress * 0.85);
        }
      },

      onPanResponderRelease: (_evt, gesture) => {
        pinchScale.stopAnimation(v => { currentScale.current = v; });
        lastPinchDistance.current = null;

        if (isDismissDrag.current) {
          isDismissDrag.current = false;
          if (gesture.dy > DISMISS_DISTANCE || gesture.vy > DISMISS_VELOCITY) {
            dismiss();
            return;
          }
          Animated.parallel([
            Animated.spring(translate, { toValue: { x: 0, y: 0 }, useNativeDriver: true }),
            Animated.timing(backdropOpacity, { toValue: 1, duration: 180, useNativeDriver: true }),
          ]).start();
          return;
        }

        if (currentScale.current <= 1.05) {
          currentScale.current = 1;
          pinchScale.setValue(1);
          Animated.spring(translate, { toValue: { x: 0, y: 0 }, useNativeDriver: true }).start();
        }
      },
    }),
  ).current;

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={dismiss}>
      <Animated.View style={[StyleSheet.absoluteFill, S.backdrop, { opacity: backdropOpacity }]}>
        <View style={S.closeRow}>
          <Pressable onPress={dismiss} hitSlop={16} style={S.closeBtn}>
            <Ionicons name="close" size={24} color="#fff" />
          </Pressable>
        </View>

        <View style={S.center} {...panResponder.panHandlers}>
          <Animated.View
            style={{
              transform: [
                { translateX: translate.x },
                { translateY: translate.y },
                { scale: Animated.multiply(entranceScale, pinchScale) },
              ],
            }}
          >
            {uri ? (
              <Image source={{ uri }} style={S.image} resizeMode="cover" />
            ) : (
              <View style={[S.image, S.placeholder]}>
                <Text style={S.placeholderText}>{(name || "?")[0].toUpperCase()}</Text>
              </View>
            )}
          </Animated.View>
        </View>
      </Animated.View>
    </Modal>
  );
}

const S = StyleSheet.create({
  backdrop: { backgroundColor: "rgba(5,5,10,0.94)" },
  closeRow: { paddingTop: 56, paddingHorizontal: 20, alignItems: "flex-end" },
  closeBtn: {
    width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  image: { width: IMAGE_SIZE, height: IMAGE_SIZE, borderRadius: IMAGE_SIZE / 2 },
  placeholder: { backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" },
  placeholderText: { fontSize: IMAGE_SIZE * 0.35, fontWeight: "800", color: "#fff" },
});
