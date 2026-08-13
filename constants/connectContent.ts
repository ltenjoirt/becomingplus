// ─────────────────────────────────────────────────────────────────────────────
// Connect — the daily relationship action library.
//
// ONE action per local day. Connect is a short daily practice in showing up for
// someone, not a relationship programme and not a task list.
//
// ── Who "someone" is ─────────────────────────────────────────────────────────
//
// Deliberately unnamed. Every action works for a spouse, a child, a parent, a
// sibling, a friend, a coworker, a mentor — anyone the user cares about. No
// action assumes a partner, a family structure, or a living situation, and a
// test asserts none of them names a relationship role.
//
// ── Rules held while writing these ───────────────────────────────────────────
//
//   • FREE. Nothing here asks the user to buy, send or pay for anything.
//   • Doable in 10–30 seconds of deciding, then a few minutes of living.
//   • No forced vulnerability — "tell someone your deepest fear" is a worse
//     action than "let someone finish their whole thought", because the second
//     one will actually get done.
//   • Not romantic-only. Nothing presumes attraction or a relationship.
//   • No proof, no logging, no contact access. The app trusts the user.
//   • Plain language. No "reach out and touch someone's heart today".
//
// Ids are stable — never renumber. Adding more is safe: the daily pick is
// index-based on the day, so a longer list simply rotates further.
// ─────────────────────────────────────────────────────────────────────────────

export type ConnectAction = {
  /** Stable. Never renumber. */
  id:   string;
  text: string;
  /** True for actions that presuppose faith. Hidden when faith content is off. */
  faithBased?: boolean;
};

export const CONNECT_ACTIONS: ConnectAction[] = [
  { id: "con_01", text: "Tell someone one thing you genuinely appreciate about them." },
  { id: "con_02", text: "Ask someone how they're really doing, then listen without steering it." },
  { id: "con_03", text: "Send an encouraging message without needing anything back." },
  { id: "con_04", text: "Thank someone for something you usually overlook." },
  { id: "con_05", text: "Call someone you haven't checked on in a while." },
  { id: "con_06", text: "Ask someone close to you how you could make their day easier." },
  { id: "con_07", text: "Give someone your full attention for five uninterrupted minutes." },
  { id: "con_08", text: "Apologize for something small you've been avoiding." },
  { id: "con_09", text: "Tell someone you're proud of them." },
  { id: "con_10", text: "Pray for someone by name, about something specific.", faithBased: true },
  { id: "con_11", text: "Compliment someone's character rather than their appearance." },
  { id: "con_12", text: "Reach out to someone who might be feeling forgotten." },
  { id: "con_13", text: "Do one helpful thing for someone without being asked." },
  { id: "con_14", text: "Ask someone about their life, and keep the conversation on them." },
  { id: "con_15", text: "Tell someone why they matter to you." },
  { id: "con_16", text: "Let someone finish their whole thought before you respond." },
  { id: "con_17", text: "Check in on someone who is going through something hard." },
  { id: "con_18", text: "Say the good thing you were thinking but weren't going to say out loud." },
];

/** Copy for the Connect screen. */
export const CONNECT_COPY = {
  title:      "Connect",
  subtitle:   "Pour into someone today.",
  todayLabel: "TODAY'S ACTION",
  doIt:       "DO IT",
  another:    "Give Me Another",
  doneTitle:  "Connected.",
  doneBody:   "You showed up for someone today.",
  done:       "Done",
  alreadyToday: "You've already connected today.",
} as const;
