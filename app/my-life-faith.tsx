import React, { useState } from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { useRouter, Redirect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { haptic } from "../lib/haptics";
import { localDayIndex } from "../lib/dailyCycle";
import { myLifeEnabled } from "../constants/myLifeFlag";
import { FAITH_COPY } from "../constants/myLifeContent";
import { MyLifeScreen as Screen, Card, myLifeStyles as T } from "../components/myLife/ui";

/**
 * Faith in My Life — open doors to Scripture and prayer.
 *
 * By rule, nothing here can be checked off, counted, scored or "finished":
 * no checkbox, no progress, no history, nothing written to storage. Scripture
 * opens the existing Today's Foundation (whose own streak is unchanged), and
 * Proverbs opens today's chapter. Prayer offers one quiet prompt, if wanted.
 */
export default function MyLifeFaithScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [offset, setOffset] = useState(0);

  if (!myLifeEnabled()) return <Redirect href="/" />;

  const prompts = FAITH_COPY.prayerPrompts;
  const prompt = prompts[(localDayIndex() + offset) % prompts.length];
  const open = (path: string) => { haptic("light"); router.push(path as never); };

  return (
    <Screen title={FAITH_COPY.title}>
      <Text style={[T.body, { color: colors.mutedForeground }]}>{FAITH_COPY.intro}</Text>

      <Card onPress={() => open("/today")} label={FAITH_COPY.scriptureTitle}>
        <Door icon="book-outline" title={FAITH_COPY.scriptureTitle} body={FAITH_COPY.scriptureBody} />
      </Card>

      <Card onPress={() => open("/proverb")} label={FAITH_COPY.proverbsTitle}>
        <Door icon="library-outline" title={FAITH_COPY.proverbsTitle} body={FAITH_COPY.proverbsBody} />
      </Card>

      <Card>
        <View style={T.row}>
          <Ionicons name="leaf-outline" size={18} color={colors.primaryText} />
          <Text style={[T.title, { color: colors.foreground }]}>{FAITH_COPY.prayerTitle}</Text>
        </View>
        <Text style={[T.small, { color: colors.mutedForeground }]}>{FAITH_COPY.prayerBody}</Text>
        <Text style={[S.prompt, { color: colors.foreground }]}>{prompt}</Text>
        <Pressable onPress={() => { haptic("light"); setOffset(o => o + 1); }} hitSlop={8}
          accessibilityRole="button" accessibilityLabel={FAITH_COPY.anotherPrompt}>
          <Text style={[S.link, { color: colors.primaryText }]}>{FAITH_COPY.anotherPrompt}</Text>
        </Pressable>
      </Card>
    </Screen>
  );
}

function Door({ icon, title, body }: { icon: string; title: string; body: string }) {
  const { colors } = useTheme();
  return (
    <View style={[T.row, { justifyContent: "space-between" }]}>
      <View style={{ flex: 1, gap: 4 }}>
        <View style={T.row}>
          <Ionicons name={icon as any} size={18} color={colors.primaryText} />
          <Text style={[T.title, { color: colors.foreground }]}>{title}</Text>
        </View>
        <Text style={[T.small, { color: colors.mutedForeground }]}>{body}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
    </View>
  );
}

const S = StyleSheet.create({
  prompt: { fontSize: 18, lineHeight: 27, fontWeight: "600", letterSpacing: -0.2 },
  link: { fontSize: 14, fontWeight: "700" },
});
