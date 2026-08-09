// ─────────────────────────────────────────────────────────────────────────────
// Marriage-preparation topics — pure content, no mechanics.
//
// Extracted in Phase 2 from lib/marriageJourneyService.ts, which was deleted:
// that module drove a COUPLE journey whose lessons only advanced once BOTH
// partners finished the current one. The topic list itself is exactly the
// subject matter Before+ exists to cover, so the data was kept and the
// two-person machinery around it was dropped.
//
// Each label/description is written to the individual preparing themselves,
// not to a couple maintaining an existing marriage. Phase 3 rebuilds the
// lesson layer on top of this as a solo course.
// ─────────────────────────────────────────────────────────────────────────────

import type { CoreAreaId } from "./coreAreas";

export type MarriageTopic =
  | "communication" | "trust" | "conflict_resolution" | "forgiveness"
  | "intimacy" | "parenting" | "finances" | "expectations" | "serving";

export type MarriagePrepTopic = {
  id:          MarriageTopic;
  label:       string;
  icon:        string;
  description: string;
  /** Which Before+ core area this topic belongs to. */
  area:        CoreAreaId;
};

export const MARRIAGE_TOPICS: MarriagePrepTopic[] = [
  { id: "communication",       label: "Communication",       icon: "chatbubbles-outline",      area: "communication",
    description: "Learn to speak and listen with intention — before it's someone else's turn to be heard." },
  { id: "trust",               label: "Trust",               icon: "shield-checkmark-outline", area: "know_yourself",
    description: "Understand what makes you trustworthy, and what you need to trust someone else." },
  { id: "conflict_resolution", label: "Conflict",            icon: "git-compare-outline",      area: "conflict",
    description: "Learn your conflict style now, so you don't discover it mid-argument later." },
  { id: "forgiveness",         label: "Forgiveness",         icon: "heart-half-outline",       area: "conflict",
    description: "Practice releasing resentment — including what you're still carrying." },
  { id: "intimacy",            label: "Intimacy",            icon: "heart-circle-outline",     area: "love_intimacy",
    description: "Form a healthy view of emotional and physical intimacy before you're in it." },
  { id: "parenting",           label: "Parenting",           icon: "people-outline",           area: "future",
    description: "Think through what you believe about raising children, long before you do." },
  { id: "finances",            label: "Money",               icon: "wallet-outline",           area: "money",
    description: "Get your own habits, debt, and expectations in order first." },
  { id: "expectations",        label: "Expectations",        icon: "telescope-outline",        area: "future",
    description: "Name what you actually expect from marriage — and where that came from." },
  { id: "serving",             label: "Serving Others",      icon: "gift-outline",             area: "becoming",
    description: "Build the habit of selflessness while it costs you something." },
];

export const MARRIAGE_JOURNEY_TOTAL_DAYS = 7;

export function marriageTopic(id: MarriageTopic): MarriagePrepTopic | undefined {
  return MARRIAGE_TOPICS.find(t => t.id === id);
}
