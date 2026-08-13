import * as Haptics from "expo-haptics";

export function haptic(type: "light" | "medium" | "success" | "warning") {
  try {
    // "warning" precedes a destructive confirm — it should feel different from
    // the taps that confirm something good happened.
    if (type === "warning") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    else if (type === "success") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else if (type === "medium") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {}
}
