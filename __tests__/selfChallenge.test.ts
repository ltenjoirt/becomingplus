import fs from "fs";
import path from "path";
import {
  makeChallenge, withCompleted, withCleared, withResult, isNewRecord,
  personalBestHistory, lastResult, beatTarget, didBeat, recommendedFor,
  historyByDate, challengeStats, dailyState, challengeLabel,
  type Challenge, type PersonalBest,
} from "../lib/selfChallenge";
import {
  CHALLENGE_TYPES, BEING_RECOMMENDATIONS, DO_IT_NOW_SUGGESTIONS,
  HARD_THING_SUGGESTIONS, PERSONAL_BEST_ACTIVITIES,
} from "../constants/challengeContent";
import { IDENTITY_OPTIONS } from "../constants/todayContent";
import { USER_SUBCOLLECTIONS } from "../constants/userSubcollections";
import { GROW_SECTIONS } from "../constants/growLibrary";

// ─────────────────────────────────────────────────────────────────────────────
// Challenge Yourself.
//
// The premise is that the only opponent is yesterday's version of the user. So
// the tests that matter most are the ones about what must NOT exist: no score,
// no other people, and no way for a new record to erase the evidence of an old
// one.
// ─────────────────────────────────────────────────────────────────────────────

const read = (rel: string) => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");
const code = (rel: string) =>
  read(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const T = new Date(2026, 7, 12, 9, 0, 0);
const mk = (over: Partial<Challenge> = {}): Challenge => ({
  ...makeChallenge({ type: "hard_thing", title: "Make the call", date: "2026-08-12", now: T }),
  ...over,
});

// ── The premise ──────────────────────────────────────────────────────────────

describe("it is not a game", () => {
  const FILES = [
    "lib/selfChallenge.ts", "constants/challengeContent.ts",
    "app/challenge-yourself.tsx", "app/challenge-personal-best.tsx",
    "app/challenge-hard-thing.tsx", "app/challenge-do-it-now.tsx",
    "app/challenge-beat-yesterday.tsx", "app/challenge-history.tsx",
  ];

  it("has no points, levels, badges or currency anywhere", () => {
    for (const rel of FILES) {
      const src = code(rel);
      for (const rx of [/\bXP\b/, /\bpoints?\b/i, /\blevel(s|ed| up)\b/i, /\bbadge/i,
                        /\bcoin/i, /\bgem/i, /\btrophy/i, /\breward/i]) {
        expect({ rel, rx: String(rx), matched: rx.test(src) })
          .toEqual({ rel, rx: String(rx), matched: false });
      }
    }
  });

  it("knows nothing about other people", () => {
    for (const rel of FILES) {
      const src = code(rel);
      for (const rx of [/leaderboard/i, /\brank(ing)?\b/i, /\bopponent/i,
                        /\bfriends?\b/i, /\bcompete against\b/i, /\bversus\b/i]) {
        expect({ rel, rx: String(rx), matched: rx.test(src) })
          .toEqual({ rel, rx: String(rx), matched: false });
      }
    }
  });

  it("never shames a missed day", () => {
    for (const rel of FILES) {
      const src = code(rel);
      for (const rx of [/streak (broken|lost)/i, /you failed/i, /don't lose/i, /keep your streak/i]) {
        expect({ rel, rx: String(rx), matched: rx.test(src) })
          .toEqual({ rel, rx: String(rx), matched: false });
      }
    }
  });

  it("uses no emoji", () => {
    for (const rel of FILES) {
      expect({ rel, emoji: /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(read(rel)) })
        .toEqual({ rel, emoji: false });
    }
  });
});

// ── The four ─────────────────────────────────────────────────────────────────

describe("the four challenges", () => {
  it("offers exactly the four the brief named", () => {
    expect(CHALLENGE_TYPES.map(t => t.id))
      .toEqual(["personal_best", "beat_yesterday", "hard_thing", "do_it_now"]);
    expect(CHALLENGE_TYPES.map(t => t.title))
      .toEqual(["Personal Best", "Beat Yesterday", "The Hard Thing", "Do It Now"]);
  });

  it("has a screen for each, plus a hub and a history", () => {
    for (const rel of [
      "app/challenge-yourself.tsx", "app/challenge-personal-best.tsx",
      "app/challenge-beat-yesterday.tsx", "app/challenge-hard-thing.tsx",
      "app/challenge-do-it-now.tsx", "app/challenge-history.tsx",
    ]) {
      expect({ rel, exists: fs.existsSync(path.join(__dirname, "..", rel)) })
        .toEqual({ rel, exists: true });
    }
  });

  it("times only the quick actions where a countdown helps", () => {
    const timed = DO_IT_NOW_SUGGESTIONS.filter(s => s.minutes);
    expect(timed.length).toBeGreaterThan(0);
    expect(timed.length).toBeLessThan(DO_IT_NOW_SUGGESTIONS.length);
    // Making the bed is not a timed event.
    expect(DO_IT_NOW_SUGGESTIONS.find(s => s.id === "bed")?.minutes).toBeUndefined();
  });

  it("suggests hard things without requiring one", () => {
    expect(HARD_THING_SUGGESTIONS).toContain("Make the call");
    expect(HARD_THING_SUGGESTIONS).toContain("Ask for feedback");
    expect(code("app/challenge-hard-thing.tsx")).toContain("OR YOUR OWN");
  });
});

// ── Personal bests ───────────────────────────────────────────────────────────

describe("a record never erases its history", () => {
  const base = { activity: "Pages read", unit: "pages", id: "pages", date: "2026-08-12", now: T };

  it("treats the first result as the bar", () => {
    expect(isNewRecord(null, 10)).toBe(true);
    const pb = withResult(null, { ...base, value: 25 });
    expect(pb.record).toBe(25);
    expect(pb.previousRecord).toBeUndefined();
    expect(pb.history).toHaveLength(1);
  });

  it("carries the previous record forward rather than discarding it", () => {
    let pb = withResult(null, { ...base, value: 25 });
    pb = withResult(pb, { ...base, value: 32, date: "2026-08-13" });
    expect(pb.record).toBe(32);
    expect(pb.previousRecord).toBe(25);
    expect(pb.history.map(h => h.value)).toEqual([25, 32]);
  });

  it("records a result that fell short, without changing the record", () => {
    let pb = withResult(null, { ...base, value: 30 });
    pb = withResult(pb, { ...base, value: 12, date: "2026-08-13" });
    expect(pb.record).toBe(30);
    expect(pb.history).toHaveLength(2);
    expect(pb.history[1].isRecord).toBe(false);
  });

  it("keeps every attempt across many results", () => {
    let pb: PersonalBest | null = null;
    for (let i = 1; i <= 12; i++) {
      pb = withResult(pb, { ...base, value: i % 3 === 0 ? 100 + i : i, date: `2026-08-${i + 10}` });
    }
    expect(pb!.history).toHaveLength(12);
    expect(pb!.record).toBe(112);
  });

  it("reads history newest first and finds the last result", () => {
    let pb = withResult(null, { ...base, value: 10, now: new Date(2026, 7, 12) });
    pb = withResult(pb, { ...base, value: 4, now: new Date(2026, 7, 13) });
    expect(personalBestHistory(pb).map(h => h.value)).toEqual([4, 10]);
    expect(lastResult(pb)!.value).toBe(4);
    expect(lastResult(null)).toBeNull();
  });
});

// ── Beat yesterday ───────────────────────────────────────────────────────────

describe("beat yesterday asks for one more", () => {
  it("targets a single unit above the last result", () => {
    expect(beatTarget(10)).toBe(11);
    expect(beatTarget(0)).toBe(1);
  });

  it("only counts as beaten when it is genuinely higher", () => {
    expect(didBeat(10, 11)).toBe(true);
    expect(didBeat(10, 10)).toBe(false);
    expect(didBeat(10, 9)).toBe(false);
  });

  it("shares the personal best store rather than keeping its own numbers", () => {
    const src = code("app/challenge-beat-yesterday.tsx");
    expect(src).toContain("bestFor(");
    expect(src).toContain("recordResult(");
  });
});

// ── Being → recommendation ───────────────────────────────────────────────────

describe("today's identity suggests a challenge", () => {
  it("has a recommendation for the identities it was written for", () => {
    // The wheel offers forty; these ten each map to a challenge type. The rest
    // return null on purpose — see `recommendedFor`, which would rather offer
    // the four evenly than invent a connection the user would see through.
    for (const word of [
      "Patient", "Present", "Honest", "Disciplined", "Courageous",
      "Generous", "Humble", "Steady", "Faithful", "Attentive",
    ]) {
      expect({ word, rec: !!recommendedFor(word) }).toEqual({ word, rec: true });
    }
  });

  it("declines gracefully for an identity it has nothing to say about", () => {
    expect(recommendedFor("Empathetic")).toBeNull();
    expect(recommendedFor("Better listener")).toBeNull();
    expect(recommendedFor("")).toBeNull();
  });

  it("maps the examples the brief gave", () => {
    expect(recommendedFor("Disciplined")!.type).toBe("do_it_now");
    expect(recommendedFor("Courageous")!.type).toBe("hard_thing");
    expect(recommendedFor("Faithful")!.type).toBe("beat_yesterday");
    expect(recommendedFor("Present")!.type).toBe("do_it_now");
    expect(recommendedFor("Steady")!.type).toBe("beat_yesterday");
  });

  it("points every recommendation at a real challenge type", () => {
    const ids = CHALLENGE_TYPES.map(t => t.id);
    for (const r of Object.values(BEING_RECOMMENDATIONS)) expect(ids).toContain(r.type);
  });

  it("says nothing rather than inventing a connection", () => {
    expect(recommendedFor(null)).toBeNull();
    expect(recommendedFor("")).toBeNull();
    expect(recommendedFor("Nonexistent")).toBeNull();
  });

  it("is a suggestion, not a restriction — the hub always lists all four", () => {
    const hub = code("app/challenge-yourself.tsx");
    expect(hub).toContain("CHALLENGE_TYPES.map");
    expect(hub).not.toMatch(/CHALLENGE_TYPES\.filter/);
  });
});

// ── History and progress ─────────────────────────────────────────────────────

describe("history and progress count what happened", () => {
  const done = (date: string, over: Partial<Challenge> = {}) =>
    withCompleted({ ...mk({ date, ...over }) }, new Date(`${date}T18:00:00.000Z`));

  it("groups completed challenges by day, newest first", () => {
    const all = [done("2026-08-10"), done("2026-08-12"), done("2026-08-11")];
    expect(historyByDate(all).map(d => d.date))
      .toEqual(["2026-08-12", "2026-08-11", "2026-08-10"]);
  });

  it("leaves out anything not completed", () => {
    const all = [mk(), withCleared(mk({ id: "b" })), done("2026-08-12")];
    expect(historyByDate(all).flatMap(d => d.challenges)).toHaveLength(1);
  });

  it("counts only real things", () => {
    const all = [
      done("2026-08-12", { type: "hard_thing" }),
      done("2026-08-11", { type: "beat_yesterday" }),
      done("2026-08-11", { type: "do_it_now", id: "x" }),
    ];
    const bests: PersonalBest[] = [{
      id: "pages", activity: "Pages read", unit: "pages", record: 30,
      achievedAt: T.toISOString(),
      history: [
        { value: 10, date: "2026-08-01", achievedAt: "", isRecord: true },
        { value: 8,  date: "2026-08-02", achievedAt: "", isRecord: false },
        { value: 30, date: "2026-08-03", achievedAt: "", isRecord: true },
      ],
    }];
    const s = challengeStats(all, bests, "2026-08-12");
    expect(s.completed).toBe(3);
    expect(s.hardThings).toBe(1);
    expect(s.beatYesterday).toBe(1);
    expect(s.personalBests).toBe(2);   // records only, not every attempt
  });

  it("counts consecutive days and simply stops at a gap", () => {
    const all = [done("2026-08-12"), done("2026-08-11"), done("2026-08-09")];
    expect(challengeStats(all, [], "2026-08-12").streak).toBe(2);
  });

  it("does not end the streak just because today is still open", () => {
    const all = [done("2026-08-11"), done("2026-08-10")];
    expect(challengeStats(all, [], "2026-08-12").streak).toBe(2);
  });

  it("is zero when nothing has been done", () => {
    expect(challengeStats([], [], "2026-08-12"))
      .toEqual({ completed: 0, personalBests: 0, hardThings: 0, beatYesterday: 0, streak: 0 });
  });
});

// ── Daily state ──────────────────────────────────────────────────────────────

describe("today's slice", () => {
  it("finds the active challenge and what is already done", () => {
    const all = [
      mk({ id: "a" }),
      withCompleted(mk({ id: "b" }), T),
      mk({ id: "c", date: "2026-08-11" }),
    ];
    const s = dailyState(all, "2026-08-12", "Present");
    expect(s.activeChallenge?.id).toBe("a");
    expect(s.completedChallenges).toHaveLength(1);
    expect(s.linkedBeing).toBe("Present");
  });

  it("has no active challenge when there is none", () => {
    expect(dailyState([], "2026-08-12").activeChallenge).toBeUndefined();
  });

  it("marks completion with a timestamp and keeps the result", () => {
    const c = withCompleted(mk(), T, 15);
    expect(c.status).toBe("completed");
    expect(c.resultValue).toBe(15);
    expect(Date.parse(c.completedAt!)).not.toBeNaN();
  });

  it("stores no undefined fields", () => {
    const c = makeChallenge({ type: "do_it_now", title: "Make your bed", date: "2026-08-12", now: T });
    expect(Object.values(c).every(v => v !== undefined)).toBe(true);
    expect("linkedBeing" in c).toBe(false);
  });

  it("links the identity when there was one", () => {
    const c = makeChallenge({
      type: "hard_thing", title: "Call", date: "2026-08-12", now: T, linkedBeing: "Courageous",
    });
    expect(c.linkedBeing).toBe("Courageous");
  });
});

// ── Wiring ───────────────────────────────────────────────────────────────────

describe("it uses the app's own architecture", () => {
  it("registers both collections for account deletion", () => {
    expect(USER_SUBCOLLECTIONS).toContain("selfChallenges");
    expect(USER_SUBCOLLECTIONS).toContain("personalBests");
  });

  it("does not reuse the old Us+ challenges collection", () => {
    const ctx = code("context/SelfChallengeContext.tsx");
    expect(ctx).not.toMatch(/"challenges"/);
    expect(ctx).toContain('"selfChallenges"');
  });

  it("is reachable from the Grow tab", () => {
    const section = GROW_SECTIONS.find(s => s.id === "challenge");
    expect(section?.title).toBe("Challenge Yourself");
    expect(section?.cards[0].route).toBe("/challenge-yourself");
  });

  it("adds ONE compact card to Today, only while a challenge exists", () => {
    const home = code("app/(tabs)/index.tsx");
    expect(home).toMatch(/\{\(challenge\.today\.activeChallenge \|\| todaysChallengeDone\) && \(/);
    expect(home).toContain("TODAY'S CHALLENGE");
    // Not the whole menu.
    expect(home).not.toContain("CHALLENGE_TYPES");
  });

  it("leaves the formation flow untouched", () => {
    const flow = code("lib/todayFlow.ts");
    expect(flow).not.toMatch(/challenge/i);
  });

  it("drives the dev tools through the real store", () => {
    const dev = code("components/dev/DevTestingSection.tsx");
    expect(dev).toContain("useSelfChallenge()");
    for (const label of [
      "Reset Challenge Data", "Create Test Personal Best", "Force Personal Best Record",
      "Create Beat Yesterday Challenge", "Create Hard Thing Challenge",
      "Create Do It Now Challenge", "Mark Active Challenge Complete",
      "Clear Active Challenge", "View Challenge State", "View Challenge History",
      "Simulate 7 Days of Challenge History",
    ]) {
      expect({ label, present: dev.includes(label) }).toEqual({ label, present: true });
    }
    // No parallel dev-only state.
    const section = dev.slice(dev.indexOf('title: "Challenge Yourself"'), dev.indexOf('title: "Date & Time"'));
    expect(section).not.toMatch(/setDoc|AsyncStorage|useState/);
  });

  it("measures activities the brief listed", () => {
    const labels = PERSONAL_BEST_ACTIVITIES.map(a => a.label);
    for (const l of ["Steps", "Pages read", "Minutes praying", "Push-ups", "Screen-free hours"]) {
      expect(labels).toContain(l);
    }
    expect(challengeLabel("hard_thing")).toBe("The Hard Thing");
  });
});
