import React, { useRef, useState } from "react";
import {
  View, Text, Pressable, ScrollView, StyleSheet, Modal, ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

import { useTheme } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { auth } from "../lib/firebase";
import { haptic } from "../lib/haptics";
import { resetBecomingPlus } from "../lib/resetBecomingPlus";
import { __resetInstallationIdCache } from "../lib/installationId";

// ─────────────────────────────────────────────────────────────────────────────
// Reset Becoming+.
//
// Becoming+ is a solo app. There is no account, no sign-in, no partner and
// nothing shared — so this screen erases one person's own data and hands them a
// fresh install. It is not account deletion, and it no longer pretends to be.
//
// ── What this replaced ───────────────────────────────────────────────────────
//
// It was the Us+ "Delete Account" screen: it reauthenticated an email or Apple
// account, deleted the Firebase Auth user, and explained which shared couple
// content would "stay with your partner". None of that describes this product.
// Every trace of it is gone rather than reworded — there is no partner id, no
// couple id, no pairing, and no auth deletion left in this file.
//
// The account-deletion machinery in UserContext is untouched: an app that
// offers sign-in still has to offer account deletion, and that is a different
// screen's job.
// ─────────────────────────────────────────────────────────────────────────────

const WILL_DELETE = [
  "Your profile and preferences",
  "Your Foundations and reflections",
  "Your journal entries",
  "Your Growth Wheel history",
  "Your saved inspirations",
  "Your progress and streaks",
  "Your Becoming+ settings",
];

export default function ResetBecomingPlusScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const router = useRouter();
  const { accountId, resetApp } = useUser();

  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);
  React.useEffect(() => () => { mounted.current = false; }, []);

  const S = makeStyles(colors);

  const run = async () => {
    if (busy) return;
    setBusy(true);
    haptic("light");

    const res = await resetBecomingPlus({
      accountId,
      uid: auth.currentUser?.uid ?? null,
    });
    if (__DEV__ && res.errors.length) {
      console.warn("[Reset] finished with non-fatal errors:", res.errors.join(", "));
    }

    // In-memory state last, so nothing re-persists what was just removed.
    __resetInstallationIdCache();
    resetApp();

    if (mounted.current) { setBusy(false); setConfirming(false); }

    // Onboarding, never back. `resetApp` also drops the onboarding flags, so the
    // root gate renders onboarding on its own — this is guarded because that
    // swap can unmount the router stack out from under the call.
    try { router.replace("/onboarding" as never); } catch { /* gate has it */ }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[S.header, { paddingTop: insets.top + 6 }]}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/" as never))}
          hitSlop={14} style={S.backBtn}
          accessibilityRole="button" accessibilityLabel="Back"
        >
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        <View style={S.backBtn} />
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: insets.bottom + 40 }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={S.title}>Reset Becoming+</Text>
        <Text style={S.subtitle}>
          This permanently removes your Becoming+ data from this device and starts
          you over. This cannot be undone.
        </Text>

        <Text style={S.sectionLabel}>WHAT WILL BE DELETED</Text>
        <View style={S.list}>
          {WILL_DELETE.map(item => (
            <View key={item} style={S.row}>
              <View style={S.dot} />
              <Text style={S.rowText}>{item}</Text>
            </View>
          ))}
        </View>

        <Pressable
          onPress={() => { haptic("light"); setConfirming(true); }}
          style={S.destructive}
          accessibilityRole="button"
          accessibilityLabel="Reset Becoming+"
        >
          <Text style={S.destructiveText}>Reset Becoming+</Text>
        </Pressable>
      </ScrollView>

      {/* ── Confirmation ──────────────────────────────────────────────────── */}
      <Modal visible={confirming} transparent animationType="fade"
        onRequestClose={() => !busy && setConfirming(false)}>
        <View style={S.overlay}>
          <View style={S.sheet}>
            <Text style={S.sheetTitle}>Start over?</Text>
            <Text style={S.sheetBody}>
              This will permanently erase your Becoming+ progress and return you to
              the beginning.
            </Text>

            {busy ? (
              <View style={S.busy}><ActivityIndicator color={colors.primary} /></View>
            ) : (
              <>
                <Pressable onPress={run} style={S.sheetDestructive}
                  accessibilityRole="button" accessibilityLabel="Reset Becoming+">
                  <Text style={S.sheetDestructiveText}>Reset Becoming+</Text>
                </Pressable>
                <Pressable onPress={() => setConfirming(false)} style={S.sheetCancel}
                  accessibilityRole="button" accessibilityLabel="Cancel">
                  <Text style={S.sheetCancelText}>Cancel</Text>
                </Pressable>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

/**
 * The one non-brand colour in the app, and the reason it is allowed: red is the
 * universally understood signal for an irreversible action, and recolouring it
 * to match a palette would make it read as decoration.
 */
const DESTRUCTIVE = "#DC2626";

const makeStyles = (c: ReturnType<typeof useTheme>["colors"]) => StyleSheet.create({
  header:  { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 6 },
  backBtn: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },

  title: {
    fontSize: 30, fontWeight: "800", color: c.foreground,
    letterSpacing: -0.7, marginTop: 10,
  },
  subtitle: { fontSize: 15.5, lineHeight: 24, color: c.mutedForeground, marginTop: 12 },

  sectionLabel: {
    fontSize: 10, fontWeight: "800", color: c.mutedForeground,
    letterSpacing: 1.3, marginTop: 40, marginBottom: 14,
  },
  list: { gap: 13 },
  row:  { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  dot: {
    width: 4, height: 4, borderRadius: 2, marginTop: 9,
    backgroundColor: c.mutedForeground,
  },
  rowText: { flex: 1, fontSize: 15.5, lineHeight: 23, color: c.foreground },

  destructive: {
    marginTop: 44, paddingVertical: 17, borderRadius: 18,
    borderWidth: 1, borderColor: DESTRUCTIVE + "66", alignItems: "center",
  },
  destructiveText: { fontSize: 15.5, fontWeight: "800", color: DESTRUCTIVE },

  overlay: {
    flex: 1, backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center", justifyContent: "center", paddingHorizontal: 28,
  },
  sheet: {
    width: "100%", borderRadius: 24, padding: 24,
    backgroundColor: c.card, borderWidth: 1, borderColor: c.border,
  },
  sheetTitle: { fontSize: 21, fontWeight: "800", color: c.foreground, letterSpacing: -0.4 },
  sheetBody:  { fontSize: 15, lineHeight: 23, color: c.mutedForeground, marginTop: 10 },

  sheetDestructive: {
    marginTop: 22, paddingVertical: 15, borderRadius: 16,
    backgroundColor: DESTRUCTIVE, alignItems: "center",
  },
  sheetDestructiveText: { fontSize: 15.5, fontWeight: "800", color: "#FFFFFF" },
  sheetCancel:     { marginTop: 10, paddingVertical: 14, alignItems: "center" },
  sheetCancelText: { fontSize: 15.5, fontWeight: "700", color: c.mutedForeground },

  busy: { marginTop: 26, alignItems: "center" },
});
