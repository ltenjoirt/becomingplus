import React, { useState } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, TextInput,
  KeyboardAvoidingView, Platform, ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTheme } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../lib/firebase";
import Constants from "expo-constants";

type FeedbackType = "Feature" | "Improvement" | "Bug Report";

const TYPES: { id: FeedbackType; emoji: string; label: string }[] = [
  { id: "Feature",     emoji: "💡", label: "New Feature"  },
  { id: "Improvement", emoji: "✨", label: "Improvement"  },
  { id: "Bug Report",  emoji: "🐛", label: "Bug Report"   },
];

export default function BetaFeedbackScreen() {
  const insets  = useSafeAreaInsets();
  const router  = useRouter();
  const { colors } = useTheme();
  const { user, partner } = useUser();

  const [type,      setType]      = useState<FeedbackType>("Feature");
  const [title,     setTitle]     = useState("");
  const [details,   setDetails]   = useState("");
  const [sending,   setSending]   = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error,     setError]     = useState<string | null>(null);

  const canSubmit = title.trim().length > 0 && !sending;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSending(true);
    setError(null);

    try {
      await addDoc(collection(db, "feedback"), {
        type,
        title:       title.trim(),
        details:     details.trim(),
        userId:      user?.inviteCode    ?? null,
        partnerId:   partner?.inviteCode ?? null,
        appVersion:  Constants.expoConfig?.version ?? "unknown",
        platform:    Platform.OS,
        deviceModel: Constants.deviceName ?? "unknown",
        osVersion:   String(Platform.Version),
        screenName:  "Beta Feedback",
        createdAt:   serverTimestamp(),
      });

      setSubmitted(true);
    } catch (err: any) {
      console.error("[BetaFeedback] Firestore write failed:", err?.message ?? err);
      setError("Couldn't submit your feedback. Please check your connection and try again.");
    } finally {
      setSending(false);
    }
  };

  const handleReset = () => {
    setType("Feature");
    setTitle("");
    setDetails("");
    setError(null);
    setSubmitted(false);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={{ paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Hero */}
        <LinearGradient colors={["#0a0a18", "#0d0d0d"]} style={[styles.hero, { paddingTop: insets.top + 16 }]}>
          <View style={styles.headerRow}>
            <Pressable onPress={() => router.back()} hitSlop={12}>
              <Ionicons name="chevron-back" size={24} color="rgba(255,255,255,0.8)" />
            </Pressable>
            <Text style={styles.heroTitle}>Beta Feedback</Text>
            <View style={{ width: 24 }} />
          </View>
          <Text style={styles.heroSub}>
            Help us build a better app. Every submission lands directly in our dashboard. 💡
          </Text>
        </LinearGradient>

        {submitted ? (
          /* ── Success state ── */
          <View style={[styles.successCard, { backgroundColor: colors.card, borderColor: "#22C55E40" }]}>
            <View style={styles.successIcon}>
              <Ionicons name="checkmark-circle" size={52} color="#22C55E" />
            </View>
            <Text style={[styles.successTitle, { color: colors.foreground }]}>
              Feedback received!
            </Text>
            <Text style={[styles.successSub, { color: colors.mutedForeground }]}>
              Thank you — your submission has been saved and we'll review it shortly.
            </Text>
            <View style={styles.successBtns}>
              <Pressable
                style={[styles.anotherBtn, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}
                onPress={handleReset}
              >
                <Text style={[styles.anotherBtnText, { color: colors.foreground }]}>Submit Another</Text>
              </Pressable>
              <Pressable style={styles.doneBtn} onPress={() => router.back()}>
                <LinearGradient colors={["#22C55E", "#16A34A"]} style={styles.doneBtnGrad}>
                  <Text style={styles.doneBtnText}>Done</Text>
                </LinearGradient>
              </Pressable>
            </View>
          </View>
        ) : (
          /* ── Form ── */
          <View style={styles.form}>
            {/* Type selector */}
            <View style={{ gap: 10 }}>
              <Text style={[styles.label, { color: colors.mutedForeground }]}>TYPE</Text>
              <View style={styles.typeRow}>
                {TYPES.map(t => (
                  <Pressable
                    key={t.id}
                    style={[styles.typeBtn, {
                      backgroundColor: type === t.id ? colors.primary + "18" : colors.card,
                      borderColor:     type === t.id ? colors.primary        : colors.border + "50",
                    }]}
                    onPress={() => setType(t.id)}
                  >
                    <Text style={{ fontSize: 22 }}>{t.emoji}</Text>
                    <Text style={[styles.typeLabel, { color: type === t.id ? colors.primary : colors.foreground }]}>
                      {t.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* Title */}
            <View style={{ gap: 8 }}>
              <Text style={[styles.label, { color: colors.mutedForeground }]}>TITLE</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border + "50" }]}
                value={title}
                onChangeText={setTitle}
                placeholder="Summarize your feedback..."
                placeholderTextColor={colors.mutedForeground}
                maxLength={80}
              />
            </View>

            {/* Details */}
            <View style={{ gap: 8 }}>
              <Text style={[styles.label, { color: colors.mutedForeground }]}>DETAILS (OPTIONAL)</Text>
              <TextInput
                style={[styles.input, styles.multiline, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border + "50" }]}
                value={details}
                onChangeText={setDetails}
                placeholder="Describe the feature, improvement, or bug in detail..."
                placeholderTextColor={colors.mutedForeground}
                multiline
                maxLength={500}
                textAlignVertical="top"
              />
            </View>

            {/* Error */}
            {error && (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle-outline" size={16} color="#EF4444" />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {/* Submit */}
            <Pressable
              style={[styles.submitBtn, !canSubmit && { opacity: 0.4 }]}
              onPress={handleSubmit}
              disabled={!canSubmit}
            >
              <LinearGradient
                colors={[colors.primary, colors.accent]}
                style={styles.submitGrad}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              >
                {sending ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Ionicons name="send-outline" size={18} color="#fff" />
                )}
                <Text style={styles.submitText}>
                  {sending ? "Submitting..." : "Submit Feedback"}
                </Text>
              </LinearGradient>
            </Pressable>

            {/* Reassurance */}
            <Text style={[styles.disclaimer, { color: colors.mutedForeground + "80" }]}>
              Submissions are saved to Firestore and reviewed by the development team.
            </Text>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  hero:       { paddingBottom: 24, paddingHorizontal: 20, gap: 12 },
  headerRow:  { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  heroTitle:  { fontSize: 20, fontWeight: "800", color: "#fff" },
  heroSub:    { fontSize: 13, color: "rgba(255,255,255,0.5)", lineHeight: 20 },
  form:       { padding: 20, gap: 20 },
  label:      { fontSize: 10, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.6 },
  typeRow:    { flexDirection: "row", gap: 10 },
  typeBtn:    { flex: 1, alignItems: "center", padding: 12, borderRadius: 14, gap: 6, borderWidth: 1 },
  typeLabel:  { fontSize: 12, fontWeight: "700" },
  input:      { borderRadius: 14, borderWidth: 1.5, padding: 14, fontSize: 15 },
  multiline:  { minHeight: 100, lineHeight: 22 },
  errorBanner:{ flexDirection: "row", alignItems: "flex-start", gap: 8, backgroundColor: "#EF444415", borderRadius: 12, padding: 12, borderWidth: 1, borderColor: "#EF444430" },
  errorText:  { flex: 1, fontSize: 13, color: "#EF4444", lineHeight: 18 },
  submitBtn:  { borderRadius: 16, overflow: "hidden", marginTop: 4 },
  submitGrad: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 16 },
  submitText: { fontSize: 16, fontWeight: "800", color: "#fff" },
  disclaimer: { fontSize: 11, textAlign: "center", lineHeight: 16 },
  // Success state
  successCard:{ margin: 20, marginTop: 24, borderRadius: 24, padding: 28, alignItems: "center", gap: 12, borderWidth: 1 },
  successIcon:{ marginBottom: 4 },
  successTitle:{ fontSize: 22, fontWeight: "800" },
  successSub: { fontSize: 14, textAlign: "center", lineHeight: 22 },
  successBtns:{ flexDirection: "row", gap: 12, marginTop: 8, width: "100%" },
  anotherBtn: { flex: 1, paddingVertical: 14, borderRadius: 14, alignItems: "center", borderWidth: 1 },
  anotherBtnText: { fontSize: 14, fontWeight: "700" },
  doneBtn:    { flex: 1, borderRadius: 14, overflow: "hidden" },
  doneBtnGrad:{ paddingVertical: 14, alignItems: "center" },
  doneBtnText:{ fontSize: 14, fontWeight: "800", color: "#fff" },
});
