import { describe, it, expect } from "vitest";
import {
  HEXAGRAMS, BY_KING_WEN, TRIGRAMS, hexagram, toBinary, linesOf, valueFromLines, upperOf, lowerOf,
  flipLine, applyChanges, hamming, neighbors, hypercubeEdges, shortestPath, searchHexagrams, castCoins,
  layeredLayout, projectionLayout, diffLines,
} from "@/lib/engines/iching";
import { mulberry32 } from "@/lib/random/prng";

describe("Yi Engine — state space", () => {
  it("has exactly 64 unique states covering 0..63", () => {
    expect(HEXAGRAMS).toHaveLength(64);
    const values = new Set(HEXAGRAMS.map((h) => h.value));
    expect(values.size).toBe(64);
    for (let v = 0; v < 64; v++) expect(values.has(v)).toBe(true);
  });

  it("has unique King Wen numbers 1..64 and unique names", () => {
    expect(new Set(HEXAGRAMS.map((h) => h.kingWen)).size).toBe(64);
    expect(new Set(HEXAGRAMS.map((h) => h.zh)).size).toBe(64);
    expect(Math.min(...HEXAGRAMS.map((h) => h.kingWen))).toBe(1);
    expect(Math.max(...HEXAGRAMS.map((h) => h.kingWen))).toBe(64);
  });

  it("has eight valid, distinct trigrams with 3-bit values", () => {
    expect(TRIGRAMS).toHaveLength(8);
    expect(new Set(TRIGRAMS.map((t) => t.value)).size).toBe(8);
    TRIGRAMS.forEach((t) => expect(t.value).toBeGreaterThanOrEqual(0));
    TRIGRAMS.forEach((t) => expect(t.value).toBeLessThan(8));
  });

  it("uses traditional bottom-up line ordering (line 1 = bit 0)", () => {
    // 复 Return (24): a single yang line at the BOTTOM, earth above thunder
    const fu = BY_KING_WEN[24];
    expect(fu.lines).toEqual([1, 0, 0, 0, 0, 0]);
    expect(fu.value).toBe(1);
    expect(toBinary(fu.value)).toBe("000001"); // displayed top line first
    // 剥 Splitting Apart (23): a single yang line at the TOP
    const bo = BY_KING_WEN[23];
    expect(bo.lines).toEqual([0, 0, 0, 0, 0, 1]);
    expect(toBinary(bo.value)).toBe("100000");
  });

  it("maps upper and lower trigrams correctly", () => {
    const tai = BY_KING_WEN[11]; // 泰: earth above heaven
    expect(tai.upper.zh).toBe("坤");
    expect(tai.lower.zh).toBe("乾");
    expect(upperOf(tai.value)).toBe(0b000);
    expect(lowerOf(tai.value)).toBe(0b111);
    const pi = BY_KING_WEN[12]; // 否: heaven above earth
    expect(pi.upper.zh).toBe("乾");
    expect(pi.lower.zh).toBe("坤");
    for (const h of HEXAGRAMS) expect(h.value).toBe(h.lower.value + 8 * h.upper.value);
  });

  it("matches known reference mappings", () => {
    expect(BY_KING_WEN[1].value).toBe(63);
    expect(BY_KING_WEN[2].value).toBe(0);
    expect(BY_KING_WEN[29].zh).toBe("坎");
    expect(BY_KING_WEN[30].zh).toBe("离");
    // 既济: alternating lines starting yang at the bottom; 未济 is its complement
    expect(BY_KING_WEN[63].lines).toEqual([1, 0, 1, 0, 1, 0]);
    expect(BY_KING_WEN[64].lines).toEqual([0, 1, 0, 1, 0, 1]);
    expect(BY_KING_WEN[3].imageName).toBe("水雷屯");
    expect(BY_KING_WEN[1].imageName).toBe("乾为天");
    expect(BY_KING_WEN[1].unicode).toBe("䷀");
    expect(BY_KING_WEN[64].unicode).toBe("䷿");
  });

  it("does not assume King Wen order equals binary order", () => {
    const sameOrder = HEXAGRAMS.every((h) => h.value === h.kingWen - 1);
    expect(sameOrder).toBe(false);
  });

  it("round-trips lines <-> value", () => {
    for (let v = 0; v < 64; v++) expect(valueFromLines(linesOf(v))).toBe(v);
  });
});

