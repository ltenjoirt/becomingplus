import React, { useMemo, useState } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, Modal, Alert, Linking, Platform, Switch,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useToday } from "../context/TodayContext";
import { useLocalDateKey } from "../lib/dailyCycle";
import {
  useIdentityReminderSettings, describeHours, SELECTABLE_HOURS,
} from "../lib/reminderSettings";
import Constants from "expo-constants";
import DateTimePicker from "@react-native-community/datetimepicker";

import { useUser } from "../context/UserContext";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { auth } from "../lib/firebase";
import { LEGAL_URLS } from "../constants/legal";
import {
  formatReflectionTime, reflectionTimeOrDefault, toReflectionTime,
} from "../lib/reflectionTime";

// ─────────────────────────────────────────────────────────────────────────────
// Settings.
//
// The app has no tab bar, so this is reached from one place: the gear in the
// top-right of Carry. That makes it the ONLY door to signing out and to
// deleting an account, which is why it is reachable from every state of that
// screen including the empty one.
//
// ── Four sections, in the order a person needs them ──────────────────────────
//
//   Account      who you are, and how to leave
//   Preferences  the things that change how the app behaves
//   About        the legal pages and what build this is
//   Danger zone  the one irreversible thing, on its own at the bottom
//
// ── Nothing here is decorative ───────────────────────────────────────────────
//
// Every row does something real. There is no row for a setting that is not
// wired to working behaviour: no placeholder toggles, no "coming soon", and no
// setting that silently does nothing. If a feature is not in the build, its row
// is not here either.
//
// ── Rows, not cards ──────────────────────────────────────────────────────────
//
// The previous version drew each group as a rounded card with a coloured icon
// chip per row — a second design language, and a loud one, for a screen nobody
// should spend time on. It is now the same plain surface as the rest of the
// app: a section label, hairline-separated rows, blue only where something is
// interactive enough to need pointing at.
// ─────────────────────────────────────────────────────────────────────────────

