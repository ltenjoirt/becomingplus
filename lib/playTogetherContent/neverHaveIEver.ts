import type { RoundPrompt } from "../../components/RoundRevealGame";

const HAVE  = { emoji: "✅", label: "I Have" };
const NEVER = { emoji: "🙅", label: "Never" };

// 18 single-statement prompts. Choices are the fixed I Have / Never pair;
// the statement itself is the per-round "prompt".
export const NEVER_HAVE_I_EVER: RoundPrompt[] = [
  { id: "nhie1",  prompt: "Never have I ever... gone skydiving 🪂",                        left: HAVE, right: NEVER },
  { id: "nhie2",  prompt: "Never have I ever... cried during a movie 🎬",                   left: HAVE, right: NEVER },
  { id: "nhie3",  prompt: "Never have I ever... sung karaoke in public 🎤",                 left: HAVE, right: NEVER },
  { id: "nhie4",  prompt: "Never have I ever... forgotten someone's name mid-conversation 😬", left: HAVE, right: NEVER },
  { id: "nhie5",  prompt: "Never have I ever... eaten an entire pizza alone 🍕",             left: HAVE, right: NEVER },
  { id: "nhie6",  prompt: "Never have I ever... ghosted someone 👻",                        left: HAVE, right: NEVER },
  { id: "nhie7",  prompt: "Never have I ever... gone a full day without my phone 📵",        left: HAVE, right: NEVER },
  { id: "nhie8",  prompt: "Never have I ever... fallen asleep during a movie date 😴",       left: HAVE, right: NEVER },
  { id: "nhie9",  prompt: "Never have I ever... sent a text to the wrong person 📱",         left: HAVE, right: NEVER },
  { id: "nhie10", prompt: "Never have I ever... pretended to like a gift 🎁",                left: HAVE, right: NEVER },
  { id: "nhie11", prompt: "Never have I ever... stalked an ex on social media 🔍",           left: HAVE, right: NEVER },
  { id: "nhie12", prompt: "Never have I ever... talked to myself out loud 🗣",              left: HAVE, right: NEVER },
  { id: "nhie13", prompt: "Never have I ever... broken a bone 🦴",                          left: HAVE, right: NEVER },
  { id: "nhie14", prompt: "Never have I ever... cried happy tears 🥹",                      left: HAVE, right: NEVER },
  { id: "nhie15", prompt: "Never have I ever... told a white lie to avoid a fight 🤐",       left: HAVE, right: NEVER },
  { id: "nhie16", prompt: "Never have I ever... danced in the kitchen while cooking 💃",     left: HAVE, right: NEVER },
  { id: "nhie17", prompt: "Never have I ever... googled myself 🔎",                         left: HAVE, right: NEVER },
  { id: "nhie18", prompt: "Never have I ever... kept a secret from my partner 🤫",           left: HAVE, right: NEVER },
];
