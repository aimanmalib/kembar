// Round 1 deck guard (ADR 0019): the committed PDF is the one
// the tool generated from deck/kandungan.json, it stays within 12 slides, and
// it only uses our own screenshots from deck/img/.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";

type Slide = { jenis: string; tajuk: string; gambar?: string; kriteria?: string; kaki?: string[]; angka?: { nilai: string }[] };
type Content = { sumber: string[]; slaid: Slide[] };

const content = JSON.parse(
  readFileSync("deck/kandungan.json", "utf8"),
) as Content;
const record = JSON.parse(readFileSync("deck/JANA.json", "utf8")) as {
  sha256_pdf: string;
  slaid: number;
};

describe("round 1 deck", () => {
  it("matches the generated record (regenerate with pakej dek after editing)", () => {
    const sha = createHash("sha256")
      .update(readFileSync("docs/deck.pdf"))
      .digest("hex");
    expect(sha).toBe(record.sha256_pdf);
    expect(record.slaid).toBe(content.slaid.length);
  });

  it("has at most 12 slides, and the cover sends each criterion to its slides", () => {
    expect(content.slaid.length).toBeLessThanOrEqual(12);
    const map = content.slaid[0]?.kaki?.find((l) => l.startsWith("Where to look.")) ?? "";
    const listed = [...map.matchAll(/([A-Z][\w&\- ]+): ([\d, to]+)\./g)].flatMap(([, name, where]) => {
      const n = (where as string).match(/\d+/g)?.map(Number) ?? [];
      const all = where?.includes("to") ? Array.from({ length: (n[1] as number) - (n[0] as number) + 1 }, (_, i) => (n[0] as number) + i) : n;
      return all.map((slide) => [slide, name]);
    });
    const real = content.slaid.flatMap((s, i) => (s.kriteria ? [[i + 1, s.kriteria]] : []));
    expect(real).toHaveLength(content.slaid.length - 1);
    expect(listed.sort((a, b) => Number(a[0]) - Number(b[0]))).toEqual(real);
  });

  // A glyph mapped to U+0000 is copied as nothing: "first" became "rst" (joined letters in the diagrams).
  it("has a PDF whose every glyph can be copied as text", () => {
    const pdf = readFileSync("docs/deck.pdf");
    const maps: string[] = [];
    for (let at = pdf.indexOf("stream\n"); at >= 0; ) {
      const end = pdf.indexOf("endstream", at);
      if (end < 0) break;
      try {
        const body = inflateSync(pdf.subarray(at + 7, end)).toString("latin1");
        if (body.includes("beginbfchar") || body.includes("beginbfrange")) maps.push(body);
      } catch {
        // Not a compressed stream (a picture).
      }
      at = pdf.indexOf("stream\n", end + 9);
    }
    expect(maps.length).toBeGreaterThan(0);
    expect(maps.flatMap((m) => m.match(/<[0-9A-F]+> <0000>/gi) ?? [])).toEqual([]);
  });

  it("states the test numbers of the report", () => {
    const report = JSON.parse(readFileSync("laporan/gerbang.json", "utf8")) as {
      unit: { passed: number };
      e2e: { passed: number; axe: { views: number } };
    };
    const shown = content.slaid.flatMap((s) => s.angka ?? []).map((a) => a.nilai);
    for (const n of [report.unit.passed, report.e2e.passed, report.e2e.axe.views]) expect(shown).toContain(String(n));
  });

  it("only uses our own images that exist in deck/img", () => {
    const images = content.slaid.flatMap((s) => (s.gambar ? [s.gambar] : []));
    expect(images.length).toBeGreaterThan(0);
    for (const img of images) {
      expect(img).toMatch(/^img\/[a-z0-9-]+\.(jpg|png|svg)$/);
      expect(img).not.toMatch(/clone-keep|rujukan|reference/);
      expect(existsSync(`deck/${img}`)).toBe(true);
    }
  });

  it("takes its numbers from files that exist in the repo", () => {
    for (const file of content.sumber) expect(existsSync(file)).toBe(true);
  });
});
