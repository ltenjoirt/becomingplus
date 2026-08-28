import React, { useRef, useState } from "react";
import { View, Text, Pressable, ActivityIndicator, Linking, StyleSheet } from "react-native";
import { useTheme, type FullThemeColors } from "../context/ThemeContext";

/**
 * The last step of Today's Foundation, inline.
 *
 * Not a modal, not a separate screen, and deliberately not styled as a
 * promotion — it reads as the final section of the page the user is already on,
 * in the same type and spacing as the sections above it.
 *
 * ── Why it owns its own busy state ──────────────────────────────────────────
 *
 * Pressing "Remind me today" can involve a permission prompt and a schedule
 * write, and the screen must not leave until one of those has resolved. The
 * button disables itself for the whole round trip, which is what stops a second
 * press producing a second set of reminders.
 */
export type CarryChoice = "reminded" | "declined";

export type CarryItWithYouProps = {
  identity: string;
  /** Resolves with what happened, so the parent can navigate exactly once. */
  onRemind: () => Promise<"scheduled" | "denied" | "too-late" | "failed">;
  onDecline: () => void;
  /** Called once, after the confirmation has been on screen long enough to read. */
  onScheduled: () => void;
  /** Opens the OS notification settings when permission was already refused. */
  onOpenSettings?: () => void;
};

export function CarryItWithYou({ identity, onRemind, onDecline, onScheduled, onOpenSettings }: CarryItWithYouProps) {
  const { colors } = useTheme();
  const S = makeStyles(colors);
  const [busy, setBusy] = useState(false);
  // A ref, not the state above: two taps in the same frame both read `busy` as
  // false, because the re-render has not happened yet. The ref flips
  // synchronously, which is what actually closes the double-press window.
  const inFlight = useRef(false);
  const [result, setResult] = useState<null | "scheduled" | "denied" | "too-late" | "failed">(null);

  const press = async () => {
    if (inFlight.current || result === "scheduled") return;   // one press, one schedule
    inFlight.current = true;
    setBusy(true);
    try {
      setResult(await onRemind());
    } finally {
      setBusy(false);
      inFlight.current = false;
    }
  };

  // Confirmed. The exit is deferred just long enough for the sentence to be
  // read, then handed back to the parent — which owns navigation, and whose
  // guard makes a second call a no-op.
  React.useEffect(() => {
    if (result !== "scheduled") return;
    const t = setTimeout(onScheduled, 1400);
    return () => clearTimeout(t);
  }, [result, onScheduled]);

  if (result === "scheduled") {
    return (
      <View style={S.wrap}>
        <Text style={[S.confirm, { color: colors.foreground }]}>
          We'll remind you to keep becoming {identity}.
        </Text>
      </View>
    );
  }

  return (
    <View style={S.wrap}>
      <Text style={[S.title, { color: colors.foreground }]}>Carry it with you</Text>
      <Text style={[S.body, { color: colors.mutedForeground }]}>
        Receive small reminders throughout your day to help you live out today's identity.
      </Text>

      {result === "denied" ? (
        <>
          {/* Calm rather than corrective: the permission is theirs to give, and
              re-prompting would do nothing once the system prompt is answered. */}
          <Text style={[S.body, { color: colors.mutedForeground }]}>
            Notifications are turned off for Becoming+. You can turn them on in
            your device settings whenever you would like these reminders.
          </Text>
          <Pressable
            onPress={() => (onOpenSettings ? onOpenSettings() : Linking.openSettings())}
            accessibilityRole="button"
            accessibilityLabel="Open notification settings"
            style={[S.primary, { backgroundColor: colors.primary }]}
          >
            <Text style={[S.primaryText, { color: colors.background }]}>Open settings</Text>
          </Pressable>
          <Pressable onPress={onDecline} accessibilityRole="button" accessibilityLabel="Continue">
            <Text style={[S.secondary, { color: colors.mutedForeground }]}>Continue</Text>
          </Pressable>
        </>
      ) : result === "too-late" ? (
        <>
          <Text style={[S.body, { color: colors.mutedForeground }]}>
            It's late in the day, so there's no time left for a reminder. We'll
            offer this again tomorrow.
          </Text>
          <Pressable onPress={onDecline} accessibilityRole="button" accessibilityLabel="Continue">
            <Text style={[S.secondary, { color: colors.mutedForeground }]}>Continue</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Pressable
            onPress={press}
            disabled={busy}
            accessibilityRole="button"
            accessibilityState={{ disabled: busy }}
            accessibilityLabel="Remind me today"
            style={[S.primary, { backgroundColor: colors.primary, opacity: busy ? 0.6 : 1 }]}
          >
            {busy
              ? <ActivityIndicator color={colors.background} />
              : <Text style={[S.primaryText, { color: colors.background }]}>Remind me today</Text>}
          </Pressable>

          <Pressable
            onPress={onDecline}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Not today"
          >
            <Text style={[S.secondary, { color: colors.mutedForeground }]}>Not today</Text>
          </Pressable>

          {result === "failed" && (
            <Text style={[S.body, { color: colors.mutedForeground }]}>
              Something went wrong setting those up. You can try again tomorrow.
            </Text>
          )}
        </>
      )}
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  wrap:  { marginTop: 34, gap: 12, alignItems: "center" },
  title: { fontSize: 19, fontWeight: "800", letterSpacing: -0.3, textAlign: "center" },
  body:  { fontSize: 14, lineHeight: 21, textAlign: "center", paddingHorizontal: 6 },
  confirm: { fontSize: 16, lineHeight: 24, fontWeight: "600", textAlign: "center", paddingHorizontal: 6 },
  primary: {
    marginTop: 6, paddingVertical: 14, paddingHorizontal: 30, borderRadius: 14,
    minWidth: 220, alignItems: "center", justifyContent: "center",
  },
  primaryText: { fontSize: 15, fontWeight: "800" },
  secondary:   { fontSize: 14, fontWeight: "600", paddingVertical: 10 },
});

export default CarryItWithYou;
