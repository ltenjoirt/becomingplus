import { scriptureForIdentity } from "../lib/identityScripture";
import { recentScriptureIds, scriptureFitsIdentity } from "../lib/todayFlow";
import { resolveDailyContent } from "../lib/dailyContent";
import { RECENT_SCRIPTURE_WINDOW } from "../lib/proverbOfTheDay";
import { IDENTITY_CONTENT } from "../constants/identityContent";
import type { TodayState } from "../lib/todayFlow";

// ─────────────────────────────────────────────────────────────────────────────
// Daily rotation, exercised end to end against the REAL selection code.
//
// Nothing here changes the algorithm. These tests pin the behaviour it already
// has, so the content work cannot quietly break it and a future refactor cannot
// reintroduce randomness.
//
// Selection is a pure function of (identity, dateKey, recentIds). recentIds is
// read off past day records, which is what makes all of this work for a signed
// -out user: the day documents are local-first (AsyncStorage) and Firestore is
// only a mirror. No account is required for any property below.
// ─────────────────────────────────────────────────────────────────────────────

const day = (date: string, over: Partial<TodayState> = {}): TodayState =>
  ({ date, ...over } as TodayState);

/** Walk N consecutive days for one identity, exactly as the app would. */
function walk(identity: string, days: number, startDay = 1) {
  const history: TodayState[] = [];
  const out: { dateKey: string; verse: string; devotional: string }[] = [];
  for (let i = 0; i < days; i++) {
    const dateKey = `2026-04-${String(startDay + i).padStart(2, "0")}`;
    const recentIds = recentScriptureIds(history, dateKey, RECENT_SCRIPTURE_WINDOW);
    const picked = scriptureForIdentity({ dateKey, identity, recentIds });
    const verse = picked.passage!.id;
    // resolveDailyContent's bottom rung cannot fail — asserting that here is
    // deliberate: if it ever returns null, this walk should break loudly.
    const content = resolveDailyContent({ identity, scriptureId: verse, dateKey })!;
    expect(content).toBeTruthy();
    out.push({ dateKey, verse, devotional: content.devotional });
    history.unshift(day(dateKey, { scriptureId: verse, scriptureIdentity: identity, identity }));
  }
  return out;
}

// Two fully-paired identities: every one of their eight verses has its own
// devotional, so a distinct verse must yield a distinct devotional.
const FULLY_PAIRED = ["Patient", "Present", "Compassionate", "Wise", "Calm",
                      "Respectful", "Responsible", "Purposeful", "Reliable",
                      "Confident", "Hardworking",
                      "Teachable", "Joyful",
                      "Focused", "Helpful",
                      "Better Husband", "Better Wife",
                      "Better Father", "Better Mother",
                      "Better Son", "Better Daughter",
                      "Better Brother", "Better Sister",
                      "Peaceful", "Better Friend",
                      "Better Communicator", "More Forgiving",
                      "More Encouraging", "Productive", "Excellent",
                      "Prepared", "Good Steward",
                      "Servant Leader", "Better Listener",
                      "Resilient", "Self-Aware", "Adaptable",
                      "Slow to Anger", "Self-Controlled",
                      "Gentle", "Kind",
                      "Humble", "Honest",
                      "Faithful", "Disciplined",
                      "Grateful", "Content",
                      "Generous", "Prayerful",
                      "Hopeful", "Courageous",
                      "Obedient", "Trusting",
];

describe("1. eight consecutive days give eight unique combinations", () => {
  it.each(FULLY_PAIRED)("%s sees all eight verses in eight days", (identity) => {
    const seen = walk(identity, 8);
    expect(new Set(seen.map(s => s.verse)).size).toBe(8);
  });

  it.each(FULLY_PAIRED)("%s sees eight distinct devotionals too", (identity) => {
    const seen = walk(identity, 8);
    expect(new Set(seen.map(s => s.devotional)).size).toBe(8);
  });

  it.each(FULLY_PAIRED)("%s never repeats within the cycle", (identity) => {
    const seen = walk(identity, 8).map(s => s.verse);
    for (let i = 1; i < seen.length; i++) expect(seen[i]).not.toBe(seen[i - 1]);
  });

  it("the pool really is eight, so the above is a full sweep", () => {
    for (const identity of FULLY_PAIRED) {
      const pool = IDENTITY_CONTENT[identity as never] as unknown as
        { foundationScriptures: string[] };
      expect(pool.foundationScriptures).toHaveLength(8);
    }
  });
});

describe("2. reopening the app on the same day keeps the combination", () => {
  it("a received verse is honoured rather than recomputed", () => {
    const state = day("2026-04-09", {
      identity: "Wise", scriptureId: "p033", scriptureIdentity: "Wise",
    });
    expect(scriptureFitsIdentity(state)).toBe(true);
  });

  it("recomputing mid-day lands on the same verse, saved or not", () => {
    // recentScriptureIds excludes today, so nothing selection reads can change
    // between one open and the next. Two cold starts must agree.
    const history = [day("2026-04-08", { scriptureId: "p901" })];
    const recentIds = recentScriptureIds(history, "2026-04-09", RECENT_SCRIPTURE_WINDOW);
    const first  = scriptureForIdentity({ dateKey: "2026-04-09", identity: "Wise", recentIds });
    const second = scriptureForIdentity({ dateKey: "2026-04-09", identity: "Wise", recentIds });
    expect(second.passage!.id).toBe(first.passage!.id);
  });

  it("today's own verse is never an input to choosing today's verse", () => {
    const withToday = [
      day("2026-04-09", { scriptureId: "p901" }),
      day("2026-04-08", { scriptureId: "p201" }),
    ];
    expect(recentScriptureIds(withToday, "2026-04-09", 30)).toEqual(["p201"]);
  });
});

