import { feedContentFor, FEED_GROUPS, FEED_GROUP_KIND } from "./identityContent";
import type { ProverbTheme } from "./proverbs";
import type { IdentityWord } from "./todayContent";

// ─────────────────────────────────────────────────────────────────────────────
// CARRY IT WITH YOU — the day's content, anchored to the chosen identity.
//
// The user chooses who they are becoming today, receives Scripture for it in
// Today's Foundation, and then carries that ONE word through the rest of the
// day. This file is what they carry: ONE card per screen, opened in a spare
// minute at 11am or 4pm.
//
// ── It is reinforcement, not a lesson ────────────────────────────────────────
//
// Carry is NOT a second devotional, a reflection exercise, or anything with a
// structure to work through. Today's Foundation is the structure; this is the
// reminder. Open it, swipe past something meaningful in a few seconds, get on
// with the day.
//
// That is why there is no REFLECT kind and no REMEMBER kind here any more: a
// question stops the user and asks them to sit with it, which is the evening
// Reflection's job and a bad fit for a queue at 4pm. It is also why there are
// no SCRIPTURE cards — Scripture leads in Today's Foundation, and repeating it
// here made Carry read as a devotional rather than a nudge.
//
// ── Short, because of where it is read ───────────────────────────────────────
//
// A prompt gets a whole screen and about three seconds. Every piece here is a
// single sentence a person can take in at a glance and still be thinking about
// at 4pm. Anything that needs a second reading belongs somewhere else.
//
// ── It is never a general motivation feed ────────────────────────────────────
//
// Everything here is keyed by the identity or by the THEMES that identity is
// about (constants/identityScripture). Nothing is drawn from a global pool of
// nice sentences: choosing Kind and choosing Disciplined must produce different
// days, and if the feed could hand the same words to both, the choice at BECOME
// would be decoration. `lib/carryFeed` is the only thing that reads this file,
// and it cannot reach a piece that is not attached to the identity.
//
// ── The three kinds ──────────────────────────────────────────────────────────
//
//   THOUGHT     one sentence to hold. A statement, never a question.
//   TIP         something small and concrete — a way to live the word today.
//   SPEAK LIFE  a first-person line, short enough to say out loud or think.
//
// A TIP is deliberately not a task: nothing counts it, nothing checks it off,
// and nobody is behind for not doing it. "Let someone finish their sentence" is
// a way to be patient for ten seconds, not an assignment.
//
// SPEAK LIFE here is the same VOICE as the Speak Life screen — first person,
// present tense, sayable — but a different system: these are selected by the
// day's identity, and that screen's daily affirmation is its own practice.
// Neither reads from the other.
//
// ── Two tables, and why ──────────────────────────────────────────────────────
//
//   IDENTITY_CARRY  the forty words BECOME offers, hand-written one at a time.
//                   This is the exact-word layer: "Courageous" gets courage.
//   THEME_CARRY     the twenty themes. This is how a TYPED identity — "more
//                   patient with my kids" — reaches real content, and how a
//                   built-in identity gets depth and day-to-day rotation
//                   without forty entries needing twelve pieces each.
//
// Both are Becoming+'s writing, in the app's voice: ordinary, short, and
// reachable on a Tuesday. Nothing here congratulates the user or predicts how
// their day will go.
// ─────────────────────────────────────────────────────────────────────────────

export type CarryKind = "thought" | "tip" | "speak_life";

export type CarryPiece = {
  kind: CarryKind;
  text: string;
};

/**
 * What each kind is called on screen.
 *
 * The label sits UNDER the words, small, because it is the second thing to
 * read. A prompt has to land before it is filed.
 */
export const CARRY_LABELS: Record<CarryKind, string> = {
  thought:    "THOUGHT",
  tip:        "TIP",
  speak_life: "SPEAK LIFE",
};

/**
 * The section's own words.
 *
 * `lead` is the whole promise of the section in six words: this is not a
 * summary of a morning that is over, it is the rest of the day.
 */
export const CARRY_COPY = {
  heading: "CARRY IT WITH YOU",
  /** Under the entry point on Today and Home. Says when to come back. */
  lead:    "Come back when you need to recenter.",
} as const;

// `swipe: "Swipe up"` lived here. It instructed the main screen's nine-card
// pager, and it went when the pager did — one quote a day has nowhere to swipe
// to, and a permanent arrow pointing at nothing is worse than no arrow.

