import {
  CARRY_SAVED_KEY, migrateSavedCarry, savedCarryFor, toggleSavedCarry,
  removeSavedCarry, savedCarryList, savedCarryOfKind, type SavedCarryMap,
} from "../lib/carrySaved";
import { carryPieceId } from "../lib/carryFeed";
import { quoteSaveCard } from "../lib/wordsToCarry";
import { CHRISTIAN_QUOTES } from "../constants/christianQuotes";

/**
 * The saved store.
 *
 * The constraint that shaped this: data already exists on devices. The key, the
 * format and the practice-to-tip migration are untouched, so a Saved page can
 * be added without anyone losing what they kept.
 */

const card = (kind: "thought" | "tip" | "speak_life", text: string) => ({
  id: carryPieceId(kind, text), kind, label: kind.toUpperCase().replace("_", " "), text,
} as never);

const AT = new Date("2026-08-29T10:00:00.000Z");

describe("the store keeps the shape it already had", () => {
  it("still writes to the existing key", () => {
    // Changing this orphans every bookmark on every device.
    expect(CARRY_SAVED_KEY).toBe("becomingplus_carry_saved_v1");
  });

  it("still reads entries written before PRACTICE became TIP", () => {
    const legacy: SavedCarryMap = {
      "carry_practice_abc": {
        id: "carry_practice_abc", kind: "practice" as never, label: "PRACTICE",
        text: "Put your phone out of reach.", identity: "Present",
        savedAt: "2026-01-02T00:00:00.000Z",
      },
    };
    const out = migrateSavedCarry(legacy);
    expect(Object.keys(out)).toEqual(["carry_tip_abc"]);
    expect(out["carry_tip_abc"]).toMatchObject({ kind: "tip", label: "TIP" });
    // The words and everything else survive untouched.
    expect(out["carry_tip_abc"].text).toBe("Put your phone out of reach.");
    expect(out["carry_tip_abc"].identity).toBe("Present");
    expect(out["carry_tip_abc"].savedAt).toBe("2026-01-02T00:00:00.000Z");
  });

  it("leaves already-migrated entries alone", () => {
    const current: SavedCarryMap = {
      "carry_tip_abc": {
        id: "carry_tip_abc", kind: "tip", label: "TIP", text: "x",
        identity: "Patient", savedAt: "2026-08-01T00:00:00.000Z",
      },
    };
    expect(migrateSavedCarry(current)).toEqual(current);
  });
});

describe("saving every kind", () => {
  it.each(["speak_life"] as const)("saves a %s", (kind) => {
    const c = card(kind, `A ${kind} worth keeping.`);
    const saved = toggleSavedCarry({}, c, "Patient", AT);
    const entry = Object.values(saved)[0];
    expect(entry).toMatchObject({
      kind, text: `A ${kind} worth keeping.`, identity: "Patient",
      savedAt: "2026-08-29T10:00:00.000Z",
    });
  });

  it("records the identity it was carried for, and the day", () => {
    const e = savedCarryFor(card("tip", "Words."), "Present", AT);
    expect(e.identity).toBe("Present");
    expect(e.savedAt).toBe(AT.toISOString());
  });

  it("tolerates a card saved with no identity", () => {
    expect(savedCarryFor(card("tip", "Words."), null, AT).identity).toBe("");
  });

  it("saves a quote with its speaker", () => {
    const q = CHRISTIAN_QUOTES[0];
    const saved = toggleSavedCarry({}, quoteSaveCard(q), null, AT);
    const entry = Object.values(saved)[0];
    expect(entry).toMatchObject({
      kind: "quote", label: "WORDS TO CARRY", text: q.text, attribution: q.speaker,
      // No identity: a quote is not carried FOR a word, and claiming one would
      // be a connection the Saved page invented.
      identity: "",
    });
  });

  it("stores no empty attribution on things that have none", () => {
    // An undefined field written as an empty string would render as a stray
    // separator under the words on the Saved page.
    const entry = savedCarryFor(card("speak_life", "I am becoming patient."), "Patient", AT);
    expect("attribution" in entry).toBe(false);
  });

  it("keeps a quote and an affirmation apart, whatever they say", () => {
    const q = CHRISTIAN_QUOTES[0];
    const both = toggleSavedCarry(
      toggleSavedCarry({}, quoteSaveCard(q), null, AT),
      card("speak_life", q.text), "Patient", AT);
    expect(Object.keys(both)).toHaveLength(2);
    expect(savedCarryOfKind(both, "quote")).toHaveLength(1);
    expect(savedCarryOfKind(both, "speak_life")).toHaveLength(1);
  });
});

