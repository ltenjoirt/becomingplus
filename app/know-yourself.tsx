import React from "react";
import { useRouter } from "expo-router";
import { PreparationScreen } from "../components/PreparationScreen";
import { coreArea } from "../constants/coreAreas";

// Know Yourself — the "know_yourself" core area. Content lands in a later phase;
// this is the real destination so Home's priority card leads somewhere coherent
// from day one, and it points at the self-knowledge screens that already work.
export default function KnowYourselfScreen() {
  const router = useRouter();
  const area = coreArea("know_yourself")!;

  return (
    <PreparationScreen
      title="Know Yourself"
      subtitle={area.question}
      icon={area.icon}
      accent={area.tint}
      intro={
        "You can't build a life with someone else out of parts of yourself you've " +
        "never looked at. This is where you get honest about who you actually are — " +
        "your patterns, your reactions, what you're carrying, and what you want."
      }
      points={[
        "Naming your strengths, and the weaknesses you tend to explain away",
        "Understanding how you handle stress, disappointment, and being wrong",
        "Recognising the patterns you learned before you chose anything",
        "Getting clear on what you actually want, separate from what you're told to want",
      ]}
      footnote="Everything you record here stays private to you."
      actions={[
        { label: "Write a reflection", primary: true, onPress: () => router.push("/reflection" as any) },
      ]}
    />
  );
}
