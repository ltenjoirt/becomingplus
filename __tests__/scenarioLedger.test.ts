import { SCENARIO_LEDGER, type Opening } from "../constants/scenarioLedger";
import { IDENTITY_DEVOTIONALS, DEVOTIONAL_PAIRS } from "../constants/identityDevotionals";

// The ledger exists so 424 devotionals do not quietly converge on the same
// half-dozen situations. Phrase-level checks cannot catch that; this can.

describe("no devotional reuses another's central story", () => {
  it("every scenario is unique", () => {
    const seen = new Map<string, string>();
    const clashes: string[] = [];
    for (const [key, entry] of Object.entries(SCENARIO_LEDGER)) {
      const prior = seen.get(entry.scenario);
      if (prior) clashes.push(`${key} reuses "${entry.scenario}" from ${prior}`);
      seen.set(entry.scenario, key);
    }
    expect(clashes).toEqual([]);
  });

  it("every ledger key names something that exists", () => {
    for (const key of Object.keys(SCENARIO_LEDGER)) {
      const [identity, verse] = key.split("/");
      if (verse) {
        expect(DEVOTIONAL_PAIRS[identity as never]?.[verse]).toBeTruthy();
      } else {
        expect(IDENTITY_DEVOTIONALS[identity as never]).toBeTruthy();
      }
    }
  });

  it("every identity devotional is logged", () => {
    for (const word of Object.keys(IDENTITY_DEVOTIONALS)) {
      expect({ word, logged: !!SCENARIO_LEDGER[word] }).toEqual({ word, logged: true });
    }
  });
});

describe("the library does not become one shape repeated", () => {
  const openings = Object.values(SCENARIO_LEDGER).map(e => e.opening);
  const count = (o: Opening) => openings.filter(x => x === o).length;

  it("uses more than one kind of opening", () => {
    const kinds = new Set(openings);
    expect(kinds.size).toBeGreaterThanOrEqual(3);
  });

  it("does not open everything on an everyday scene", () => {
    // The verse should shape the devotional, not a quota of invented scenes.
    // This is a ceiling, not a target — it fails loudly if the library drifts
    // into 424 variations of "you are standing in a kitchen".
    expect(count("everyday") / openings.length).toBeLessThan(0.9);
  });

  it("keeps biblical accounts genuinely in the mix", () => {
    expect(count("biblical")).toBeGreaterThanOrEqual(5);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Shared verses.
//
// A single passage can belong to several identities' pools — Proverbs 19:11 is
// carried by Patient and Calm, Philippians 2:3 by Humble, Compassionate and
// Respectful. Each needs a genuinely different application, not the same
// devotional with a noun swapped, and not a strained reading invented to make
// them sound different.
// ─────────────────────────────────────────────────────────────────────────────
describe("verses used by more than one identity stay distinct", () => {
  const byVerse = new Map<string, string[]>();
  for (const key of Object.keys(SCENARIO_LEDGER)) {
    const [, verse] = key.split("/");
    if (!verse) continue;
    byVerse.set(verse, [...(byVerse.get(verse) ?? []), key]);
  }
  const shared = [...byVerse.entries()].filter(([, keys]) => keys.length > 1);

  it("there are shared verses to check", () => {
    expect(shared.length).toBeGreaterThan(0);
  });

  it("no shared verse reuses a scenario across identities", () => {
    for (const [verse, keys] of shared) {
      const scenarios = keys.map(k => SCENARIO_LEDGER[k]!.scenario);
      expect({ verse, unique: new Set(scenarios).size }).toEqual({ verse, unique: keys.length });
    }
  });

  it("no shared verse repeats its concluding action", () => {
    // The "Today, …" line is where an application becomes concrete. If two
    // identities land on the same instruction, the verse was not genuinely
    // applied twice — it was applied once and relabelled.
    const closing = (text: string) => {
      const paras = text.split(/\n\n/).filter(x => x.trim());
      return (paras[paras.length - 1] ?? "").toLowerCase().replace(/[^a-z ]/g, "");
    };
    for (const [verse, keys] of shared) {
      const lines = keys.map(k => {
        const [identity, v] = k.split("/");
        return closing((DEVOTIONAL_PAIRS[identity as never]?.[v] ?? "") as string);
      });
      // Compare on six-word runs, the same standard the phrase check uses.
      const runs = lines.map(l => {
        const w = l.split(/\s+/).filter(Boolean); const set = new Set<string>();
        for (let i = 0; i + 6 <= w.length; i++) set.add(w.slice(i, i + 6).join(" "));
        return set;
      });
      for (let i = 0; i < runs.length; i++) {
        for (let j = i + 1; j < runs.length; j++) {
          const overlap = [...runs[i]!].filter(x => runs[j]!.has(x));
          expect({ verse, pair: [keys[i], keys[j]], overlap }).toEqual(
            { verse, pair: [keys[i], keys[j]], overlap: [] });
        }
      }
    }
  });
});
