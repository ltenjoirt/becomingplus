import React from "react";
import { ViewStyle } from "react-native";
import type { ArtworkKind } from "../constants/inspirationCategories";
import { UsIllustration, UsIllustrationName, US_ACCENT } from "./illustrations/UsIllustrations";

// ─────────────────────────────────────────────────────────────────────────────
// Today's Inspiration — category background artwork.
//
// A thin adapter over the shared Us+ Illustration System (components/
// illustrations/UsIllustrations). Each inspiration category maps to one motif +
// Us+ accent from the single app-wide kit, so the card's artwork is the same
// visual family used everywhere else. The caller sets the overall (5–10%)
// opacity. Purely decorative — no behavior.
// ─────────────────────────────────────────────────────────────────────────────

const MAP: Record<ArtworkKind, { name: UsIllustrationName; accent: string }> = {
  faith:         { name: "sunrise",     accent: US_ACCENT.gold },
  hearts:        { name: "heart",       accent: US_ACCENT.pink },
  quote:         { name: "quote_lines", accent: US_ACCENT.sand },
  humor:         { name: "doodles",     accent: US_ACCENT.coral },
  psychology:    { name: "orbit",       accent: US_ACCENT.indigo },
  growth:        { name: "lighthouse",  accent: US_ACCENT.green },
  prayer:        { name: "prayer",      accent: US_ACCENT.violet },
  communication: { name: "moon_water",  accent: US_ACCENT.teal },
  celebration:   { name: "wildflowers", accent: US_ACCENT.sun },
  date_night:    { name: "coffee",      accent: US_ACCENT.amber },
};

export default function InspirationArtwork({ kind, style }: { kind: ArtworkKind; style?: ViewStyle }) {
  const m = MAP[kind] ?? MAP.quote;
  return <UsIllustration name={m.name} accent={m.accent} style={style} />;
}
