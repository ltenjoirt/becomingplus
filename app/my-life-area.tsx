import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { useRouter, useLocalSearchParams, Redirect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { haptic } from "../lib/haptics";
import { myLifeEnabled } from "../constants/myLifeFlag";
import { MY_LIFE_COPY, ROUTINE_COPY, WATER_COPY, READING_COPY, FAITH_COPY } from "../constants/myLifeContent";
import { becomingArea, isBecomingAreaId } from "../constants/becomingAreas";
import { toolsForArea, type MyLifeTool } from "../lib/myLife/model";
import { MyLifeScreen as Screen, SectionLabel, Card, myLifeStyles as T } from "../components/myLife/ui";

const TOOL_LINK: Record<MyLifeTool, { icon: string; title: string; route: string }> = {
  routines: { icon: "sunny-outline", title: ROUTINE_COPY.title, route: "/my-life-routines" },
  water:    { icon: "water-outline", title: WATER_COPY.title, route: "/my-life-hydration" },
  reading:  { icon: "book-outline", title: READING_COPY.title, route: "/my-life-reading" },
  faith:    { icon: "leaf-outline", title: FAITH_COPY.title, route: "/my-life-faith" },
};

/**
 * One area of My Life: what it is, the question it asks (moved here from the
 * dashboard), and the tools that belong to it.
 */
export default function MyLifeAreaScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === "string" && isBecomingAreaId(params.id) ? params.id : null;
  const area = id ? becomingArea(id) : undefined;

  if (!myLifeEnabled()) return <Redirect href="/" />;
  if (!area) return <Redirect href="/my-life" />;

  const tools = toolsForArea(area.id);
  const hasOwnTools = !(tools.length === 1 && tools[0] === "routines" && area.id !== "discipline");

  return (
    <Screen title={area.title}>
      <View style={{ gap: 12 }}>
        <View style={[S.icon, { backgroundColor: area.tint + "1F" }]}>
          <Ionicons name={area.icon as any} size={22} color={area.tint} />
        </View>
        <Text style={[T.body, { color: colors.mutedForeground }]}>{area.blurb}</Text>
      </View>

      <View style={{ gap: 10 }}>
        <SectionLabel>{MY_LIFE_COPY.questionHeading}</SectionLabel>
        <Text style={[S.question, { color: colors.foreground }]}>{area.question}</Text>
        {area.id === "faith" ? (
          <Text style={[T.small, { color: colors.mutedForeground }]}>{MY_LIFE_COPY.faithNote}</Text>
        ) : null}
      </View>

      <View style={{ gap: 10 }}>
        <SectionLabel>{MY_LIFE_COPY.toolsHeading}</SectionLabel>
        {tools.map(t => (
          <Card key={t} onPress={() => { haptic("light"); router.push(TOOL_LINK[t].route as never); }} label={TOOL_LINK[t].title}>
            <View style={[T.row, { justifyContent: "space-between" }]}>
              <View style={T.row}>
                <Ionicons name={TOOL_LINK[t].icon as any} size={18} color={colors.primaryText} />
                <Text style={[T.title, { color: colors.foreground }]}>{TOOL_LINK[t].title}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
            </View>
          </Card>
        ))}
        {!hasOwnTools ? (
          <Text style={[T.small, { color: colors.mutedForeground }]}>{MY_LIFE_COPY.areaPlaceholder}</Text>
        ) : null}
      </View>
    </Screen>
  );
}

const S = StyleSheet.create({
  icon: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  question: { fontSize: 20, lineHeight: 28, fontWeight: "700", letterSpacing: -0.3 },
});
