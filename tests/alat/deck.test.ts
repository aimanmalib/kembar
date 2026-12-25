// Round 1 deck guard (PRD K11, K12; ADR 0019): the committed PDF is the one
// the tool generated from deck/kandungan.json, it stays within 12 slides, and
// it only uses our own screenshots from deck/img/.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

type Slide = { jenis: string; tajuk: string; gambar?: string; kriteria?: string; angka?: { nilai: string }[] };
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

  it("has at most 12 slides and ends with the builder's proof", () => {
    expect(content.slaid.length).toBeLessThanOrEqual(12);
    expect(content.slaid.at(-1)?.kriteria).toBe("Builder Profile & Proof");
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
