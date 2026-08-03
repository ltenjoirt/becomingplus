import React, { useEffect, useState } from "react";
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../constants/Themes";
import {
  stepPlatform, healthServiceName, stepConnectLabel,
  requestStepPermission, openHealthPermissionSettings, openHealthConnectInstall,
} from "../lib/stepService";

// ── Step permission experience (Us+-styled) ───────────────────────────────────
// Shown BEFORE the system Health dialog, only when the user opens/creates/accepts
// a Step Showdown (the caller controls `visible` — never on app launch). Read-only
// framing. Never traps the user: every state has a clear way out. Light/dark aware.
//
// Props let the caller decide what happens next:
//   onConnected — permission granted (proceed with the challenge)
//   onManual    — user chose manual tracking (fallback only)
//   onDismiss   — Not Now / Cancel (do nothing)
// ──────────────────────────────────────────────────────────────────────────────

const ACCENT = "#0891B2", ACCENT2 = "#06B6D4"; // matches the Step Showdown card

type SheetState = "intro" | "requesting" | "denied";

export function StepPermissionSheet({ visible, onConnected, onManual, onDismiss }: {
  visible: boolean;
  onConnected: () => void;
  onManual: () => void;
  onDismiss: () => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const S = React.useMemo(() => makeStyles(colors), [colors]);
  const platform = stepPlatform();
  const serviceName = healthServiceName(platform);

  const [state, setState] = useState<SheetState>("intro");
  const [needsInstall, setNeedsInstall] = useState(false); // Android: Health Connect missing/needs update

  // Reset to the intro each time the sheet opens.
  useEffect(() => { if (visible) { setState("intro"); setNeedsInstall(false); } }, [visible]);

  const onConnect = async () => {
    setState("requesting");
    const status = await requestStepPermission(); // shows the system dialog (read-only)
    if (status === "granted") { onConnected(); return; }
    // Android with Health Connect not installed / update required.
    setNeedsInstall(platform === "android" && status === "unavailable");
    setState("denied");
  };

  const onFix = async () => {
    if (needsInstall) await openHealthConnectInstall();
    else await openHealthPermissionSettings();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onDismiss}>
      <Pressable style={S.backdrop} onPress={state === "requesting" ? undefined : onDismiss}>
        <Pressable style={[S.sheet, { paddingBottom: insets.bottom + 20 }]} onPress={e => e.stopPropagation()}>
          <View style={S.grabber} />

          <View style={[S.iconTile, { backgroundColor: ACCENT + "1A" }]}>
            <Ionicons name={state === "denied" ? "lock-closed-outline" : "footsteps-outline"} size={28} color={ACCENT} />
          </View>

          {state === "denied" ? (
            <>
              <Text style={S.title}>Step Access Needed</Text>
              <Text style={S.body}>
                {needsInstall
                  ? `To automatically compete in Step Showdown, set up ${serviceName} on this device.`
                  : "To automatically compete in Step Showdown, allow Us+ to read your step count."}
              </Text>

              <Pressable style={S.primaryWrap} onPress={onFix} accessibilityRole="button" accessibilityLabel={needsInstall ? `Get ${serviceName}` : "Open Settings"}>
                <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
                  <Text style={S.primaryTxt}>{needsInstall ? `Get ${serviceName}` : "Open Settings"}</Text>
                </LinearGradient>
              </Pressable>
              <Pressable style={[S.secondaryBtn, { borderColor: colors.border + "90" }]} onPress={onManual} accessibilityRole="button" accessibilityLabel="Use manual tracking">
                <Text style={[S.secondaryTxt, { color: colors.foreground }]}>Use Manual Tracking</Text>
              </Pressable>
              <Pressable style={S.ghostBtn} onPress={onDismiss} accessibilityRole="button" accessibilityLabel="Cancel">
                <Text style={[S.ghostTxt, { color: colors.mutedForeground }]}>Cancel</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={S.title}>Connect Your Steps</Text>
              <Text style={S.body}>
                Us+ uses your step count to keep Step Showdown updated automatically. We only read the step total needed for your challenge.
                Your partner will see your challenge progress, not your private Health information.
              </Text>

              <Pressable style={S.primaryWrap} onPress={onConnect} disabled={state === "requesting"} accessibilityRole="button" accessibilityLabel={stepConnectLabel(platform)}>
                <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
                  {state === "requesting"
                    ? <ActivityIndicator color="#fff" />
                    : <Text style={S.primaryTxt}>{stepConnectLabel(platform)}</Text>}
                </LinearGradient>
              </Pressable>
              <Pressable style={S.ghostBtn} onPress={onDismiss} disabled={state === "requesting"} accessibilityRole="button" accessibilityLabel="Not now">
                <Text style={[S.ghostTxt, { color: colors.mutedForeground }]}>Not Now</Text>
              </Pressable>

              <View style={S.privacyRow}>
                <Ionicons name="shield-checkmark-outline" size={14} color={colors.mutedForeground} />
                <Text style={S.privacyTxt}>Us+ will never write to or change your health information.</Text>
              </View>
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  sheet: { backgroundColor: c.background, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 24, paddingTop: 12, alignItems: "center" },
  grabber: { width: 40, height: 4, borderRadius: 2, backgroundColor: c.border, marginBottom: 18 },
  iconTile: { width: 60, height: 60, borderRadius: 20, alignItems: "center", justifyContent: "center", marginBottom: 14 },
  title: { fontSize: 22, fontWeight: "900", color: c.foreground, letterSpacing: -0.5, textAlign: "center" },
  body: { fontSize: 14.5, fontWeight: "500", color: c.mutedForeground, lineHeight: 21, textAlign: "center", marginTop: 10 },
  primaryWrap: { width: "100%", borderRadius: 16, overflow: "hidden", marginTop: 22 },
  primary: { flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: 16 },
  primaryTxt: { fontSize: 16, fontWeight: "800", color: "#fff" },
  secondaryBtn: { width: "100%", borderWidth: 1.5, borderRadius: 16, paddingVertical: 15, alignItems: "center", marginTop: 10 },
  secondaryTxt: { fontSize: 15.5, fontWeight: "800" },
  ghostBtn: { paddingVertical: 12, alignItems: "center", marginTop: 4 },
  ghostTxt: { fontSize: 14.5, fontWeight: "700" },
  privacyRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 12, paddingHorizontal: 8 },
  privacyTxt: { fontSize: 12, fontWeight: "600", color: c.mutedForeground, textAlign: "center", flexShrink: 1 },
});
