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
  /**
   * The one instruction the experience needs.
   *
   * Shown on the first prompt and replaced by the position after that — a
   * permanent arrow is a permanent unfinished instruction.
   */
  swipe:   "Swipe up",
} as const;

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
  Present: [
    { kind: "thought",    text: "Being half-here is the same as being somewhere else." },
    { kind: "thought",    text: "Half-here is a decision, even when it doesn't feel like one." },
    { kind: "thought",    text: "People can feel the difference between being heard and being waited out." },
    { kind: "tip",        text: "Put your phone face down for one entire conversation today." },
    { kind: "tip",        text: "Before your next meeting or meal, take one breath and arrive." },
    { kind: "speak_life", text: "I am here, and here is enough." },
    { kind: "speak_life", text: "I can give this moment my whole attention." },
  ],
  Steady: [
    { kind: "thought",    text: "I control my response, even when I can't control the day." },
    { kind: "thought",    text: "Steady is a speed I choose, not a mood I wait for." },
    { kind: "thought",    text: "The people around you borrow your steadiness. They can tell when it's gone." },
    { kind: "tip",        text: "When something goes sideways today, name it and breathe once before acting." },
    { kind: "tip",        text: "Keep one normal routine even if the rest of the day falls apart." },
    { kind: "speak_life", text: "I stay level when the day does not." },
    { kind: "speak_life", text: "I choose my response." },
  ],
  Attentive: [
    { kind: "thought",    text: "Attention is the kindest thing I have to give." },
    { kind: "thought",    text: "People tell you who they are if you stop filling the gaps." },
    { kind: "thought",    text: "Most people aren't asking to be fixed. They're asking to be noticed." },
    { kind: "tip",        text: "Ask one person a second question today instead of moving on." },
    { kind: "tip",        text: "Notice one thing someone needs and handle it without being asked." },
    { kind: "speak_life", text: "I notice what people need." },
    { kind: "speak_life", text: "I am paying attention today." },
  ],

  Compassionate: [
    { kind: "thought",    text: "Compassion is what love does when something is wrong." },
    { kind: "thought",    text: "Most people don't need advice. They need company." },
    { kind: "thought",    text: "Showing up late is still showing up. Go anyway." },
    { kind: "tip",        text: "Reach out to someone having a hard week — no advice, just presence." },
    { kind: "tip",        text: "Do one practical thing for someone who is struggling." },
    { kind: "speak_life", text: "I move toward people who are hurting." },
    { kind: "speak_life", text: "I have compassion to give today." },
  ],
  Selfless: [
    { kind: "thought",    text: "Someone else's good is not a threat to mine." },
    { kind: "thought",    text: "I can go last and lose nothing." },
    { kind: "thought",    text: "Selfless doesn't mean neglected. Serve from full, not from empty." },
    { kind: "tip",        text: "Let someone else have the win today — the credit, the seat, the last word." },
    { kind: "tip",        text: "Do something useful that nobody will trace back to you." },
    { kind: "speak_life", text: "I can go last." },
    { kind: "speak_life", text: "Someone else's good is my good too." },
  ],
  Calm: [
    { kind: "thought",    text: "The pause is mine. Nobody can take it." },
    { kind: "thought",    text: "I can feel it without acting on it." },
    { kind: "thought",    text: "Calm is contagious. So is the other thing." },
    { kind: "tip",        text: "When it heats up today, slow your voice instead of raising it." },
    { kind: "tip",        text: "Take two minutes outside before you answer the hard message." },
    { kind: "speak_life", text: "I lower the temperature." },
    { kind: "speak_life", text: "The pause is mine." },
  ],
  Respectful: [
    { kind: "thought",    text: "How I treat people who can do nothing for me is who I am." },
    { kind: "thought",    text: "Respect isn't something people earn by rank." },
    { kind: "thought",    text: "Being busy is not a reason to be curt." },
    { kind: "tip",        text: "Give your full attention to someone easy to overlook today." },
    { kind: "tip",        text: "Use someone's name, and thank them properly." },
    { kind: "speak_life", text: "I treat everyone as someone." },
    { kind: "speak_life", text: "Every person I meet today matters." },
  ],
  Responsible: [
    { kind: "thought",    text: "I own my part without an excuse attached." },
    { kind: "thought",    text: "Blame changes nothing. Ownership changes everything." },
    { kind: "thought",    text: "Owning it early costs the least it will ever cost." },
    { kind: "tip",        text: "Say \"that was me\" about one thing today, with nothing after it." },
    { kind: "tip",        text: "Fix one thing you have been hoping someone else would handle." },
    { kind: "speak_life", text: "I own my part." },
    { kind: "speak_life", text: "It is mine, so I will carry it." },
  ],
  Consistent: [
    { kind: "thought",    text: "Small and consistent beats big and rare." },
    { kind: "thought",    text: "What I repeatedly do is what I become." },
    { kind: "thought",    text: "Consistency survives bad days by getting smaller, not by stopping." },
    { kind: "tip",        text: "Do the thing you did yesterday, again, even at half the size." },
    { kind: "tip",        text: "Don't miss twice — restart whatever you dropped this week." },
    { kind: "speak_life", text: "I do it again today." },
    { kind: "speak_life", text: "I show up whether or not I feel like it." },
  ],
  Intentional: [
    { kind: "thought",    text: "Not deciding is still deciding." },
    { kind: "thought",    text: "A day without a decision in it gets decided for me." },
    { kind: "thought",    text: "Drifting always feels like resting until you look back on it." },
    { kind: "tip",        text: "Choose the one thing today is actually for, and protect it." },
    { kind: "tip",        text: "Open your phone with a purpose once today, then put it down." },
    { kind: "speak_life", text: "I decide instead of drifting." },
    { kind: "speak_life", text: "I choose how today goes." },
  ],
  Dependable: [
    { kind: "thought",    text: "My word should cost me something." },
    { kind: "thought",    text: "Reliable is a rarer gift than impressive." },
    { kind: "thought",    text: "If you can't keep it, say so now. Late honesty costs double." },
    { kind: "tip",        text: "Keep the small promise you would be forgiven for breaking." },
    { kind: "tip",        text: "Confirm the thing you said you'd do — then do it early." },
    { kind: "speak_life", text: "I am where I said I would be." },
    { kind: "speak_life", text: "My word means something." },
  ],
  Thoughtful: [
    { kind: "thought",    text: "Thoughtfulness is paying attention, and then acting on it." },
    { kind: "thought",    text: "The small thing remembered outweighs the big thing announced." },
    { kind: "thought",    text: "Timing matters as much as the gesture. Sooner reads as truer." },
    { kind: "tip",        text: "Do one small thing for someone based on something they told you before." },
    { kind: "tip",        text: "Send a message that starts with their day, not yours." },
    { kind: "speak_life", text: "I think of them before myself." },
    { kind: "speak_life", text: "I notice, and I act on it." },
  ],
  Supportive: [
    { kind: "thought",    text: "Showing up beats meaning to." },
    { kind: "thought",    text: "Being there is most of what support actually is." },
    { kind: "thought",    text: "\"I'll be there\" means more once it's on the calendar." },
    { kind: "tip",        text: "Go to, watch, or ask about someone else's thing today." },
    { kind: "tip",        text: "Offer specific help instead of \"let me know if you need anything.\"" },
    { kind: "speak_life", text: "I show up for people." },
    { kind: "speak_life", text: "I am someone others can lean on." },
  ],
  Confident: [
    { kind: "thought",    text: "I can say it plainly without apologising for saying it." },
    { kind: "thought",    text: "Confidence is quiet. It doesn't need the room to agree." },
    { kind: "thought",    text: "Confidence is not certainty. It's willingness to be seen deciding." },
    { kind: "tip",        text: "Say your idea today without softening it into a question." },
    { kind: "tip",        text: "Ask for the thing you have already decided you want." },
    { kind: "speak_life", text: "I can say it without shrinking." },
    { kind: "speak_life", text: "I belong in this room." },
  ],
  Diligent: [
    { kind: "thought",    text: "Do it properly, or don't call it done." },
    { kind: "thought",    text: "Nobody is watching, and it still matters." },
    { kind: "thought",    text: "The unglamorous part is the actual job." },
    { kind: "tip",        text: "Go back and finish the last ten percent of something." },
    { kind: "tip",        text: "Do one task today with no shortcuts in it at all." },
    { kind: "speak_life", text: "I finish what I start." },
    { kind: "speak_life", text: "I do it properly." },
  ],
  Teachable: [
    { kind: "thought",    text: "I'd rather be corrected today than wrong for a year." },
    { kind: "thought",    text: "Defending myself is how I stay exactly the same." },
    { kind: "thought",    text: "The first reaction is defensive. The second one can be teachable." },
    { kind: "tip",        text: "Ask someone for one thing you could do better, then just say thank you." },
    { kind: "tip",        text: "Take today's correction without adding context to it." },
    { kind: "speak_life", text: "I can take correction." },
    { kind: "speak_life", text: "I would rather learn than be right." },
  ],
  Graceful: [
    { kind: "thought",    text: "I can give people the room I keep asking for." },
    { kind: "thought",    text: "Most people are doing worse than they look." },
    { kind: "thought",    text: "Grace is not lowering the standard. It's carrying someone toward it." },
    { kind: "tip",        text: "Give someone room today when they get it wrong." },
    { kind: "tip",        text: "Assume the best about one person you'd normally read badly." },
    { kind: "speak_life", text: "I am generous with people today." },
    { kind: "speak_life", text: "I extend the grace I need." },
  ],
  Empathetic: [
    { kind: "thought",    text: "It makes sense from where they are standing." },
    { kind: "thought",    text: "Understanding first costs me nothing." },
    { kind: "thought",    text: "You don't have to agree with someone to understand them." },
    { kind: "tip",        text: "Before you respond today, say back what you heard." },
    { kind: "tip",        text: "Ask how something felt, not just what happened." },
    { kind: "speak_life", text: "I feel it from their side." },
    { kind: "speak_life", text: "I can understand without agreeing." },
  ],
  Focused: [
    { kind: "thought",    text: "One thing at a time is all it ever is." },
    { kind: "thought",    text: "Attention is the thing I am actually spending." },
    { kind: "thought",    text: "Every switch costs more than it looks like it costs." },
    { kind: "tip",        text: "Do one task today with everything else closed." },
    { kind: "tip",        text: "Leave your phone in another room for an hour." },
    { kind: "speak_life", text: "I am not divided today." },
    { kind: "speak_life", text: "I give this my whole attention." },
  ],
  Bold: [
    { kind: "thought",    text: "The worst answer is usually just no." },
    { kind: "thought",    text: "Asking is cheaper than wondering." },
    { kind: "thought",    text: "Bold is not loud. It's willing to go first." },
    { kind: "tip",        text: "Ask for the thing you have only been hinting at." },
    { kind: "tip",        text: "Start it today at its smallest possible size." },
    { kind: "speak_life", text: "I go first." },
    { kind: "speak_life", text: "I ask for what I want." },
  ],
  Helpful: [
    { kind: "thought",    text: "The unasked thing is the one people remember." },
    { kind: "thought",    text: "I can be useful before I'm asked to be." },
    { kind: "thought",    text: "Helpful means their load is lighter, not that you looked busy." },
    { kind: "tip",        text: "Do one thing today that nobody asked you to do." },
    { kind: "tip",        text: "Take a task off someone's plate without announcing it." },
    { kind: "speak_life", text: "I do the unasked thing." },
    { kind: "speak_life", text: "I make someone's load lighter." },
  ],
  "Slow to Anger": [
    { kind: "thought",    text: "The second reaction is the one I get to choose." },
    { kind: "thought",    text: "Anger is information, not a plan." },
    { kind: "thought",    text: "Slow to anger isn't never angry. It's never first-angry." },
    { kind: "tip",        text: "When something lands badly today, wait ten seconds before you answer." },
    { kind: "tip",        text: "Decide nothing important while you're still hot." },
    { kind: "speak_life", text: "I let the first reaction pass." },
    { kind: "speak_life", text: "I stay slow when it would be easy to be fast." },
  ],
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
