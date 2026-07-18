export type TruthOrDarePrompt = { id: string; text: string; points: number };

// Relationship-focused only — no party-game content. Each item is
// self-confirmed complete (mirrors Verse Duel/Chore Race's self-confirmation
// pattern) and earns points toward the relationship streak.
export const TRUTHS: TruthOrDarePrompt[] = [
  { id: "t1",  text: "What's a small thing I do that makes you feel loved?", points: 10 },
  { id: "t2",  text: "What's one thing you wish we did more of together?", points: 10 },
  { id: "t3",  text: "What's a memory of us that always makes you smile?", points: 10 },
  { id: "t4",  text: "When did you know you wanted to be with me long-term?", points: 15 },
  { id: "t5",  text: "What's something you're proud of me for?", points: 10 },
  { id: "t6",  text: "What's a fear you haven't told me about?", points: 15 },
  { id: "t7",  text: "What's your favorite way for us to spend a lazy Sunday?", points: 10 },
  { id: "t8",  text: "What's one way I could support you better right now?", points: 15 },
  { id: "t9",  text: "What's a habit of mine you secretly love?", points: 10 },
  { id: "t10", text: "What's a goal you'd love for us to work toward together?", points: 15 },
  { id: "t11", text: "What's the most romantic thing I've ever done for you?", points: 10 },
  { id: "t12", text: "What's something you've never told anyone but me?", points: 15 },
  { id: "t13", text: "What does feeling truly 'home' with someone mean to you?", points: 10 },
  { id: "t14", text: "What's a compliment you wish I gave you more often?", points: 15 },
  { id: "t15", text: "What's one thing about our relationship you never want to change?", points: 10 },
];

export const DARES: TruthOrDarePrompt[] = [
  { id: "d1",  text: "Give your partner a 30-second hug, no talking.", points: 10 },
  { id: "d2",  text: "Write your partner a one-sentence love note right now.", points: 10 },
  { id: "d3",  text: "Slow dance together for one full song.", points: 15 },
  { id: "d4",  text: "Give your partner three genuine compliments in a row.", points: 10 },
  { id: "d5",  text: "Recreate your first date's order — snack or drink included.", points: 15 },
  { id: "d6",  text: "Look each other in the eyes for 60 seconds, no laughing.", points: 15 },
  { id: "d7",  text: "Plan next week's date night together right now.", points: 15 },
  { id: "d8",  text: "Tell your partner your favorite memory of them from this year.", points: 10 },
  { id: "d9",  text: "Give your partner a 5-minute hand or shoulder massage.", points: 15 },
  { id: "d10", text: "Take a selfie together doing something silly.", points: 10 },
  { id: "d11", text: "Say three things you're grateful for about your relationship out loud.", points: 10 },
  { id: "d12", text: "Cook or order your partner's favorite comfort food this week.", points: 15 },
  { id: "d13", text: "Send your partner a voice memo telling them why you appreciate them.", points: 10 },
  { id: "d14", text: "Make a shared playlist of 'our songs' together right now.", points: 15 },
  { id: "d15", text: "Give your partner a genuine, no-context 'thank you for choosing me'.", points: 10 },
];
