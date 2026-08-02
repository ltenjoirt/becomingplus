// Finish the Sentence reveal reactions — shared by the live reveal and the
// round-history screen so both render the identical set (icon + label). Stored
// on each round as reactions[reactorCode] = id.
export const FTS_REACTIONS: { id: string; label: string; icon: string }[] = [
  { id: "smile", label: "Made me smile", icon: "happy-outline" },
  { id: "love",  label: "I love this",   icon: "heart-outline" },
  { id: "talk",  label: "Let's talk",    icon: "chatbubble-outline" },
];

export const ftsReactionLabel = (id?: string) => FTS_REACTIONS.find(r => r.id === id)?.label;
export const ftsReactionIcon  = (id?: string) => FTS_REACTIONS.find(r => r.id === id)?.icon;
