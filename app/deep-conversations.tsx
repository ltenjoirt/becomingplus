import React, { useMemo, useRef } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet, Animated, Modal } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import {
  CONVERSATION_CATEGORIES, ConversationCategoryId, getQuestionBank,
} from "../lib/deepConversationsContent";
import { getConversationCategoryTheme, ConversationCategoryTheme } from "../constants/conversationCategories";

const INTIMACY_GATE_KEY = "usplus_deep_conv_intimacy_ack_v1";

export default function DeepConversationsScreen() {
  const insets  = useSafeAreaInsets();
  const router  = useRouter();
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const [gateVisible, setGateVisible] = React.useState(false);
  const [pendingIntimacy, setPendingIntimacy] = React.useState(false);

  const enterCategory = (id: ConversationCategoryId) => {
    router.push({ pathname: "/deep-conversations-session", params: { category: id } } as any);
  };

  const handlePress = async (id: ConversationCategoryId, ageGate?: boolean) => {
    if (!ageGate) { enterCategory(id); return; }
    const acked = await AsyncStorage.getItem(INTIMACY_GATE_KEY);
    if (acked === "true") { enterCategory(id); return; }
    setPendingIntimacy(true);
    setGateVisible(true);
  };

  const confirmIntimacyGate = async () => {
    await AsyncStorage.setItem(INTIMACY_GATE_KEY, "true").catch(() => {});
    setGateVisible(false);
    if (pendingIntimacy) enterCategory("intimacy");
  };

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
        <View style={S.header}>
          <Pressable onPress={() => router.back()} hitSlop={16} style={S.backBtn}>
            <Ionicons name="chevron-back" size={24} color={colors.foreground} />
          </Pressable>
          <Text style={S.headerTitle}>Deep Conversations</Text>
          <View style={{ width: 40 }} />
        </View>

        <Text style={S.subtitle}>
          Set the phones down. Pick a category and take turns talking — no typing, no chat, just you two.
        </Text>

        <View style={S.grid}>
          {CONVERSATION_CATEGORIES.map((cat, i) => {
            const count = getQuestionBank(cat.id).length;
            const theme = getConversationCategoryTheme(cat.id);
            return (
              <CategoryCard
                key={cat.id}
                index={i}
                label={cat.label}
                description={cat.description}
                icon={cat.icon}
                count={count}
                theme={theme}
                ageGate={cat.ageGate}
                colors={colors}
                S={S}
                onPress={() => handlePress(cat.id, cat.ageGate)}
              />
            );
          })}
        </View>
      </ScrollView>

      {/* ── Intimacy 18+ confirmation ── */}
      <Modal visible={gateVisible} transparent animationType="fade" onRequestClose={() => setGateVisible(false)}>
        <View style={S.gateOverlay}>
          <View style={S.gateCard}>
            <View style={[S.gateIconWrap, { backgroundColor: getConversationCategoryTheme("intimacy").iconTileTint }]}>
              <Ionicons name="alert-circle-outline" size={26} color={getConversationCategoryTheme("intimacy").accentColor} />
            </View>
            <Text style={S.gateTitle}>For Couples 18+</Text>
            <Text style={S.gateBody}>
              This category contains mature relationship content meant for couples 18 and older.
            </Text>
            <View style={S.gateBtns}>
              <Pressable style={S.gateCancelBtn} onPress={() => setGateVisible(false)}>
                <Text style={S.gateCancelText}>Cancel</Text>
              </Pressable>
              <Pressable style={[S.gateConfirmBtn, { backgroundColor: getConversationCategoryTheme("intimacy").accentColor }]} onPress={confirmIntimacyGate}>
                <Text style={S.gateConfirmText}>Continue</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ── Category Card ─────────────────────────────────────────────────────────────

function CategoryCard({
  index, label, description, icon, count, theme, ageGate, colors, S, onPress,
}: {
  index:       number;
  label:       string;
  description: string;
  icon:        React.ComponentProps<typeof Ionicons>["name"];
  count:       number;
  theme:       ConversationCategoryTheme;
  ageGate?:    boolean;
  colors:      FullThemeColors;
  S:           ReturnType<typeof makeStyles>;
  onPress:     () => void;
}) {
  const enter     = useRef(new Animated.Value(0)).current;
  // Press feedback is now a single native-driven scale — shadow, tint, and
  // icon scale are static (no animation), so there is nothing left that
  // could ever be started with both useNativeDriver: true and false on the
  // same node. That mismatch was the source of the repeated "Attempting to
  // run JS driven animation on animated node that has been moved to native
  // earlier" crash — removing the JS-driven values entirely (rather than
  // trying to keep them in lockstep with the native ones) is the fix.
  const scaleAnim = useRef(new Animated.Value(1)).current;

  React.useEffect(() => {
    Animated.timing(enter, {
      toValue: 1, duration: 280, delay: Math.min(index, 8) * 35, useNativeDriver: true,
    }).start();
  }, []);

  const onPressIn = () => {
    scaleAnim.stopAnimation();
    Animated.spring(scaleAnim, { toValue: 0.97, useNativeDriver: true, speed: 30, bounciness: 0 }).start();
  };
  const onPressOut = () => {
    scaleAnim.stopAnimation();
    Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true, speed: 30, bounciness: 0 }).start();
  };

  return (
    <Animated.View style={[
      S.cardWrap,
      {
        opacity: enter,
        transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }],
      },
    ]}>
      <Animated.View style={[S.cardShadow, { transform: [{ scale: scaleAnim }] }]}>
        <Pressable onPress={onPress} onPressIn={onPressIn} onPressOut={onPressOut} style={S.card}>
          <View style={[StyleSheet.absoluteFillObject, { backgroundColor: theme.backgroundTint, borderRadius: 24 }]} />

          <View style={[S.cardIconTile, { backgroundColor: theme.iconTileTint }]}>
            <Ionicons name={icon} size={22} color={theme.accentColor} />
          </View>
          {ageGate && (
            <View style={S.agePill}>
              <Text style={S.agePillText}>18+</Text>
            </View>
          )}
          <Text style={S.cardTitle} numberOfLines={1}>{label}</Text>
          <Text style={S.cardDesc} numberOfLines={2}>{description}</Text>
          <View style={S.cardFooter}>
            <Ionicons name="chatbubble-ellipses-outline" size={12} color={theme.accentColor} />
            <Text style={[S.cardCount, { color: theme.accentColor }]}>{count} questions</Text>
          </View>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12 },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 17, fontWeight: "800", color: c.foreground },
  subtitle: { fontSize: 13, color: c.mutedForeground, textAlign: "center", lineHeight: 19, paddingHorizontal: 32, marginTop: 10, marginBottom: 20 },

  grid: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 16, gap: 12 },
  cardWrap: { width: "47%" },
  // Shadow lives on this outer wrapper (shadows and overflow:hidden don't mix
  // in RN) — no border, soft shadow only, per the "clean/no clutter" spec.
  cardShadow: {
    borderRadius: 24, shadowColor: "#000", shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05, shadowRadius: 10, elevation: 2,
  },
  // Inner surface clips the tint overlays to the 24px radius. Background is
  // the category's own soft tint (painted as an absolute-fill layer inside),
  // not a plain white card.
  card: {
    backgroundColor: c.card, borderRadius: 24, padding: 16, gap: 8,
    overflow: "hidden", minHeight: 152,
  },
  cardIconTile: { width: 40, height: 40, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  cardTitle: { fontSize: 15, fontWeight: "800", color: c.foreground, marginTop: 2 },
  cardDesc: { fontSize: 12, color: c.mutedForeground, lineHeight: 16.5, flex: 1 },
  cardFooter: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
  cardCount: { fontSize: 11, fontWeight: "700", color: c.mutedForeground },
  agePill: { position: "absolute", top: 14, right: 14, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3, backgroundColor: c.mutedForeground + "18" },
  agePillText: { fontSize: 10, fontWeight: "800", color: c.mutedForeground },

  // Intimacy gate
  gateOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center", paddingHorizontal: 32 },
  gateCard: { width: "100%", backgroundColor: c.background, borderRadius: 24, padding: 24, gap: 8, alignItems: "center" },
  gateIconWrap: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  gateTitle: { fontSize: 18, fontWeight: "800", color: c.foreground },
  gateBody: { fontSize: 13, color: c.mutedForeground, textAlign: "center", lineHeight: 19, marginBottom: 8 },
  gateBtns: { flexDirection: "row", gap: 10, width: "100%" },
  gateCancelBtn: { flex: 1, paddingVertical: 14, borderRadius: 14, alignItems: "center", backgroundColor: c.card, borderWidth: 1, borderColor: c.border + "60" },
  gateCancelText: { fontSize: 14, fontWeight: "700", color: c.foreground },
  gateConfirmBtn: { flex: 1, paddingVertical: 14, borderRadius: 14, alignItems: "center" },
  gateConfirmText: { fontSize: 14, fontWeight: "700", color: "#fff" },
});
