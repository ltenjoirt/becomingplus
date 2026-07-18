import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, Pressable, StyleSheet, Animated } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { LOVE_LANGUAGE_QUIZ, scoreQuiz, getLoveLanguage, LoveLanguageId } from "../lib/loveLanguagesContent";
import { saveLoveLanguageResult } from "../lib/loveLanguagesService";

const ACCENT = "#EC4899";

function haptic(style: "light" | "success") {
  try {
    if (style === "success") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {}
}

type Phase = "quiz" | "result";

export default function LoveLanguagesQuizScreen() {
  const insets  = useSafeAreaInsets();
  const router  = useRouter();
  const { colors } = useTheme();
  const { user, partner } = useUser();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const coupleId = user?.inviteCode
    ? (partner?.inviteCode ? [user.inviteCode, partner.inviteCode].sort().join("_") : user.inviteCode)
    : null;

  const [phase, setPhase] = useState<Phase>("quiz");
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, LoveLanguageId>>({});
  const [result, setResult] = useState<{ primary: LoveLanguageId; secondary: LoveLanguageId } | null>(null);

  const pair = LOVE_LANGUAGE_QUIZ[index];

  const cardOpacity = useRef(new Animated.Value(0)).current;
  const resultScale = useRef(new Animated.Value(0.85)).current;
  const resultOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    cardOpacity.setValue(0);
    Animated.timing(cardOpacity, { toValue: 1, duration: 240, useNativeDriver: true }).start();
  }, [index]);

  useEffect(() => {
    if (phase !== "result") return;
    resultScale.setValue(0.85); resultOpacity.setValue(0);
    Animated.parallel([
      Animated.spring(resultScale, { toValue: 1, speed: 14, bounciness: 8, useNativeDriver: true }),
      Animated.timing(resultOpacity, { toValue: 1, duration: 300, useNativeDriver: true }),
    ]).start();
    haptic("success");
  }, [phase]);

  const choose = async (languageId: LoveLanguageId) => {
    haptic("light");
    const updated = { ...answers, [pair.id]: languageId };
    setAnswers(updated);

    if (index + 1 >= LOVE_LANGUAGE_QUIZ.length) {
      const scored = scoreQuiz(updated);
      setResult({ primary: scored.primary, secondary: scored.secondary });
      if (user?.inviteCode && coupleId) {
        await saveLoveLanguageResult(coupleId, {
          userId: user.inviteCode, userName: user.name ?? "You",
          primary: scored.primary, secondary: scored.secondary, scores: scored.scores,
          completedAt: new Date().toISOString(),
        }).catch(() => {});
      }
      setPhase("result");
    } else {
      cardOpacity.setValue(0);
      setIndex(i => i + 1);
    }
  };

  const finish = () => router.replace("/love-languages" as any);

  const progress = index / LOVE_LANGUAGE_QUIZ.length;

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <View style={[S.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={16} style={S.headerBtn}>
          <Ionicons name="close" size={22} color={colors.foreground} />
        </Pressable>
        {phase === "quiz" && <Text style={S.headerTitle}>Love Languages Quiz</Text>}
        <View style={S.headerBtn} />
      </View>

      {phase === "quiz" && (
        <View style={S.progressWrap}>
          <View style={[S.progressTrack, { backgroundColor: colors.border + "30" }]}>
            <Animated.View style={[S.progressFill, { backgroundColor: ACCENT, width: `${Math.round(progress * 100)}%` }]} />
          </View>
          <Text style={S.progressText}>Question {index + 1} of {LOVE_LANGUAGE_QUIZ.length}</Text>
        </View>
      )}

      {phase === "quiz" && pair && (
        <View style={S.body}>
          <Animated.View style={{ opacity: cardOpacity, width: "100%", gap: 14 }}>
            <Text style={S.prompt}>Which feels more like love to you?</Text>
            {([pair.a, pair.b] as const).map(opt => (
              <Pressable key={opt.id} onPress={() => choose(opt.id)} style={S.optionCard}>
                <Text style={S.optionText}>{opt.text}</Text>
              </Pressable>
            ))}
          </Animated.View>
        </View>
      )}

      {phase === "result" && result && (
        <Animated.View style={[S.body, { opacity: resultOpacity, transform: [{ scale: resultScale }] }]}>
          <View style={[S.resultIconWrap, { backgroundColor: getLoveLanguage(result.primary).color + "18" }]}>
            <Ionicons name={getLoveLanguage(result.primary).icon} size={40} color={getLoveLanguage(result.primary).color} />
          </View>
          <Text style={S.resultTitle}>Your Love Language Is</Text>
          <Text style={[S.resultPrimary, { color: getLoveLanguage(result.primary).color }]}>{getLoveLanguage(result.primary).label}</Text>
          <Text style={S.resultDesc}>{getLoveLanguage(result.primary).description}</Text>
          <Text style={S.resultSecondary}>Secondary: {getLoveLanguage(result.secondary).label}</Text>

          <Pressable style={[S.doneBtn, { backgroundColor: ACCENT }]} onPress={finish}>
            <Text style={S.doneBtnText}>See Full Results</Text>
          </Pressable>
        </Animated.View>
      )}
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingBottom: 8 },
  headerBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 14, fontWeight: "700", color: c.mutedForeground, flex: 1, textAlign: "center" },

  progressWrap: { paddingHorizontal: 24, gap: 8, marginBottom: 8 },
  progressTrack: { height: 4, borderRadius: 2, overflow: "hidden" },
  progressFill: { height: 4, borderRadius: 2 },
  progressText: { fontSize: 12, fontWeight: "600", color: c.mutedForeground, textAlign: "center" },

  body: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 },
  prompt: { fontSize: 15, fontWeight: "700", color: c.mutedForeground, textAlign: "center", marginBottom: 6 },
  optionCard: { width: "100%", backgroundColor: c.card, borderRadius: 18, padding: 20, borderWidth: 1, borderColor: c.border + "40" },
  optionText: { fontSize: 17, fontWeight: "700", color: c.foreground, textAlign: "center", lineHeight: 23 },

  resultIconWrap: { width: 88, height: 88, borderRadius: 28, alignItems: "center", justifyContent: "center", marginBottom: 18 },
  resultTitle: { fontSize: 13, fontWeight: "700", color: c.mutedForeground, textTransform: "uppercase", letterSpacing: 0.6 },
  resultPrimary: { fontSize: 26, fontWeight: "900", textAlign: "center", marginTop: 6, letterSpacing: -0.4 },
  resultDesc: { fontSize: 14, color: c.mutedForeground, textAlign: "center", lineHeight: 21, marginTop: 12, paddingHorizontal: 8 },
  resultSecondary: { fontSize: 13, fontWeight: "600", color: c.mutedForeground, marginTop: 14 },

  doneBtn: { borderRadius: 16, paddingVertical: 17, paddingHorizontal: 32, marginTop: 28, width: "100%", alignItems: "center" },
  doneBtnText: { fontSize: 15, fontWeight: "800", color: "#fff" },
});
