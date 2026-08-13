import React from "react";
import { useRouter } from "expo-router";
import { PreparationScreen } from "../components/PreparationScreen";

// Monthly Growth Check — the individual successor to the Us+ monthly check-in.
// Personal growth only: no relationship review, no second set of answers.
export default function MonthlyGrowthCheckScreen() {
  const router = useRouter();

  return (
    <PreparationScreen
      title="Monthly Growth Check"
      subtitle="Look at how you've grown this month."
      icon="trending-up-outline"
      accent="#F5B942"
      intro={
        "Growth is hard to see day to day and obvious across a month. This is the " +
        "wider view: what's genuinely changed in how you think, react, and follow " +
        "through — and what hasn't moved at all."
      }
      points={[
        "Which areas you actually spent time on this month",
        "What's different about how you handle things now",
        "What you keep intending to change and haven't",
        "Where you want next month's attention to go",
      ]}
      footnote="This is your own read on your growth, not a score."
      actions={[
        { label: "Write this month's reflection", primary: true, onPress: () => router.push("/reflection" as any) },
      ]}
    />
  );
}
