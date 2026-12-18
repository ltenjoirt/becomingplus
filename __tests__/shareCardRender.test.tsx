/**
 * The card, rendered.
 *
 * The layout module proves the arithmetic; this proves the SVG actually carries
 * it — the right heading, the wrapped affirmation, the brand line, on a
 * near-black square — and that it never appears in the visible layout.
 */
import React from "react";
import renderer, { act, type ReactTestInstance } from "react-test-renderer";
import { StyleSheet } from "react-native";

jest.useFakeTimers();

import { ShareCardImage, type ShareCardHandle } from "../components/ShareCardImage";
import {
  CARD_SIZE, CARD_COLORS, CARD_BRAND, layoutCard,
  affirmationCard, verseCard, dayCard, layoutRows, statementCard,
} from "../lib/shareCard";

const TEXT = "I am becoming more present with the people in front of me.";

const flat = (c: any): string =>
  Array.isArray(c) ? c.map(flat).join("") : c == null || typeof c === "object" ? "" : String(c);

function render(spec = affirmationCard(TEXT)) {
  const ref = React.createRef<ShareCardHandle>();
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<ShareCardImage ref={ref} spec={spec} />); });
  return { tree, ref };
}
const svgTexts = (t: renderer.ReactTestRenderer) =>
  t.root.findAll((n: ReactTestInstance) => {
    const name = typeof n.type === "string" ? n.type : (n.type as any)?.displayName ?? "";
    return /Text/.test(String(name));
  }, { deep: true }).map((n) => flat(n.props.children)).filter(Boolean);

