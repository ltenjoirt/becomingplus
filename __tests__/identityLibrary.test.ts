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

  it("keeps today's identity and the viewed identity as two values", () => {
    const src = code("app/(tabs)/index.tsx");
    expect(src).toContain("const committed = today.identity?.trim() ?? \"\";");
    expect(src).toContain("const [browsing, setBrowsing] = useState<string | null>(null);");
    expect(src).toContain("const identity = browsing ?? committed;");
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

  it("resets what is viewed when today's choice changes", () => {
    // A new day, or a changed mind in the morning flow, wins over browsing.
    expect(code("app/(tabs)/index.tsx"))
      .toMatch(/useEffect\(\(\) => \{ setBrowsing\(null\); \}, \[committed, dateKey\]\)/);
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

  it("makes the title tappable without turning it into a button", () => {
    const src = carry();
    expect(src).toContain("setLibraryOpen(true)");
    // Same text style as before; the Pressable adds layout and nothing else.
    expect(src).toContain("<Text style={S.headerIdentity}>{identity.toUpperCase()}</Text>");
    expect(src).toMatch(/headerTap: \{ flexDirection: "row", alignItems: "center", gap: 6 \}/);
    // A subtle cue only: press opacity and a small chevron.
    expect(src).toContain("pressed && { opacity: 0.55 }");
    expect(src).toMatch(/name="chevron-down" size=\{11\}/);
  });

  it("adds no second permanent control to the screen", () => {
    const src = carry();
    // The four-square button still does exactly one thing, and it is not this.
    expect(src).toContain('router.push("/today"');
    // One four-square control, drawn in each of Carry's two states, and
    // neither of them opens the library.
    expect((src.match(/grid-outline/g) ?? []).length).toBe(2);
    expect((src.match(/onPress=\{openFoundation\}/g) ?? []).length).toBe(2);
    expect(src).not.toMatch(/grid-outline[\s\S]{0,200}setLibraryOpen/);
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

  it("selecting one changes what is read, and closes", () => {
    expect(carry())
      .toMatch(/onSelect=\{word => \{ setBrowsing\(word\); setLibraryOpen\(false\); \}\}/);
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

// ── 5. A new identity starts at the beginning ───────────────────────────────
describe("changing the viewed identity resets the feed", () => {
  const carry = () => code("app/(tabs)/index.tsx");

  it("resets the index AND the scroll, not just one of them", () => {
    const src = carry();
    const effect = src.slice(src.indexOf("useEffect(() => {\n    setIndex(0);"));
    expect(effect).toContain("setIndex(0);");
    expect(effect).toContain("scrollY.setValue(0);");
    // The counter reading 1 / 9 while the pager sat on the ninth card would be
    // worse than not resetting at all.
    expect(effect).toContain("pager.current?.scrollTo({ y: 0, animated: false })");
  });

  it("fires on the viewed identity, and only when it changes", () => {
    const src = carry();
    // Keyed on the value the feed is built from — so opening and closing the
    // library, or reselecting the word already shown, changes nothing.
    expect(src).toMatch(/pager\.current\?\.scrollTo\(\{ y: 0, animated: false \}\);\s*\}, \[identity\]/);
    expect(src).toContain("const identity = browsing ?? committed;");
  });

  it("does not animate, because this is a different feed arriving", () => {
    expect(carry()).toContain("animated: false");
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
