import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { FullThemeColors } from "../context/ThemeContext";
import { msUntilNextMidnight } from "../lib/dailyCycle";
import { useDevClock } from "../lib/devClock";

// Small, secondary "new content arrives every day" reminder — used only on
// the Today's Inspiration card. Live H:MM:SS countdown to the next local
// midnight, ticking every second, to create a sense of anticipation.

function formatHMS(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return `${h}:${mm}:${ss}`;
}

type Props = {
  colors: FullThemeColors;
  style?: any;
  // Lets the card override the countdown's text color for a solid, colored
  // background (e.g. a translucent light tone) instead of the theme's
  // default muted-gray, which is unreadable on a dark solid card.
  textColor?: string;
};

export function DailyRefreshCountdown({ colors, style, textColor }: Props) {
  // Subscribe to the app clock so the countdown re-baselines to the new day's
  // remaining time the instant dev time-travel changes the simulated date.
  const devOffset = useDevClock();
  const [msLeft, setMsLeft] = useState(msUntilNextMidnight());

  useEffect(() => {
    setMsLeft(msUntilNextMidnight());
    const t = setInterval(() => setMsLeft(msUntilNextMidnight()), 1000);
    return () => clearInterval(t);
  }, [devOffset]);

  return (
    <View style={style}>
      <Text style={{ fontSize: 10.5, fontWeight: "600", color: textColor ?? colors.mutedForeground + "90" }}>
        New inspiration in {formatHMS(msLeft)}
      </Text>
    </View>
  );
}
