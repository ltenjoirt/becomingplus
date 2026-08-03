/**
 * Caption This — pure couples-laughter model: category → secret picks → reveal →
 * react → round-guarded advance → summary. No scores/winners.
 */
import {
  createCaptionThisState, buildCaptionRounds, chooseCategoryState, pickCaptionState,
  reactState, nextRoundState, toggleFavoriteState, deriveCaptionView, bothPicked,
  laughsShared, CAPTION_OPTIONS_PER_ROUND,
} from "../lib/captionThis/model";
import { CAPTION_BUNDLED_IMAGES } from "../lib/captionThis/images";

const A = "AAAA", B = "BBBB", NOW = "2026-01-01T00:00:00.000Z";
const POOL = CAPTION_BUNDLED_IMAGES;
const start = () => createCaptionThisState([A, B], A, NOW);
const playing = () => chooseCategoryState(start(), "pets", buildCaptionRounds(POOL, "pets", [], () => 0))!;
const bothPick = (s: any, r: number, ai = 0, bi = 1) => pickCaptionState(pickCaptionState(s, A, r, ai)!, B, r, bi)!;

describe("setup + category", () => {
  it("starts on the host's category screen; the partner waits", () => {
    const s = start();
    expect(s.status).toBe("category_select");
    expect(s.hostId).toBe(A);
    expect(deriveCaptionView(s, A).phase).toBe("category_select");
    expect(deriveCaptionView(s, A).isHost).toBe(true);
    expect(deriveCaptionView(s, B).phase).toBe("waiting_host");
  });

  it("buildCaptionRounds gives a real image per round + a shared set of caption cards", () => {
    const rounds = buildCaptionRounds(POOL, "pets", [], () => 0);
    expect(rounds.length).toBeGreaterThan(0);
    for (const r of rounds) {
      expect(typeof r.image.id).toBe("string");
      expect(typeof r.image.description).toBe("string");
      // Every round must resolve to a real image source (bundled or remote) —
      // never a text-only placeholder.
      expect(r.image.bundledKey ?? r.image.storageUrl).toBeTruthy();
      expect(r.options).toHaveLength(CAPTION_OPTIONS_PER_ROUND);
    }
  });

  it("chooseCategoryState → playing at round 1 (only from category_select)", () => {
    const s = playing();
    expect(s.status).toBe("playing");
    expect(s.currentRound).toBe(1);
    expect(s.category).toBe("pets");
    expect(s.totalRounds).toBe(s.rounds.length);
    expect(chooseCategoryState(s, "food", buildCaptionRounds(POOL, "food", [], () => 0))).toBeNull(); // already chosen
  });
});

describe("secret picks + reveal", () => {
  it("each partner picks secretly; reveal only once BOTH have picked", () => {
    let s = playing();
    s = pickCaptionState(s, A, 1, 2)!;
    expect(deriveCaptionView(s, A).phase).toBe("selecting");
    expect(deriveCaptionView(s, A).iPicked).toBe(true);
    expect(deriveCaptionView(s, A).myPick).toBe(2);
    expect(deriveCaptionView(s, A).partnerPick).toBeNull();   // still secret
    expect(bothPicked(s, 1)).toBe(false);

    s = pickCaptionState(s, B, 1, 4)!;
    expect(bothPicked(s, 1)).toBe(true);
    const av = deriveCaptionView(s, A);
    expect(av.phase).toBe("reveal");
    expect(av.myPick).toBe(2);
    expect(av.partnerPick).toBe(4);                           // now revealed
  });

  it("rejects an out-of-range pick, a wrong-round pick, and a change after reveal", () => {
    let s = playing();
    expect(pickCaptionState(s, A, 1, 99)).toBeNull();
    expect(pickCaptionState(s, A, 2, 0)).toBeNull();          // not the current round
    s = bothPick(s, 1);
    expect(pickCaptionState(s, A, 1, 3)).toBeNull();          // locked once both revealed
  });
});

describe("reactions (cooperative, no score)", () => {
  it("reacting is only allowed after the reveal", () => {
    let s = playing();
    expect(reactState(s, A, 1, "laugh")).toBeNull();          // before both picked
    s = bothPick(s, 1);
    s = reactState(s, A, 1, "so_us")!;
    expect(deriveCaptionView(s, A).myReaction).toBe("so_us");
    expect(deriveCaptionView(s, B).partnerReaction).toBe("so_us");
  });
});

describe("advance (round-guarded, never skips)", () => {
  it("advances only after both picked, and is stale-safe", () => {
    let s = playing();
    expect(nextRoundState(s, 1)).toBeNull();                  // nobody picked yet
    s = bothPick(s, 1);
    const s2 = nextRoundState(s, 1)!;
    expect(s2.currentRound).toBe(2);
    // a stale advance scheduled for round 1 (game already on round 2) → no-op
    expect(nextRoundState(s2, 1)).toBeNull();
  });

  it("reaches the summary after the last round", () => {
    let s = playing();
    for (let r = 1; r <= s.totalRounds; r++) {
      s = bothPick(s, r);
      const n = nextRoundState(s, r);
      if (r < s.totalRounds) { expect(n!.currentRound).toBe(r + 1); s = n!; }
      else { expect(n!.status).toBe("summary"); s = n!; }
    }
    expect(s.status).toBe("summary");
    expect(laughsShared(s)).toBe(s.totalRounds);
    expect(deriveCaptionView(s, A).phase).toBe("summary");
    expect(deriveCaptionView(s, A).laughCount).toBe(s.totalRounds);
  });
});

describe("favorites", () => {
  it("toggles a round in and out of favorites", () => {
    let s = playing();
    s = toggleFavoriteState(s, 1);
    expect(s.favorites).toContain("1");
    s = toggleFavoriteState(s, 1);
    expect(s.favorites).not.toContain("1");
  });
});
