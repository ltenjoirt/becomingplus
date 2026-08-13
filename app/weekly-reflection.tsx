import React from "react";
import { useRouter } from "expo-router";
import { PreparationScreen } from "../components/PreparationScreen";

// Weekly Reflection — an individual look back over the week. Replaces the Us+
// Weekly Connection, which compared two people's answers. Nothing here waits on
// anyone: it is due when the current week's reflection hasn't been done.
export default function WeeklyReflectionScreen() {
  const router = useRouter();

  return (
    <PreparationScreen
      title="Weekly Reflection"
      subtitle="Take a moment to look back and grow."
      icon="calendar-outline"
      accent="#14B8A6"
      intro={
        "A week is long enough for a pattern to show and short enough to still " +
        "remember it. This is where you notice what actually happened — not the " +
        "version you'd tell someone else."
      }
      points={[
        "What went well, and what you'd rather not repeat",
        "Where you reacted in a way you're not proud of",
        "One thing you want to carry into next week",
      ]}
      actions={[
        { label: "Write this week's reflection", primary: true, onPress: () => router.push("/reflection" as any) },
      ]}
    />
  );
}
