import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { importText } from "../../alat/pariti/import.ts";
import { DEFAULT_DOC, loadConfig, loadDoc } from "../../alat/pariti/io.ts";
import { escapeHtml, renderBoard } from "../../alat/pariti/papan.ts";
import { validate } from "../../alat/pariti/schema.ts";
import type { ParityDoc, ParityItem } from "../../alat/pariti/schema.ts";
import { score } from "../../alat/pariti/score.ts";

const config = loadConfig();

function item(id: string, over: Partial<ParityItem> = {}): ParityItem {
  return {
    id,
    kategori: id.charAt(0),
    berat: 1,
    keterangan: `item ${id}`,
    viewport: ["desktop"],
    status: "todo",
    bukti: { e2e: [], kita: [], rujukan: [] },
    ...over,
  };
}

const full = { e2e: ["spec > test"], kita: ["kita.png"], rujukan: ["D01"] };
const doc = (items: ParityItem[]): ParityDoc => ({
  versi: 1,
  sumber: "test",
  item: items,
});

describe("category weights", () => {
  it("are 35/25/25/15 for V/W/M/C", () => {
    const weights = Object.fromEntries(
      Object.entries(config.categories).map(([k, v]) => [k, v.weight]),
    );
    expect(weights).toEqual({ V: 35, W: 25, M: 25, C: 15 });
  });
});

describe("score", () => {
  it("does not count items without a reference capture", () => {
    const s = score(
      doc([
        item("V01", { status: "pass", bukti: { ...full, rujukan: [] } }),
        item("V02", { status: "pass", bukti: full }),
      ]),
      config,
    );
    const v = s.categories.find((c) => c.id === "V");
    expect(v?.counted).toBe(1);
    expect(v?.passed).toBe(1);
    expect(s.percent).toBe(100);
    expect(s.counted).toBe(1);
  });

  it("weights categories 35/25/25/15 in the overall percent", () => {
    const items = [
      item("V01", { status: "pass", bukti: full }),
      item("W01", { bukti: full }),
      item("M01", { status: "pass", bukti: full }),
      item("C01", { bukti: full }),
    ];
    const s = score(doc(items), config);
    expect(s.percent).toBe(60); // (35 + 25) / 100
    expect(s.coverage).toBe(100);
  });

  it("leaves unmeasured categories out of the percent but reports coverage", () => {
    const s = score(
      doc([
        item("V01", { status: "pass", bukti: full }),
        item("C01", { bukti: full }),
      ]),
      config,
    );
    expect(s.percent).toBe(70); // 35 / (35 + 15)
    expect(s.coverage).toBe(50);
  });

  it("uses item weight inside a category", () => {
    const s = score(
      doc([
        item("W01", { berat: 3, status: "pass", bukti: full }),
        item("W02", { bukti: full }),
      ]),
      config,
    );
    expect(s.categories.find((c) => c.id === "W")?.ratio).toBe(0.75);
    expect(s.percent).toBe(75);
  });

  // PRD §6.3: a pass needs an e2e test name AND our capture AND a reference id.
  // Each leg is dropped on its own so removing any one check turns a case red.
  it.each([
    // An item without a reference is not counted at all, hence a null percent.
    ["e2e test name", { e2e: [], kita: ["k.png"], rujukan: ["D01"] }, 0],
    ["our capture", { e2e: ["suite > test"], kita: [], rujukan: ["D01"] }, 0],
    [
      "reference id",
      { e2e: ["suite > test"], kita: ["k.png"], rujukan: [] },
      null,
    ],
  ] as const)(
    "does not score pass without the %s, and flags it",
    (_leg, bukti, percent) => {
      const s = score(
        doc([
          item("V01", {
            status: "pass",
            bukti: {
              e2e: [...bukti.e2e],
              kita: [...bukti.kita],
              rujukan: [...bukti.rujukan],
            },
          }),
        ]),
        config,
      );
      expect(s.passed).toBe(0);
      expect(s.percent).toBe(percent);
      expect(s.unproven).toEqual(["V01"]);
    },
  );

  it("returns null percent when nothing is counted", () => {
    expect(score(doc([item("V01")]), config).percent).toBeNull();
  });
});

describe("validate", () => {
  it("accepts a well-formed document", () => {
    expect(
      validate(doc([item("V01"), item("W01", { keadaan: ["open"] })]), config),
    ).toEqual([]);
  });

  it("rejects bad ids, categories, duplicates, statuses and viewports", () => {
    const errors = validate(
      doc([
        item("V1"),
        item("W01", { kategori: "V" }),
        item("M01"),
        item("M01"),
        item("C01", { status: "done" }),
        item("V02", { viewport: ["tablet"] }),
        item("V03", { berat: 0 }),
      ]),
      config,
    );
    const text = errors.join("\n");
    expect(text).toMatch(/V1.*id must look like V01/);
    expect(text).toMatch(/W01.*does not match kategori/);
    expect(text).toMatch(/M01.*duplicate id/);
    expect(text).toMatch(/C01.*status must be one of/);
    expect(text).toMatch(/V02.*unknown viewport tablet/);
    expect(text).toMatch(/V03.*berat must be > 0/);
  });

  it("rejects reference paths (only capture IDs are allowed)", () => {
    const errors = validate(
      doc([
        item("V01", {
          bukti: { e2e: [], kita: [], rujukan: ["dalaman/rujukan/x.png"] },
        }),
      ]),
      config,
    );
    expect(errors.join("\n")).toMatch(/capture IDs, not paths/);
  });

  it("rejects non-objects and missing items", () => {
    expect(validate(null, config)).toEqual(["document is not an object"]);
    expect(validate({ versi: 1, sumber: "x" }, config)).toContain(
      "item must be an array",
    );
  });
});

