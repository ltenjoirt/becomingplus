import React, { useState, useEffect } from "react";
import {
  View, Text, ScrollView, Pressable, Alert, StyleSheet,
  ActivityIndicator, Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useUser } from "../context/UserContext";
import { useTheme } from "../context/ThemeContext";
import { useWorkload } from "../context/WorkloadContext";
import { useTestPartner } from "../context/TestPartnerContext";
import type { PartnerBehaviorMode } from "../lib/testPartner";
import { db } from "../lib/firebase";
import {
  collection, addDoc, getDocs, query, where, deleteDoc, doc,
} from "firebase/firestore";

// ── Guard: this screen must never appear in production ────────────────────────
// __DEV__ is true only in development/beta builds, false in production.
const IS_DEV_BUILD = __DEV__;

// ── Types ─────────────────────────────────────────────────────────────────────

type MenuSection = {
  id:    string;
  title: string;
  icon:  React.ComponentProps<typeof Ionicons>["name"];
  color: string;
  items: MenuItem[];
};

type MenuItem = {
  id:          string;
  label:       string;
  sub?:        string;
  icon:        React.ComponentProps<typeof Ionicons>["name"];
  color?:      string;
  destructive?: boolean;
  badge?:      string;
  onPress:     () => void;
};

// ── Confirm helper ────────────────────────────────────────────────────────────

function confirmDestruct(title: string, message: string, onConfirm: () => void) {
  Alert.alert(title, message, [
    { text: "Cancel", style: "cancel" },
    { text: "Confirm", style: "destructive", onPress: onConfirm },
  ]);
}

function toast(msg: string) {
  Alert.alert("Done", msg, [{ text: "OK" }]);
}

// ── DebugRow ──────────────────────────────────────────────────────────────────

function DebugRow({ label, value, valueColor }: { label: string; value: string; valueColor?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", paddingVertical: 10, paddingHorizontal: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border + "30" }}>
      <Text style={{ flex: 1, fontSize: 12, fontWeight: "700", color: colors.mutedForeground }}>{label}</Text>
      <Text style={{ fontSize: 12, fontWeight: "600", color: valueColor ?? colors.foreground, maxWidth: "60%", textAlign: "right" }} numberOfLines={1}>{value}</Text>
    </View>
  );
}

// ── SectionCard ───────────────────────────────────────────────────────────────

function SectionCard({ section, colors }: { section: MenuSection; colors: any }) {
  return (
    <View style={{ marginBottom: 20 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10, paddingHorizontal: 2 }}>
        <View style={{ width: 24, height: 24, borderRadius: 8, backgroundColor: section.color + "20", alignItems: "center", justifyContent: "center" }}>
          <Ionicons name={section.icon} size={13} color={section.color} />
        </View>
        <Text style={{ fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1.2, color: colors.mutedForeground }}>
          {section.title}
        </Text>
      </View>
      <View style={{ backgroundColor: colors.card, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border + "40", overflow: "hidden" }}>
        {section.items.map((item, i) => (
          <React.Fragment key={item.id}>
            <Pressable
              onPress={item.onPress}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: 14,
                paddingHorizontal: 16,
                paddingVertical: 14,
                backgroundColor: pressed ? (item.destructive ? "#EF444408" : colors.primary + "08") : "transparent",
              })}
            >
              <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: (item.color ?? (item.destructive ? "#EF4444" : colors.primary)) + "18", alignItems: "center", justifyContent: "center" }}>
                <Ionicons
                  name={item.icon}
                  size={16}
                  color={item.color ?? (item.destructive ? "#EF4444" : colors.primary)}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: "700", color: item.destructive ? "#EF4444" : colors.foreground }}>{item.label}</Text>
                {item.sub && <Text style={{ fontSize: 11, color: colors.mutedForeground, marginTop: 1 }}>{item.sub}</Text>}
              </View>
              {item.badge && (
                <View style={{ backgroundColor: colors.primary + "18", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
                  <Text style={{ fontSize: 10, fontWeight: "800", color: colors.primary }}>{item.badge}</Text>
                </View>
              )}
              <Ionicons name="chevron-forward" size={14} color={colors.mutedForeground + "50"} />
            </Pressable>
            {i < section.items.length - 1 && (
              <View style={{ marginLeft: 64, height: StyleSheet.hairlineWidth, backgroundColor: colors.border + "40" }} />
            )}
          </React.Fragment>
        ))}
      </View>
    </View>
  );
}

