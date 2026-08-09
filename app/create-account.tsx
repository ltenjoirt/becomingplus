import React, { useState } from "react";
import {
  View, Text, TextInput, Pressable, StyleSheet, ActivityIndicator,
  KeyboardAvoidingView, Platform, ScrollView, Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { auth } from "../lib/firebase";
import { useTheme } from "../context/ThemeContext";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ERROR_MESSAGES: Record<string, string> = {
  "auth/invalid-email":          "That email address doesn't look right. Double-check it and try again.",
  "auth/email-already-in-use":   "An account already exists for that email. Try signing in instead.",
  "auth/weak-password":          "Please choose a password with at least 6 characters.",
  "auth/network-request-failed": "Couldn't reach the network. Check your connection and try again.",
};
function friendlyError(err: any): string {
  if (err?.code && ERROR_MESSAGES[err.code]) return ERROR_MESSAGES[err.code];
  // Unmapped error — during development, surface the real Firebase message
  // instead of a generic one so failures are actually diagnosable.
  if (__DEV__ && err?.message) return `${err?.code ?? "unknown"}: ${err.message}`;
  return "Something went wrong. Please try again.";
}

// Optional account creation — reachable only from the Us tab's Account
// section (never a startup gate; onboarding/Home never route here
// automatically). A plain top-level route, not a nested Stack — pushed via
// normal Expo Router navigation like /partner or /household-balance, no
// special layout involved. Creates a real Firebase email/password account
// on the SAME auth instance already used for anonymous sign-in
// (lib/firebase.ts) — nothing else in the app is keyed by this account (the
// app's own identity model is the local invite code, see UserContext), so
// this is purely additive: local onboarding completion, solo progress, and
// pairing state are all untouched by success or failure here.
type AuthNavigateTarget = "create-account" | "sign-in";

export default function CreateAccountScreen({ onBack, onNavigate }: {
  onBack?: () => void;
  // Reusable cross-link callback — shared shape with app/sign-in.tsx. When
  // provided (onboarding's embedded "Save your progress" step), switches
  // screens in place instead of navigating; router.push would be a no-op
  // there since there's no navigator mounted yet to push onto.
  onNavigate?: (target: AuthNavigateTarget) => void;
} = {}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  // Defaults to the normal router-based back (Us tab usage); a caller that
  // embeds this screen outside the real Stack (e.g. onboarding's "Save your
  // progress" step) passes its own onBack instead — router.back() would be
  // a no-op there since there's no navigator mounted yet to pop.
  const handleBack = onBack ?? (() => { if (router.canGoBack()) router.back(); });
  const goToSignIn = () => { if (onNavigate) onNavigate("sign-in"); else router.push("/sign-in" as any); };

  const [email,           setEmail]           = useState("");
  const [password,        setPassword]        = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting,      setSubmitting]      = useState(false);
  const [errorMessage,    setErrorMessage]    = useState<string | null>(null);

  const handleSubmit = async () => {
    // Belt-and-suspenders against the button's own `disabled={submitting}`:
    // a fast double-tap can fire onPress twice before that re-render lands.
    if (submitting) return;
    const trimmedEmail = email.trim();
    if (!EMAIL_RE.test(trimmedEmail)) {
      setErrorMessage("Enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setErrorMessage("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage("Passwords don't match.");
      return;
    }

    setErrorMessage(null);
    setSubmitting(true);
    try {
      await createUserWithEmailAndPassword(auth, trimmedEmail, password);
      setSubmitting(false);
      // Local onboarding completion, solo progress, and pairing state all
      // live outside Firebase Auth (see UserContext) — nothing else to do.
      if (onBack) onBack();
      else if (router.canGoBack()) router.back();
      else router.replace("/(tabs)/" as any);
    } catch (err: any) {
      setSubmitting(false);
      console.error(err);
      console.error(JSON.stringify(err));
      if (__DEV__ && err?.code && err?.message) {
        Alert.alert("Authentication Error", `${err.code}\n\n${err.message}`);
      }
      setErrorMessage(friendlyError(err));
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
          <Pressable
            style={styles.backBtn}
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={22} color={colors.foreground} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.foreground }]} numberOfLines={1}>
            Create Account
          </Text>
          <View style={styles.backBtn} />
        </View>

        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
            Optional — back up your progress with an email and password. You can keep using Before+ without one.
          </Text>

          <View style={styles.form}>
            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.mutedForeground }]}>Email</Text>
              <TextInput
                style={[styles.input, { color: colors.foreground, borderColor: colors.border }]}
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={colors.mutedForeground}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                textContentType="emailAddress"
                editable={!submitting}
              />
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.mutedForeground }]}>Password</Text>
              <TextInput
                style={[styles.input, { color: colors.foreground, borderColor: colors.border }]}
                value={password}
                onChangeText={setPassword}
                placeholder="At least 6 characters"
                placeholderTextColor={colors.mutedForeground}
                secureTextEntry
                textContentType="newPassword"
                editable={!submitting}
              />
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.mutedForeground }]}>Confirm Password</Text>
              <TextInput
                style={[styles.input, { color: colors.foreground, borderColor: colors.border }]}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="Re-enter your password"
                placeholderTextColor={colors.mutedForeground}
                secureTextEntry
                textContentType="newPassword"
                editable={!submitting}
              />
            </View>

            {errorMessage && <Text style={styles.errorText}>{errorMessage}</Text>}

            <Pressable
              style={[styles.primaryBtn, submitting && styles.primaryBtnDisabled]}
              onPress={handleSubmit}
              disabled={submitting}
              accessibilityRole="button"
              accessibilityLabel="Create Account"
            >
              <LinearGradient
                colors={colors.gradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.primaryBtnGrad}
              >
                {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>Create Account</Text>}
              </LinearGradient>
            </Pressable>

            <Pressable
              onPress={goToSignIn}
              style={{ alignItems: "center", paddingVertical: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Already have an account? Sign In"
            >
              <Text style={{ fontSize: 14, fontWeight: "600", color: colors.mutedForeground }}>
                Already have an account? <Text style={{ color: colors.primary, fontWeight: "700" }}>Sign In</Text>
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container:   { flex: 1 },
  header:      { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingBottom: 8 },
  backBtn:     { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 18, fontWeight: "800", flex: 1, textAlign: "center" },
  content:     { paddingHorizontal: 28, paddingTop: 12 },
  subtitle:    { fontSize: 14, fontWeight: "500", lineHeight: 20, marginBottom: 24 },
  form:        { gap: 16 },
  field:       { gap: 8 },
  label:       { fontSize: 13, fontWeight: "600" },
  input:       { borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 16 },
  errorText:   { color: "#E11D48", fontSize: 14, fontWeight: "600" },
  primaryBtn:         { borderRadius: 16, overflow: "hidden", marginTop: 8 },
  primaryBtnDisabled: { opacity: 0.7 },
  primaryBtnGrad:     { paddingVertical: 18, alignItems: "center", justifyContent: "center" },
  primaryBtnText:     { fontSize: 16, fontWeight: "700", color: "#fff" },
});