/**
 * The identities not yet moved to the new library.
 *
 * ── This table is being retired, one identity at a time ─────────────────────
 *
 * `constants/identityContent` is where an identity's content lives now: four
 * named groups, with Foundation Scripture separated from the feed. Identities
 * are moved across one at a time, and each one that moves is DELETED from here
 * — there is never a word of content in both places.
 *
 * Everything still here works exactly as it did. Seven per identity — three
 * thoughts, two tips, two affirmations — so the set can rotate rather than
 * reprinting the same words to anyone who chooses Courageous twice in a week.
 * A test holds the shape across BOTH tables: every identity BECOME offers must
 * be in one of them and must cover all three kinds, because an identity with no
 * content behind it is a choice the app cannot honour.
 */
export const IDENTITY_CARRY: Partial<Record<IdentityWord, readonly CarryPiece[]>> = {
  // Patient, and the whole FAITH and CHARACTER categories, are NOT here — they live in the new
  // four-group library (constants/identityContent). An identity lives in
  // exactly one of the two tables, so the two can never disagree about it.

};

/**
 * The same three kinds, by THEME.
 *
 * This is the layer a typed identity lands on: "less anxious", "a better
 * listener" and "more patient with my kids" all resolve to themes
 * (lib/identityScripture) and therefore to real content rather than to a
 * generic pool. It also gives the built-in identities depth — a feed that used
 * only the six pieces above would say the same thing every time that word came
 * round.
 *
 * Four per theme — two thoughts, a tip and an affirmation. Written to the
 * theme, not to any one identity, so they read correctly wherever the matcher
 * sends them.
 */
export const THEME_CARRY: Record<ProverbTheme, readonly CarryPiece[]> = {
  wisdom: [
    { kind: "thought",    text: "Knowing better only counts when I do better." },
    { kind: "thought",    text: "Most bad decisions get made fast, alone, and late." },
    { kind: "tip",        text: "Ask one person for advice today instead of guessing." },
    { kind: "speak_life", text: "I look further ahead than today." },
  ],
  character: [
    { kind: "thought",    text: "Who I am in private is who I actually am." },
    { kind: "thought",    text: "Character is built in the choices nobody sees." },
    { kind: "tip",        text: "Do one right thing today that nobody will ever find out about." },
    { kind: "speak_life", text: "My character is mine to build." },
  ],
  discipline: [
    { kind: "thought",    text: "I keep the promise I made to myself." },
    { kind: "thought",    text: "Motivation arrives after you start, not before." },
    { kind: "tip",        text: "Do the hard thing first today, before the easy list starts." },
    { kind: "speak_life", text: "Small and steady is still moving." },
  ],
  communication: [
    { kind: "thought",    text: "My words carry further than I think they do." },
    { kind: "thought",    text: "What you say lands somewhere, whether you meant it to or not." },
    { kind: "tip",        text: "Say one thing today in fewer, better words." },
    { kind: "speak_life", text: "I speak carefully today." },
  ],
  listening: [
    { kind: "thought",    text: "Understanding comes before answering." },
    { kind: "thought",    text: "Being heard matters more to people than being fixed." },
    { kind: "tip",        text: "Let someone finish today, then wait one second more." },
    { kind: "speak_life", text: "I listen to understand." },
  ],
  anger: [
    { kind: "thought",    text: "The pause before I react is where my character lives." },
    { kind: "thought",    text: "Nothing urgent is decided better while you're hot." },
    { kind: "tip",        text: "Name what you're feeling today before you answer it." },
    { kind: "speak_life", text: "I answer after the heat passes." },
  ],
  conflict: [
    { kind: "thought",    text: "Being right is not the same as being useful." },
    { kind: "thought",    text: "How you disagree says more than what you disagree about." },
    { kind: "tip",        text: "Go first today — the apology, the message, the repair." },
    { kind: "speak_life", text: "I can let it end here." },
  ],
  money: [
    { kind: "thought",    text: "What I do with money shows what I trust." },
    { kind: "thought",    text: "Cheap now is often expensive later." },
    { kind: "tip",        text: "Delay one purchase today by a week." },
    { kind: "speak_life", text: "I can wait for what I want." },
  ],
  work: [
    { kind: "thought",    text: "Effort beats talking about effort." },
    { kind: "thought",    text: "Diligence quietly compounds." },
    { kind: "tip",        text: "Finish one thing properly today instead of starting three." },
    { kind: "speak_life", text: "I do my work well." },
  ],
  integrity: [
    { kind: "thought",    text: "I'd rather be trusted than impressive." },
    { kind: "thought",    text: "Your word is worth what it costs you." },
    { kind: "tip",        text: "Keep one commitment today that would be easy to drop." },
    { kind: "speak_life", text: "I am worth trusting today." },
  ],
  humility: [
    { kind: "thought",    text: "I don't have to be the most impressive person here." },
    { kind: "thought",    text: "You can be wrong out loud and lose nothing that matters." },
    { kind: "tip",        text: "Ask a question today instead of making a point." },
    { kind: "speak_life", text: "I can be corrected." },
  ],
  self_control: [
    { kind: "thought",    text: "I can want it and not take it." },
    { kind: "thought",    text: "What you allow in shapes what comes out." },
    { kind: "tip",        text: "Say no to one small thing today, just to prove you can." },
    { kind: "speak_life", text: "I am in control of what I do next." },
  ],
  friendship: [
    { kind: "thought",    text: "The friend I want to have is the one I can be." },
    { kind: "thought",    text: "Friendships die of neglect far more often than of conflict." },
    { kind: "tip",        text: "Reach out first today, with no reason attached." },
    { kind: "speak_life", text: "I am the friend I hope for." },
  ],
  relationships: [
    { kind: "thought",    text: "The person in front of me is the point." },
    { kind: "thought",    text: "How you treat them today is what they'll remember." },
    { kind: "tip",        text: "Give one person your full attention for ten minutes today." },
    { kind: "speak_life", text: "I give people my full attention." },
  ],
  decisions: [
    { kind: "thought",    text: "I can choose the harder right." },
    { kind: "thought",    text: "Not deciding is still deciding, and usually worse." },
    { kind: "tip",        text: "Make one decision today that you've been leaving open." },
    { kind: "speak_life", text: "I decide, and I own the decision." },
  ],
  patience: [
    { kind: "thought",    text: "Slow is a speed, not a failure." },
    { kind: "thought",    text: "Rushing it rarely improves it." },
    { kind: "tip",        text: "Let one thing take the time it needs today." },
    { kind: "speak_life", text: "I can wait without forcing it." },
  ],
  generosity: [
    { kind: "thought",    text: "What I give freely is never lost." },
    { kind: "thought",    text: "You have more to give than you usually admit." },
    { kind: "tip",        text: "Give something away today without mentioning it to anyone." },
    { kind: "speak_life", text: "I give freely." },
  ],
  responsibility: [
    { kind: "thought",    text: "What's mine to carry, I'll carry." },
    { kind: "thought",    text: "Excuses are cheaper than repair, and cost more." },
    { kind: "tip",        text: "Own one thing today without adding \"but\" to the end of it." },
    { kind: "speak_life", text: "No excuse comes after it." },
  ],
  influences: [
    { kind: "thought",    text: "I become like what I keep close." },
    { kind: "thought",    text: "What you take in becomes what you put out." },
    { kind: "tip",        text: "Cut one input today that's been making you worse." },
    { kind: "speak_life", text: "I choose what I let in." },
  ],
  faith: [
    { kind: "thought",    text: "I'm not carrying today on my own strength." },
    { kind: "thought",    text: "Today is enough to carry. Tomorrow gets its own grace." },
    { kind: "tip",        text: "Hand over the thing you're anxious about before you start today." },
    { kind: "speak_life", text: "I am not carrying today alone." },
  ],
};

