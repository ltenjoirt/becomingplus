import React, { useMemo, useRef } from "react";
import { Animated, LayoutAnimation, Platform, StyleSheet, Text, UIManager, View } from "react-native";
import { PanGestureHandler, State } from "react-native-gesture-handler";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { haptic } from "../../lib/playTogetherHaptics";
import type { RankItItem } from "../../constants/rankItCategories";

// ── Rank It — drag-to-reorder list ───────────────────────────────────────────
// A hand-rolled drag-and-drop (react-native-gesture-handler + Animated +
// LayoutAnimation — no new deps). Long-drag a row: it lifts and follows your
// finger while the other rows animate out of the way; releasing drops it in the
// new slot. Every color is a theme token. `order` is the current id order;
// `onChange` reports a new order as the user drags.
// ──────────────────────────────────────────────────────────────────────────────

const ROW_GAP = 12;          // vertical space between cards
const ROW_H = 84;            // full row pitch (visual height + gap) — drag math uses this
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export function DraggableRankList({
  items, order, onChange, disabled,
}: {
  items: RankItItem[];
  order: string[];
  onChange: (order: string[]) => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const itemById = useMemo(() => Object.fromEntries(items.map(i => [i.id, i])), [items]);

  const [dragId, setDragId] = React.useState<string | null>(null);
  const dragY = useRef(new Animated.Value(0)).current;      // raw finger translation
  const slotOffset = useRef(new Animated.Value(0)).current; // (currentIndex - originIndex) * ROW_H
  const originIndex = useRef(0);
  const orderRef = useRef(order);
  orderRef.current = order;

  const onGesture = (id: string) => (e: any) => {
    const ty = e.nativeEvent.translationY as number;
    dragY.setValue(ty);
    const curIdx = orderRef.current.indexOf(id);
    const target = clamp(originIndex.current + Math.round(ty / ROW_H), 0, orderRef.current.length - 1);
    if (target !== curIdx) {
      const next = [...orderRef.current];
      next.splice(curIdx, 1);
      next.splice(target, 0, id);
      LayoutAnimation.configureNext(LayoutAnimation.create(160, LayoutAnimation.Types.easeInEaseOut, LayoutAnimation.Properties.opacity));
      onChange(next);
      slotOffset.setValue((target - originIndex.current) * ROW_H);
      haptic("light");
    }
  };

  const onState = (id: string) => (e: any) => {
    const s = e.nativeEvent.state;
    if ((s === State.ACTIVE || s === State.BEGAN) && dragId !== id) {
      setDragId(id);
      originIndex.current = orderRef.current.indexOf(id);
      dragY.setValue(0);
      slotOffset.setValue(0);
      haptic("medium");
    }
    if (s === State.END || s === State.CANCELLED || s === State.FAILED) {
      setDragId(null);
      dragY.setValue(0);
      slotOffset.setValue(0);
    }
  };

  return (
    <View style={{ height: order.length * ROW_H }}>
      {order.map((id, index) => {
        const item = itemById[id];
        if (!item) return null;
        const active = dragId === id;
        // The dragged row tracks the finger: visualY = originSlot + (finger - slotOffset).
        const translateY = active ? Animated.subtract(dragY, slotOffset) : new Animated.Value(0);
        return (
          <PanGestureHandler
            key={id}
            enabled={!disabled}
            activeOffsetY={[-6, 6]}
            onGestureEvent={onGesture(id)}
            onHandlerStateChange={onState(id)}
          >
            <Animated.View
              style={[
                S.row,
                {
                  height: ROW_H - ROW_GAP,   // visual height; +ROW_GAP margin = ROW_H pitch
                  backgroundColor: active ? colors.card : colors.surface,
                  borderColor: active ? colors.primary : colors.border,
                  transform: [{ translateY }, { scale: active ? 1.03 : 1 }],
                  zIndex: active ? 20 : 1,
                  shadowColor: colors.brandGlow,
                  shadowOpacity: active ? 0.3 : 0,
                  shadowRadius: active ? 14 : 0,
                  shadowOffset: { width: 0, height: active ? 8 : 0 },
                  elevation: active ? 8 : 0,
                },
              ]}
              accessibilityRole="adjustable"
              accessibilityLabel={`${item.label}, position ${index + 1} of ${order.length}. Drag to reorder.`}
            >
              <View style={[S.rank, { backgroundColor: colors.foreground + "0D" }]}>
                <Text style={[S.rankText, { color: colors.mutedForeground }]}>{index + 1}</Text>
              </View>
              <Text style={[S.label, { color: colors.foreground }]} numberOfLines={2} maxFontSizeMultiplier={1.3}>{item.label}</Text>
              <Ionicons name="reorder-three-outline" size={24} color={colors.mutedForeground + "AA"} />
            </Animated.View>
          </PanGestureHandler>
        );
      })}
    </View>
  );
}

const S = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",       // keeps the rank badge + drag handle vertically centered
    gap: 14,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: ROW_GAP,
  },
  rank: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  rankText: { fontSize: 13, fontWeight: "700" },
  label: { flex: 1, fontSize: 16, fontWeight: "700" },
});
