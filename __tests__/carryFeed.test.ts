import fs from "fs";
import path from "path";
import {
  carryFeedFor, carryPiecesFor, carryThemesFor, carryPromptsFor,
  carryShareText, carryPieceId, carrySimilarity, CARRY_SIMILAR_ENOUGH,
  CARRY_PROMPT_HOURS, type CarryCard,
} from "../lib/carryFeed";
import {
  savedCarryFor, toggleSavedCarry, savedCarryList, migrateSavedCarry,
  CARRY_SAVED_KEY,
} from "../lib/carrySaved";
import { BECOMING_LOCAL_KEYS } from "../lib/becomingLocalKeys";
import {
  IDENTITY_CARRY, identityPiecesFor, THEME_CARRY, CARRY_COPY, CARRY_LABELS,
  CARRY_FALLBACK_THEMES,
} from "../constants/carryContent";
import {
  IDENTITY_CONTENT, feedContentFor, foundationScripturesFor, hasIdentityContent,
  FEED_GROUP_KIND, FEED_GROUPS,
} from "../constants/identityContent";
import { IDENTITY_WORDS, IDENTITY_OPTIONS } from "../constants/todayContent";
import { IDENTITY_THEMES } from "../constants/identityScripture";
import { PROVERB_THEMES } from "../constants/proverbs";
import { widgetSnapshotFor, widgetLines, activeCarryPrompt } from "../lib/widgetSnapshot";
import { withIdentity, withCarryTruth, type TodayState } from "../lib/todayFlow";

// ─────────────────────────────────────────────────────────────────────────────
// CARRY IT WITH YOU.
//
// The screen after GO LIVE IT stopped being a receipt for the morning and
// became the rest of the day. What is protected here is the one rule that makes
// it Becoming+ rather than a motivation feed:
//
//   EVERY piece is selected by the identity the user chose this morning.
//
// Kind gives a day about kindness, Disciplined a day about discipline, and
// there is no path through the selection that reaches anything else.
// ─────────────────────────────────────────────────────────────────────────────

