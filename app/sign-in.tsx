import React, { useRef, useState } from "react";
import {
  View, Text, TextInput, Pressable, StyleSheet, ActivityIndicator,
  KeyboardAvoidingView, Platform, ScrollView, Alert,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { signInWithEmailAndPassword, sendPasswordResetEmail } from "firebase/auth";
import { auth } from "../lib/firebase";
import { useTheme } from "../context/ThemeContext";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// The one message for every "those credentials didn't work" outcome.
//
// Firebase reports that case under several codes, and which one it picks leaks
// whether an email is registered (user-not-found vs. wrong-password) — an
// account-enumeration oracle. Collapsing them to a single line closes that and
// is also the only thing a signed-out person can act on.
const CREDENTIALS_MESSAGE = "Incorrect email or password. Try again.";

const ERROR_MESSAGES: Record<string, string> = {
  "auth/invalid-credential":     CREDENTIALS_MESSAGE,
  "auth/wrong-password":         CREDENTIALS_MESSAGE,
  "auth/user-not-found":         CREDENTIALS_MESSAGE,
  "auth/invalid-email":          CREDENTIALS_MESSAGE,
  "auth/user-disabled":          "This account has been disabled. Please contact support.",
  "auth/too-many-requests":      "Too many attempts. Please wait a moment and try again.",
  "auth/network-request-failed": "Couldn't reach the network. Check your connection and try again.",
  // Email/Password disabled for the Firebase project — this screen fails for
  // EVERY account when that is the case, exactly as account creation does.
  "auth/operation-not-allowed":  "Email sign-in isn't available right now. Please try again later.",
};

/**
 * What the USER is shown — never a Firebase code, message, or stack.
 *
 * The raw error still reaches the device log (see handleSubmit) so a real
 * failure stays diagnosable; it just never reaches the screen. An unrecognised
 * code deliberately falls back to a plain sentence rather than echoing
 * `err.message`, because that message is Firebase's own developer-facing text.
 */
function friendlyError(err: any): string {
  return ERROR_MESSAGES[err?.code] ?? "Something went wrong. Please try again.";
}

// Optional sign-in — reachable only from the Us tab's Account section (never
// a startup gate). Plain top-level route, same pattern as
// app/create-account.tsx — see that file's top comment for why this isn't a
// nested Stack/layout.
type AuthNavigateTarget = "create-account" | "sign-in";

export default function SignInScreen({ onBack, onNavigate }: {
  onBack?: () => void;
  // Reusable cross-link callback — shared shape with app/create-account.tsx.
  // When provided (onboarding's embedded "Save your progress" step),
  // switches screens in place instead of navigating; router.push would be a
  // no-op there since there's no navigator mounted yet to push onto.
  onNavigate?: (target: AuthNavigateTarget) => void;
} = {}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  // Defaults to the normal router-based back (Us tab usage); a caller that
  // embeds this screen outside the real Stack (e.g. onboarding's "Save your
  // progress" step) passes its own onBack instead — router.back() would be
  // a no-op there since there's no navigator mounted yet to pop.
  /**
   * Where to go when this screen is done.
   *
   * Onboarding's "Save your journey" step reaches these screens after it has
   * already completed, so router.back() would return to a finished onboarding
   * rather than into the app. `next` names the destination instead:
   *   next=today  the first identity selector, for a brand-new account
   *   next=app    the app, letting the normal launch rule decide whether
   *               today's Foundation still needs opening
   * Absent — how Settings opens both screens — nothing changes.
   */
  const { next } = useLocalSearchParams<{ next?: string }>();
  const done = () => {
    if (next === "today") { router.replace("/today?step=become" as never); return; }
    if (next === "app")   { router.replace("/" as never); return; }
    if (onBack) { onBack(); return; }
    if (router.canGoBack()) { router.back(); return; }
    router.replace("/" as never);
  };
  const handleBack = onBack ?? (() => { if (next) { done(); return; } if (router.canGoBack()) router.back(); });

  const goToCreateAccount = () => { if (onNavigate) onNavigate("create-account"); else router.push("/create-account" as any); };

  const [email,        setEmail]        = useState("");
  const [password,     setPassword]     = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting,   setSubmitting]   = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [focused,      setFocused]      = useState<"email" | "password" | null>(null);

  // Return on the email field moves to the password field rather than
  // submitting a half-filled form.
  const passwordRef = useRef<TextInput>(null);

  const handleSubmit = async () => {
    // Belt-and-suspenders against the button's own `disabled={submitting}`:
    // a fast double-tap can fire onPress twice before that re-render lands.
    // This also covers the return key, which is not disabled by that prop.
    if (submitting) return;
    const trimmedEmail = email.trim();
    if (!EMAIL_RE.test(trimmedEmail)) {
      setErrorMessage("Enter a valid email address.");
      return;
    }
    if (!password) {
      setErrorMessage("Enter your password.");
      return;
    }

    setErrorMessage(null);
    setSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, trimmedEmail, password);
      setSubmitting(false);
      done();
    } catch (err: any) {
      setSubmitting(false);
      // Developer-facing only. Not gated on __DEV__ (a release build is where
      // failures actually happen), and deliberately never surfaced on screen.
      console.error(
        `[SignIn] FAILED — code: ${err?.code ?? "unknown"} | name: ${err?.name ?? "Error"} | message: ${err?.message ?? err}`,
      );
      setErrorMessage(friendlyError(err));
    }
  };

  /**
   * Send a reset link.
   *
   * The confirmation is identical whether or not an account exists, for the
   * same reason the sign-in failure is one message: anything else tells a
   * stranger which emails are registered. Firebase's own errors are swallowed
   * for that reason, not out of carelessness — they are logged.
   */
  const handleForgotPassword = async () => {
    if (submitting) return;
    const trimmedEmail = email.trim();
    if (!EMAIL_RE.test(trimmedEmail)) {
      setErrorMessage("Enter your email address first, then tap Forgot password?");
      return;
    }
    setErrorMessage(null);
    try {
      await sendPasswordResetEmail(auth, trimmedEmail);
    } catch (err: any) {
      console.error(`[SignIn] password reset failed — code: ${err?.code ?? "unknown"} | message: ${err?.message ?? err}`);
    }
    Alert.alert(
      "Check your email",
      `If an account exists for ${trimmedEmail}, we've sent a link to reset your password.`,
    );
  };

  const inputStyle = (field: "email" | "password") => [
    styles.input,
    {
      color:           colors.foreground,
      backgroundColor: colors.surface,
      borderColor:     focused === field ? colors.primary : colors.border,
    },
  ];

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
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
            Sign In
          </Text>
          <View style={styles.backBtn} />
        </View>

        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
            Welcome back. Sign in to continue.
          </Text>

          <View style={styles.form}>
            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.mutedForeground }]}>Email</Text>
              <TextInput
                style={inputStyle("email")}
                value={email}
                onChangeText={setEmail}
                onFocus={() => setFocused("email")}
                onBlur={() => setFocused(null)}
                placeholder="you@example.com"
                placeholderTextColor={colors.mutedForeground}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                textContentType="emailAddress"
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
                submitBehavior="submit"
                editable={!submitting}
              />
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.mutedForeground }]}>Password</Text>
              {/* The eye sits INSIDE the field: the input reserves room for it
                  on the right (paddingRight), so the button overlays padding
                  rather than text at any length. */}
              <View style={styles.passwordWrap}>
                <TextInput
                  ref={passwordRef}
                  style={[inputStyle("password"), styles.passwordInput]}
                  value={password}
                  onChangeText={setPassword}
                  onFocus={() => setFocused("password")}
                  onBlur={() => setFocused(null)}
                  placeholder="Your password"
                  placeholderTextColor={colors.mutedForeground}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  textContentType="password"
                  returnKeyType="go"
                  onSubmitEditing={handleSubmit}
                  editable={!submitting}
                />
                <Pressable
                  style={styles.eyeBtn}
                  onPress={() => setShowPassword(v => !v)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? "Hide password" : "Show password"}
                >
                  <Ionicons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={20}
                    color={colors.mutedForeground}
                  />
                </Pressable>
              </View>

              <Pressable
                onPress={handleForgotPassword}
                disabled={submitting}
                style={styles.forgotBtn}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Forgot password?"
              >
                <Text style={[styles.forgotText, { color: colors.primaryText }]}>Forgot password?</Text>
              </Pressable>
            </View>

            {/* Sits directly under the password area, above the button, so the
                thing that failed and the thing you press next stay together. */}
            {errorMessage && (
              <Text style={styles.errorText} numberOfLines={2}>
                {errorMessage}
              </Text>
            )}

            <Pressable
              style={[styles.primaryBtn, submitting && styles.primaryBtnDisabled]}
              onPress={handleSubmit}
              disabled={submitting}
              accessibilityRole="button"
              accessibilityLabel="Sign In"
              accessibilityState={{ disabled: submitting, busy: submitting }}
            >
              <LinearGradient
                colors={colors.gradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.primaryBtnGrad}
              >
                {submitting
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={styles.primaryBtnText}>Sign In</Text>}
              </LinearGradient>
            </Pressable>

            <Pressable
              onPress={goToCreateAccount}
              disabled={submitting}
              style={styles.footerBtn}
              accessibilityRole="button"
              accessibilityLabel="New to Becoming+? Create an account"
            >
              <Text style={[styles.footerText, { color: colors.mutedForeground }]}>
                New to Becoming+?{" "}
                <Text style={[styles.footerLink, { color: colors.primaryText }]}>Create an account</Text>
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
  content:     { paddingHorizontal: 28, paddingTop: 8 },
  subtitle:    { fontSize: 15, fontWeight: "500", lineHeight: 21, marginBottom: 22 },
  form:        { gap: 14 },
  field:       { gap: 8 },
  label:       { fontSize: 13, fontWeight: "600" },
  input:       { borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 16 },

  // Password + eye
  passwordWrap:  { position: "relative", justifyContent: "center" },
  passwordInput: { paddingRight: 52 },
  eyeBtn:        { position: "absolute", right: 4, top: 0, bottom: 0, width: 48, alignItems: "center", justifyContent: "center" },

  // Right-aligned, quiet until you need it.
  forgotBtn:  { alignSelf: "flex-end", paddingTop: 8, paddingBottom: 2 },
  forgotText: { fontSize: 13.5, fontWeight: "600" },

  errorText:  { color: "#EF4444", fontSize: 13.5, fontWeight: "600", lineHeight: 19, marginTop: 2 },

  primaryBtn:         { borderRadius: 16, overflow: "hidden", marginTop: 6 },
  primaryBtnDisabled: { opacity: 0.6 },
  primaryBtnGrad:     { height: 56, alignItems: "center", justifyContent: "center" },
  primaryBtnText:     { fontSize: 16, fontWeight: "700", color: "#fff" },

  footerBtn:  { alignItems: "center", paddingTop: 18, paddingBottom: 4 },
  footerText: { fontSize: 14, fontWeight: "600" },
  footerLink: { fontWeight: "700" },
});