describe("Yi Engine — transitions", () => {
  it("bit flips are reversible and change exactly one line", () => {
    for (let v = 0; v < 64; v++)
      for (let k = 1; k <= 6; k++) {
        const u = flipLine(v, k);
        expect(flipLine(u, k)).toBe(v);
        expect(hamming(u, v)).toBe(1);
        expect(diffLines(u, v)).toEqual([k]);
      }
  });

  it("rejects invalid line numbers", () => {
    expect(() => flipLine(0, 0)).toThrow();
    expect(() => flipLine(0, 7)).toThrow();
  });

  it("applies changing lines to produce the transformed hexagram", () => {
    // 乾 with all six lines changing becomes 坤
    expect(applyChanges(63, [1, 2, 3, 4, 5, 6])).toBe(0);
    // 乾 with line 1 changing becomes 姤 (44)
    expect(hexagram(applyChanges(63, [1])).kingWen).toBe(44);
  });

  it("computes Hamming distance correctly", () => {
    expect(hamming(0, 63)).toBe(6);
    expect(hamming(0b101010, 0b010101)).toBe(6);
    expect(hamming(0b000111, 0b000110)).toBe(1);
    expect(hamming(21, 21)).toBe(0);
  });
});

describe("Yi Engine — hypercube Q6", () => {
  it("has exactly 192 undirected edges", () => {
    const edges = hypercubeEdges();
    expect(edges).toHaveLength(192);
    expect(new Set(edges.map(([a, b]) => `${a}-${b}`)).size).toBe(192);
    edges.forEach(([a, b]) => expect(hamming(a, b)).toBe(1));
  });

  it("gives every node exactly six distinct neighbours", () => {
    for (let v = 0; v < 64; v++) {
      const n = neighbors(v);
      expect(new Set(n).size).toBe(6);
      n.forEach((u) => expect(hamming(u, v)).toBe(1));
    }
  });

  it("shortest path length equals Hamming distance for all pairs", () => {
    for (let a = 0; a < 64; a++)
      for (let b = 0; b < 64; b++) {
        const p = shortestPath(a, b);
        expect(p[0]).toBe(a);
        expect(p[p.length - 1]).toBe(b);
        expect(p.length - 1).toBe(hamming(a, b));
        for (let i = 0; i < p.length - 1; i++) expect(hamming(p[i], p[i + 1])).toBe(1);
      }
  });

  it("projects all 64 vertices to distinct points in both layouts", () => {
    for (const pts of [layeredLayout(600, 400), projectionLayout(600, 600)]) {
      let min = Infinity;
      for (let i = 0; i < 64; i++) for (let j = i + 1; j < 64; j++) min = Math.min(min, Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y));
      expect(min).toBeGreaterThan(3);
    }
  });
});

describe("Yi Engine — search & casting", () => {
  it("searches by Chinese name, pinyin, English name and number", () => {
    expect(searchHexagrams("既济")[0].kingWen).toBe(63);
    expect(searchHexagrams("jiji").some((h) => h.kingWen === 63)).toBe(true);
    expect(searchHexagrams("Peace")[0].kingWen).toBe(11);
    expect(searchHexagrams("52")[0].zh).toBe("艮");
    expect(searchHexagrams("")).toHaveLength(64);
  });

  it("three-coin cast yields sums in {6,7,8,9} with the right frequencies", () => {
    const rng = mulberry32(12345);
    const counts: Record<number, number> = { 6: 0, 7: 0, 8: 0, 9: 0 };
    const N = 8000;
    for (let i = 0; i < N; i++) {
      const r = castCoins(rng);
      r.sums.forEach((s) => counts[s]++);
      expect(r.transformed).toBe(applyChanges(r.original, r.changing));
    }
    const total = N * 6;
    expect(counts[6] / total).toBeCloseTo(1 / 8, 1);
    expect(counts[7] / total).toBeCloseTo(3 / 8, 1);
    expect(counts[8] / total).toBeCloseTo(3 / 8, 1);
    expect(counts[9] / total).toBeCloseTo(1 / 8, 1);
  });
});