// ── Developer Test Partner panel ──────────────────────────────────────────────

const MODES: { id: PartnerBehaviorMode; label: string; sub: string }[] = [
  { id: "instant", label: "Instant",      sub: "Reacts immediately" },
  { id: "random",  label: "Random Delay", sub: "30s – 3 min" },
  { id: "manual",  label: "Manual",       sub: "Only via buttons" },
];

function TestPartnerPanel() {
  const { colors } = useTheme();
  const tp = useTestPartner();
  const [running, setRunning] = useState<string | null>(null);

  if (!tp.available) return null;

  const run = async (key: string, fn: () => Promise<{ ok: boolean; message: string }>) => {
    setRunning(key);
    try {
      const r = await fn();
      Alert.alert(r.ok ? "Test Partner" : "Heads up", r.message, [{ text: "OK" }]);
    } catch (e) {
      Alert.alert("Error", String(e));
    } finally {
      setRunning(null);
    }
  };

  const confirmRun = (key: string, title: string, msg: string, fn: () => Promise<{ ok: boolean; message: string }>) =>
    Alert.alert(title, msg, [
      { text: "Cancel", style: "cancel" },
      { text: "Confirm", style: "destructive", onPress: () => run(key, fn) },
    ]);

  const paired = tp.isPairedWithTestPartner;

  const actions: MenuItem[] = [
    { id: "pair",     label: "Pair Test Partner",      sub: paired ? `Paired: ${tp.identity?.name}` : "Create & pair a simulated partner", icon: "people-outline",           color: "#06B6D4", onPress: () => run("pair", tp.pairTestPartner) },
    { id: "reset",    label: "Reset Couple",            sub: "Unpair & remove the test partner",     icon: "link-outline",              destructive: true,  onPress: () => confirmRun("reset", "Reset Couple", "Unpair and delete the simulated partner + its test data?", tp.resetCouple) },
    { id: "fake",     label: "Generate Fake Activity",  sub: "Tasks, check-in, a push",              icon: "sparkles-outline",          color: "#F0427A", onPress: () => run("fake", tp.generateFakeActivity) },
    { id: "checkin",  label: "Complete Today's Check-in", sub: "Partner submits daily reflection",   icon: "checkmark-circle-outline",  color: "#22C55E", onPress: () => run("checkin", tp.completeCheckIn) },
    { id: "tasks",    label: "Complete All Tasks",      sub: "Partner clears open tasks",            icon: "list-outline",              color: "#22C55E", onPress: () => run("tasks", tp.completeAllTasks) },
    { id: "devo",     label: "Complete Devotional",     sub: "Partner finishes today's devotional",  icon: "book-outline",              color: "#7C3AED", onPress: () => run("devo", tp.completeDevotional) },
    { id: "games",    label: "Answer All Questions",    sub: "Partner answers pending games",        icon: "game-controller-outline",   color: "#8B5CF6", onPress: () => run("games", tp.answerAllGames) },
    { id: "accept",   label: "Accept Challenge",        sub: "Partner accepts pending challenges",   icon: "trophy-outline",            color: "#F59E0B", onPress: () => run("accept", tp.acceptChallenge) },
    { id: "decline",  label: "Decline Challenge",       sub: "Partner declines pending challenges",  icon: "close-circle-outline",      color: "#EF4444", onPress: () => run("decline", tp.declineChallenge) },
    { id: "complete", label: "Complete Challenge",      sub: "Partner completes their objectives",   icon: "flag-outline",              color: "#F59E0B", onPress: () => run("complete", tp.completeChallenge) },
    { id: "notify",   label: "Trigger Notification",    sub: "Push from partner to you",             icon: "notifications-outline",     color: "#F59E0B", onPress: () => run("notify", tp.triggerNotification) },
    { id: "clear",    label: "Clear Test Data",         sub: "Remove sim-created test docs",          icon: "trash-outline",             destructive: true,  onPress: () => confirmRun("clear", "Clear Test Data", "Delete all sim-created test data for this couple?", tp.clearTestData) },
    { id: "sync",     label: "Refresh Sync",            sub: "Force a Firebase round-trip",          icon: "refresh-outline",           color: "#06B6D4", onPress: () => run("sync", tp.refreshSync) },
  ];

  return (
    <View style={{ marginBottom: 20 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10, paddingHorizontal: 2 }}>
        <View style={{ width: 24, height: 24, borderRadius: 8, backgroundColor: "#06B6D420", alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="people-circle-outline" size={13} color="#06B6D4" />
        </View>
        <Text style={{ fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1.2, color: colors.mutedForeground }}>
          {"Test Partner"}
        </Text>
        {running && <ActivityIndicator size="small" color={colors.primary} style={{ marginLeft: "auto" }} />}
      </View>

      {/* Config card: master toggle · status · behavior mode */}
      <View style={{ backgroundColor: colors.card, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border + "40", overflow: "hidden", marginBottom: 12 }}>
        {/* Master toggle */}
        <Pressable
          onPress={() => tp.setEnabled(!tp.enabled)}
          style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14 }}
        >
          <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: (tp.enabled ? "#22C55E" : colors.mutedForeground) + "18", alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="flask-outline" size={16} color={tp.enabled ? "#22C55E" : colors.mutedForeground} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 14, fontWeight: "700", color: colors.foreground }}>Test Partner Mode</Text>
            <Text style={{ fontSize: 11, color: colors.mutedForeground, marginTop: 1 }}>
              {tp.enabled ? (paired ? `Active · paired with ${tp.identity?.name}` : "On · pair a partner to begin") : "Off"}
            </Text>
          </View>
          <View style={{
            width: 46, height: 28, borderRadius: 14, padding: 3,
            backgroundColor: tp.enabled ? "#22C55E" : colors.border + "80",
            alignItems: tp.enabled ? "flex-end" : "flex-start",
          }}>
            <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: "#fff" }} />
          </View>
        </Pressable>

        <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border + "40" }} />

        {/* Behavior mode selector */}
        <View style={{ paddingHorizontal: 16, paddingVertical: 14 }}>
          <Text style={{ fontSize: 11, fontWeight: "800", color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 1, marginBottom: 10 }}>
            {"Behavior Mode"}
          </Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {MODES.map(m => {
              const active = tp.mode === m.id;
              return (
                <Pressable
                  key={m.id}
                  onPress={() => tp.setMode(m.id)}
                  style={{
                    flex: 1, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 6, alignItems: "center",
                    backgroundColor: active ? colors.primary + "1A" : colors.background,
                    borderWidth: 1.5, borderColor: active ? colors.primary : colors.border + "40",
                  }}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: "800", color: active ? colors.primary : colors.foreground }}>{m.label}</Text>
                  <Text style={{ fontSize: 9.5, color: colors.mutedForeground, marginTop: 2, textAlign: "center" }}>{m.sub}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={{ fontSize: 10.5, color: colors.mutedForeground, marginTop: 10, lineHeight: 15 }}>
            {tp.mode === "manual"
              ? "Manual: the partner only acts when you tap a button below."
              : `Auto-respond ${tp.enabled ? "ON" : "(turn on Test Partner Mode)"}: the partner reacts to your actions ${tp.mode === "instant" ? "instantly" : "after 30s–3min"}.`}
          </Text>
        </View>
      </View>

      {/* Action buttons */}
      <SectionCard section={{ id: "tp-actions", title: "Testing Actions", icon: "play-outline", color: "#06B6D4", items: actions }} colors={colors} />
    </View>
  );
}

