import React, { useMemo, useState } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, Modal, Alert, ActivityIndicator, Linking, Share, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useUser } from "../context/UserContext";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useTheme } from "../context/ThemeContext";
import { LEGAL_URLS } from "../constants/legal";
import {
  formatReflectionTime, reflectionTimeOrDefault, toReflectionTime,
} from "../lib/reflectionTime";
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
  const { colors, darkMode } = useTheme();
  const { user, hasRealAccount, signOutOfAccount, setReflectionTime } = useUser();
  const [pickingTime, setPickingTime] = useState(false);

  const S = useMemo(() => makeStyles(colors), [colors]);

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

  // Becoming+ has no account to delete — this erases the user's own data and
  // starts them over. The route keeps its filename so nothing that links to it
  // breaks; only what it says and does changed.
  const deleteAccountRow: SettingsRow = {
    icon: "trash-outline", color: "#EF4444",
    label: "Reset Becoming+",
    sub: "Erase your data and start over",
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

  const preferencesRows: SettingsRow[] = [
    {
      // The second half of the daily loop. Local-only, no account needed.
      icon: "moon-outline", color: colors.primary,
      label: "Daily Reflection",
      sub: `Reflection time · ${formatReflectionTime(user?.reflectionTime)}`,
      onPress: () => setPickingTime(true),
    },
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

  const reflectionPicker = pickingTime ? (
    <Modal visible transparent animationType="fade" onRequestClose={() => setPickingTime(false)}>
      <Pressable style={pickerStyles.overlay} onPress={() => setPickingTime(false)}>
        <Pressable
          style={[pickerStyles.sheet, { backgroundColor: colors.background, borderColor: colors.border }]}
          onPress={() => {}}
        >
          <Text style={[pickerStyles.title, { color: colors.foreground }]}>Reflection time</Text>
          <Text style={[pickerStyles.sub, { color: colors.mutedForeground }]}>
            We'll make your Reflection available around this time each day.
          </Text>
          <DateTimePicker
            value={(() => {
              const { hour, minute } = reflectionTimeOrDefault(user?.reflectionTime);
              const d = new Date(); d.setHours(hour, minute, 0, 0); return d;
            })()}
            mode="time"
            display={Platform.OS === "ios" ? "spinner" : "default"}
            onChange={(_e, date) => {
              if (date) setReflectionTime(toReflectionTime(date.getHours(), date.getMinutes()));
            }}
            themeVariant={darkMode ? "dark" : "light"}
            style={{ alignSelf: "stretch" }}
          />
          <Pressable
            onPress={() => setPickingTime(false)}
            style={[pickerStyles.done, { backgroundColor: colors.primary }]}
            accessibilityRole="button" accessibilityLabel="Done"
          >
            <Text style={[pickerStyles.doneText, { color: colors.onPrimary }]}>DONE</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  ) : null;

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
          {renderSection("Preferences", preferencesRows)}
          {renderSection("Support", supportRows)}
          {renderSection("Account", accountSettingsRows)}

          <Text style={S.tagline}>Become who you're becoming.</Text>
          <Text style={[S.tagline, { fontSize: 11, marginTop: 4, color: colors.mutedForeground + "AA" }]}>
            Becoming+ Beta  ·  Version 1.0
          </Text>
        </View>
      </ScrollView>

      {/* Unpair confirmation */}
      {reflectionPicker}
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

const pickerStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  sheet: {
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 22, paddingTop: 22, paddingBottom: 32,
  },
  title: { fontSize: 19, fontWeight: "800", letterSpacing: -0.4 },
  sub:   { fontSize: 14, lineHeight: 21, marginTop: 8 },
  done:  { marginTop: 14, paddingVertical: 15, borderRadius: 16, alignItems: "center" },
  doneText: { fontSize: 13, fontWeight: "800", letterSpacing: 1.1 },
});
