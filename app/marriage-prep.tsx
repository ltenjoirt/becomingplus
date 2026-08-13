import React from "react";
import { useRouter } from "expo-router";
import { PreparationScreen } from "../components/PreparationScreen";
import { MARRIAGE_TOPICS } from "../constants/marriagePrepTopics";
import { CORE_AREAS } from "../constants/coreAreas";

// Marriage Prep — where the structured Before+ lessons will live. The topic list
// is real (constants/marriagePrepTopics, preserved from the deleted couple
// journey and rewritten for one person); the lesson layer itself is a later
// phase. Listing the topics now means the Home card can already name a real
// category, and the curriculum has somewhere to attach.
export default function MarriagePrepScreen() {
  const router = useRouter();

  return (
    <PreparationScreen
      title="Marriage Prep"
      subtitle="Prepare for marriage before marriage."
      icon="school-outline"
      accent="#6366F1"
      intro={
        `Structured lessons across the ${CORE_AREAS.length} areas that decide whether a ` +
        "marriage holds — worked through one at a time, long before there's anyone " +
        "to work through them with."
      }
      points={MARRIAGE_TOPICS.slice(0, 6).map(t => `${t.label} — ${t.description}`)}
      footnote={`${MARRIAGE_TOPICS.length} topics in total. Lessons are being written now.`}
      actions={[
        { label: "Explore growth areas", primary: true, onPress: () => router.push("/(tabs)/goals" as any) },
      ]}
    />
  );
}
