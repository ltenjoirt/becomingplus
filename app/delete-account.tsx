import React, { useEffect, useRef, useState } from "react";
import {
  View, Text, Pressable, ScrollView, StyleSheet, TextInput, Alert,
  ActivityIndicator, KeyboardAvoidingView, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { EmailAuthProvider, reauthenticateWithCredential } from "firebase/auth";
import { useTheme } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { auth } from "../lib/firebase";
import { reauthenticateWithApple } from "../lib/appleAuth";

// ── Delete Account (Phase 2) ───────────────────────────────────────────────────
// Explains exactly what is deleted vs kept, reauthenticates real email accounts
// when required (anonymous/test sessions skip reauth), requires an explicit
// final confirmation, then delegates the ordered deletion to
// UserContext.deleteAccount(). On success, deleteAccount() wipes local state,
// which makes AppShell swap the whole stack for onboarding — so this screen
// simply unmounts; no manual navigation is needed.

const DELETES = [
  "Your profile — name, photo, and private settings",
  "Your private journal entries and fitness data",
  "Your daily check-ins and this device's saved data",
  "Your login and this account itself",
];

const KEEPS = [
  "Your partner's account and everything they created",
  "Shared couple content (memories, goals, challenges) stays with your partner",
];

export default function DeleteAccountScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const router = useRouter();
  const { deleteAccount, hasRealAccount } = useUser();

  const [password, setPassword] = useState("");
  const [busy,     setBusy]     = useState(false);
  const [error,    setError]    = useState<string | null>(null);
  // True when a required data-cleanup step failed: the account was NOT deleted
  // and the primary action becomes "Retry" (the user has already confirmed).
  const [retryable, setRetryable] = useState(false);

  // Guards against setState after the ordered deletion unmounts this screen.
  const mountedRef = useRef(true);
  useEffect(() => () => { mountedRef.current = false; }, []);

  // Detect provider from the LIVE Firebase user. Email/password accounts show a
  // password field; Apple accounts reauthenticate via a fresh Apple sheet on
  // delete; anonymous/test sessions need no reauth.
  const currentUser = auth.currentUser;
  const isPasswordAccount =
    hasRealAccount && !!currentUser && currentUser.providerData.some(p => p.providerId === "password");
  const isAppleAccount =
    hasRealAccount && !!currentUser && currentUser.providerData.some(p => p.providerId === "apple.com");

  const S = makeStyles(colors);

  const runDeletion = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setRetryable(false);

    try {
      // ── Reauthenticate BEFORE deletion (Firebase requires recent auth for
      //    deleteUser). Apple → fresh Apple sheet; email/password → password. ──
      if (isAppleAccount) {
        const res = await reauthenticateWithApple();
        if (!res.ok) {
          if (mountedRef.current) {
            if (!("cancelled" in res && res.cancelled)) {
              setError(("error" in res && res.error) ? res.error : "Couldn't verify your Apple sign-in. Please try again.");
            }
            setBusy(false);
          }
          return;   // account NOT deleted; stay on screen
        }
      } else if (isPasswordAccount) {
        if (!currentUser?.email) {
          if (mountedRef.current) { setError("Couldn't verify your account. Please sign in again."); setBusy(false); }
          return;
        }
        try {
          const cred = EmailAuthProvider.credential(currentUser.email, password);
          await reauthenticateWithCredential(currentUser, cred);
        } catch (e: any) {
          const wrong = e?.code === "auth/invalid-credential" || e?.code === "auth/wrong-password";
          if (mountedRef.current) {
            setError(wrong ? "Incorrect password. Please try again." : (e?.message ?? "Couldn't verify your password."));
            setBusy(false);
          }
          return;
        }
      }

      // ── Delete (stop listeners → data → deleteUser → verify null → wipe). ────
      const result = await deleteAccount();

      if (!result.ok) {
        // deleteUser did NOT complete — the screen is still mounted; show the
        // exact Firebase code + message and stay put (nothing was cleared).
        if (mountedRef.current) {
          const code = result.code ? ` (${result.code})` : "";
          setError(`${result.error ?? "Couldn't delete your account. Please try again."}${code}`);
          setRetryable(true);
          setBusy(false);
        }
        return;
      }
      // On success: deleteAccount() verified auth.currentUser is null, cleared
      // state, and AppShell now renders the Welcome screen — this screen
      // unmounts. Intentionally no setState here.
    } catch (e: any) {
      if (mountedRef.current) {
        setError(`${e?.message ?? "Something went wrong. Please try again."}${e?.code ? ` (${e.code})` : ""}`);
        setBusy(false);
      }
    }
  };

  const confirmThenDelete = () => {
    if (busy) return;
    if (isPasswordAccount && !password) {
      setError("Enter your password to confirm.");
      return;
    }
    Alert.alert(
      "Delete Account?",
      "This permanently deletes your account and personal data. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: runDeletion },
      ],
    );
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={[S.screen, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 14 }]}>
        {/* Back / Cancel */}
        <Pressable
          style={[S.backBtn, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}
          onPress={() => router.back()}
          disabled={busy}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={20} color={colors.foreground} />
        </Pressable>

        <ScrollView contentContainerStyle={S.body} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <View style={[S.iconBadge, { backgroundColor: "#EF444418" }]}>
            <Ionicons name="trash-outline" size={26} color="#EF4444" />
          </View>

          <Text style={[S.title, { color: colors.foreground }]}>Delete Account</Text>
          <Text style={[S.subtitle, { color: colors.mutedForeground }]}>
            This permanently deletes your account and personal data. It cannot be undone.
          </Text>

          {/* What will be deleted */}
          <View style={[S.card, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
            <Text style={[S.cardLabel, { color: "#EF4444" }]}>WHAT WILL BE DELETED</Text>
            {DELETES.map(item => (
              <View key={item} style={S.row}>
                <Ionicons name="close-circle" size={17} color="#EF4444" style={{ marginTop: 1 }} />
                <Text style={[S.rowText, { color: colors.foreground }]}>{item}</Text>
              </View>
            ))}
          </View>

          {/* What will remain */}
          <View style={[S.card, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
            <Text style={[S.cardLabel, { color: "#22C55E" }]}>WHAT WILL REMAIN</Text>
            {KEEPS.map(item => (
              <View key={item} style={S.row}>
                <Ionicons name="checkmark-circle" size={17} color="#22C55E" style={{ marginTop: 1 }} />
                <Text style={[S.rowText, { color: colors.foreground }]}>{item}</Text>
              </View>
            ))}
          </View>

          {/* Reauthentication (email/password accounts only) */}
          {isPasswordAccount && (
            <View style={{ gap: 8 }}>
              <Text style={[S.cardLabel, { color: colors.mutedForeground }]}>CONFIRM YOUR PASSWORD</Text>
              <TextInput
                style={[S.input, { backgroundColor: colors.card, borderColor: colors.border + "70", color: colors.foreground }]}
                value={password}
                onChangeText={(t) => { setPassword(t); if (error) setError(null); }}
                placeholder="Your password"
                placeholderTextColor={colors.mutedForeground}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                editable={!busy}
              />
            </View>
          )}

          {!!error && (
            <Text style={S.errorText}>{error}</Text>
          )}
        </ScrollView>

        {/* Actions — pinned above the safe area */}
        <View style={{ gap: 10, paddingHorizontal: 24 }}>
          <Pressable
            style={[S.deleteBtn, { opacity: busy ? 0.7 : 1 }]}
            onPress={retryable ? runDeletion : confirmThenDelete}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={retryable ? "Retry deleting my account" : "Delete my account"}
          >
            {busy ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={S.deleteBtnText}>{retryable ? "Retry" : "Delete My Account"}</Text>
            )}
          </Pressable>

          <Pressable
            style={S.cancelBtn}
            onPress={() => router.back()}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Cancel"
          >
            <Text style={[S.cancelBtnText, { color: colors.mutedForeground }]}>Cancel</Text>
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (c: ReturnType<typeof useTheme>["colors"]) => StyleSheet.create({
  screen:   { flex: 1, paddingHorizontal: 4 },
  backBtn:  { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center", borderWidth: 1, marginLeft: 20 },

  body:     { paddingHorizontal: 24, paddingTop: 18, paddingBottom: 24, gap: 16 },
  iconBadge:{ width: 56, height: 56, borderRadius: 18, alignItems: "center", justifyContent: "center" },

  title:    { fontSize: 28, fontWeight: "800", letterSpacing: -0.5 },
  subtitle: { fontSize: 15, fontWeight: "500", lineHeight: 22, marginTop: -4 },

  card:     { borderWidth: 1, borderRadius: 18, padding: 16, gap: 10 },
  cardLabel:{ fontSize: 11.5, fontWeight: "800", letterSpacing: 1, textTransform: "uppercase" },
  row:      { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  rowText:  { flex: 1, fontSize: 14.5, fontWeight: "500", lineHeight: 20 },

  input:    { borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 16, height: 52, fontSize: 16, fontWeight: "500" },
  errorText:{ fontSize: 13.5, fontWeight: "600", color: "#EF4444", textAlign: "center" },

  deleteBtn:    { backgroundColor: "#EF4444", borderRadius: 16, height: 54, alignItems: "center", justifyContent: "center" },
  deleteBtnText:{ fontSize: 16, fontWeight: "800", color: "#fff" },
  cancelBtn:    { height: 48, alignItems: "center", justifyContent: "center" },
  cancelBtnText:{ fontSize: 15, fontWeight: "700" },
});
