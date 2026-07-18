// ── AI Coach ──────────────────────────────────────────────────────────────────
// Feature-gated via ENABLE_AI_COACH in constants/BetaFlags.ts.
// During beta this module's outputs are suppressed at the UI layer —
// components receive null and render nothing. Setting ENABLE_AI_COACH = true
// makes coaching content appear without any component redesign.
//
// ARCHITECTURE
// ─────────────
// Components never call an AI service directly. They call getAICoachData()
// and receive a typed AICoachData object. During beta it returns nulls.
// When a live AI model is connected, replace the local functions below with
// API calls inside getAICoachData() — the UI adapts automatically.
//
// PLANNED CAPABILITIES (all hidden until ENABLE_AI_COACH = true)
// ───────────────────────────────────────────────────────────────
//  missionCoach       Encouraging message inside the Mission progress card
//  balanceCoach       Coaching message inside the Household Balance section
//  taskSuggestions    Smart task recommendations based on history and season
//  reassignmentHint   Suggest swapping a task when one partner is overloaded
//  habitInsights      Recognize and reinforce positive recurring patterns
//  burnoutWarning     Surface a gentle flag when one partner is consistently carrying
//  weeklyInsight      Relationship-focused Sunday recap
//  smartReminders     Pattern-based reminder copy (not just time-based)

// ── Types ──────────────────────────────────────────────────────────────────────

export type CoachTone =
  | "celebrate"    // Both partners finishing strong
  | "positive"     // Good progress, keep going
  | "encouraging"  // Gentle motivation to get started
  | "gentle-nudge";// One partner could step in — never accusatory

export type CoachMessage = {
  text:   string;
  tone:   CoachTone;
  target: "user" | "partner" | "both" | null;
};

// Canonical input for all AI coaching functions
export type WorkloadSnapshot = {
  myName:      string;
  partnerName: string;
  myXP:        number;
  partnerXP:   number;
  totalDone:   number;
  totalTasks:  number;
  isCouple:    boolean;
};

// Placeholder for future smart task recommendations
export type TaskSuggestion = {
  title:        string;
  suggestedFor: "user" | "partner" | "either";
  reason:       string;
  effort:       number;
};

// Complete set of AI outputs consumed by the Shared Workload screen.
// All fields are nullable — null means the section does not render.
export type AICoachData = {
  missionCoach:    CoachMessage | null;
  balanceCoach:    CoachMessage | null;
  taskSuggestions: TaskSuggestion[];
  weeklyInsight:   string | null;
  burnoutWarning:  string | null;
};

// ── Local coaching functions ───────────────────────────────────────────────────
// These run entirely on-device. They implement the same interface that a live
// AI model would satisfy, so swapping them out requires no UI changes.
// Language rules: supportive, never shaming, never comparative in a negative way.

export function getMissionCoach(done: number, total: number): CoachMessage {
  if (total === 0) {
    return { text: "Nothing on the list yet. Add your first task!", tone: "encouraging", target: null };
  }
  if (done === total) {
    return { text: "Everything is done — great teamwork today! 🎉", tone: "celebrate", target: "both" };
  }
  const remaining = total - done;
  const pct       = (done / total) * 100;
  if (pct === 0) {
    return { text: `${total} task${total !== 1 ? "s" : ""} on today's list. Let's get started!`, tone: "encouraging", target: "both" };
  }
  if (pct < 35) {
    return { text: `Good start! ${remaining} task${remaining !== 1 ? "s" : ""} left today.`, tone: "positive", target: "both" };
  }
  if (pct < 65) {
    return { text: `You're doing great. ${remaining} task${remaining !== 1 ? "s" : ""} left today.`, tone: "positive", target: "both" };
  }
  return { text: `Almost there! Just ${remaining} task${remaining !== 1 ? "s" : ""} to go.`, tone: "positive", target: "both" };
}

export function getBalanceCoach(
  myName:      string,
  partnerName: string,
  myXP:        number,
  partnerXP:   number,
): CoachMessage {
  const total = myXP + partnerXP;
  if (total === 0) {
    return { text: "Complete tasks together to see how you're sharing the load.", tone: "encouraging", target: "both" };
  }
  const diff    = Math.abs(myXP - partnerXP);
  const diffPct = (diff / total) * 100;
  if (diffPct <= 10) {
    return { text: "You're both sharing today's responsibilities really well.", tone: "celebrate", target: "both" };
  }
  const leader   = myXP >= partnerXP ? myName      : partnerName;
  const follower = myXP >= partnerXP ? partnerName : myName;
  const target   = (myXP >= partnerXP ? "partner"  : "user") as "user" | "partner";
  if (diffPct <= 25) {
    return {
      text:   `${leader} has handled a little more today. ${follower}, taking the next task would keep things balanced.`,
      tone:   "gentle-nudge",
      target,
    };
  }
  if (diffPct <= 50) {
    return {
      text:   `${leader} has been carrying more of today's workload. ${follower}, even one completed task would make a big difference.`,
      tone:   "gentle-nudge",
      target,
    };
  }
  // One partner carried everything — frame as tomorrow being a reset, not today's failure
  return {
    text:   `It looks like ${leader} carried today's responsibilities. Tomorrow is a great opportunity to reset together.`,
    tone:   "gentle-nudge",
    target,
  };
}

// ── Primary API ───────────────────────────────────────────────────────────────
// Called by WorkloadScreen. Returns null outputs when AI is disabled.
// When connecting a live model, replace the local function calls below with
// API calls to claudeService (lib/claudeService.ts) or a dedicated AI endpoint.
//
// Example upgrade path:
//   const [coach, setCoach] = useState<AICoachData>(EMPTY_COACH);
//   useEffect(() => {
//     if (!enabled) return;
//     fetchCoachFromAPI(snapshot).then(setCoach);
//   }, [snapshot.myXP, snapshot.partnerXP, snapshot.totalDone]);

const EMPTY_COACH: AICoachData = {
  missionCoach:    null,
  balanceCoach:    null,
  taskSuggestions: [],
  weeklyInsight:   null,
  burnoutWarning:  null,
};

export function getAICoachData(snapshot: WorkloadSnapshot, enabled: boolean): AICoachData {
  if (!enabled) return EMPTY_COACH;
  return {
    missionCoach:    getMissionCoach(snapshot.totalDone, snapshot.totalTasks),
    balanceCoach:    getBalanceCoach(snapshot.myName, snapshot.partnerName, snapshot.myXP, snapshot.partnerXP),
    taskSuggestions: [],   // wire to AI task suggestion service
    weeklyInsight:   null, // wire to weekly summary service
    burnoutWarning:  null, // wire to burnout detection service
  };
}