describe("latihan.json", () => {
  const { doc: rehearsal, errors } = loadDoc(DEFAULT_DOC, config);

  it("is valid", () => {
    expect(errors).toEqual([]);
  });

  it("holds exactly the 46 PRD §6.3 items with IDs V01–V15, W01–W15, M01–M10, C01–C06", () => {
    const range = (p: string, n: number) =>
      Array.from(
        { length: n },
        (_, i) => `${p}${String(i + 1).padStart(2, "0")}`,
      );
    const expected = [
      ...range("V", 15),
      ...range("W", 15),
      ...range("M", 10),
      ...range("C", 6),
    ];
    expect(rehearsal?.item.map((i) => i.id)).toEqual(expected);
  });
});

describe("importText", () => {
  it("parses one item per line", () => {
    const items = importText(
      "V01: Header height\nW02 - Checklist add\n",
      config,
    );
    expect(items.map((i) => [i.id, i.keterangan])).toEqual([
      ["V01", "Header height"],
      ["W02", "Checklist add"],
    ]);
    expect(items[0]?.status).toBe("todo");
    expect(items[0]?.viewport).toEqual(["desktop"]);
  });

  it("parses dot-separated inline lists and drops bold group headers", () => {
    const text =
      "- **V (35 %)** V01 header (height, search) · V02 drawer\n  open · V03 composer.\n- **W (25 %)** W01 create note";
    const items = importText(text, config, { viewport: ["desktop", "mobile"] });
    expect(items.map((i) => [i.id, i.keterangan])).toEqual([
      ["V01", "header (height, search)"],
      ["V02", "drawer open"],
      ["V03", "composer"],
      ["W01", "create note"],
    ]);
    expect(items[1]?.viewport).toEqual(["desktop", "mobile"]);
  });

  it("ignores unknown categories, empty descriptions and duplicates", () => {
    const items = importText("X01 nope\nV01 first\nV01 again\nV02", config);
    expect(items.map((i) => i.id)).toEqual(["V01"]);
  });

  it("produces items that validate", () => {
    const items = importText("V01 a\nM10 b\nC06 c", config);
    expect(validate(doc(items), config)).toEqual([]);
  });

  it("round-trips the rehearsal descriptions", () => {
    const { doc: rehearsal } = loadDoc(DEFAULT_DOC, config);
    const text = (rehearsal?.item ?? [])
      .map((i) => `${i.id}: ${i.keterangan}`)
      .join("\n");
    const items = importText(text, config);
    expect(items).toHaveLength(46);
    expect(items.map((i) => i.keterangan)).toEqual(
      rehearsal?.item.map((i) => i.keterangan.replace(/[.]+$/, "")),
    );
  });
});

describe("renderBoard", () => {
  it("renders a self-contained page with the score and escaped text", () => {
    const html = renderBoard(
      doc([
        item("V01", {
          status: "pass",
          bukti: full,
          keterangan: "<script>x</script>",
        }),
        item("W01"),
      ]),
      config,
      "2026-12-05T00:00:00Z",
    );
    expect(html).toContain('<p class="big">100%</p>');
    expect(html).toContain("&lt;script&gt;x&lt;/script&gt;");
    expect(html).not.toContain("<script>");
    expect(html).toContain('class="s-uncounted"');
    expect(html).not.toMatch(/https?:\/\//);
  });

  it("escapes all HTML special characters", () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe(
      "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;",
    );
  });

  it("reads the board colours from config", () => {
    const html = renderBoard(doc([]), config, "now");
    expect(html).toContain(`--accent:${config.board.colors.accent}`);
    expect(
      readFileSync(
        new URL("../../alat/pariti/config.json", import.meta.url),
        "utf8",
      ),
    ).toContain('"board"');
  });
});

describe("rehearsal references (ADR 0009)", () => {
  it("cites only help pages listed in the observation log", () => {
    const observation = readFileSync("docs/OBSERVATION.md", "utf8");
    const { doc } = loadDoc(DEFAULT_DOC, config);
    const cited = new Set((doc?.item ?? []).flatMap((i) => i.bukti.rujukan));
    expect(cited.size).toBeGreaterThan(0);
    for (const ref of cited) expect(observation, ref).toMatch(new RegExp(`^\\| ${ref} \\|`, "m"));
  });
});