describe("the shared card", () => {
  it("draws a 1080 square on the near-black ground", () => {
    const { tree } = render();
    const rects = tree.root.findAll((n: ReactTestInstance) =>
      n.props?.fill === CARD_COLORS.background, { deep: true });
    expect(rects.length).toBeGreaterThan(0);
    expect(rects[0].props.width).toBe(CARD_SIZE);
    expect(rects[0].props.height).toBe(CARD_SIZE);
  });

  it("carries the heading, the affirmation and the brand", () => {
    const t = svgTexts(render().tree);
    expect(t).toContain("SPEAK LIFE");
    expect(t).toContain(CARD_BRAND);
    // Every wrapped line of the affirmation is present, in order.
    const lines = layoutCard(TEXT).lines;
    for (const l of lines) expect(t).toContain(l);
    expect(t.join(" ")).toContain("I am becoming more present");
  });

  it("colours the heading muted blue and the affirmation white", () => {
    const { tree } = render();
    const byFill = (fill: string) => tree.root.findAll(
      (n: ReactTestInstance) => n.props?.fill === fill, { deep: true });
    expect(byFill(CARD_COLORS.heading).length).toBeGreaterThan(0);
    expect(byFill(CARD_COLORS.affirmation).length).toBeGreaterThan(0);
  });

  it("centres every line of text", () => {
    const { tree } = render();
    const anchored = tree.root.findAll(
      (n: ReactTestInstance) => n.props?.textAnchor === "middle", { deep: true });
    expect(anchored.length).toBeGreaterThanOrEqual(3);   // heading + line(s) + brand
  });

  it("shows nothing but the card — no controls, no chrome", () => {
    const t = svgTexts(render().tree);
    for (const chrome of ["Share", "Save", "Settings", "Back"]) {
      expect({ chrome, present: t.includes(chrome) }).toEqual({ chrome, present: false });
    }
  });

  it("is never part of the visible layout", () => {
    const { tree } = render();
    const host = tree.root.findAll(
      (n: ReactTestInstance) => typeof n.type === "string" && !!n.props?.style, { deep: true })
      .map((n) => StyleSheet.flatten(n.props.style) as any)
      .find((st) => st?.opacity === 0);
    expect(host).toBeTruthy();
    expect(host.position).toBe("absolute");
    expect(host.left).toBeLessThan(-1000);
  });

  it("exports null rather than throwing when the native view cannot", async () => {
    // Under the test renderer there is no native SVG view, so toDataURL either
    // is absent or never calls back — the same shape as a real failure. Either
    // way the promise must settle, so the caller can fall back to text rather
    // than hanging on the Share button.
    const { ref } = render();
    let out: string | null | undefined;
    await act(async () => {
      const p = ref.current!.toPng().then((v) => { out = v; });
      // Release the safety timeout that settles a callback which never comes.
      jest.advanceTimersByTime(5000);
      await p;
    });
    expect(out).toBeNull();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// One renderer, three kinds of card.
//
// The reason these share a component: three screens each drawing their own
// graphic is three graphics that drift apart. The spec differs; the square, the
// palette, the branding and the export path do not.
// ─────────────────────────────────────────────────────────────────────────────

describe("every shareable card", () => {
  const SPECS = [
    ["affirmation", affirmationCard(TEXT)],
    ["verse",       verseCard("Let every man be swift to hear.", "James 1:19")],
    ["day",         dayCard([
      { label: "YOU'RE BECOMING", value: "Patient" },
      { label: "SCRIPTURE", value: "Proverbs 14:29" },
    ], "29 August 2026")],
  ] as const;

  it.each(SPECS)("draws %s on the same 1080 square", (_name, spec) => {
    const { tree } = render(spec);
    const rect = tree.root.findAll(
      (n: ReactTestInstance) => n.props?.fill === CARD_COLORS.background, { deep: true })[0];
    expect(rect.props.width).toBe(CARD_SIZE);
    expect(rect.props.height).toBe(CARD_SIZE);
  });

  it.each(SPECS)("brands %s and shows its heading", (_name, spec) => {
    const t = svgTexts(render(spec).tree);
    expect(t).toContain(CARD_BRAND);
    expect(t).toContain(spec.heading);
  });

  it.each(SPECS)("keeps app chrome off %s", (_name, spec) => {
    const t = svgTexts(render(spec).tree);
    for (const chrome of ["Share", "Save", "Settings", "Back", "Continue"]) {
      expect({ chrome, present: t.includes(chrome) }).toEqual({ chrome, present: false });
    }
  });

  it("puts the verse's citation on the card, under the words", () => {
    const spec = verseCard("Let every man be swift to hear.", "James 1:19");
    const t = svgTexts(render(spec).tree);
    expect(t).toContain("James 1:19");
    expect(t.join(" ")).toContain("swift to hear");
  });

  it("lays a day out as labelled rows", () => {
    const spec = dayCard([
      { label: "YOU'RE BECOMING", value: "Patient" },
      { label: "CARRYING", value: "I don't have to react immediately." },
    ], "29 August 2026");
    const t = svgTexts(render(spec).tree);
    expect(t).toContain("YOU'RE BECOMING");
    expect(t).toContain("Patient");
    expect(t).toContain("CARRYING");
    expect(t).toContain("29 AUGUST 2026");
  });

  it("keeps every row on the square", () => {
    const rows = Array.from({ length: 4 }, (_, i) => ({
      label: `LABEL ${i}`, value: "A reasonably long value that has to wrap somewhere sensible.",
    }));
    const l = layoutRows(rows);
    for (const r of l.rows) {
      expect(r.labelY).toBeGreaterThan(0);
      expect(r.valueY).toBeLessThan(CARD_SIZE);
    }
    expect(l.rows[0].labelY).toBeGreaterThan(l.headingY);
    expect(l.rows[l.rows.length - 1].valueY).toBeLessThan(l.brandY);
  });
});

describe("the rendered heading matches the content type", () => {
  it.each([
    ["thought",    "THOUGHT"],
    ["tip",        "TIP"],
    ["speak_life", "SPEAK LIFE"],
    ["scripture",  "SCRIPTURE"],
    ["devotional", "DEVOTIONAL"],
    ["carry",      "CARRY"],
  ] as const)("draws %s as %s", (kind, heading) => {
    const t = svgTexts(render(statementCard(kind, "When someone is talking to you, put your phone out of reach.")).tree);
    expect(t).toContain(heading);
    expect(t).toContain(CARD_BRAND);
    // The words themselves are on the card, wrapped.
    expect(t.join(" ")).toContain("put your phone out of reach");
    // And no other kind's heading leaked onto it.
    for (const other of ["THOUGHT", "TIP", "SPEAK LIFE", "SCRIPTURE", "DEVOTIONAL", "CARRY"]) {
      if (other === heading) continue;
      expect({ other, present: t.includes(other) }).toEqual({ other, present: false });
    }
  });
});
