// ─────────────────────────────────────────────────────────────────────────────
// REFLECT — the sixth step of the Foundation.
//
//   RECEIVE → DEVOTIONAL → SPEAK LIFE → CARRY → LIVE → REFLECT
//
// The first five are given TO the user. This one is asked OF them, which is why
// it is the only step written as a question and the only one that ends the day
// rather than starting it.
//
// ── One question, and it is about them ──────────────────────────────────────
//
// Every question here is tied to the identity the day was built on, and none of
// them restates the Scripture, the devotional, the affirmation or the carry.
// That is the whole rule: a reflection that summarises what the user already
// read is a sixth panel of content, not a question.
//
// Each one asks about the DAY that has just happened — where the word was hard,
// where it showed, what it cost — because that is what the user has that the
// app does not.
//
// ── Why this is content and not one generic prompt ──────────────────────────
//
// "Did you live the way you said you would?" is a fair question and it is the
// same question for a man becoming Patient and a woman becoming Generous. The
// answer worth writing down is more specific than that, and the identity is
// already known by the time the evening comes.
//
// The stored ANSWER id is unchanged (`didLiveIt` — see lib/todayFlow's
// DayReflection). Only the wording shown above the field varies, so every
// reflection already written stays readable under the question it answered.
// ─────────────────────────────────────────────────────────────────────────────

/** The question asked when the day has no identity, or an unknown one. */
export const DEFAULT_REFLECT_QUESTION = "Did you live the way you said you would?";

/**
 * identity → the one question asked that evening.
 *
 * Every question ends in a question mark, names or implies the identity, and
 * asks about something that happened today. A test holds all three.
 */
export const IDENTITY_REFLECTIONS: Record<string, string> = {
  "Adaptable":          "Where did today go differently from your plan, and how well did you take it?",
  "Better Brother":     "When did you last put your brother or sister ahead of yourself, and did it happen today?",
  "Better Communicator":"Which conversation today would have gone better if you had said it differently?",
  "Better Daughter":    "What did you give your parents today — attention, patience, time — and what did you withhold?",
  "Better Father":      "What did your children learn about you today from watching rather than listening?",
  "Better Friend":      "Which friend needed something from you today, and did you notice at the time?",
  "Better Husband":     "What did you spend on your wife today that cost you something?",
  "Better Listener":    "Whose words did you cut short today, and what might you have missed?",
  "Better Mother":      "Where were you patient with your children today, and where did it run out?",
  "Better Sister":      "What did you offer your brother or sister today without being asked?",
  "Better Son":         "How did you honour your parents today, in something small?",
  "Better Wife":        "What did you build today with the way you spoke to your husband?",
  "Calm":               "What got under your skin today, and how long did you let it stay there?",
  "Compassionate":      "Whose difficulty did you actually feel today rather than merely notice?",
  "Confident":          "Where did you hold back today when you had something worth saying?",
  "Content":            "What did you want today that you do not actually need?",
  "Courageous":         "What did you avoid today because it felt safer, and what did that cost?",
  "Disciplined":        "What did you do today that you did not feel like doing?",
  "Excellent":          "Which piece of today's work would you be happy to have inspected?",
  "Faithful":           "What small thing did you do properly today when nobody was checking?",
  "Focused":            "What took your attention today that did not deserve it?",
  "Generous":           "What was in your power to give today, and did you give it?",
  "Gentle":             "What did you not say today that you wanted to say?",
  "Good Steward":       "What did you spend today — money, time, attention — that you would not spend again?",
  "Grateful":           "What went unnoticed today that was worth being thankful for?",
  "Hardworking":        "Where did you give less than your best today, and why?",
  "Helpful":            "Who needed a hand today, and were you close enough to notice?",
  "Honest":             "Where did you shade the truth today, even slightly, in your own favour?",
  "Hopeful":            "What felt hopeless today, and is it actually finished?",
  "Humble":             "Where did you need to be right today more than you needed to be useful?",
  "Joyful":             "What did you carry into a room today, and how did people find it?",
  "Kind":               "Who crossed your path today that you could have treated better?",
  "More Encouraging":   "What did you notice about someone today and never tell them?",
  "More Forgiving":     "What are you still carrying tonight that you could have put down today?",
  "Obedient":           "What did you already know you should do today, and did you do it?",
  "Patient":            "Where did you run out of patience today, and what was really going on?",
  "Peaceful":           "Which conflict today did you add to, and which did you cool?",
  "Prayerful":          "What did you handle alone today that you could have prayed about first?",
  "Prepared":           "What caught you out today that you could have seen coming?",
  "Present":            "Who was in front of you today while your mind was somewhere else?",
  "Productive":         "What did you actually finish today, as opposed to think about?",
  "Purposeful":         "Did today move you toward what you said matters, or only fill the hours?",
  "Reliable":           "What did you promise today, and will you remember it tomorrow?",
  "Resilient":          "What knocked you down today, and how long did it take you to get up?",
  "Respectful":         "Who did you treat today as less important than they are?",
  "Responsible":        "What was yours to handle today, and did you handle it or leave it?",
  "Self-Aware":         "What did you tell yourself today that you are not sure was true?",
  "Self-Controlled":    "Where did the gap between feeling and reacting close too fast today?",
  "Servant Leader":     "Whose work did you make easier today, and whose did you make harder?",
  "Slow to Anger":      "What set you off today, and what did you find out afterwards?",
  "Teachable":          "What did someone tell you today that you dismissed too quickly?",
  "Trusting":           "What did you try to control today that was never yours to control?",
  "Wise":               "What decision did you make today that you would make again tomorrow?",
};

/**
 * The question for an identity — the specific one, or the general one.
 *
 * Never null: a day with no identity, or one typed by the user rather than
 * chosen from the library, still gets a real question to answer.
 */
export function reflectQuestionFor(identity?: string | null): string {
  const word = identity?.trim();
  if (!word) return DEFAULT_REFLECT_QUESTION;
  return IDENTITY_REFLECTIONS[word]
    ?? IDENTITY_REFLECTIONS[
         Object.keys(IDENTITY_REFLECTIONS).find(k => k.toLowerCase() === word.toLowerCase()) ?? ""
       ]
    ?? DEFAULT_REFLECT_QUESTION;
}