type Row = {
  label: string;
  /** The current value or a short explanation. Never invented. */
  value?: string;
  onPress: () => void;
  /** Destructive rows read in red and carry no chevron. */
  danger?: boolean;
  /** A row that opens a web page rather than a screen. */
  external?: boolean;
  /**
   * A row whose control is a switch rather than a chevron.
   *
   * Added rather than building a second row style: the identity-reminder
   * section needs a toggle, and every other part of a row — label, value,
   * divider, spacing — is identical to the ones above it.
   */
  toggle?: { value: boolean; onValueChange: (v: boolean) => void };
  /** A row that states something rather than doing something. */
  inert?: boolean;
};

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, darkMode } = useTheme();
  const { user, hasRealAccount, signOutOfAccount, setReflectionTime } = useUser();

  // Today's identity, so a settings change can reschedule the current day.
  // Absent is fine: with nothing to reschedule the preference is simply saved.
  const { today } = useToday();
  const dateKey = useLocalDateKey();
  const reminders = useIdentityReminderSettings(today?.identity, dateKey);
  const [timesOpen, setTimesOpen] = useState(false);
  const [pickingTime, setPickingTime] = useState(false);

  const S = useMemo(() => makeStyles(colors), [colors]);

  // Straight off the Firebase session, falling back to the profile — the
  // session is the truth about who is signed in.
  const email = auth.currentUser?.email ?? null;
  const name  = user?.firstName?.trim() || user?.name?.trim() || null;
  const version = Constants.expoConfig?.version ?? null;

  const go = (path: string) => () => router.push(path as never);
  const open = (url: string) => () => { Linking.openURL(url).catch(() => {}); };

  /**
   * Sign out — ends the session and keeps everything.
   *
   * The wording says so explicitly: the single most common fear at this button
   * is that it throws the data away, and it does not.
   */
  const onSignOut = () => {
    Alert.alert(
      "Sign out?",
      "You'll be signed out on this device. Your account and everything in it stays exactly as it is — you can sign back in anytime.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Sign Out", style: "destructive",
          onPress: async () => {
            const res = await signOutOfAccount();
            if (!res.ok) Alert.alert("Couldn't sign out", res.error ?? "Please try again.");
          },
        },
      ],
    );
  };

  // ── Account ───────────────────────────────────────────────────────────────
  // A real account gets its identity and a way out. An anonymous session gets
  // the two ways to become a real account instead — showing "Sign Out" to
  // someone who never signed in would be a control that means nothing.
  const accountRows: Row[] = hasRealAccount
    ? [{ label: "Sign out", value: "Keeps your account and data", onPress: onSignOut }]
    : [
        { label: "Create an account", value: "Save your progress", onPress: go("/create-account") },
        { label: "Sign in",           value: "Already have one?",  onPress: go("/sign-in") },
      ];

  const preferenceRows: Row[] = [
    {
      label: "Daily reflection",
      value: formatReflectionTime(user?.reflectionTime),
      onPress: () => setPickingTime(true),
    },
    { label: "Notifications", value: "Reminders and daily prompts", onPress: go("/notifications") },
    { label: "Appearance",    value: darkMode ? "Dark" : "Light",   onPress: go("/appearance") },
  ];

  const aboutRows: Row[] = [
    // ── The tutorial, again ─────────────────────────────────────────────────
    //
    // The SAME screen the first launch shows, pushed with ?replay=1 — not a
    // copy of it, so there is nothing here to fall out of step with the real
    // onboarding. Replay saves nothing: it does not clear onboardingCompleted,
    // does not touch today's identity, the streak or any reminder, and closes
    // back to this screen. See app/onboarding's `close`.
    { label: "Replay how Becoming+ works",
      value: "See the guided tour again",
      onPress: go("/onboarding?replay=1") },
    { label: "Privacy Policy", onPress: open(LEGAL_URLS.privacy), external: true },
    { label: "Terms of Use",   onPress: open(LEGAL_URLS.terms),   external: true },
  ];

  // ── Danger zone ───────────────────────────────────────────────────────────
  //
  // Exactly one row, and WHICH one depends on whether there is an account to
  // delete. A signed-in user gets real account deletion — Firestore data and
  // the Firebase Auth user. An anonymous session has no auth user to remove, so
  // offering "Delete Account" would be a promise the app cannot keep; it gets
  // Reset instead, which is what actually happens to their data.
  const dangerRows: Row[] = hasRealAccount
    ? [{ label: "Delete account", value: "Permanently delete your account and data",
         onPress: go("/account-delete"), danger: true }]
    : [{ label: "Reset Becoming+", value: "Erase your data and start over",
         onPress: go("/delete-account"), danger: true }];

  // ── Daily identity reminders ──────────────────────────────────────────────
  //
  // Every control reschedules through the same path, which cancels before it
  // writes — so changing frequency or times replaces today's reminders rather
  // than adding a second set.
  const reminderRows: Row[] = (() => {
    const rows: Row[] = [
      {
        label: "Daily identity reminders",
        value: reminders.settings.enabled
          ? "Small reminders through your day"
          : "Off",
        onPress: () => {},
        toggle: {
          value: reminders.settings.enabled,
          onValueChange: (v) => { void reminders.update({ enabled: v }); },
        },
      },
    ];

    if (reminders.settings.enabled) {
      rows.push({
        label: "How many a day",
        value: `${reminders.settings.frequency} per day`,
        // Cycles 1 → 2 → 3 → 1. A picker for three values would be a modal for
        // no reason, and the current value is already on the row.
        onPress: () => {
          const next = ((reminders.settings.frequency % 3) + 1) as 1 | 2 | 3;
          void reminders.update({ frequency: next });
        },
      });
      rows.push({
        label: "Preferred times",
        value: describeHours(reminders.settings.hours),
        onPress: () => setTimesOpen(true),
      });
    }

    // Permission is stated rather than assumed, because a reminder that cannot
    // be delivered is worse than one that was never promised.
    rows.push({
      label: "Notifications",
      value: reminders.permission === "granted" ? "Allowed"
           : reminders.permission === "denied"  ? "Not allowed"
           : "Not asked yet",
      onPress: () => {},
      inert: reminders.permission !== "denied",
      ...(reminders.permission === "denied"
        ? { onPress: () => { void Linking.openSettings(); }, inert: false }
        : {}),
    });

    if (reminders.permission === "denied") {
      rows.push({
        label: "Open device settings",
        value: "Turn notifications on for Becoming+",
        onPress: () => { void Linking.openSettings(); },
        external: true,
      });
    }
    return rows;
  })();

  const Section = ({ title, rows }: { title: string; rows: Row[] }) => (
    <View style={S.section}>
      <Text style={S.sectionLabel}>{title}</Text>
      {rows.map((row, i) => (
        <Pressable
          key={row.label}
          onPress={row.toggle || row.inert ? undefined : row.onPress}
          disabled={!!row.toggle || !!row.inert}
          style={({ pressed }) => [
            S.row,
            i > 0 && S.rowDivided,
            pressed && !row.toggle && !row.inert && { opacity: 0.55 },
          ]}
          accessibilityRole={row.toggle ? "switch" : row.inert ? "text" : "button"}
          accessibilityLabel={row.value ? `${row.label}. ${row.value}` : row.label}
        >
          <View style={{ flex: 1 }}>
            <Text style={[S.rowLabel, row.danger && { color: DANGER }]}>{row.label}</Text>
            {!!row.value && <Text style={S.rowValue}>{row.value}</Text>}
          </View>
          {row.toggle ? (
            <Switch
              value={row.toggle.value}
              onValueChange={row.toggle.onValueChange}
              trackColor={{ true: colors.primary, false: colors.border }}
              accessibilityLabel={row.label}
            />
          ) : row.inert ? null : !row.danger ? (
            <Ionicons
              name={row.external ? "open-outline" : "chevron-forward"}
              size={row.external ? 15 : 16}
              color={colors.mutedForeground}
            />
          ) : null}
        </Pressable>
      ))}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[S.header, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={() => router.back()} hitSlop={14} style={S.backBtn}
          accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 48 }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={S.title}>Settings</Text>

        {/* Who is signed in. Shown as text rather than a row, because neither
            value is editable from here — a chevron would promise otherwise. */}
        {(!!name || !!email) && (
          <View style={S.identity}>
            {!!name  && <Text style={S.identityName}>{name}</Text>}
            {!!email && <Text style={S.identityEmail}>{email}</Text>}
            {!hasRealAccount && (
              <Text style={S.identityNote}>
                You're using Becoming+ without an account on this device.
              </Text>
            )}
          </View>
        )}

        <Section title="ACCOUNT"     rows={accountRows} />
        <Section title="PREFERENCES" rows={preferenceRows} />
        <Section title="DAILY IDENTITY REMINDERS" rows={reminderRows} />
        <Section title="ABOUT"       rows={aboutRows} />
        <Section title="DANGER ZONE" rows={dangerRows} />

        {!!version && <Text style={S.version}>Becoming+ Beta · Version {version}</Text>}
      </ScrollView>

      {pickingTime && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setPickingTime(false)}>
          <Pressable style={S.pickerOverlay} onPress={() => setPickingTime(false)}>
            <Pressable style={S.pickerSheet} onPress={() => {}}>
              <Text style={S.pickerTitle}>Reflection time</Text>
              <Text style={S.pickerSub}>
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
              <Pressable onPress={() => setPickingTime(false)} style={S.pickerDone}
                accessibilityRole="button" accessibilityLabel="Done">
                <Text style={S.pickerDoneText}>DONE</Text>
              </Pressable>
            </Pressable>
          </Pressable>
        </Modal>
      )}

      {/* ── Preferred reminder times ────────────────────────────────────────
          Reuses the sheet the reflection-time picker already uses, so this is
          not a new visual language. Hours only: reminders are approximate by
          design, which is also why no exact-alarm permission is requested. */}
      {timesOpen && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setTimesOpen(false)}>
          <Pressable style={S.pickerOverlay} onPress={() => setTimesOpen(false)}>
            <Pressable style={S.pickerSheet} onPress={() => {}}>
              <Text style={S.pickerTitle}>Preferred times</Text>
              <Text style={S.pickerSub}>
                Choose when reminders arrive, or leave none selected and we'll
                space them through your day. Nothing is sent after 9pm.
              </Text>

              <View style={S.hourGrid}>
                {SELECTABLE_HOURS.map((h) => {
                  const on = reminders.settings.hours.includes(h);
                  const label = `${h % 12 === 0 ? 12 : h % 12}${h < 12 ? "am" : "pm"}`;
                  return (
                    <Pressable
                      key={h}
                      onPress={() => {
                        const next = on
                          ? reminders.settings.hours.filter((x) => x !== h)
                          : [...reminders.settings.hours, h];
                        void reminders.update({ hours: next });
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={`${label}${on ? ", selected" : ""}`}
                      style={[
                        S.hourChip,
                        { borderColor: on ? colors.primary : colors.border,
                          backgroundColor: on ? colors.primary : "transparent" },
                      ]}
                    >
                      <Text style={[S.hourChipText,
                        { color: on ? colors.background : colors.foreground }]}>
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Pressable onPress={() => setTimesOpen(false)} style={S.pickerDone}
                accessibilityRole="button" accessibilityLabel="Done">
                <Text style={S.pickerDoneText}>DONE</Text>
              </Pressable>
            </Pressable>
          </Pressable>
        </Modal>
      )}
    </View>
  );
}

/** The one red in the app. Kept out of the theme: nothing else uses it. */
const DANGER = "#DC2626";

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  hourGrid: {
    flexDirection: "row", flexWrap: "wrap", gap: 10,
    justifyContent: "center", marginTop: 16,
  },
  hourChip: {
    paddingVertical: 9, paddingHorizontal: 16, borderRadius: 20, borderWidth: 1,
    minWidth: 62, alignItems: "center",
  },
  hourChipText: { fontSize: 14, fontWeight: "700" },
  header:  { paddingHorizontal: 16, paddingBottom: 4, flexDirection: "row", alignItems: "center" },
  backBtn: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },

  title: {
    fontSize: 30, fontWeight: "800", color: c.foreground,
    letterSpacing: -0.7, paddingHorizontal: 24, marginTop: 8,
  },

  identity: { paddingHorizontal: 24, marginTop: 18 },
  identityName:  { fontSize: 17, fontWeight: "700", color: c.foreground },
  identityEmail: { fontSize: 14.5, color: c.mutedForeground, marginTop: 4 },
  identityNote:  { fontSize: 13.5, lineHeight: 20, color: c.mutedForeground, marginTop: 8 },

  section: { marginTop: 34, paddingHorizontal: 24 },
  sectionLabel: {
    fontSize: 10, fontWeight: "800", color: c.primaryText,
    letterSpacing: 2, marginBottom: 6,
  },

  row: {
    flexDirection: "row", alignItems: "center", gap: 14,
    paddingVertical: 15,
  },
  rowDivided: {
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border,
  },
  rowLabel: { fontSize: 16, fontWeight: "600", color: c.foreground },
  rowValue: { fontSize: 13, color: c.mutedForeground, marginTop: 3 },

  version: {
    textAlign: "center", fontSize: 11.5, color: c.mutedForeground,
    marginTop: 44,
  },

  pickerOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  pickerSheet: {
    backgroundColor: c.background,
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    borderWidth: StyleSheet.hairlineWidth, borderColor: c.border,
    paddingHorizontal: 22, paddingTop: 22, paddingBottom: 32,
  },
  pickerTitle: { fontSize: 19, fontWeight: "800", letterSpacing: -0.4, color: c.foreground },
  pickerSub:   { fontSize: 14, lineHeight: 21, marginTop: 8, color: c.mutedForeground },
  pickerDone:  {
    marginTop: 14, paddingVertical: 15, borderRadius: 16, alignItems: "center",
    backgroundColor: c.primary,
  },
  pickerDoneText: { fontSize: 13, fontWeight: "800", letterSpacing: 1.1, color: c.onPrimary },
});