const read = (rel: string) => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");
const code = (rel: string) =>
  read(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const DAY = "2026-08-12";
const feed = (identity: string, dateKey = DAY, excludePassageId?: string) =>
  carryFeedFor({ identity, dateKey, excludePassageId });

const texts = (cards: CarryCard[]) => cards.map(c => c.text);

// ── 1. Every identity the app offers has content behind it ──────────────────
describe("every identity BECOME offers can be carried", () => {
  it("has its own pieces, covering all four kinds", () => {
    for (const word of IDENTITY_WORDS) {
      const pieces = identityPiecesFor(word);
      expect({ word, has: !!pieces?.length }).toEqual({ word, has: true });
      const kinds = new Set(pieces.map(p => p.kind));
      expect({ word, kinds: [...kinds].sort().join() })
        .toEqual({ word, kinds: "speak_life,thought,tip" });
    }
  });

  it("writes content for no identity the wheel cannot offer", () => {
    // The two lists are the same forty words. An orphan entry here would be
    // content nobody can ever reach.
    // Across BOTH tables during the migration, and never in both at once.
    const legacy = Object.keys(IDENTITY_CARRY);
    const migrated = Object.keys(IDENTITY_CONTENT);
    expect([...legacy, ...migrated].sort())
      .toEqual([...IDENTITY_OPTIONS.map(o => o.word)].sort());
    expect(legacy.filter(w => migrated.includes(w))).toEqual([]);
  });

  it("covers every theme, so a typed identity always lands somewhere", () => {
    for (const theme of PROVERB_THEMES) {
      expect({ theme, has: !!THEME_CARRY[theme]?.length }).toEqual({ theme, has: true });
    }
    for (const theme of CARRY_FALLBACK_THEMES) {
      expect(THEME_CARRY[theme].length).toBeGreaterThan(0);
    }
  });

  it("builds a feed of several pieces for every one of them", () => {
    for (const word of IDENTITY_WORDS) {
      const cards = feed(word);
      // Enough to scroll through across a day, not a single card.
      expect({ word, enough: cards.length >= 6 }).toEqual({ word, enough: true });
      // And never the same line twice.
      expect({ word, unique: new Set(texts(cards)).size === cards.length })
        .toEqual({ word, unique: true });
    }
  });
});

// ── 2. THE RULE: the identity selects everything ────────────────────────────
describe("the feed is about the identity, and nothing else", () => {
  /** Everything this identity is allowed to say: its own pieces, and its themes'. */
  const allowed = (word: (typeof IDENTITY_WORDS)[number]) => new Set([
    ...identityPiecesFor(word).map(p => p.text),
    ...IDENTITY_THEMES[word].flatMap(t => THEME_CARRY[t].map(p => p.text)),
  ]);

  it("can reach no piece the identity did not select", () => {
    for (const word of IDENTITY_WORDS) {
      const pool = allowed(word);
      const stray = feed(word).filter(c => !pool.has(c.text));
      expect({ word, stray }).toEqual({ word, stray: [] });
    }
  });

  it("gives Kind a day about kindness and Disciplined a day about discipline", () => {
    const kind        = new Set(texts(feed("Kind")));
    const disciplined = new Set(texts(feed("Disciplined")));
    const shared = [...kind].filter(t => disciplined.has(t));
    expect(shared).toEqual([]);
  });

  it("opens Courageous with the identity's own words", () => {
    const own = new Set(identityPiecesFor("Courageous").map(p => p.text));
    const cards = feed("Courageous");
    expect(own.has(cards[0].text)).toBe(true);
    // The hand-written pieces lead; themed depth follows.
    expect(cards.filter(c => own.has(c.text)).length).toBeGreaterThanOrEqual(4);
  });

  it("leads with the identity's own pieces for every identity", () => {
    for (const word of IDENTITY_WORDS) {
      const own = new Set(identityPiecesFor(word).map(p => p.text));
      expect({ word, ownFirst: own.has(feed(word)[0].text) })
        .toEqual({ word, ownFirst: true });
    }
  });

  it("reads a TYPED identity for meaning, exactly as RECEIVE does", () => {
    // "more patient with my kids" is not on the wheel. It still resolves to
    // patience, and therefore to patience content — never to a general pool.
    expect(carryThemesFor("more patient with my kids")).toContain("patience");
    const cards = feed("more patient with my kids");
    const patience = new Set(THEME_CARRY.patience.map(p => p.text));
    expect(cards.some(c => patience.has(c.text))).toBe(true);
  });

  it("falls back to named themes rather than to nothing", () => {
    // An identity we recognise nothing in still gets a real, explainable feed.
    expect(carryThemesFor("qwertyuiop")).toEqual(CARRY_FALLBACK_THEMES);
    expect(feed("qwertyuiop").length).toBeGreaterThan(0);
  });

  it("has no feed at all before an identity is chosen", () => {
    expect(carryFeedFor({ identity: "", dateKey: DAY })).toEqual([]);
    expect(carryFeedFor({ identity: null, dateKey: DAY })).toEqual([]);
  });
});

// ── 3. It holds still for the day ───────────────────────────────────────────
describe("the feed is fixed for the whole local day", () => {
  it("returns the same pieces, in the same order, every time it is built", () => {
    const a = feed("Patient");
    for (let i = 0; i < 5; i++) expect(feed("Patient")).toEqual(a);
  });

  it("moves on tomorrow", () => {
    const days = ["2026-08-12", "2026-08-13", "2026-08-14", "2026-08-15"]
      .map(d => texts(feed("Patient", d)).join("|"));
    expect(new Set(days).size).toBeGreaterThan(1);
  });

  it("consults no clock and no randomness", () => {
    const src = code("lib/carryFeed.ts");
    for (const forbidden of ["Math.random", "Date.now", "new Date("]) {
      expect({ forbidden, present: src.includes(forbidden) })
        .toEqual({ forbidden, present: false });
    }
  });

  it("changes when the identity does, because that is a different day", () => {
    expect(texts(feed("Patient"))).not.toEqual(texts(feed("Generous")));
  });
});

// ── 4. Three kinds, and no Scripture ────────────────────────────────────────
//
// Carry is reinforcement, not a lesson. Reflection questions belong to the
// evening; Scripture leads in Today's Foundation. Neither appears here.
// ─────────────────────────────────────────────────────────────────────────────

describe("Carry has exactly three kinds", () => {
  it("offers THOUGHT, PRACTICE and SPEAK LIFE, and nothing else", () => {
    expect(Object.keys(CARRY_LABELS).sort()).toEqual(["speak_life", "thought", "tip"]);
    expect(Object.values(CARRY_LABELS).sort())
      .toEqual(["SPEAK LIFE", "THOUGHT", "TIP"]);
  });

  it("has retired REFLECT, REMEMBER and SCRIPTURE from the library", () => {
    const src = read("constants/carryContent.ts");
    for (const gone of ['kind: "reflect"', 'kind: "remember"', 'kind: "scripture"',
                        'kind: "practice"', '"PRACTICE"']) {
      expect({ gone, present: src.includes(gone) }).toEqual({ gone, present: false });
    }
  });

  it("asks the user nothing — no card is a question", () => {
    // A question stops someone and asks them to sit with it. That is the
    // evening Reflection's job, and a bad fit for a queue at 4pm.
    for (const word of IDENTITY_WORDS) {
      const asked = feed(word).filter(c => c.text.includes("?"));
      expect({ word, asked: asked.map(c => c.text) }).toEqual({ word, asked: [] });
    }
    expect(read("constants/carryContent.ts")).not.toContain("?\" }");
  });

  it("cannot reach Scripture at all", () => {
    // Not disabled — the selection machinery is gone, so there is no path to a
    // verse from this module.
    const src = read("lib/carryFeed.ts");
    for (const gone of ["carryScriptureFor", "widgetVerseFor", "scriptureForDisplay",
                        "ALL_PASSAGES", "FALLBACK_PASSAGES"]) {
      expect({ gone, present: src.includes(gone) }).toEqual({ gone, present: false });
    }
    for (const word of IDENTITY_WORDS) {
      const labels = new Set(feed(word).map(c => c.label));
      expect({ word, scripture: labels.has("SCRIPTURE") })
        .toEqual({ word, scripture: false });
    }
  });

  it("mixes the three rather than grouping them", () => {
    for (const word of IDENTITY_WORDS) {
      const kinds = feed(word).map(c => c.kind);
      // All three present, and never the same kind twice in a row.
      expect({ word, all: new Set(kinds).size }).toEqual({ word, all: 3 });
      const runs = kinds.filter((k, i) => i > 0 && k === kinds[i - 1]);
      expect({ word, runs }).toEqual({ word, runs: [] });
    }
  });
});

// ── 4b. Nothing says the same thing twice ───────────────────────────────────
describe("no card repeats another", () => {
  it("keeps the written library free of near-duplicates", () => {
    // The strong form: not just within a day's feed, but across every pool an
    // identity can draw from.
    for (const word of IDENTITY_WORDS) {
      const pool = [
        ...identityPiecesFor(word).map(p => p.text),
        ...IDENTITY_THEMES[word].slice(0, 3).flatMap(t => THEME_CARRY[t].map(p => p.text)),
      ];
      const clashes: string[][] = [];
      for (let i = 0; i < pool.length; i++) {
        for (let j = i + 1; j < pool.length; j++) {
          if (carrySimilarity(pool[i], pool[j]) >= CARRY_SIMILAR_ENOUGH) {
            clashes.push([pool[i], pool[j]]);
          }
        }
      }
      expect({ word, clashes }).toEqual({ word, clashes: [] });
    }
  });

  it("filters a near-duplicate at selection time too", () => {
    // The backstop, for a future edit that reintroduces one.
    expect(carrySimilarity(
      "I keep my promises to myself.",
      "I keep the promise I made to myself.")).toBeGreaterThanOrEqual(CARRY_SIMILAR_ENOUGH);
    // Singular against its own plural is the commonest near-duplicate.
    expect(carrySimilarity("I keep my promise.", "I keep my promises."))
      .toBeGreaterThanOrEqual(CARRY_SIMILAR_ENOUGH);
    expect(carrySimilarity(
      "The pause before I answer is where patience actually happens.",
      "Let someone finish a sentence you could have finished for them."))
      .toBeLessThan(CARRY_SIMILAR_ENOUGH);
  });

  it("still fills a full feed for every identity", () => {
    for (const word of IDENTITY_WORDS) {
      expect({ word, n: feed(word).length }).toEqual({ word, n: 9 });
    }
  });
});

// ── 5. The morning flow stops at GO LIVE IT ─────────────────────────────────
describe("the morning flow does not include the Carry prompts", () => {
  const today = () => code("app/today.tsx");

  it("leads with the identity, then the Foundation", () => {
    const src = today();
    const at = ["YOU'RE BECOMING", "TODAY'S DEVOTIONAL", "TODAY'S ACTION"]
      .map(l => src.indexOf(l));
    expect(at.every(i => i > -1)).toBe(true);
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });

  it("shows the Scripture text, not only its reference", () => {
    expect(today()).toContain("S.foundationVerse");
    expect(today()).toContain("scripture.text");
  });

  it("stacks no prompts on the day's own screen", () => {
    // The whole complaint: a column of thoughts read as an article.
    //
    // This used to be enforced by forbidding `carryFeedFor` here. The day
    // screen now DOES draw from it — the Foundation feed shows a thought and a
    // tip — but the thing the rule was defending is unchanged, so the rule is
    // stated as what it actually meant rather than dropped: nothing is stacked.
    // Each piece gets a full screen of its own (see FoundationFeed), and the
    // day screen still renders no column of labelled prompts.
    const src = today();
    for (const label of ["THOUGHT", "PRACTICE", "REMEMBER", "REFLECT"]) {
      expect({ label, present: src.includes(`>${label}<`) })
        .toEqual({ label, present: false });
    }
    // Reused rather than reimplemented: the Foundation's CARRY takeaway and
    // its SPEAK LIFE affirmation come from the same identity-anchored builder,
    // so nothing in the flow can disagree about what this word says today.
    expect(src).toContain("carryFeedFor");
    expect(code("components/FoundationFeed.tsx")).toContain("pagingEnabled");
  });

  it("hands the day over to Carry at GO LIVE IT", () => {
    // The setup ends and the day begins. It replaces rather than pushes, so
    // Back from Carry lands on Home and never on a button already pressed.
    const src = today();
    const onLive = src.slice(src.indexOf("const onLive"), src.indexOf("const onFinishReflection"));
    expect(onLive).toContain("withLived(state, now)");
    // The tab root IS Carry, so this lands on today's prompts.
    expect(onLive).toContain("closeSheet();");
    // And the streak still records — Carry is where it goes, not what it does.
    expect(onLive).toContain("recordActivity()");
  });

  it("keeps the identity for the whole day, where it always was", () => {
    // Nothing about this redesign touched what a day stores.
    expect(read("lib/todayFlow.ts")).toContain("identity?: string;");
  });
});

// ── 6. The door ─────────────────────────────────────────────────────────────
describe("Carry It With You is its own experience", () => {
  const entry = () => read("components/CarryEntry.tsx");

  it("is worded in one place, wherever it is offered", () => {
    // The card was removed from Today's Foundation — Foundation and Carry are
    // two experiences. The component remains, and the old Home still uses it.
    expect(code("app/today.tsx")).not.toContain("CarryEntry");
    expect(code("app/(tabs)/home.tsx")).toContain("<CarryEntry identity={today.identity}");
    expect(entry()).toContain("CARRY_COPY.heading");
    expect(entry()).toContain("CARRY_COPY.lead");
    expect(CARRY_COPY.heading).toBe("CARRY IT WITH YOU");
    expect(CARRY_COPY.lead).toBe("Come back when you need to recenter.");
  });

  it("returns to Carry, which is the index route", () => {
    // A dismissal rather than a push: the user arrived here FROM Carry, so
    // stacking a second copy on top would be a screen they cannot leave by
    // the same gesture they used to get here.
    expect(entry()).toContain("if (router.canGoBack()) router.back();");
    expect(entry()).toContain('router.replace("/"');
  });

  it("shows the identity, so the user knows what is behind the door", () => {
    expect(entry()).toContain("{word}");
  });

  it("is an invitation, never a task", () => {
    const src = code("components/CarryEntry.tsx");
    for (const chore of ["checkmark", "done", "complete", "streak", "progress"]) {
      expect({ chore, present: src.toLowerCase().includes(chore) })
        .toEqual({ chore, present: false });
    }
  });

  it("is absent until there is an identity to carry", () => {
    expect(entry()).toMatch(/if \(!word\) return null;/);
  });
});

// ── 7. One quote, one screen ────────────────────────────────────────────────
//
// This section used to describe the nine-card pager, then the single quote that
// replaced it. The screen now holds the day's FIVE quotes — but the shape it
// protects is unchanged and is the reason the section exists: one thing on
// screen at a time, the words as the design, the identity above them, and
// nothing on it that completes anything.
describe("the Carry screen shows one thing at a time", () => {
  const carry = () => read("app/(tabs)/index.tsx");

  it("shows exactly one card at a time", () => {
    // A pager now, where there was none — but the guarantee is the same one,
    // reached differently: every page is the MEASURED viewport height, so a
    // swipe lands square on one quote and the next never peeks in beside it.
    // "No pager" was how this was achieved before, not what was being promised.
    const src = carry();
    expect(src).toContain("<QuoteCard");
    expect(src).toContain("pagingEnabled");
    expect(src).toMatch(/const pageH = viewportH \|\| 1;/);
    expect(src).toMatch(/style=\{\{ height: pageH \}\}/);
    // Still no horizontal carousel and no card-deck of its own.
    expect(src).not.toContain("horizontal");
    expect(src).not.toContain("CarryPage");
  });

  it("centres the words, with the kind as a heading above them", () => {
    const src = carry();
    const page = src.slice(src.indexOf("function QuoteCard"), src.indexOf("const makeStyles"));
    // The kind is drawn first: a small heading that says what is about to be
    // read, so the reader arrives at the sentence knowing how to take it.
    expect(page.indexOf("S.kind,")).toBeLessThan(page.indexOf("S.prompt,"));
    // The gap sits under the label, between it and the words.
    expect(src).toMatch(/kind: \{[\s\S]{0,120}marginBottom: 28/);
    expect(src).not.toMatch(/kind: \{[\s\S]{0,120}marginTop/);
    // Small, uppercase-by-content, letter-spaced, and well under the text.
    expect(src).toMatch(/kind: \{[\s\S]{0,120}fontSize: 10,/);
    expect(src).toMatch(/kind: \{[\s\S]{0,120}letterSpacing: 2,/);
    expect(src).toMatch(/prompt: \{[\s\S]{0,120}fontSize: 27/);
    // A screen reader hears it in the order it is drawn — the heading, where
    // in the day's stack this is, the quote, then who said it. The position is
    // spoken because the counter is the sighted half of the same fact.
    expect(page).toContain("${WORDS_TO_CARRY_COPY.label}. ${position} of ${total}. ${quote.text} ${quote.speaker}.");
    expect(src).toMatch(/page: \{[\s\S]{0,40}justifyContent: "center", alignItems: "center"/);
  });

  it("keeps the identity above every prompt, and never moves it", () => {
    const src = carry();
    // In the header — outside the pager — so it is on screen for every prompt
    // rather than travelling with one of them.
    expect(src).toMatch(/S\.header[\s\S]{0,200}identity\.toUpperCase\(\)/);
    expect(src).toContain("headerIdentity");
    // Subtle: the reason for the screen, not the content of it.
    expect(src).toMatch(/headerIdentity: \{[\s\S]{0,140}color: c\.mutedForeground/);
  });

  it("says nothing about swiping, because there is nowhere to swipe", () => {
    const src = carry();
    expect(src).not.toContain("chevron-up");
    expect(src).not.toContain("CARRY_COPY.swipe");
    // The speaker takes the place the position counter had: the one line
    // under the words, and it is part of the content rather than a control.
    expect(src).toMatch(/\{`\u2014 \$\{quote\.speaker\}`\}/);
  });

  it("gives the identity eight to ten prompts", () => {
    for (const word of IDENTITY_WORDS) {
      const n = feed(word).length;
      expect({ word, inRange: n >= 8 && n <= 10, n }).toMatchObject({ word, inRange: true });
    }
  });

  it("uses no heavy cards — the words are the design", () => {
    const styles = carry();
    const block = styles.slice(styles.indexOf("page: {"), styles.indexOf("kind: {"));
    for (const heavy of ["shadowOpacity", "elevation", "borderRadius", "borderWidth"]) {
      expect({ heavy, present: block.includes(heavy) }).toEqual({ heavy, present: false });
    }
  });

  it("takes its quotes from the library, and invents nothing", () => {
    const src = carry();
    expect(src).toMatch(/wordsToCarryStack\(dateKey, identity, STACK_SIZE\)/);
    // The identity selects the pool the quote is drawn from.
    expect(src).toContain("today?.identity");
    for (const invented of ["Math.random", "identityPiecesFor", "THEME_CARRY", "carryFeedFor"]) {
      expect({ invented, present: src.includes(invented) })
        .toEqual({ invented, present: false });
    }
  });

  it("needs no empty state, because the day always has a quote", () => {
    // "Nothing to carry yet." existed because the feed was built from the
    // identity. The quote is chosen by the date, so it is always there.
    expect(carry()).not.toContain("Nothing to carry yet.");
  });

  it("completes nothing — there is no step to advance here", () => {
    const src = code("app/(tabs)/index.tsx");
    for (const writes of ["save(", "advance(", "withLived", "recordActivity"]) {
      expect({ writes, present: src.includes(writes) }).toEqual({ writes, present: false });
    }
  });
});

// ── 7b. Keeping one, and passing one on ─────────────────────────────────────
describe("a prompt can be kept or passed on", () => {
  const carry = () => read("app/(tabs)/index.tsx");
  const card = (identity = "Patient") => feed(identity)[0];

  it("saves the words, their citation, and the identity they were for", () => {
    const at = new Date("2026-08-15T11:30:00.000Z");
    const saved = savedCarryFor(card(), "Patient", at);
    expect(saved).toMatchObject({
      id: card().id, kind: card().kind, label: card().label,
      text: card().text, identity: "Patient",
      savedAt: "2026-08-15T11:30:00.000Z",
    });
  });

  it("adds no citation, now that no card carries one", () => {
    expect(savedCarryFor(card(), "Patient", new Date())).not.toHaveProperty("reference");
  });

  it("toggles: a second tap removes it", () => {
    const at = new Date("2026-08-15T11:30:00.000Z");
    const one = toggleSavedCarry({}, card(), "Patient", at);
    expect(Object.keys(one)).toEqual([card().id]);
    expect(toggleSavedCarry(one, card(), "Patient", at)).toEqual({});
  });

  it("saves the same words once, however they were reached", () => {
    // Content-addressed ids: the same words are the same saved entry, whatever
    // day they were drawn on or which object carries them.
    const today = feed("Patient", "2026-08-12")[0];
    const rebuilt = { ...today, id: carryPieceId(today.kind, today.text) };
    expect(rebuilt.id).toBe(today.id);
    const saved = toggleSavedCarry({}, today, "Patient", new Date());
    expect(toggleSavedCarry(saved, rebuilt, "Patient", new Date())).toEqual({});
  });

  it("gives the same words the same id on any day", () => {
    // Patient rotates through 24 pieces, so a card need not recur tomorrow —
    // but whenever it does, it is the entry that was already saved.
    const seen = new Map<string, string>();
    for (const day of ["2026-08-12", "2026-08-15", "2026-09-02", "2026-11-30"]) {
      for (const card of feed("Patient", day)) {
        const known = seen.get(card.text);
        if (known) expect({ text: card.text, id: card.id }).toEqual({ text: card.text, id: known });
        seen.set(card.text, card.id);
      }
    }
    expect(seen.size).toBeGreaterThan(9);
  });

  it("gives an id that no reorder or renumbering can move", () => {
    // Positional ids were the bug this replaced: carry_thought_3 points at a
    // different sentence the moment the running order changes.
    for (const word of IDENTITY_WORDS) {
      for (const c of feed(word)) {
        expect({ word, id: c.id })
          .toEqual({ word, id: carryPieceId(c.kind, c.text) });
      }
    }
  });

  it("lists what was kept, newest first", () => {
    const a = savedCarryFor(card(), "Patient", new Date("2026-08-12T09:00:00.000Z"));
    const b = savedCarryFor(feed("Kind")[0], "Kind", new Date("2026-08-15T09:00:00.000Z"));
    expect(savedCarryList({ [a.id]: a, [b.id]: b }).map(s => s.identity))
      .toEqual(["Kind", "Patient"]);
  });

  it("shares the card and the identity — and nothing else", () => {
    const text = carryShareText(card(), "Patient");
    expect(text).toContain(card().text);
    expect(text).toContain("Becoming Patient today.");
    expect(text).toContain("Becoming+");
    // A shared card carries no day record with it.
    for (const priv of ["livedAt", "reflection", "actionId"]) {
      expect(text.includes(priv)).toBe(false);
    }
  });

  it("wires both controls to the prompt on screen", () => {
    const src = carry();
    expect(src).toContain("bookmark-outline");
    expect(src).toContain("share-outline");
    // One of each — the pair was moved, not duplicated.
    expect((src.match(/onPress=\{onShare\}/g) ?? []).length).toBe(1);
    expect((src.match(/onPress=\{onSave\}/g) ?? []).length).toBe(1);
    // Both act on today's quote, and the bookmark reports the state of THAT
    // quote rather than of the screen.
    expect(src).toMatch(/toggle\(saveCard, null\)/);
    expect(src).toMatch(/quoteShareText\(quote\)/);
    expect(src).toMatch(/const isSaved  = !!\(saveCard && saved\[saveCard\.id\]\)/);
    // No identity travels with a quote: it was not carried for a word.
    expect(src).not.toMatch(/toggle\([a-zA-Z]+, identity\)/);
  });

  it("stores saved prompts where a reset will find them", () => {
    expect(BECOMING_LOCAL_KEYS).toContain(CARRY_SAVED_KEY);
  });
});

// ── 7c. Carry is where the app opens ────────────────────────────────────────
describe("Carry is the index route", () => {
  it("is what \"/\" resolves to", () => {
    expect(fs.existsSync(path.join(__dirname, "..", "app/(tabs)/index.tsx"))).toBe(true);
    const src = code("app/(tabs)/index.tsx");
    expect(src).toContain("wordsToCarryStack");
    expect(src).toContain("export default function CarryScreen");
  });

  it("needs no rule to be reached — it is the route", () => {
    // The daily rule can only move a launch INTO the Foundation. Carry is
    // where a launch already is, and nothing can keep the user from it.
    const routing = read("lib/startupRouting.ts");
    expect(routing).toContain('destination: "stay"');
    expect(routing).not.toContain('destination: "carry"');
  });

  it("is opened over, not replaced, when the day is unfinished", () => {
    // A push keeps Carry mounted underneath, so dismissing the Foundation
    // returns to the card they were on rather than rebuilding the screen.
    expect(code("app/_layout.tsx")).toMatch(/router\.push\("\/today"/);
    expect(code("app/_layout.tsx")).not.toMatch(/router\.replace\("\/today"/);
  });

  it("lands there from GO LIVE IT", () => {
    const src = code("app/today.tsx");
    const onLive = src.slice(src.indexOf("const onLive"), src.indexOf("const onFinishReflection"));
    expect(onLive).toContain("withLived(state, now)");
    expect(onLive).toContain("closeSheet();");
    expect(onLive).toContain("recordActivity()");
  });
});

// ── 8. Short enough to read in a few seconds ────────────────────────────────
describe("prompts are short", () => {
  it("keeps every written piece to a single sentence-length line", () => {
    const long = [
      ...IDENTITY_WORDS.map(w => [w, identityPiecesFor(w)] as const),
      ...Object.entries(THEME_CARRY),
    ]
      .flatMap(([key, pieces]) => pieces
        .filter(p => p.text.length > 96)
        .map(p => `${key}: ${p.text}`));
    expect(long).toEqual([]);
  });

  it("holds a full day of cards for every identity", () => {
    for (const word of IDENTITY_WORDS) {
      expect({ word, n: feed(word).length }).toEqual({ word, n: 9 });
    }
  });

  it("does not repeat itself within a day", () => {
    for (const word of IDENTITY_WORDS) {
      const kinds = feed(word).map(c => c.kind);
      // No kind twice in a row: the running order alternates on purpose.
      const runs = kinds.filter((k, i) => i > 0 && k === kinds[i - 1]);
      expect({ word, runs }).toEqual({ word, runs: [] });
    }
  });
});

// ── 6. The Lock Screen says what the app says ───────────────────────────────
describe("the widget carries the same prompts", () => {
  const day = (over: Partial<TodayState> = {}): TodayState =>
    ({ date: DAY, step: "living", ...over });

  it("takes its prompts from the app's own feed", () => {
    const prompts = carryPromptsFor({ identity: "Courageous", dateKey: DAY });
    const shown = new Set(texts(feed("Courageous")));
    expect(prompts.length).toBe(CARRY_PROMPT_HOURS.length);
    for (const p of prompts) expect(shown.has(p.text)).toBe(true);
    expect(prompts.map(p => p.hour)).toEqual(CARRY_PROMPT_HOURS);
  });

  it("carries no Scripture, because the feed has none", () => {
    for (const p of carryPromptsFor({ identity: "Courageous", dateKey: DAY })) {
      // No citation, and no verse — the widget shows Becoming+'s own lines.
      expect(p.text).not.toMatch(/\w+ \d+:\d+/);
    }
  });

  it("shows the morning's truth first, then each prompt in turn", () => {
    let s = withIdentity(day(), "Courageous");
    s = withCarryTruth(s, "The small choice is the whole thing.", "Courageous");
    const prompts = carryPromptsFor({ identity: "Courageous", dateKey: DAY });
    const snap = widgetSnapshotFor(s, DAY, prompts);

    expect(widgetLines(snap, 7).body).toBe("The small choice is the whole thing.");
    expect(widgetLines(snap, prompts[0].hour).body).toBe(prompts[0].text);
    // Late in the evening it is the last one, not a replay of the first.
    expect(widgetLines(snap, 23).body).toBe(prompts.at(-1)!.text);
    expect(activeCarryPrompt(snap, 0)).toBeNull();
  });

  it("carries no prompt for a day with no identity", () => {
    const prompts = carryPromptsFor({ identity: "Courageous", dateKey: DAY });
    expect(widgetSnapshotFor(day(), DAY, prompts).carry).toEqual([]);
  });

  it("is scheduled by the app, and only read by the widget", () => {
    // Every hour is decided in JavaScript and shipped in the snapshot; the
    // extension picks the line whose hour has passed and derives nothing.
    const swift = read("targets/widget/index.swift");
    expect(swift).toContain("struct CarryPrompt: Codable");
    expect(swift).toContain("func line(atHour hour: Int)");
    expect(swift).toContain("prompt.hour <= hour");
    expect(swift).not.toContain("CARRY_PROMPT_HOURS");
    // Still one snapshot, still refreshed at midnight.
    expect(swift).toContain("policy: .after(midnight)");
  });

  it("is assembled where the day is written, from one feed", () => {
    expect(code("lib/widgetBridge.ts")).toContain("carryPromptsFor");
    // And not inside the snapshot, which reports and never selects.
    expect(code("lib/widgetSnapshot.ts")).not.toContain("carryPromptsFor");
    expect(code("lib/widgetSnapshot.ts")).not.toContain("carryFeedFor");
  });
});

// ── 7. It is not a general motivation feed ──────────────────────────────────
describe("nothing here is generic", () => {
  it("has no pool that any identity can reach", () => {
    const src = code("lib/carryFeed.ts");
    // Both tables are keyed — by identity, or by the themes the identity
    // resolves to. There is no ungated list to fall into.
    expect(src).toContain("identityPiecesFor(");
    expect(src).toContain("THEME_CARRY[t]");
    expect(src).toContain("carryThemesFor");
  });

  it("draws its themes from the same matcher RECEIVE uses", () => {
    for (const word of IDENTITY_WORDS) {
      expect({ word, themes: carryThemesFor(word) })
        .toEqual({ word, themes: [...IDENTITY_THEMES[word]] });
    }
  });

  it("uses only the themes the identity leads with", () => {
    // The tail of an identity's theme list is what it merely touches. Content
    // from there stops sounding like the word the user chose.
    const seed = 0;
    for (const word of ["Kind", "Focused", "Faithful"] as const) {
      const tail = IDENTITY_THEMES[word].slice(3);
      const tailText = new Set(tail.flatMap(t => THEME_CARRY[t].map(p => p.text)));
      const own = new Set(identityPiecesFor(word).map(p => p.text));
      for (const piece of carryPiecesFor(word, seed)) {
        if (own.has(piece.text)) continue;
        expect({ word, text: piece.text, fromTail: tailText.has(piece.text) })
          .toEqual({ word, text: piece.text, fromTail: false });
      }
    }
  });
});

// ── The PRACTICE → TIP rename ───────────────────────────────────────────────
describe("PRACTICE is now TIP", () => {
  it("labels it TIP, and nothing is labelled PRACTICE", () => {
    expect(CARRY_LABELS.tip).toBe("TIP");
    for (const word of IDENTITY_WORDS) {
      const labels = new Set(feed(word).map(c => c.label));
      expect({ word, practice: labels.has("PRACTICE") }).toEqual({ word, practice: false });
      expect({ word, tip: labels.has("TIP") }).toEqual({ word, tip: true });
    }
  });

  it("kept every piece of content and all of the logic", () => {
    // A rename, not a rewrite: same count, same words, same place in the order.
    // Every identity still has tips, in whichever table holds it.
    for (const word of IDENTITY_WORDS) {
      const tips = identityPiecesFor(word).filter(p => p.kind === "tip");
      expect({ word, some: tips.length >= 2 }).toEqual({ word, some: true });
    }
    for (const word of IDENTITY_WORDS) {
      const tips = feed(word).filter(c => c.kind === "tip");
      expect({ word, n: tips.length }).toEqual({ word, n: 3 });
    }
    expect(read("lib/carryFeed.ts")).toContain('"thought", "tip", "speak_life",');
  });

  it("does not lose a heart that was saved under the old name", () => {
    // The id is content-addressed as carry_<kind>_<hash>, so renaming the kind
    // renames the id — and a saved card is stored under it.
    const old = {
      carry_practice_abc: {
        id: "carry_practice_abc", kind: "practice" as never, label: "PRACTICE",
        text: "Let someone finish a sentence you could have finished for them.",
        identity: "Patient", savedAt: "2026-08-15T09:00:00.000Z",
      },
    };
    const migrated = migrateSavedCarry(old);
    expect(Object.keys(migrated)).toEqual(["carry_tip_abc"]);
    expect(migrated.carry_tip_abc).toMatchObject({
      id: "carry_tip_abc", kind: "tip", label: "TIP",
      text: old.carry_practice_abc.text, identity: "Patient",
      savedAt: "2026-08-15T09:00:00.000Z",
    });
  });

  it("matches the id the feed would build today", () => {
    // The words did not change, so the hash did not: a migrated entry is the
    // entry the new id would have produced anyway.
    const tip = feed("Patient").find(c => c.kind === "tip")!;
    const asOldId = `carry_practice_${tip.id.slice("carry_tip_".length)}`;
    const migrated = migrateSavedCarry({
      [asOldId]: { ...savedCarryFor(tip, "Patient", new Date()), id: asOldId,
                   kind: "practice" as never, label: "PRACTICE" },
    });
    expect(Object.keys(migrated)).toEqual([tip.id]);
  });

  it("leaves everything else alone, and runs clean twice", () => {
    const thought = feed("Patient").find(c => c.kind === "thought")!;
    const entry = savedCarryFor(thought, "Patient", new Date("2026-08-15T09:00:00.000Z"));
    const once = migrateSavedCarry({ [entry.id]: entry });
    expect(once).toEqual({ [entry.id]: entry });
    expect(migrateSavedCarry(once)).toEqual(once);
  });
});
