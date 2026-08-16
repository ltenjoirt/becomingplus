import fs from "fs";
import path from "path";
import { RELATIONSHIP_PASSAGES, relationshipPassageById } from "../constants/relationshipScripture";
import { FALLBACK_PASSAGES } from "../constants/identityScripture";
import { ALL_PASSAGES } from "../constants/proverbs";
import { anyScriptureById } from "../lib/identityScripture";
import { IDENTITY_CONTENT } from "../constants/identityContent";
import { DEFAULT_TRANSLATION_ID } from "../constants/bibleTranslations";

// ─────────────────────────────────────────────────────────────────────────────
// The relational-Scripture pool.
//
// Its WORDING was verified against a World English Bible source by hand — see
// the file header. No test can reach a source text, so what is held here is
// everything else: that the pool is well-formed, that it does not collide with
// the two pools that came before it, and that the app's straight-apostrophe
// convention cannot silently drift back to the typographic form.
// ─────────────────────────────────────────────────────────────────────────────

describe("the relational pool is well-formed", () => {
  it("carries the 36 verified passages", () => {
    expect(RELATIONSHIP_PASSAGES).toHaveLength(36);
  });

  it("gives every passage a reference, a verse, themes and WEB text", () => {
    for (const p of RELATIONSHIP_PASSAGES) {
      expect({ id: p.id, ok: /^[1-3]? ?[A-Z][a-z]+ \d+:\d+(-\d+)?$/.test(p.reference) })
        .toEqual({ id: p.id, ok: true });
      // The verse field must agree with the reference it was taken from.
      expect({ id: p.id, verse: p.verse }).toEqual({ id: p.id, verse: p.reference.split(":")[1] });
      expect({ id: p.id, themes: p.themes.length > 0 }).toEqual({ id: p.id, themes: true });
      expect({ id: p.id, text: (p.text[DEFAULT_TRANSLATION_ID] ?? "").length > 0 })
        .toEqual({ id: p.id, text: true });
      expect({ id: p.id, takeaway: p.takeaway.length > 0 }).toEqual({ id: p.id, takeaway: true });
    }
  });

  it("keeps the app's straight-apostrophe convention", () => {
    // inspiration/verse.ts was proofread and shipped straight-quoted. A curly
    // apostrophe here means someone pasted from a source without normalising,
    // and the same verse would then render two ways in one app.
    const curly = RELATIONSHIP_PASSAGES
      .filter(p => /[‘’]/.test(p.text[DEFAULT_TRANSLATION_ID] ?? ""))
      .map(p => p.id);
    expect(curly).toEqual([]);
  });

  it("writes each verse once, across all three pools", () => {
    const ids = [...ALL_PASSAGES, ...FALLBACK_PASSAGES, ...RELATIONSHIP_PASSAGES].map(p => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    // And no reference is duplicated INTO this pool from the two older ones —
    // one verse, one proofread copy.
    const older = new Set([...ALL_PASSAGES, ...FALLBACK_PASSAGES].map(p => p.reference));
    const dupes = RELATIONSHIP_PASSAGES.filter(p => older.has(p.reference)).map(p => p.reference);
    expect(dupes).toEqual([]);
  });

  it("resolves through the one resolver every other passage uses", () => {
    for (const p of RELATIONSHIP_PASSAGES) {
      expect({ id: p.id, resolved: anyScriptureById(p.id)?.reference })
        .toEqual({ id: p.id, resolved: p.reference });
    }
    expect(relationshipPassageById("nope")).toBeUndefined();
  });

  it("adds no verse nothing uses", () => {
    // A pool entry that no identity curates is dead weight nobody proofreads.
    const cited = new Set(
      Object.values(IDENTITY_CONTENT).flatMap(c => [...(c?.foundationScriptures ?? [])]),
    );
    const orphans = RELATIONSHIP_PASSAGES.filter(p => !cited.has(p.id)).map(p => p.id);
    expect(orphans).toEqual([]);
  });

  it("leaves the already-proofread pools untouched", () => {
    const read = (r: string) => fs.readFileSync(path.join(__dirname, "..", r), "utf8");
    expect(FALLBACK_PASSAGES).toHaveLength(50);
    expect(ALL_PASSAGES).toHaveLength(62);
    expect(read("constants/relationshipScripture.ts")).toContain("Verified against the World English Bible");
  });
});
