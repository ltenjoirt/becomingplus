import { CONNECT_ACTIONS, CONNECT_COPY } from "../constants/connectContent";
import {
  EMPTY_CONNECT, localDayKey, isCompletedToday, actionPool, actionById,
  actionForDay, completedToday, withCompleted, type ConnectData,
} from "../lib/connect";
import { localDayKey as speakLifeDayKey } from "../lib/speakLife";
import { USER_SUBCOLLECTIONS } from "../constants/userSubcollections";

const D = (iso: string) => new Date(`${iso}T09:00:00`);
const T = D("2026-08-09");

// ── The action library ───────────────────────────────────────────────────────

describe("the Connect action library", () => {
  it("has 15-20 actions with unique ids", () => {
    expect(CONNECT_ACTIONS.length).toBeGreaterThanOrEqual(15);
    expect(CONNECT_ACTIONS.length).toBeLessThanOrEqual(20);
    const ids = CONNECT_ACTIONS.map(a => a.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("covers the briefed actions", () => {
    const corpus = CONNECT_ACTIONS.map(a => a.text.toLowerCase()).join(" | ");
    for (const t of [
      "appreciate about them", "really doing", "encouraging message",
      "thank someone", "call someone", "make their day easier",
      "full attention", "apologize", "proud of them", "pray for someone",
      "character rather than their appearance", "feeling forgotten",
      "without being asked", "keep the conversation on them", "matter to you",
    ]) {
      expect(corpus).toContain(t);
    }
  });

  it("phrases every one as something to do", () => {
    for (const a of CONNECT_ACTIONS) {
      expect(a.text).toMatch(/^[A-Z]/);
      expect(a.text.trim().endsWith(".")).toBe(true);
      expect(a.text.length).toBeLessThanOrEqual(90);
      expect(a.text).not.toContain("!");
    }
  });

  it("never asks the user to spend money", () => {
    const corpus = CONNECT_ACTIONS.map(a => a.text.toLowerCase()).join(" | ");
    for (const banned of ["buy", "gift", "purchase", "pay for", "treat them to",
                          "flowers", "dinner out", "send money"]) {
      expect(corpus).not.toContain(banned);
    }
  });

  it("works for anyone — it never assumes a relationship role", () => {
    // "someone close to you" is as specific as it gets; naming a role would
    // exclude every user who doesn't have that person.
    const corpus = CONNECT_ACTIONS.map(a => a.text.toLowerCase()).join(" | ");
    for (const role of ["your spouse", "your wife", "your husband", "your partner",
                        "your girlfriend", "your boyfriend", "your kids",
                        "your children", "your mom", "your dad"]) {
      expect(corpus).not.toContain(role);
    }
  });

  it("is not romantic and does not force vulnerability", () => {
    const corpus = CONNECT_ACTIONS.map(a => a.text.toLowerCase()).join(" | ");
    for (const banned of ["romantic", "date night", "kiss", "flirt", "i love you",
                          "deepest fear", "your trauma", "cry", "confess everything"]) {
      expect(corpus).not.toContain(banned);
    }
  });

  it("requires no proof, upload, or integration", () => {
    const corpus = CONNECT_ACTIONS.map(a => a.text.toLowerCase()).join(" | ");
    for (const banned of ["screenshot", "take a photo", "upload", "record",
                          "share to", "post it"]) {
      expect(corpus).not.toContain(banned);
    }
  });
});

// ── Daily selection ──────────────────────────────────────────────────────────

describe("today's action", () => {
  it("returns one action, never a list", () => {
    const a = actionForDay(T, true, 0);
    expect(typeof a!.text).toBe("string");
    expect(Array.isArray(a)).toBe(false);
  });

  it("is fixed for the whole local day", () => {
    const morning = actionForDay(new Date("2026-08-09T06:00:00"), true, 0);
    const night   = actionForDay(new Date("2026-08-09T23:30:00"), true, 0);
    expect(morning!.id).toBe(night!.id);
  });

  it("rotates to a different action the next day", () => {
    expect(actionForDay(D("2026-08-09"), true, 0)!.id)
      .not.toBe(actionForDay(D("2026-08-10"), true, 0)!.id);
  });

  it("hides faith-gated actions when faith content is off", () => {
    const off = actionPool(false);
    const on  = actionPool(true);
    expect(off.length).toBeLessThan(on.length);
    for (const a of off) expect(a.faithBased).not.toBe(true);
  });

  it("never serves a faith action to a faith-off user, at any offset", () => {
    for (let o = 0; o < 40; o++) {
      expect(actionForDay(T, false, o)!.faithBased).not.toBe(true);
    }
  });

  it("looks an action up by id", () => {
    expect(actionById("con_01")!.text).toContain("appreciate");
    expect(actionById("nope")).toBeNull();
  });
});

describe("Give Me Another", () => {
  it("moves to a different action", () => {
    expect(actionForDay(T, true, 1)!.id).not.toBe(actionForDay(T, true, 0)!.id);
  });

  it("wraps around the pool rather than running out", () => {
    const pool = actionPool(true);
    expect(actionForDay(T, true, pool.length)!.id).toBe(actionForDay(T, true, 0)!.id);
  });

  it("can reach every action in the pool", () => {
    const pool = actionPool(true);
    const seen = new Set(pool.map((_, i) => actionForDay(T, true, i)!.id));
    expect(seen.size).toBe(pool.length);
  });

  it("never returns undefined however far it is pushed", () => {
    for (const o of [0, 5, 17, 18, 100, 999]) {
      expect(actionForDay(T, true, o)).not.toBeNull();
    }
  });
});

// ── Completion ───────────────────────────────────────────────────────────────

describe("completing Connect", () => {
  const action = CONNECT_ACTIONS[0];

  it("uses the same local day key as Speak Life", () => {
    for (const d of ["2026-01-01", "2026-08-09", "2026-12-31"]) {
      expect(localDayKey(D(d))).toBe(speakLifeDayKey(D(d)));
    }
  });

  it("is not complete until done", () => {
    expect(isCompletedToday(EMPTY_CONNECT, T)).toBe(false);
    expect(completedToday(EMPTY_CONNECT, T)).toBeNull();
  });

  it("records the action and completes the day in one step", () => {
    const next = withCompleted(EMPTY_CONNECT, action, T);
    expect(isCompletedToday(next, T)).toBe(true);
    expect(completedToday(next, T)!.actionId).toBe(action.id);
    expect(completedToday(next, T)!.text).toBe(action.text);
  });

  it("snapshots the text, so editing the library can't rewrite what was done", () => {
    const next = withCompleted(EMPTY_CONNECT, action, T);
    expect(next.completed!.text).toBe(action.text);
  });

  it("is one completion per calendar day — doing it again replaces, never adds", () => {
    let d = withCompleted(EMPTY_CONNECT, CONNECT_ACTIONS[0], T);
    d = withCompleted(d, CONNECT_ACTIONS[3], T);
    expect(completedToday(d, T)!.actionId).toBe(CONNECT_ACTIONS[3].id);
    expect(Object.keys(d).filter(k => k.startsWith("completed")).sort())
      .toEqual(["completed", "completedDate"]);
  });

  it("resets the next local day", () => {
    const d = withCompleted(EMPTY_CONNECT, action, T);
    expect(isCompletedToday(d, D("2026-08-10"))).toBe(false);
    expect(completedToday(d, D("2026-08-10"))).toBeNull();
  });

  it("survives a restart within the same day", () => {
    const d: ConnectData = JSON.parse(JSON.stringify(withCompleted(EMPTY_CONNECT, action, T)));
    expect(isCompletedToday(d, new Date("2026-08-09T22:00:00"))).toBe(true);
  });

  it("uses local, not UTC, day keys", () => {
    // 23:30 local on the 9th is the 10th in UTC for a positive offset — the key
    // must still say the 9th.
    expect(localDayKey(new Date("2026-08-09T23:30:00"))).toBe("2026-8-9");
  });

  it("never mutates the data it was given", () => {
    const snapshot = JSON.stringify(EMPTY_CONNECT);
    withCompleted(EMPTY_CONNECT, action, T);
    expect(JSON.stringify(EMPTY_CONNECT)).toBe(snapshot);
  });
});

// ── Privacy and data ─────────────────────────────────────────────────────────

describe("data", () => {
  it("stores that the user connected, never who with", () => {
    const d = withCompleted(EMPTY_CONNECT, CONNECT_ACTIONS[0], T);
    const keys = [...Object.keys(d), ...Object.keys(d.completed!)];
    for (const banned of ["name", "contact", "person", "recipient", "phone",
                          "email", "partnerUid", "coupleId", "sharedWith",
                          "photo", "proof", "streak", "points", "xp", "score"]) {
      expect(keys).not.toContain(banned);
    }
  });

  it("registers connect so account deletion sweeps it", () => {
    expect(USER_SUBCOLLECTIONS).toContain("connect");
  });

  it("exposes no function that could produce a score or streak", () => {
    const mod = require("../lib/connect");
    for (const name of Object.keys(mod)) {
      if (typeof mod[name] !== "function") continue;
      expect(name.toLowerCase()).not.toMatch(/score|streak|points|xp|badge|rank|level/);
    }
  });
});

describe("Connect copy", () => {
  it("carries the briefed strings", () => {
    expect(CONNECT_COPY.title).toBe("Connect");
    expect(CONNECT_COPY.subtitle).toBe("Pour into someone today.");
    expect(CONNECT_COPY.todayLabel).toBe("TODAY'S ACTION");
    expect(CONNECT_COPY.doIt).toBe("DO IT");
    expect(CONNECT_COPY.another).toBe("Give Me Another");
    expect(CONNECT_COPY.doneTitle).toBe("Connected.");
    expect(CONNECT_COPY.doneBody).toBe("You showed up for someone today.");
    expect(CONNECT_COPY.done).toBe("Done");
  });
});
