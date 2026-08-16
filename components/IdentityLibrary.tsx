import React, { useMemo, useRef, useState } from "react";
import {
  View, Text, Pressable, StyleSheet, ScrollView, Modal, Animated,
  useWindowDimensions, NativeSyntheticEvent, NativeScrollEvent,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { haptic } from "../lib/haptics";
import {
  IDENTITY_FILTERS, IDENTITY_FILTER_LABEL, identitiesForFilter,
  type IdentityFilter,
} from "../constants/identityLibrary";

// ─────────────────────────────────────────────────────────────────────────────
// The Identity Library.
//
//   ┌──────────────────────────────┐
//   │  ✕                           │
//   │  ALL  FAITH  CHARACTER  …    │
//   │                              │
//   │  Faithful                    │
//   │  Trusting                    │
//   │  Patient                  ✓  │
//   │  …                           │
//   └──────────────────────────────┘
//
// A sheet over the Carry screen, opened by tapping the identity name at the
// top of it. ONE component for all twenty-eight identities — the list is data
// (constants/identityLibrary), so adding a word is an entry, never a screen.
//
// ── It changes what is VIEWED, never what was chosen ─────────────────────────
//
// `current` is the identity being read right now and `onSelect` moves it.
// Neither this component nor anything it calls can reach the day record, so
// browsing cannot overwrite the identity the user committed to this morning.
// That separation lives in the screen; this file simply has no way to break it.
//
// ── The app's own surfaces ───────────────────────────────────────────────────
//
// Drawn from theme tokens, so it is the same black-on-white or white-on-black
// the rest of Becoming+ is, with the muted blue for the one that is current.
// No emoji, no cards, no decoration: a filter row and a list of words.
// ─────────────────────────────────────────────────────────────────────────────

export function IdentityLibrary({ visible, current, onSelect, onClose }: {
  visible: boolean;
  /** The identity being viewed. Marked in the list. */
  current?: string | null;
  /** Browse to another identity. The caller closes; this only reports. */
  onSelect: (word: string) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);
  const { height: WINDOW_H } = useWindowDimensions();

  const [filter, setFilter] = useState<IdentityFilter>("all");
  const shown = identitiesForFilter(filter);
  const currentWord = (current ?? "").trim().toLowerCase();

  // ── Drag down to dismiss ──────────────────────────────────────────────────
  // The same rule the Foundation sheet uses: the drag only becomes a dismissal
  // once the list is at the top, so scrolling the list is never interrupted.
  const sheetY = useRef(new Animated.Value(0)).current;
  const atTop  = useRef(true);
  const closing = useRef(false);

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(sheetY, {
      toValue: WINDOW_H, duration: 180, useNativeDriver: true,
    }).start(() => {
      sheetY.setValue(0);
      closing.current = false;
      onClose();
    });
  };

  const settle = () => {
    Animated.spring(sheetY, {
      toValue: 0, useNativeDriver: true,
      damping: 26, stiffness: 260, mass: 0.9, overshootClamping: true,
    }).start();
  };

  const drag = Gesture.Pan()
    .activeOffsetY([-9999, 12])
    .onUpdate(e => {
      if (closing.current || !atTop.current || e.translationY <= 0) return;
      sheetY.setValue(e.translationY);
    })
    .onEnd(e => {
      if (closing.current) return;
      if (!atTop.current || e.translationY <= 0) return settle();
      const far  = e.translationY > 110;
      const fast = e.velocityY > 900 && e.translationY > 24;
      if (far || fast) return close();
      settle();
    });

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    atTop.current = e.nativeEvent.contentOffset.y <= 0;
  };

  const pick = (word: string) => {
    haptic("light");
    onSelect(word);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={close}
      statusBarTranslucent
    >
      {/* Tapping away closes it, like any sheet. */}
      <Pressable style={S.backdrop} onPress={close}
        accessibilityRole="button" accessibilityLabel="Close identity library" />

      <GestureDetector gesture={drag}>
        <Animated.View
          style={[
            S.sheet,
            { paddingBottom: insets.bottom + 12, maxHeight: WINDOW_H * 0.86,
              transform: [{ translateY: sheetY }] },
          ]}
        >
          <View style={S.grip} />

          <View style={S.header}>
            <Pressable onPress={close} hitSlop={14} style={S.close}
              accessibilityRole="button" accessibilityLabel="Close identity library">
              <Ionicons name="close" size={22} color={colors.foreground} />
            </Pressable>
          </View>

          {/* ── The filters ────────────────────────────────────────────────
              A row of words, not tabs or pills with borders. The active one is
              simply the one in the accent colour. */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={S.filters}
          >
            {IDENTITY_FILTERS.map(f => {
              const on = f === filter;
              return (
                <Pressable
                  key={f}
                  onPress={() => { haptic("light"); setFilter(f); }}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={IDENTITY_FILTER_LABEL[f]}
                >
                  <Text style={[
                    S.filter,
                    { color: on ? colors.purple : colors.mutedForeground },
                  ]}>
                    {IDENTITY_FILTER_LABEL[f]}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <ScrollView
            showsVerticalScrollIndicator={false}
            scrollEventThrottle={16}
            onScroll={onScroll}
            contentContainerStyle={{ paddingBottom: 12 }}
          >
            {shown.map(item => {
              const isCurrent = item.word.toLowerCase() === currentWord;
              return (
                <Pressable
                  key={item.word}
                  onPress={() => pick(item.word)}
                  style={S.row}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isCurrent }}
                  accessibilityLabel={
                    isCurrent ? `${item.word}, currently viewing` : item.word
                  }
                >
                  <Text style={[S.word, isCurrent && { color: colors.purple }]}>
                    {item.word}
                  </Text>
                  {isCurrent && (
                    <Ionicons name="checkmark" size={18} color={colors.purple} />
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        </Animated.View>
      </GestureDetector>
    </Modal>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  // Dimmed rather than opaque: the card underneath stays faintly present, so
  // the library reads as something over today rather than a place you left to.
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "#000", opacity: 0.45 },

  sheet: {
    position: "absolute", left: 0, right: 0, bottom: 0,
    backgroundColor: c.background,
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border,
    paddingHorizontal: 22, paddingTop: 10,
  },
  grip: {
    width: 36, height: 4, borderRadius: 2, backgroundColor: c.border,
    alignSelf: "center", marginBottom: 8,
  },
  header: { flexDirection: "row", alignItems: "center", height: 36 },
  close:  { width: 36, height: 36, alignItems: "flex-start", justifyContent: "center" },

  filters: { flexDirection: "row", gap: 20, paddingVertical: 10, paddingRight: 22 },
  filter:  { fontSize: 11, fontWeight: "800", letterSpacing: 1.4 },

  row: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingVertical: 15,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border + "70",
  },
  word: { fontSize: 17, fontWeight: "700", color: c.foreground, letterSpacing: -0.2 },
});
