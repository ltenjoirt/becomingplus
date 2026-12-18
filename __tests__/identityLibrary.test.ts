import fs from "fs";
import path from "path";
import {
  IDENTITY_LIBRARY, IDENTITY_FILTERS, IDENTITY_FILTER_LABEL,
  identitiesForFilter, libraryEntryFor,
} from "../constants/identityLibrary";
import { themesForIdentity } from "../lib/identityScripture";
import { carryFeedFor } from "../lib/carryFeed";
import { IDENTITY_WORDS } from "../constants/todayContent";

// ─────────────────────────────────────────────────────────────────────────────
// The Identity Library.
//
// Tapping the identity name at the top of Carry opens a catalogue of 28 words
// in three categories. Choosing one changes what is being READ. It never
// changes who the user said they were becoming today — that is the rule this
// file exists to hold.
// ─────────────────────────────────────────────────────────────────────────────

const read = (rel: string) => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");
const code = (rel: string) =>
  read(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const DAY = "2026-08-15";

// ── 1. The catalogue ────────────────────────────────────────────────────────
describe("the library holds 53 identities in five categories", () => {
  it("shows all 53 under ALL", () => {
    expect(IDENTITY_LIBRARY).toHaveLength(53);
    expect(identitiesForFilter("all")).toHaveLength(53);
    // No duplicates.
    expect(new Set(IDENTITY_LIBRARY.map(i => i.word)).size).toBe(53);
  });

  it("filters to the right words for each category", () => {
    expect(identitiesForFilter("faith").map(i => i.word)).toEqual([
      "Faithful", "Trusting", "Obedient", "Prayerful", "Courageous", "Hopeful",
    ]);
    expect(identitiesForFilter("character").map(i => i.word)).toEqual([
      "Patient", "Kind", "Humble", "Honest", "Disciplined",
      "Gentle", "Grateful", "Content", "Generous", "Wise",
      "Peaceful", "Joyful",
    ]);
    expect(identitiesForFilter("relationships").map(i => i.word)).toEqual([
      // The surviving original words — relational TRAITS that no role identity
      // covers. Loving, Understanding, Encouraging and Quick to Listen were
      // retired as duplicates of the roles below; Servant-Hearted became
      // Servant Leader and moved to WORK & PURPOSE.
      "Compassionate", "Present", "Helpful", "Respectful", "Slow to Anger",
      // The thirteen ROLE identities added with the RELATIONSHIPS category.
      "Better Husband", "Better Wife", "Better Father", "Better Mother",
      "Better Son", "Better Daughter", "Better Brother", "Better Sister",
      "Better Friend", "Better Listener", "Better Communicator",
      "More Forgiving", "More Encouraging",
    ]);
    expect(identitiesForFilter("work").map(i => i.word)).toEqual([
      "Hardworking", "Focused", "Responsible", "Reliable", "Productive",
      "Prepared", "Teachable", "Excellent", "Good Steward", "Servant Leader",
      "Purposeful",
    ]);
    expect(identitiesForFilter("mindset").map(i => i.word)).toEqual([
      "Resilient", "Self-Aware", "Adaptable",
      "Confident", "Calm", "Self-Controlled",
    ]);
    // The five categories account for every word, once.
    const grouped = (["faith", "character", "relationships", "work", "mindset"] as const)
      .flatMap(f => identitiesForFilter(f));
    expect(grouped).toHaveLength(53);
  });

  it("offers ALL first, then the five categories", () => {
    expect(IDENTITY_FILTERS)
      .toEqual(["all", "faith", "character", "relationships", "work", "mindset"]);
    expect(Object.values(IDENTITY_FILTER_LABEL))
      .toEqual(["ALL", "FAITH", "CHARACTER", "RELATIONSHIPS", "WORK & PURPOSE", "MINDSET"]);
  });

  it("gives every one of them real, identity-anchored content", () => {
    // A word with no themes would fall through to the generic pool, which is
    // the one thing Carry content may never do.
    for (const { word } of IDENTITY_LIBRARY) {
      expect({ word, themes: themesForIdentity(word).length > 0 })
        .toEqual({ word, themes: true });
      expect({ word, cards: carryFeedFor({ identity: word, dateKey: DAY }).length })
        .toEqual({ word, cards: 9 });
    }
  });

  it("carries no decoration", () => {
    const src = read("constants/identityLibrary.ts");
    // eslint-disable-next-line no-control-regex
    expect(src).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
  });
});

// ── 2. It is not the BECOME wheel ───────────────────────────────────────────
describe("browsing is separate from choosing", () => {
  it("leaves the morning wheel's list untouched", () => {
    // The identity-selection flow offers its own forty words and was not
    // changed. Twenty-one of them are also in the library; seven library words
    // are browse-only.
    // The FAITH category is now fully selectable — each of its six earned the
    // picker entry by having its own four pools, LIVE actions and Speak Life
    // line. Character and Relationships still hold the browse-only words.
    const browseOnly = IDENTITY_LIBRARY
      .filter(i => !(IDENTITY_WORDS as readonly string[]).includes(i.word))
      .map(i => i.word);
    // FAITH and CHARACTER are fully selectable; only Relationships still holds
    // browse-only words.
    // Every library word is now selectable — WORK & PURPOSE made the last
    // browse-only word (Servant-Hearted -> Servant Leader) a picker entry.
    expect(browseOnly).toEqual([]);
    for (const word of [
      ...identitiesForFilter("faith"), ...identitiesForFilter("character"),
      ...identitiesForFilter("relationships"), ...identitiesForFilter("work"),
    ].map(i => i.word)) {
      expect({ word, selectable: (IDENTITY_WORDS as readonly string[]).includes(word) })
        .toEqual({ word, selectable: true });
    }
  });

  it("no longer browses on the main screen, because there is nothing to browse", () => {
    // Browsing existed so a different word's FEED could be read without
    // committing to it. Words to Carry is the same quote whoever the user is
    // becoming, so a browsed identity would change nothing on screen — and a
    // control that appears to do something and does not is worse than none.
    const src = code("app/(tabs)/index.tsx");
    expect(src).toContain("const identity = today?.identity?.trim() ?? \"\";");
    expect(src).not.toContain("setBrowsing");
    expect(src).not.toContain("IdentityLibrary");
  });

  it("never writes a browsed identity to the day record", () => {
    const src = code("app/(tabs)/index.tsx");
    // The screen has no way to save a day at all.
    for (const write of ["withIdentity", "save(", "useToday().save"]) {
      expect({ write, present: src.includes(write) }).toEqual({ write, present: false });
    }
    // And the library component cannot reach the day either.
    const lib = code("components/IdentityLibrary.tsx");
    for (const reach of ["useToday", "TodayContext", "withIdentity"]) {
      expect({ reach, present: lib.includes(reach) }).toEqual({ reach, present: false });
    }
  });

  it("shows today's committed word, and only that", () => {
    // With browsing gone there is one identity on this screen: the one on the
    // day record. Nothing can put a different word in the header.
    const src = code("app/(tabs)/index.tsx");
    expect(src).toMatch(/const identity = today\?\.identity\?\.trim\(\) \?\? "";/);
    expect((src.match(/const identity = /g) ?? []).length).toBe(1);
  });

  it("lets the Foundation preview an identity without committing it", () => {
    // The Foundation feed's header opens the SAME selector Carry uses, so the
    // word can still be changed while the flow is being read. What it must not
    // do is write that choice — the identity becomes the day's only when the
    // user reaches PRACTICE.
    const today = code("app/today.tsx");
    expect(today).toContain("state.identity");
    expect(today).toContain("IdentityLibrary");
    // Preview state is local, and the selector only ever sets it.
    expect(today).toMatch(/useState<string \| null>\(null\)/);
    expect(today).toMatch(/onSelect=\{word => \{ setPreviewIdentity\(word\); setFeedPickerOpen\(false\); \}\}/);
    // The ONE place a previewed word is written, and it is the completion path.
    const commits = today.match(/withIdentity\(state, feedIdentity\)/g) ?? [];
    expect(commits.length).toBe(1);
    expect(today.slice(today.indexOf("const onPractice"))).toContain("withIdentity(state, feedIdentity)");
    // Carry's own browsing state still has nothing to do with this screen.
    expect(today).not.toContain("browsing");
    // The widget still reads the committed word, through the day record.
    expect(code("lib/widgetBridge.ts")).toContain("state.identity");
  });
});

// ── 3. The way in, and the way out ──────────────────────────────────────────
describe("the identity name opens it", () => {
  const carry = () => code("app/(tabs)/index.tsx");

  it("is opened from the Foundation, which is where changing the word means something", () => {
    // The main screen's header used to open it. That tap moved with the feed
    // it served: the Foundation's own header still opens the SAME selector,
    // and there the choice actually re-answers the day.
    expect(carry()).not.toContain("setLibraryOpen");
    const today = code("app/today.tsx");
    expect(today).toContain("setFeedPickerOpen(true)");
    expect(today).toContain("<IdentityLibrary");
  });

  it("leaves the identity on the main screen as a label, not a control", () => {
    const src = carry();
    expect(src).toContain("<Text style={S.headerIdentity}>{identity.toUpperCase()}</Text>");
    // No chevron and no press state: nothing is behind it any more, and a cue
    // suggesting otherwise would be a lie about the screen.
    expect(src).not.toMatch(/name="chevron-down"/);
    expect(src).not.toContain("headerTap");
  });

  it("adds no second permanent control to the screen", () => {
    const src = carry();
    // The four-square button still does exactly one thing, and it is not this.
    expect(src).toContain('router.push("/today"');
    expect((src.match(/grid-outline/g) ?? []).length).toBe(1);
    expect((src.match(/onPress=\{openFoundation\}/g) ?? []).length).toBe(1);
  });

  it("marks the identity being viewed", () => {
    const lib = code("components/IdentityLibrary.tsx");
    expect(lib).toContain("item.word.toLowerCase() === currentWord");
    expect(lib).toMatch(/name="checkmark"[\s\S]{0,40}colors\.purple/);
    expect(lib).toContain("isCurrent && { color: colors.purple }");
  });

  it("closes by X, by backdrop and by dragging down", () => {
    const lib = code("components/IdentityLibrary.tsx");
    expect(lib).toMatch(/name="close"/);
    expect(lib).toContain("<Pressable style={S.backdrop} onPress={close}");
    expect(lib).toContain("Gesture.Pan()");
    // The drag only takes over at the top, so the list still scrolls.
    expect(lib).toContain("atTop.current = e.nativeEvent.contentOffset.y <= 0;");
    expect(lib).toContain("!atTop.current || e.translationY <= 0) return;");
  });

  it("selecting one re-answers the Foundation, and closes", () => {
    expect(code("app/today.tsx"))
      .toMatch(/onSelect=\{word => \{ setPreviewIdentity\(word\); setFeedPickerOpen\(false\); \}\}/);
  });
});

// ── 4. One component, not 28 screens ────────────────────────────────────────
describe("the library is one reusable system", () => {
  it("renders every identity from data", () => {
    expect(fs.existsSync(path.join(__dirname, "..", "components/IdentityLibrary.tsx"))).toBe(true);
    expect(code("components/IdentityLibrary.tsx")).toContain("shown.map(item =>");
    // No per-identity screens anywhere.
    const routes = fs.readdirSync(path.join(__dirname, "..", "app"));
    for (const { word } of IDENTITY_LIBRARY) {
      const slug = word.toLowerCase().replace(/\s+/g, "-");
      expect({ word, screen: routes.includes(`${slug}.tsx`) })
        .toEqual({ word, screen: false });
    }
  });

  it("loads content by the word it is given", () => {
    // The same content engine every identity already used — nothing about the
    // feed knows the library exists.
    expect(code("lib/carryFeed.ts")).not.toContain("IDENTITY_LIBRARY");
    const a = carryFeedFor({ identity: "Prayerful", dateKey: DAY });
    const b = carryFeedFor({ identity: "Patient", dateKey: DAY });
    expect(a.map(c => c.text)).not.toEqual(b.map(c => c.text));
  });

  it("takes one entry to add an identity", () => {
    expect(libraryEntryFor("patient")?.category).toBe("character");
    expect(libraryEntryFor("Better Listener")?.category).toBe("relationships");
    expect(libraryEntryFor("Good Steward")?.category).toBe("work");
    expect(libraryEntryFor("Resilient")?.category).toBe("mindset");
    // Moved out of CHARACTER when MINDSET was built.
    expect(libraryEntryFor("Self-Controlled")?.category).toBe("mindset");
    // Retired as a duplicate of Better Listener.
    expect(libraryEntryFor("Quick to Listen")).toBeUndefined();
    expect(libraryEntryFor("Servant-Hearted")).toBeUndefined();
    expect(libraryEntryFor("Nonexistent")).toBeUndefined();
    expect(read("constants/identityLibrary.ts")).toContain("Adding an identity");
  });
});

// ── 5. A new identity starts the Foundation again ───────────────────────────
//
// This used to describe the main screen's nine-card feed. That feed is gone —
// the quote does not change with the identity — so the behaviour lives where
// the identity still selects content: the Foundation's own slides.
describe("changing the identity resets the Foundation", () => {
  const carry = () => code("app/(tabs)/index.tsx");
  const feed  = () => code("components/FoundationFeed.tsx");

  it("resets the slide AND the scroll, not just one of them", () => {
    const src = feed();
    const effect = src.slice(src.indexOf("knownIdentity.current = identity;"));
    expect(effect).toContain("setIndex(0);");
    // The dots reading 4 / 5 while the third slide is on screen would be worse
    // than not resetting at all.
    expect(effect).toContain("pager.current?.scrollTo({ y: 0, animated: false })");
  });

  it("fires on a CHANGE, and never on the first render", () => {
    const src = feed();
    // Mounting is not a change of identity. Without the guard the effect would
    // drag a resumed Foundation back to its first slide the moment it opened.
    expect(src).toMatch(/if \(knownIdentity\.current === identity\) return;/);
    expect(src).toMatch(/\}, \[identity\]\);/);
  });

  it("does not animate, because this is a different day's answer arriving", () => {
    expect(feed()).toContain("animated: false");
  });

  it("resets the main screen's stack when the identity changes", () => {
    // This used to assert the main screen had no feed to reset. It has one now
    // — the day's five quotes — so the guarantee it was really protecting has
    // to be stated rather than assumed: a new word is a different stack, and
    // BOTH the counter and the scroll offset go back to the top. Resetting one
    // without the other would leave "3 of 5" above the first quote.
    const src = carry();
    expect(src).toContain("setIndex(0);");
    expect(src).toMatch(/pager\.current\?\.scrollTo\(\{ y: 0, animated: false \}\)/);
    // Keyed on the day AND the word, so either one changing starts again.
    expect(src).toMatch(/const stackKey = `\$\{dateKey\}\|\$\{identity\}`/);
    // Still no scroll-position tracking of its own beyond the page index.
    expect(src).not.toContain("scrollY");
  });

  it("leaves the committed identity alone", () => {
    // The reset touches screen state only. Nothing here writes a day.
    const src = carry();
    expect(src).not.toContain("withIdentity");
    expect(src).not.toContain("save(");
  });

  it("gives the new identity's first card, not the old one's", () => {
    // Position resets to 0, and the cards at 0 belong to the new word.
    const patient = carryFeedFor({ identity: "Patient", dateKey: DAY });
    const obedient = carryFeedFor({ identity: "Obedient", dateKey: DAY });
    expect(obedient[0].text).not.toBe(patient[0].text);
    // Both are full feeds, so 1 / 9 is a real position in each.
    expect(patient).toHaveLength(9);
    expect(obedient).toHaveLength(9);
  });
});