describe("duplicates cannot happen", () => {
  it("saves a quote once, however many times it comes round", () => {
    // Keyed by the quote's own id rather than by the day, so the same quote
    // saved on two different appearances is one entry.
    const q = CHRISTIAN_QUOTES[1];
    let saved = toggleSavedCarry({}, quoteSaveCard(q), null, AT);
    expect(Object.keys(saved)).toEqual([`quote_${q.id}`]);
    saved = toggleSavedCarry(saved, quoteSaveCard(q), null, new Date("2026-12-25T10:00:00Z"));
    expect(Object.keys(saved)).toHaveLength(0);
  });

  it("saves the same words once, however many times it is saved", () => {
    const c = card("speak_life", "I am becoming more present.");
    let saved = toggleSavedCarry({}, c, "Present", AT);
    expect(Object.keys(saved)).toHaveLength(1);
    // Toggling again removes it — the same id, not a second entry.
    saved = toggleSavedCarry(saved, c, "Present", AT);
    expect(Object.keys(saved)).toHaveLength(0);
    saved = toggleSavedCarry(saved, c, "Present", AT);
    expect(Object.keys(saved)).toHaveLength(1);
  });

  it("treats the same words carried for a different identity as one entry", () => {
    // The id is content-addressed, so the words decide — which is what a
    // bookmark on a piece of writing should mean.
    const c = card("tip", "Put your phone out of reach.");
    const a = toggleSavedCarry({}, c, "Present", AT);
    const b = toggleSavedCarry(a, card("tip", "Put your phone out of reach."), "Patient", AT);
    // Second toggle of the same id removes rather than duplicating.
    expect(Object.keys(b)).toHaveLength(0);
  });
});

describe("reading them back", () => {
  const many: SavedCarryMap = {
    a: { id: "a", kind: "tip", label: "TIP", text: "t", identity: "P", savedAt: "2026-08-01T00:00:00Z" },
    b: { id: "b", kind: "speak_life", label: "SPEAK LIFE", text: "s", identity: "P", savedAt: "2026-08-03T00:00:00Z" },
    c: { id: "c", kind: "thought", label: "THOUGHT", text: "h", identity: "P", savedAt: "2026-08-02T00:00:00Z" },
  };

  it("lists newest first", () => {
    expect(savedCarryList(many).map(e => e.id)).toEqual(["b", "c", "a"]);
  });

  it("filters to one kind, and back to all", () => {
    // "All" still lists the kinds the app no longer produces — they are on
    // people's devices, and a tidier filter row is not worth losing them.
    expect(savedCarryOfKind(many, "tip").map(e => e.id)).toEqual(["a"]);
    expect(savedCarryOfKind(many, "speak_life").map(e => e.id)).toEqual(["b"]);
    expect(savedCarryOfKind(many, "thought").map(e => e.id)).toEqual(["c"]);
    expect(savedCarryOfKind(many, null)).toHaveLength(3);
  });

  it("keeps the newest-first order inside a filter", () => {
    const two: SavedCarryMap = {
      x: { ...many.a, id: "x", savedAt: "2026-08-05T00:00:00Z" },
      y: { ...many.a, id: "y", savedAt: "2026-08-09T00:00:00Z" },
    };
    expect(savedCarryOfKind(two, "tip").map(e => e.id)).toEqual(["y", "x"]);
  });

  it("removes one entry and leaves the rest", () => {
    const out = removeSavedCarry(many, "b");
    expect(Object.keys(out).sort()).toEqual(["a", "c"]);
  });

  it("removing something absent changes nothing", () => {
    expect(removeSavedCarry(many, "nope")).toBe(many);
  });
});