/**
 * Where the feed goes when an identity means nothing the matcher recognises.
 *
 * A typed identity like "asdf" resolves to no themes at all. Rather than an
 * empty screen, the feed speaks from the three themes the whole app is most
 * generally about. This is the LAST resort — every recognised identity, typed
 * or tapped, reaches its own content long before this.
 */
export const CARRY_FALLBACK_THEMES: ProverbTheme[] = ["character", "decisions", "relationships"];

// ─────────────────────────────────────────────────────────────────────────────
// One question, two tables
// ─────────────────────────────────────────────────────────────────────────────

/**
 * An identity's own pieces, from whichever table holds it.
 *
 * The NEW library wins: an identity that has been written into
 * `constants/identityContent` is read from there, and the legacy table is only
 * consulted for identities not yet moved. Callers ask this and never either
 * table directly, so the migration is invisible to them — and finishing it will
 * mean deleting a table, not rewriting the app.
 *
 * The four-group model is flattened to pieces HERE, and only the three FEED
 * groups exist to flatten: `feedContentFor` does not return Foundation
 * Scripture, so no path through this function can reach a verse.
 */
export function identityPiecesFor(identity?: string | null): readonly CarryPiece[] {
  const content = feedContentFor(identity);
  if (content) {
    return FEED_GROUPS.flatMap(group =>
      content[group].map(text => ({ kind: FEED_GROUP_KIND[group], text })));
  }
  const word = (identity ?? "").trim().toLowerCase();
  const key = (Object.keys(IDENTITY_CARRY) as IdentityWord[])
    .find(w => w.toLowerCase() === word);
  return key ? IDENTITY_CARRY[key] ?? [] : [];
}
