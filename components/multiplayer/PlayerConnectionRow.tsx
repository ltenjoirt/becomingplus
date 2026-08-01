import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import Avatar from "../Avatar";
import { useTheme } from "../../context/ThemeContext";

// ── PlayerConnectionRow (reusable multiplayer) ────────────────────────────────
// Two players with avatars, names, and a live connection dot (green = online,
// muted = connecting). A soft accent link pulses between them while both are
// connected. Reusable by any multiplayer lobby. Presentational only.
// ──────────────────────────────────────────────────────────────────────────────

export type LobbyPlayer = { name: string; photo?: string | null; online: boolean; ready?: boolean; isYou?: boolean };

export function PlayerConnectionRow({ me, partner, accent }: { me: LobbyPlayer; partner: LobbyPlayer; accent: string }) {
  const { colors } = useTheme();
  const bothOnline = me.online && partner.online;

  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!bothOnline) { pulse.stopAnimation(); pulse.setValue(0); return; }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [bothOnline, pulse]);

  const Player = ({ p }: { p: LobbyPlayer }) => (
    <View style={S.player}>
      <View style={[S.ring, { borderColor: p.online ? (p.ready ? accent : "#34C759") : colors.border + "70" }]}>
        <Avatar uri={p.photo ?? undefined} name={p.name} textSize={24} textColor="#fff" />
        <View style={[S.dot, { backgroundColor: p.online ? (p.ready ? accent : "#34C759") : colors.mutedForeground, borderColor: colors.background }]} />
      </View>
      <Text style={[S.name, { color: colors.foreground }]} numberOfLines={1}>{p.isYou ? "You" : p.name}</Text>
      <Text style={[S.status, { color: !p.online ? colors.mutedForeground : p.ready ? accent : "#34C759" }]}>
        {!p.online ? "Connecting…" : p.ready ? "Ready ✓" : "Joined"}
      </Text>
    </View>
  );

  return (
    <View style={S.row}>
      <Player p={me} />
      <View style={S.linkWrap}>
        <View style={[S.link, { backgroundColor: colors.border + "60" }]} />
        <Animated.View style={[S.linkPulse, { backgroundColor: accent, opacity: pulse, transform: [{ scaleX: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }] }]} />
      </View>
      <Player p={partner} />
    </View>
  );
}

const S = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-start", justifyContent: "center", gap: 6 },
  player: { alignItems: "center", gap: 6, width: 104 },
  ring: { width: 72, height: 72, borderRadius: 36, borderWidth: 2.5, overflow: "visible", alignItems: "center", justifyContent: "center" },
  dot: { position: "absolute", right: 2, bottom: 2, width: 16, height: 16, borderRadius: 8, borderWidth: 2.5 },
  name: { fontSize: 14.5, fontWeight: "800", marginTop: 4 },
  status: { fontSize: 12, fontWeight: "700" },
  linkWrap: { width: 56, height: 72, alignItems: "center", justifyContent: "center" },
  link: { width: 44, height: 3, borderRadius: 2 },
  linkPulse: { position: "absolute", width: 44, height: 3, borderRadius: 2 },
});

export default PlayerConnectionRow;
