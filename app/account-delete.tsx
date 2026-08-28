import React, { useRef, useState } from "react";
import {
  View, Text, Pressable, ScrollView, StyleSheet, TextInput,
  ActivityIndicator, KeyboardAvoidingView, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { EmailAuthProvider, reauthenticateWithCredential } from "firebase/auth";

import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { auth } from "../lib/firebase";
import { haptic } from "../lib/haptics";
import { reauthenticateWithApple } from "../lib/appleAuth";

// ─────────────────────────────────────────────────────────────────────────────
// Delete Account.
//
// This is the real one: it deletes the user's Firestore data AND their Firebase
// Auth user, and it is not reversible. `app/delete-account.tsx` is a different
// screen for a different case — Reset Becoming+, which erases local data for
// someone who has no account to delete. Settings shows exactly one of the two.
//
// ── Nothing happens until the second press ───────────────────────────────────
//
// The first screen explains. Only "Delete my account" on the confirm step calls
// anything destructive, and the primary action on the confirm step is Cancel —
// the destructive control is the quiet one. There is no way to reach deletion
// by mistyping or by pressing the same place twice.
//
// ── Recent login ─────────────────────────────────────────────────────────────
//
// Firebase refuses deleteUser() on a session older than a few minutes with
// auth/requires-recent-login. That is a normal condition, not a failure: the
// screen catches it, reauthenticates with whichever provider the account
// actually uses, and continues. Apple re-runs the native sheet; email asks for
// the password. Anything else is reported plainly rather than crashing.
//
// The deletion itself lives in UserContext.deleteAccount(), which owns the
// ORDER — data, then the auth user, then local state — and is untouched here.
// ─────────────────────────────────────────────────────────────────────────────

const WILL_DELETE = [
  "Your account and sign-in",
  "Your profile and preferences",
  "Your Foundations, identities and reflections",
  "Your saved prompts and inspirations",
  "Your progress, streaks and history",
];

type Stage = "explain" | "confirm" | "password";

export default function DeleteAccountScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const router = useRouter();
  const { user, deleteAccount } = useUser();
  const S = React.useMemo(() => makeStyles(colors), [colors]);

  const [stage, setStage] = useState<Stage>("explain");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const mounted = useRef(true);
  React.useEffect(() => () => { mounted.current = false; }, []);

  // The Firebase session is the truth about who is signed in — the profile has
  // no email field of its own.
  const email = auth.currentUser?.email ?? null;
  /** Which provider this account actually signs in with. Drives reauth. */
  const providers = auth.currentUser?.providerData.map(p => p.providerId) ?? [];
  const usesApple = providers.includes("apple.com");
  const usesEmail = providers.includes("password");

  const back = () => (router.canGoBack() ? router.back() : router.replace("/settings" as never));

  /**
   * Run the deletion, reauthenticating first if Firebase asks for it.
   *
   * `already` guards the one retry: after a successful reauth we call
   * deleteAccount() again, and if it STILL reports requires-recent-login we
   * report it rather than looping.
   */
  const run = async (already = false) => {
    if (busy) return;
    setBusy(true);
    setError(null);

    const res = await deleteAccount();
    if (res.ok) {
      // UserContext has cleared state and dropped the onboarding flags; the root
      // gate renders onboarding on its own. Guarded because that swap can
      // unmount the router stack from under this call.
      try { router.replace("/onboarding" as never); } catch { /* gate has it */ }
      return;
    }

    if (res.code === "auth/requires-recent-login" && !already) {
      if (usesApple) {
        const re = await reauthenticateWithApple();
        if (!mounted.current) return;
        if (re.ok) return run(true);
        setBusy(false);
        // A cancelled Apple sheet is a choice, not an error to shout about.
        if ("cancelled" in re && re.cancelled) return;
        return setError(re.error ?? "Couldn't confirm it's you. Please try again.");
      }
      if (usesEmail) {
        setBusy(false);
        setStage("password");
        return;
      }
    }

    if (!mounted.current) return;
    setBusy(false);
    setError(res.error ?? "Couldn't delete your account. Please try again.");
  };

  /** Email reauth: confirm the password, then retry the deletion once. */
  const runWithPassword = async () => {
    const current = auth.currentUser;
    if (!current?.email || !password) return;
    setBusy(true);
    setError(null);
    try {
      await reauthenticateWithCredential(
        current, EmailAuthProvider.credential(current.email, password));
    } catch (e: any) {
      if (!mounted.current) return;
      setBusy(false);
      const code = e?.code ?? "";
      return setError(
        code === "auth/wrong-password" || code === "auth/invalid-credential"
          ? "That password doesn't match this account."
          : "Couldn't confirm it's you. Please try again.");
    }
    if (!mounted.current) return;
    setPassword("");
    return run(true);
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={[S.header, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={back} hitSlop={14} style={S.backBtn}
          accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: insets.bottom + 40 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {stage === "password" ? (
          <>
            <Text style={S.title}>Confirm it's you</Text>
            <Text style={S.body}>
              For your security, enter your password to finish deleting your account.
            </Text>
            {!!email && <Text style={S.email}>{email}</Text>}

            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Password"
              placeholderTextColor={colors.mutedForeground}
              style={S.field}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="password"
              returnKeyType="done"
              onSubmitEditing={runWithPassword}
              accessibilityLabel="Password"
            />

            {!!error && <Text style={S.error}>{error}</Text>}

            <Pressable
              onPress={runWithPassword}
              disabled={busy || !password}
              style={({ pressed }) => [S.danger, (busy || !password) && S.dangerOff, pressed && { opacity: 0.7 }]}
              accessibilityRole="button" accessibilityLabel="Delete my account"
            >
              {busy
                ? <ActivityIndicator color="#fff" />
                : <Text style={S.dangerText}>DELETE MY ACCOUNT</Text>}
            </Pressable>

            <Pressable onPress={back} disabled={busy} style={S.cancel}
              accessibilityRole="button" accessibilityLabel="Cancel">
              <Text style={S.cancelText}>Cancel</Text>
            </Pressable>
          </>
        ) : stage === "confirm" ? (
          <>
            <Text style={S.title}>Delete your account?</Text>
            <Text style={S.body}>
              This is permanent. Your account and everything in it will be deleted,
              and we won't be able to bring any of it back.
            </Text>
            {!!email && <Text style={S.email}>{email}</Text>}

            {!!error && <Text style={S.error}>{error}</Text>}

            {/* Cancel is the primary action here; the destructive one is
                deliberately the quieter of the two. */}
            <Pressable onPress={back} disabled={busy} style={S.keep}
              accessibilityRole="button" accessibilityLabel="Cancel, keep my account">
              <Text style={S.keepText}>CANCEL</Text>
            </Pressable>

            <Pressable
              onPress={() => { haptic("light"); run(); }}
              disabled={busy}
              style={({ pressed }) => [S.danger, busy && S.dangerOff, pressed && { opacity: 0.7 }]}
              accessibilityRole="button" accessibilityLabel="Delete my account permanently"
            >
              {busy
                ? <ActivityIndicator color="#fff" />
                : <Text style={S.dangerText}>DELETE MY ACCOUNT</Text>}
            </Pressable>
          </>
        ) : (
          <>
            <Text style={S.title}>Delete account</Text>
            <Text style={S.body}>
              Deleting your account is permanent and cannot be undone.
            </Text>
            {!!email && <Text style={S.email}>{email}</Text>}

            <Text style={S.sectionLabel}>WHAT WILL BE DELETED</Text>
            <View style={S.list}>
              {WILL_DELETE.map(item => (
                <View key={item} style={S.row}>
                  <View style={[S.bullet, { backgroundColor: colors.mutedForeground }]} />
                  <Text style={S.rowText}>{item}</Text>
                </View>
              ))}
            </View>

            <Text style={S.note}>
              If you only want to stop using Becoming+ on this device, sign out
              instead — that keeps your account and your data.
            </Text>

            <Pressable
              onPress={() => { haptic("light"); setStage("confirm"); }}
              style={({ pressed }) => [S.continueBtn, pressed && { opacity: 0.6 }]}
              accessibilityRole="button" accessibilityLabel="Continue to delete account"
            >
              <Text style={S.continueText}>CONTINUE</Text>
            </Pressable>

            <Pressable onPress={back} style={S.cancel}
              accessibilityRole="button" accessibilityLabel="Cancel">
              <Text style={S.cancelText}>Cancel</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  header:  { paddingHorizontal: 16, paddingBottom: 4, flexDirection: "row", alignItems: "center" },
  backBtn: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },

  title: {
    fontSize: 28, fontWeight: "800", color: c.foreground,
    letterSpacing: -0.7, marginTop: 10,
  },
  body: {
    fontSize: 15.5, lineHeight: 24, color: c.mutedForeground, marginTop: 12,
  },
  email: {
    fontSize: 14, fontWeight: "700", color: c.foreground, marginTop: 14,
  },

  sectionLabel: {
    fontSize: 10, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 2, marginTop: 34,
  },
  list: { marginTop: 14, gap: 12 },
  row:  { flexDirection: "row", alignItems: "center", gap: 12 },
  bullet: { width: 4, height: 4, borderRadius: 2 },
  rowText: { fontSize: 15, lineHeight: 22, color: c.foreground, flex: 1 },

  note: {
    fontSize: 13.5, lineHeight: 21, color: c.mutedForeground, marginTop: 30,
  },

  field: {
    marginTop: 24,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border,
    paddingVertical: Platform.OS === "ios" ? 14 : 8,
    fontSize: 17, fontWeight: "600", color: c.foreground,
  },

  error: { fontSize: 13.5, lineHeight: 20, color: "#DC2626", marginTop: 18 },

  continueBtn:  { marginTop: 36, paddingVertical: 15, alignItems: "center" },
  continueText: { fontSize: 13, fontWeight: "800", letterSpacing: 1.2, color: c.primaryText },

  keep: {
    marginTop: 34, paddingVertical: 16, borderRadius: 16, alignItems: "center",
    backgroundColor: c.primary,
  },
  keepText: { fontSize: 13, fontWeight: "800", letterSpacing: 1.2, color: c.onPrimary },

  // The destructive control: filled red, and visually distinct from everything
  // else in the app, which uses blue for anything affirmative.
  danger: {
    marginTop: 14, paddingVertical: 16, borderRadius: 16, alignItems: "center",
    backgroundColor: "#DC2626",
  },
  dangerOff:  { opacity: 0.5 },
  dangerText: { fontSize: 13, fontWeight: "800", letterSpacing: 1.2, color: "#fff" },

  cancel:     { paddingVertical: 16, alignItems: "center", marginTop: 6 },
  cancelText: { fontSize: 14, fontWeight: "700", color: c.mutedForeground },
});