describe("3. changing identity and back restores the assigned combination", () => {
  it("returning to the first identity reproduces its verse exactly", () => {
    const history = [day("2026-04-08", { scriptureId: "p901" })];
    const recentIds = recentScriptureIds(history, "2026-04-09", RECENT_SCRIPTURE_WINDOW);

    const original = scriptureForIdentity({ dateKey: "2026-04-09", identity: "Wise", recentIds });
    // Wander off to another identity mid-day…
    scriptureForIdentity({ dateKey: "2026-04-09", identity: "Calm", recentIds });
    // …and come back.
    const returned = scriptureForIdentity({ dateKey: "2026-04-09", identity: "Wise", recentIds });

    expect(returned.passage!.id).toBe(original.passage!.id);
  });

  it("the devotional comes back with it", () => {
    const a = resolveDailyContent({ identity: "Wise", scriptureId: "p033", dateKey: "2026-04-09" })!;
    const b = resolveDailyContent({ identity: "Wise", scriptureId: "p033", dateKey: "2026-04-09" })!;
    expect(b.devotional).toBe(a.devotional);
  });

  it("a verse saved under a different identity is not honoured", () => {
    // Switching identity re-answers the day deliberately — otherwise the new
    // word would be shown under the old word's Scripture.
    const state = day("2026-04-09", {
      identity: "Calm", scriptureId: "p033", scriptureIdentity: "Wise",
    });
    expect(scriptureFitsIdentity(state)).toBe(false);
  });

  it("a completed day is locked regardless of identity", () => {
    const lived = day("2026-04-09", {
      identity: "Calm", scriptureId: "p033", scriptureIdentity: "Wise",
      livedAt: "2026-04-09T20:00:00.000Z",
    });
    expect(scriptureFitsIdentity(lived)).toBe(true);
  });
});

describe("4. day nine starts a new cycle without repeating day eight", () => {
  it.each(FULLY_PAIRED)("%s does not repeat across the cycle boundary", (identity) => {
    const seen = walk(identity, 9).map(s => s.verse);
    expect(seen[8]).not.toBe(seen[7]);
  });

  it.each(FULLY_PAIRED)("%s second cycle is another full sweep", (identity) => {
    const seen = walk(identity, 16).map(s => s.verse);
    expect(new Set(seen.slice(8, 16)).size).toBe(8);
  });

  it.each(FULLY_PAIRED)("%s runs 24 days with no back-to-back repeat", (identity) => {
    const seen = walk(identity, 24).map(s => s.verse);
    for (let i = 1; i < seen.length; i++) expect(seen[i]).not.toBe(seen[i - 1]);
  });
});

describe("5. the devotional always matches identity and displayed verse", () => {
  it.each(FULLY_PAIRED)("%s: each day's devotional is that verse's own", (identity) => {
    for (const { verse, devotional } of walk(identity, 8)) {
      const direct = resolveDailyContent({ identity, scriptureId: verse, dateKey: "2026-04-01" })!;
      expect(devotional).toBe(direct.devotional);
    }
  });

  it("a different identity on the same verse gets its own devotional", () => {
    const a = resolveDailyContent({ identity: "Patient", scriptureId: "p004", dateKey: "2026-04-01" })!;
    const b = resolveDailyContent({ identity: "Calm",    scriptureId: "p004", dateKey: "2026-04-01" })!;
    expect(a.devotional).not.toBe(b.devotional);
  });

  it("a different verse for the same identity gets its own devotional", () => {
    const a = resolveDailyContent({ identity: "Calm", scriptureId: "p004", dateKey: "2026-04-01" })!;
    const b = resolveDailyContent({ identity: "Calm", scriptureId: "p021", dateKey: "2026-04-01" })!;
    expect(a.devotional).not.toBe(b.devotional);
  });
});

describe("6. none of this requires an account", () => {
  it("selection reads no user, session or account id", () => {
    // Every input above is a date key, an identity string, and ids off the day
    // records — all of which an anonymous install has.
    const seen = walk("Calm", 8);
    expect(seen).toHaveLength(8);
    expect(new Set(seen.map(s => s.devotional)).size).toBe(8);
  });

  it("history with no account still drives the no-repeat rule", () => {
    const anonHistory = [
      day("2026-04-08", { scriptureId: "p004" }),
      day("2026-04-07", { scriptureId: "p021" }),
    ];
    const recentIds = recentScriptureIds(anonHistory, "2026-04-09", RECENT_SCRIPTURE_WINDOW);
    expect(recentIds).toEqual(["p004", "p021"]);
    const picked = scriptureForIdentity({ dateKey: "2026-04-09", identity: "Calm", recentIds });
    expect(["p004", "p021"]).not.toContain(picked.passage!.id);
  });

  it("selection uses no randomness", () => {
    const spy = jest.spyOn(Math, "random");
    walk("Wise", 8);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
