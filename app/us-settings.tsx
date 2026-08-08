import React, { useMemo, useState } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, Modal, Alert, ActivityIndicator, Linking, Share,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useUser } from "../context/UserContext";
import { useTheme } from "../context/ThemeContext";
import { LEGAL_URLS } from "../constants/legal";
import { ThemeColors } from "../constants/Themes";

// Small local copy — the Us tab owns the canonical version; Settings only needs the
// day count for the "Relationship Since" subtitle.
function parseRelDate(s: string): Date | null {
  const months = [
    "january","february","march","april","may","june",
    "july","august","september","october","november","december",
  ];
  const parts = s.trim().split(/[\s,]+/);
  if (parts.length >= 2) {
    const mIdx = months.indexOf(parts[0].toLowerCase());
    const yr   = parseInt(parts[parts.length - 1]);
    if (mIdx >= 0 && !isNaN(yr) && yr > 1900 && yr <= new Date().getFullYear())
      return new Date(yr, mIdx, 1);
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

type SettingsRow = {
  icon:  keyof typeof Ionicons.glyphMap;
  color: string;
  label: string;
  sub?:  string;
  onPress: () => void;
};

export default function UsSettingsScreen() {
  const insets     = useSafeAreaInsets();
  const router     = useRouter();
  const { colors } = useTheme();
  const { user, partner, mode, unpair, hasRealAccount, signOutOfAccount } = useUser();

  const S = useMemo(() => makeStyles(colors), [colors]);

  const [showUnpairConfirm, setShowUnpairConfirm] = useState(false);
  const [showUnpairSuccess, setShowUnpairSuccess] = useState(false);
  const [isUnpairing,       setIsUnpairing]       = useState(false);

  const daysTogether: number | null = useMemo(() => {
    if (!user?.relationshipStartDate) return null;
    const d = parseRelDate(user.relationshipStartDate);
    if (!d) return null;
    return Math.max(0, Math.floor((Date.now() - d.getTime()) / 86_400_000));
  }, [user?.relationshipStartDate]);

  const handleConfirmUnpair = async () => {
    setIsUnpairing(true);
    setShowUnpairConfirm(false);
    try {
      await unpair();
    } catch {
      // unpair() already clears local state even if the Firestore write is still
      // pending — the next pair attempt overwrites any stale remote state.
    } finally {
      setIsUnpairing(false);
      setShowUnpairSuccess(true);
    }
  };

  const shareInviteCode = () => {
    if (!user?.inviteCode) return;
    Share.share({ message: `Join me on Us+! Use my invite code to pair up: ${user.inviteCode}` }).catch(() => {});
  };

  const handleSignOut = () => {
    Alert.alert(
      "Sign Out",
      "You'll be signed out on this device and returned to the start. Your account and data aren't deleted — you can sign back in anytime.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Sign Out", style: "destructive",
          onPress: async () => {
            const result = await signOutOfAccount();
            if (!result.ok) Alert.alert("Couldn't Sign Out", result.error ?? "Please try again.");
          },
        },
      ],
    );
  };

  const deleteAccountRow: SettingsRow = {
    icon: "trash-outline", color: "#EF4444",
    label: "Delete Account",
    sub: "Permanently delete your account and data",
    onPress: () => (router as any).push("/delete-account"),
  };

  const accountSettingsRows: SettingsRow[] = hasRealAccount ? [
    {
      icon: "log-out-outline", color: "#EF4444",
      label: "Sign Out",
      sub: "End your signed-in session",
      onPress: handleSignOut,
    },
    deleteAccountRow,
  ] : [
    {
      icon: "person-circle-outline", color: "#6366F1",
      label: "Create an account",
      sub: "Save your progress with an email and password",
      onPress: () => (router as any).push("/create-account"),
    },
    {
      icon: "log-in-outline", color: "#6366F1",
      label: "Sign in",
      sub: "Already have an account?",
      onPress: () => (router as any).push("/sign-in"),
    },
    deleteAccountRow,
  ];

  const coupleSettingsRows: SettingsRow[] = [
    {
      icon: "person-outline", color: colors.primary,
      label: "Partner Profile",
      sub: partner?.name ?? undefined,
      onPress: () => (router as any).push("/partner"),
    },
    {
      icon: "link-outline", color: "#06B6D4",
      label: mode === "paired" ? "Manage Pairing" : "Connect with your partner",
      sub: mode === "paired" ? "View or change your partner connection" : "Generate a code or enter your partner's",
      onPress: () => (router as any).push("/pairing-screen"),
    },
    {
      icon: "heart-circle-outline", color: colors.primary,
      label: "Relationship Date",
      sub: daysTogether !== null ? `${daysTogether.toLocaleString()} days together` : undefined,
      onPress: () => (router as any).push("/partner"),
    },
    {
      icon: "key-outline", color: "#22C55E",
      label: "Pairing Code",
      sub: user?.inviteCode ?? undefined,
      onPress: shareInviteCode,
    },
    ...(mode === "paired" ? [{
      icon: "unlink-outline" as const, color: "#EF4444",
      label: "Unpair",
      sub: "Remove your current partner connection",
      onPress: () => setShowUnpairConfirm(true),
    }] : []),
  ];

  // "About You" — the info the partner sees on their Cheat Sheet. Edit-only entry
  // point for MY OWN answers (the partner-facing view lives at /cheat-sheet).
  const personalRows: SettingsRow[] = [
    {
      icon: "document-text-outline", color: colors.primary,
      label: "My Cheat Sheet Info",
      sub: partner?.name ? `What ${partner.name} sees about you` : "Info your partner sees about you",
      onPress: () => (router as any).push("/my-cheat-sheet"),
    },
  ];

  const preferencesRows: SettingsRow[] = [
    {
      icon: "notifications-outline", color: "#F59E0B",
      label: "Notifications",
      sub: "Reminders, alerts & daily prompts",
      onPress: () => (router as any).push("/notifications"),
    },
    {
      icon: "color-palette-outline", color: colors.purple,
      label: "Appearance",
      sub: "Theme, dark mode & colors",
      onPress: () => (router as any).push("/appearance"),
    },
    {
      icon: "heart-circle-outline", color: colors.primary,
      label: "Date Preferences",
      sub: "Favorites, budget & mood we tailor date ideas to",
      onPress: () => (router as any).push("/date-preferences"),
    },
    {
      icon: "lock-closed-outline", color: colors.mutedForeground,
      label: "Privacy & Security",
      onPress: () => Linking.openURL(LEGAL_URLS.privacy).catch(() => {}),
    },
  ];

  const supportRows: SettingsRow[] = [
    {
      icon: "help-circle-outline", color: "#3B82F6",
      label: "Help & Support",
      sub: "FAQ, contact & how-to guides",
      onPress: () => (router as any).push("/support"),
    },
    {
      icon: "chatbubble-outline", color: colors.accent,
      label: "Beta Feedback",
      sub: "Report bugs or share suggestions",
      onPress: () => (router as any).push("/request-feature"),
    },
  ];

  const renderSection = (title: string, rows: SettingsRow[]) => (
    <>
      <Text style={S.groupLabel}>{title}</Text>
      <View style={S.settingsCard}>
        {rows.map((row, i) => (
          <React.Fragment key={row.label}>
            <Pressable style={S.settingsRow} onPress={row.onPress}>
              <View style={[S.settingsIcon, { backgroundColor: row.color + "18" }]}>
                <Ionicons name={row.icon} size={17} color={row.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={S.settingsLabel}>{row.label}</Text>
                {row.sub && <Text style={S.settingsSub}>{row.sub}</Text>}
              </View>
              <Ionicons name="chevron-forward" size={14} color={colors.mutedForeground + "80"} />
            </Pressable>
            {i < rows.length - 1 && (
              <View style={[S.settingsDivider, { backgroundColor: colors.border + "40" }]} />
            )}
          </React.Fragment>
        ))}
      </View>
    </>
  );

  return (
    <>
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={[S.header, { paddingTop: insets.top + 12 }]}>
          <Pressable onPress={() => router.back()} hitSlop={12} style={S.backBtn}>
            <Ionicons name="chevron-back" size={24} color={colors.foreground} />
          </Pressable>
          <Text style={S.title}>Settings</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={S.content}>
          {renderSection("Couple", coupleSettingsRows)}
          {mode === "paired" && renderSection("About You", personalRows)}
          {renderSection("Preferences", preferencesRows)}
          {renderSection("Support", supportRows)}
          {renderSection("Account", accountSettingsRows)}

          <Text style={S.tagline}>Not Me. Not You. Us.</Text>
          <Text style={[S.tagline, { fontSize: 11, marginTop: 4, color: colors.mutedForeground + "AA" }]}>
            Us+ Beta  ·  Version 0.9
          </Text>
        </View>
      </ScrollView>

      {/* Unpair confirmation */}
      <Modal visible={showUnpairConfirm} animationType="fade" transparent onRequestClose={() => setShowUnpairConfirm(false)}>
        <Pressable style={S.modalOverlay} onPress={() => setShowUnpairConfirm(false)}>
          <Pressable style={[S.modalSheet, { paddingBottom: insets.bottom + 24 }]} onPress={e => e.stopPropagation()}>
            <View style={S.modalHandle} />
            <Text style={[S.modalTitle, { color: colors.foreground }]}>
              Disconnect from {partner?.name ?? "your partner"}?
            </Text>
            <View style={{ gap: 8, marginTop: 4, marginBottom: 22 }}>
              {[
                "You'll both lose access to shared goals, challenges, and calendar events",
                "Your individual progress and account stay intact",
                "You can pair again anytime with a new invite code",
              ].map(line => (
                <View key={line} style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
                  <Text style={{ color: colors.mutedForeground, fontSize: 13, lineHeight: 19 }}>•</Text>
                  <Text style={{ flex: 1, color: colors.mutedForeground, fontSize: 13, lineHeight: 19 }}>{line}</Text>
                </View>
              ))}
            </View>
            <Pressable
              style={{ backgroundColor: "#EF4444", borderRadius: 14, paddingVertical: 15, alignItems: "center" }}
              onPress={handleConfirmUnpair}
              disabled={isUnpairing}
            >
              {isUnpairing
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={{ color: "#fff", fontSize: 15, fontWeight: "800" }}>Disconnect</Text>}
            </Pressable>
            <Pressable style={{ alignItems: "center", paddingVertical: 14 }} onPress={() => setShowUnpairConfirm(false)}>
              <Text style={{ color: colors.mutedForeground, fontSize: 14, fontWeight: "600" }}>Cancel</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Unpair success */}
      <Modal visible={showUnpairSuccess} animationType="fade" transparent onRequestClose={() => setShowUnpairSuccess(false)}>
        <View style={[S.modalOverlay, { justifyContent: "center" }]}>
          <View style={[S.modalSheet, { borderRadius: 24, paddingBottom: insets.bottom + 24 }]}>
            <View style={{ alignItems: "center", gap: 10, marginBottom: 24 }}>
              <Ionicons name="checkmark-circle" size={40} color="#22C55E" />
              <Text style={[S.modalTitle, { color: colors.foreground, textAlign: "center" }]}>You're now disconnected</Text>
              <Text style={{ color: colors.mutedForeground, fontSize: 13, textAlign: "center", lineHeight: 19 }}>
                You can invite a new partner or continue using Us+ solo.
              </Text>
            </View>
            <Pressable
              style={{ backgroundColor: colors.primary, borderRadius: 14, paddingVertical: 15, alignItems: "center", marginBottom: 10 }}
              onPress={() => { setShowUnpairSuccess(false); (router as any).push("/pairing-screen"); }}
            >
              <Text style={{ color: "#fff", fontSize: 15, fontWeight: "800" }}>Enter New Partner Code</Text>
            </Pressable>
            <Pressable style={{ alignItems: "center", paddingVertical: 14 }} onPress={() => setShowUnpairSuccess(false)}>
              <Text style={{ color: colors.mutedForeground, fontSize: 14, fontWeight: "600" }}>Continue Solo</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    header: {
      paddingHorizontal: 20,
      paddingBottom: 12,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    backBtn: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },
    title: { fontSize: 18, fontWeight: "800", color: c.foreground },
    content: { paddingHorizontal: 20, gap: 10, paddingTop: 8 },

    groupLabel: {
      fontSize: 11, fontWeight: "700", color: c.mutedForeground,
      letterSpacing: 1.2, textTransform: "uppercase",
      marginTop: 18, marginBottom: 2,
    },

    settingsCard: {
      backgroundColor: c.card, borderRadius: 16,
      borderWidth: 1, borderColor: c.border + "50",
      overflow: "hidden",
      shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.03, shadowRadius: 8, elevation: 1,
    },
    settingsRow: {
      flexDirection: "row", alignItems: "center",
      gap: 14, paddingVertical: 13, paddingHorizontal: 16,
    },
    settingsIcon: {
      width: 34, height: 34, borderRadius: 9,
      alignItems: "center", justifyContent: "center",
    },
    settingsLabel: { fontSize: 14, fontWeight: "600", color: c.foreground },
    settingsSub:   { fontSize: 11, color: c.mutedForeground, marginTop: 1 },
    settingsDivider: { height: 1, marginLeft: 64 },

    tagline: {
      textAlign: "center",
      fontSize: 12, fontWeight: "700",
      color: c.mutedForeground,
      letterSpacing: 0.5,
      paddingVertical: 8,
      marginTop: 20,
    },

    modalOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" },
    modalSheet: {
      backgroundColor: c.card, borderTopLeftRadius: 28, borderTopRightRadius: 28,
      padding: 24, paddingBottom: 32, gap: 16,
    },
    modalHandle: {
      width: 40, height: 4, borderRadius: 2,
      backgroundColor: c.border + "80", alignSelf: "center", marginBottom: 8,
    },
    modalTitle: { fontSize: 20, fontWeight: "800", color: c.foreground, textAlign: "center" },
  });
