import React, { useMemo } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { COMMUNICATION_EXERCISES } from "../lib/communicationExercisesContent";

export default function CommunicationExercisesScreen() {
  const insets  = useSafeAreaInsets();
  const router  = useRouter();
  const { colors } = useTheme();
  const S = useMemo(() => makeStyles(colors), [colors]);

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
        <View style={S.header}>
          <Pressable onPress={() => router.back()} hitSlop={16} style={S.backBtn}>
            <Ionicons name="chevron-back" size={24} color={colors.foreground} />
          </Pressable>
          <Text style={S.headerTitle}>Communication Exercises</Text>
          <View style={{ width: 40 }} />
        </View>

        <Text style={S.subtitle}>
          Short, guided exercises to build healthy communication habits — just talk, the app keeps the pace.
        </Text>

        <View style={{ paddingHorizontal: 20, gap: 12 }}>
          {COMMUNICATION_EXERCISES.map(ex => (
            <Pressable
              key={ex.id}
              onPress={() => router.push({ pathname: "/communication-exercise-session", params: { exerciseId: ex.id } } as any)}
              style={S.card}
            >
              <View style={[S.iconTile, { backgroundColor: ex.color + "18" }]}>
                <Ionicons name={ex.icon} size={22} color={ex.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={S.cardTitle}>{ex.label}</Text>
                <Text style={S.cardDesc} numberOfLines={2}>{ex.description}</Text>
                <View style={S.cardMeta}>
                  <Ionicons name="time-outline" size={12} color={colors.mutedForeground} />
                  <Text style={S.cardMetaText}>{"~"}{ex.estMinutes} min</Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12 },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 16, fontWeight: "800", color: c.foreground },
  subtitle: { fontSize: 13, color: c.mutedForeground, textAlign: "center", lineHeight: 19, paddingHorizontal: 32, marginTop: 10, marginBottom: 20 },

  card: {
    flexDirection: "row", alignItems: "center", gap: 14,
    backgroundColor: c.card, borderRadius: 18, padding: 16,
    borderWidth: 1, borderColor: c.border + "30",
  },
  iconTile: { width: 46, height: 46, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  cardTitle: { fontSize: 15, fontWeight: "800", color: c.foreground },
  cardDesc: { fontSize: 12.5, color: c.mutedForeground, lineHeight: 17, marginTop: 2 },
  cardMeta: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6 },
  cardMetaText: { fontSize: 11, fontWeight: "700", color: c.mutedForeground },
});