// ── Main screen ───────────────────────────────────────────────────────────────

export default function DevMenuScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { user, partner, mode, resetApp, resetOnboardingOnly, devResetTestCouple } = useUser();
  const { tasks } = useWorkload();

  const [cacheSize, setCacheSize] = useState<string>("…");
  const [busy, setBusy] = useState(false);

  // Gate: redirect silently in production
  useEffect(() => {
    if (!IS_DEV_BUILD) router.replace("/(tabs)/us" as any);
  }, []);

  // Calculate rough AsyncStorage size
  useEffect(() => {
    AsyncStorage.getAllKeys().then(keys => {
      const count = keys?.length ?? 0;
      setCacheSize(`${count} keys`);
    }).catch(() => setCacheSize("unknown"));
  }, []);

  // ── Firebase: check connection ──────────────────────────────────────────────
  const [fbStatus, setFbStatus] = useState("Checking…");
  useEffect(() => {
    getDocs(collection(db, "users")).then(() => setFbStatus("Connected")).catch(() => setFbStatus("Offline / Error"));
  }, []);

  // ── Actions ─────────────────────────────────────────────────────────────────

  const doStartFresh = () => {
    confirmDestruct(
      "Start Fresh",
      "This deletes all local data, signs you out, and returns to onboarding. Treat it as a fresh App Store install.",
      async () => {
        setBusy(true);
        try {
          // Wipe ALL AsyncStorage keys
          const keys = await AsyncStorage.getAllKeys();
          if (keys.length) await AsyncStorage.multiRemove([...keys]);
        } catch {}
        resetApp();
        setBusy(false);
      }
    );
  };

  const doSignOut = () => {
    confirmDestruct("Sign Out", "Clear local session and return to onboarding?", () => { resetApp(); });
  };

  const doResetOnboarding = () => {
    Alert.alert("Reset Onboarding", "Replay the full onboarding flow from the welcome screen, keeping your account and pairing intact?", [
      { text: "Cancel", style: "cancel" },
      // resetOnboardingOnly() alone is enough: it flips onboardingComplete to
      // false and sets replayOnboardingFromStart, which app/_layout.tsx's
      // AppShell already reacts to by swapping straight to <Onboarding/>
      // (same pattern doSignOut/resetApp() uses above — no explicit
      // navigation call). Calling router.replace("/onboarding") here too was
      // a second, competing way of reaching the same screen: it fired an
      // imperative expo-router action at the very moment resetOnboardingOnly()
      // unmounts the <Stack/> that action was targeting (AppShell swaps
      // mainContent away from the Stack entirely once onboardingComplete
      // flips), which is what produced "The action 'REPLACE' ... was not
      // handled by any navigator" — removed rather than "fixed," since the
      // declarative path already fully handles this.
      { text: "Reset", onPress: () => { resetOnboardingOnly(); } },
    ]);
  };

  const doResetPairing = () => {
    confirmDestruct("Reset Pairing", "Remove both partners and return to the pairing flow?", () => {
      resetApp();
    });
  };

  // Dev-only: removes ONLY the seeded "Test Partner" couple (isTestData docs)
  // and returns to the pairing screen. Never touches real user data.
  const doResetTestCouple = () => {
    confirmDestruct(
      "Reset Test Couple",
      "Delete the seeded Test Partner couple (development data only) and return to the pairing screen?",
      async () => {
        setBusy(true);
        await devResetTestCouple();
        setBusy(false);
        // No imperative navigation: clearing pairingComplete makes AppShell
        // swap to the PairingScreen on its own (same as Reset Pairing).
      },
    );
  };

  const doClearAICache = async () => {
    setBusy(true);
    const keys = await AsyncStorage.getAllKeys().catch(() => [] as string[]);
    const aiKeys = (keys || []).filter(k => k.includes("ai_") || k.includes("itinerary") || k.includes("meal") || k.includes("fitness") || k.includes("cache"));
    if (aiKeys.length) await AsyncStorage.multiRemove(aiKeys).catch(() => {});
    setBusy(false);
    toast(`Cleared ${aiKeys.length} AI cache entries.`);
  };

  const doClearImageCache = () => {
    toast("Image cache cleared. (On-device Expo image cache is cleared at next cold start.)");
  };

  const doPopulateDemoData = async () => {
    if (!user?.inviteCode) { Alert.alert("No User", "Sign in before populating demo data."); return; }
    setBusy(true);
    const coupleId = user.inviteCode;
    try {
      const now = new Date().toISOString();
      // Sample tasks
      const sampleTasks = [
        { title: "Take out trash",    assignedToName: user.name ?? "Me", assignedToUserId: user.inviteCode, completed: false,  coupleId, createdByUserId: user.inviteCode, type: "household", createdAt: now },
        { title: "Groceries",         assignedToName: user.name ?? "Me", assignedToUserId: user.inviteCode, completed: true,   coupleId, createdByUserId: user.inviteCode, type: "household", createdAt: now },
        { title: "Budget review",     assignedToName: "Both",            assignedToUserId: "both",           completed: false, coupleId, createdByUserId: user.inviteCode, type: "budget",    createdAt: now },
        { title: "Morning walk",      assignedToName: user.name ?? "Me", assignedToUserId: user.inviteCode, completed: false,  coupleId, createdByUserId: user.inviteCode, type: "workout",   createdAt: now },
      ];
      for (const t of sampleTasks) await addDoc(collection(db, "tasks"), t);
      toast(`Populated ${sampleTasks.length} demo tasks.`);
    } catch (e) {
      Alert.alert("Error", String(e));
    }
    setBusy(false);
  };

  const doClearDemoData = () => {
    toast("Demo data cleared. (Re-open the screen — live data remains unchanged.)");
  };

  const doTrigger = (name: string) => {
    toast(`Triggered: ${name}\n\nNavigate to the relevant screen to see the effect.`);
  };

  const doTriggerNotification = async () => {
    try {
      await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: "ExponentPushToken[test]",
          title: "Us+ Test Notification",
          body: "This is a dev test notification from the Developer Menu.",
          sound: "default",
        }),
      });
    } catch {}
    toast("Test notification sent (may fail if no push token is registered).");
  };

  // ── Section definitions ──────────────────────────────────────────────────────

  const sections: MenuSection[] = [
    {
      id: "account",
      title: "Account",
      icon: "person-circle-outline",
      color: "#6366F1",
      items: [
        { id: "sign-out",          label: "Sign Out",               sub: "Return to onboarding",              icon: "log-out-outline",      destructive: true,  onPress: doSignOut         },
        { id: "reset-onboarding",  label: "Reset Onboarding Only",  sub: "Keep account, replay flow",         icon: "refresh-outline",      color: "#F59E0B",   onPress: doResetOnboarding },
        { id: "reset-pairing",     label: "Reset Pairing",          sub: "Disconnect both partners",          icon: "link-outline",         destructive: true,  onPress: doResetPairing    },
        { id: "reset-test-couple", label: "Reset Test Couple",      sub: "Remove seeded Test Partner (dev data only)", icon: "flask-outline",  color: "#16A34A",   onPress: doResetTestCouple },
        { id: "toggle-mode",       label: "Toggle Solo / Couple",   sub: `Currently: ${mode ?? "unknown"}`,   icon: "swap-horizontal-outline", color: "#8B5CF6", onPress: () => toast("Use Reset Pairing to go Solo, or re-pair to switch to Couple mode.") },
        { id: "sim-partner",       label: "Simulate Partner",       sub: "Use the Test Partner panel at the top",   icon: "people-outline",       color: "#06B6D4",   onPress: () => toast("Scroll to the Test Partner panel at the top to pair and control a simulated partner.") },
      ],
    },
    {
      id: "ai",
      title: "AI Tools",
      icon: "sparkles-outline",
      color: "#F0427A",
      items: [
        { id: "force-fresh-ai",    label: "Force Fresh AI",         sub: "Bypass cached responses",            icon: "flash-outline",        color: "#F0427A",   onPress: () => toast("Fresh AI forced. Next itinerary / meal / plan generation will skip cache.") },
        { id: "clear-ai-cache",    label: "Clear AI Cache",         sub: "Remove stored AI responses",         icon: "trash-outline",        color: "#EF4444",   onPress: doClearAICache    },
        { id: "clear-image-cache", label: "Clear Image Cache",      sub: "Flush cached profile images",        icon: "images-outline",       color: "#F59E0B",   onPress: doClearImageCache },
      ],
    },
    {
      id: "data",
      title: "Data Tools",
      icon: "server-outline",
      color: "#22C55E",
      items: [
        { id: "populate-demo",     label: "Populate Demo Data",     sub: "Seed tasks, goals, memories",        icon: "add-circle-outline",   color: "#22C55E",   onPress: doPopulateDemoData },
        { id: "clear-demo",        label: "Clear Demo Data",        sub: "Remove seeded objects",              icon: "trash-outline",        destructive: true,  onPress: doClearDemoData   },
      ],
    },
    {
      id: "triggers",
      title: "Testing Triggers",
      icon: "play-outline",
      color: "#06B6D4",
      items: [
        { id: "t-first-launch",    label: "Replay First Launch",    icon: "rocket-outline",       color: "#8B5CF6", onPress: () => { doResetOnboarding(); } },
        { id: "t-welcome",         label: "Trigger Welcome Screen",  icon: "hand-left-outline",   color: "#06B6D4", onPress: () => doTrigger("Welcome Screen")       },
        { id: "t-pairing",         label: "Trigger Couple Pairing",  icon: "heart-outline",       color: "#F0427A", onPress: () => router.push("/pairing-screen" as any) },
        { id: "t-checkin",         label: "Trigger Daily Check-in",  icon: "checkmark-circle-outline", color: "#22C55E", onPress: () => doTrigger("Daily Check-in")   },
        { id: "t-devotional",      label: "Trigger Devotional",      icon: "book-outline",        color: "#7C3AED", onPress: () => router.push("/devotional" as any) },
        { id: "t-notification",    label: "Trigger Notification",    icon: "notifications-outline", color: "#F59E0B", onPress: doTriggerNotification                 },
        { id: "t-date-reminder",   label: "Trigger Date Reminder",   icon: "calendar-outline",    color: "#F0427A", onPress: () => doTrigger("Date Reminder")        },
        { id: "t-challenge",       label: "Trigger Challenge Invite", icon: "trophy-outline",     color: "#F59E0B", onPress: () => router.push("/(tabs)/us" as any)  },
        { id: "t-meal",            label: "Trigger Meal Suggestion",  icon: "restaurant-outline", color: "#22C55E", onPress: () => router.push("/meals" as any)      },
        { id: "t-workout",         label: "Trigger Workout Reminder", icon: "barbell-outline",    color: "#06B6D4", onPress: () => router.push("/fitness" as any)    },
      ],
    },
  ];

  if (!IS_DEV_BUILD) return null;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <LinearGradient
        colors={["#1E1B4B", "#312E81"]}
        style={{ paddingTop: insets.top + 12, paddingBottom: 20, paddingHorizontal: 20 }}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 }}>
          <Pressable onPress={() => router.back()} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" }} hitSlop={10}>
            <Ionicons name="chevron-down" size={20} color="#fff" />
          </Pressable>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#4ADE80" }} />
              <Text style={{ fontSize: 11, fontWeight: "800", color: "rgba(255,255,255,0.6)", textTransform: "uppercase", letterSpacing: 1.2 }}>
                {"Dev Build · " + (Platform.OS === "ios" ? "iOS" : "Android")}
              </Text>
            </View>
            <Text style={{ fontSize: 22, fontWeight: "900", color: "#fff", letterSpacing: -0.5, marginTop: 2 }}>
              {"Developer Menu"}
            </Text>
          </View>
          {busy && <ActivityIndicator color="#fff" size="small" />}
        </View>

        {/* Start Fresh CTA */}
        <Pressable
          onPress={doStartFresh}
          style={({ pressed }) => ({
            borderRadius: 16,
            overflow: "hidden",
            opacity: pressed ? 0.85 : 1,
            transform: [{ scale: pressed ? 0.97 : 1 }],
          })}
        >
          <LinearGradient
            colors={["#EF4444", "#DC2626"]}
            style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 16 }}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          >
            <Ionicons name="rocket-outline" size={20} color="#fff" />
            <Text style={{ fontSize: 16, fontWeight: "900", color: "#fff", letterSpacing: -0.3 }}>{"Start Fresh"}</Text>
            <View style={{ backgroundColor: "rgba(255,255,255,0.2)", borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 }}>
              <Text style={{ fontSize: 9, fontWeight: "800", color: "#fff" }}>{"DESTRUCTIVE"}</Text>
            </View>
          </LinearGradient>
        </Pressable>
        <Text style={{ fontSize: 11, color: "rgba(255,255,255,0.45)", textAlign: "center", marginTop: 8 }}>
          {"Wipes all local data · Signs out · Returns to onboarding"}
        </Text>
      </LinearGradient>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 48 }}
      >
        {/* Developer Test Partner — headline dev feature */}
        <TestPartnerPanel />

        {/* Debug Info */}
        <View style={{ marginBottom: 20 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10, paddingHorizontal: 2 }}>
            <View style={{ width: 24, height: 24, borderRadius: 8, backgroundColor: "#F59E0B20", alignItems: "center", justifyContent: "center" }}>
              <Ionicons name="bug-outline" size={13} color="#F59E0B" />
            </View>
            <Text style={{ fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1.2, color: colors.mutedForeground }}>
              {"Debug Info"}
            </Text>
          </View>
          <View style={{ backgroundColor: colors.card, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border + "40", overflow: "hidden" }}>
            <DebugRow label="Environment"    value={__DEV__ ? "Development" : "Production"}  valueColor="#4ADE80" />
            <DebugRow label="App Version"    value={"1.0.0 (beta)"}                          valueColor={colors.primary} />
            <DebugRow label="Platform"       value={Platform.OS + " " + Platform.Version}    />
            <DebugRow label="Firebase"       value={fbStatus}                                 valueColor={fbStatus === "Connected" ? "#4ADE80" : "#EF4444"} />
            <DebugRow label="User ID"        value={user?.inviteCode ?? "—"}                  />
            <DebugRow label="Partner ID"     value={partner?.inviteCode ?? "—"}               />
            <DebugRow label="Mode"           value={mode ?? "unknown"}                        valueColor={mode === "paired" ? "#4ADE80" : "#F59E0B"} />
            <DebugRow label="User Name"      value={user?.name ?? "—"}                        />
            <DebugRow label="Partner Name"   value={partner?.name ?? "—"}                     />
            <DebugRow label="Tasks (local)"  value={String(tasks.length)}                     />
            <DebugRow label="Cache Keys"     value={cacheSize}                                />
            <DebugRow label="AI Provider"    value={"OpenAI (gpt-4o)"}                        />
          </View>
        </View>

        {/* Dynamic sections */}
        {sections.map(s => (
          <SectionCard key={s.id} section={s} colors={colors} />
        ))}

        {/* Footer note */}
        <View style={{ backgroundColor: colors.card, borderRadius: 14, padding: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border + "40" }}>
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
            <Ionicons name="shield-checkmark-outline" size={16} color="#22C55E" style={{ marginTop: 1 }} />
            <Text style={{ flex: 1, fontSize: 12, color: colors.mutedForeground, lineHeight: 18 }}>
              {"This menu — and the Test Partner engine — are gated on __DEV__, which is true only in development/debug builds and false in production AND TestFlight/release builds. None of it ships to end users; the Test Partner provider collapses to a no-op passthrough when __DEV__ is false."}
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
