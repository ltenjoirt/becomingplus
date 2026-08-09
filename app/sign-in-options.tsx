import React, { useState } from "react";
import {
  View, Text, Pressable, StyleSheet, ActivityIndicator, Alert, Image,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { signInWithApple } from "../lib/appleAuth";
import SignInScreen from "./sign-in";
import CreateAccountScreen from "./create-account";

// ── Sign In Options ────────────────────────────────────────────────────────────
// The unauthenticated entry point for a RETURNING user (one who previously
// completed onboarding) — shown by AppShell (app/_layout.tsx) whenever there is
// no live Firebase session but onboarding was completed before. It is NOT the
// onboarding carousel: a signed-out registered user never repeats onboarding.
//
// AppShell renders this directly (there is no <Stack> navigator in the signed-out
// branch), so the email screens are embedded IN PLACE via local `screen` state
// and their onBack/onNavigate callbacks — exactly the pattern onboarding uses —
// rather than router.push. "Continue with Email" opens the existing sign-in form;
// its Back returns here to Sign In Options (never to onboarding).
//
// A Back button is shown ONLY when this screen was opened from a public welcome
// screen (showBack prop, or ?from=welcome) — as the signed-out root gate there is
// nowhere to go back to, so it is hidden.
type Screen = "options" | "sign-in" | "create-account";

export default function SignInOptionsScreen({ showBack, onBack }: {
  showBack?: boolean;
  onBack?: () => void;
} = {}) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ from?: string }>();

  const [screen,       setScreen]       = useState<Screen>("options");
  const [appleLoading, setAppleLoading] = useState(false);

  const canGoBack = (showBack ?? params?.from === "welcome") && !!onBack;

  // Continue with Apple — reuses the existing, working Sign in with Apple flow
  // (lib/appleAuth.ts). On success onIdTokenChanged fires in UserContext, a real
  // session begins, and AppShell routes away from here automatically.
  const handleApple = async () => {
    if (appleLoading) return;
    setAppleLoading(true);
    try {
      const result = await signInWithApple();
      if (!result.success && !result.cancelled) {
        Alert.alert("Couldn't Sign In", result.error);
      }
    } finally {
      setAppleLoading(false);
    }
  };

  if (screen === "sign-in") {
    return <SignInScreen onBack={() => setScreen("options")} onNavigate={(t) => setScreen(t)} />;
  }
  if (screen === "create-account") {
    return <CreateAccountScreen onBack={() => setScreen("options")} onNavigate={(t) => setScreen(t)} />;
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24 }]}>
      {canGoBack ? (
        <Pressable
          style={styles.backBtn}
          onPress={onBack}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={22} color={colors.foreground} />
        </Pressable>
      ) : (
        <View style={styles.backBtn} />
      )}

      <View style={styles.body}>
        <Image source={require("../assets/logo.png")} style={styles.logo} resizeMode="contain" />

        <Text style={[styles.heading, { color: colors.foreground }]}>Welcome back</Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          Sign in to continue to Before+.
        </Text>

        <View style={styles.buttons}>
          {/* Continue with Apple */}
          <Pressable
            style={[styles.appleBtn, appleLoading && { opacity: 0.7 }]}
            onPress={handleApple}
            disabled={appleLoading}
            accessibilityRole="button"
            accessibilityLabel="Continue with Apple"
          >
            {appleLoading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Ionicons name="logo-apple" size={19} color="#fff" />
                <Text style={styles.appleBtnText}>Continue with Apple</Text>
              </>
            )}
          </Pressable>

          {/* Continue with Email — opens the existing email/password sign-in form */}
          <Pressable
            style={[styles.emailBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={() => setScreen("sign-in")}
            accessibilityRole="button"
            accessibilityLabel="Continue with Email"
          >
            <Ionicons name="mail-outline" size={18} color={colors.foreground} />
            <Text style={[styles.emailBtnText, { color: colors.foreground }]}>Continue with Email</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 28 },
  backBtn:   { width: 44, height: 44, alignItems: "flex-start", justifyContent: "center" },
  body:      { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  logo:      { width: 96, height: 96, marginBottom: 12 },
  heading:   { fontSize: 30, fontWeight: "800", letterSpacing: -0.5, textAlign: "center" },
  subtitle:  { fontSize: 16, fontWeight: "500", lineHeight: 22, textAlign: "center", marginBottom: 20 },
  buttons:   { width: "100%", gap: 12, marginTop: 8 },

  appleBtn:     { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: "#000", borderRadius: 16, height: 54 },
  appleBtnText: { fontSize: 16, fontWeight: "700", color: "#fff" },
  emailBtn:     { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1.5, borderRadius: 16, height: 54 },
  emailBtnText: { fontSize: 16, fontWeight: "700" },
});
