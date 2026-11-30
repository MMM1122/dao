/**
 * Yi Engine — the 64 hexagrams as a 6-bit discrete state space.
 *
 * Convention: line k (1 = bottom … 6 = top) ↔ bit (k − 1). Yang = 1, Yin = 0.
 * value = lower + 8 × upper, where lower = lines 1–3 and upper = lines 4–6.
 * Display string is MSB-first (top line first), matching the visual glyph.
 *
 * The hypercube Q6 is a mathematical representation of the binary state space.
 * It is NOT the King Wen ordering and not a traditional arrangement.
 */
import { HEXAGRAM_ROWS } from "@/data/hexagrams";
import { TRIGRAMS, TRIGRAM_BY_ZH, TRIGRAM_BY_VALUE, type Trigram } from "@/data/trigrams";

export const N_LINES = 6;
export const N_STATES = 64;

export interface Hexagram {
  kingWen: number;
  value: number; // 0..63
  zh: string;
  pinyin: string;
  en: string;
  upper: Trigram;
  lower: Trigram;
  /** 图像名, e.g. 水雷屯, 乾为天 */
  imageName: string;
  theme: { zh: string; en: string };
  /** lines[0] = bottom line (line 1) */
  lines: (0 | 1)[];
  unicode: string;
}

export function valueFromTrigrams(upper: number, lower: number): number {
  return ((upper & 7) << 3) | (lower & 7);
}

export function linesOf(value: number): (0 | 1)[] {
  return Array.from({ length: N_LINES }, (_, i) => ((value >> i) & 1) as 0 | 1);
}

export function valueFromLines(lines: readonly (0 | 1)[]): number {
  return lines.reduce<number>((v, b, i) => v | ((b & 1) << i), 0);
}

/** Binary string, top line first (MSB-first). */
export function toBinary(value: number): string {
  return value.toString(2).padStart(N_LINES, "0");
}

export function upperOf(value: number): number {
  return (value >> 3) & 7;
}
export function lowerOf(value: number): number {
  return value & 7;
}

/** Flip line k (1-based, bottom = 1). Bit flip = XOR with 1 << (k−1). */
export function flipLine(value: number, line: number): number {
  if (line < 1 || line > N_LINES) throw new RangeError(`line must be 1..6, got ${line}`);
  return value ^ (1 << (line - 1));
}

/** Apply a set of changing lines (1-based). */
export function applyChanges(value: number, lines: Iterable<number>): number {
  let v = value;
  for (const l of lines) v = flipLine(v, l);
  return v;
}

export function popcount(x: number): number {
  let c = 0;
  let v = x >>> 0;
  while (v) {
    v &= v - 1;
    c++;
  }
  return c;
}

export function hamming(a: number, b: number): number {
  return popcount((a ^ b) & 63);
}

/** Lines (1-based) that differ between a and b. */
export function diffLines(a: number, b: number): number[] {
  const x = a ^ b;
  const out: number[] = [];
  for (let i = 0; i < N_LINES; i++) if ((x >> i) & 1) out.push(i + 1);
  return out;
}

/* ───────── Build table ───────── */
const UNICODE_BASE = 0x4dc0; // ䷀ = U+4DC0 is hexagram 1 in King Wen order

function buildHexagrams(): Hexagram[] {
  return HEXAGRAM_ROWS.map(([kw, zh, pinyin, en, up, lo, tz, te]) => {
    const upper = TRIGRAM_BY_ZH[up];
    const lower = TRIGRAM_BY_ZH[lo];
    if (!upper || !lower) throw new Error(`Unknown trigram in row ${kw}`);
    const value = valueFromTrigrams(upper.value, lower.value);
    const imageName = upper.zh === lower.zh ? `${upper.zh}为${upper.image.zh}` : `${upper.image.zh}${lower.image.zh}${zh}`;
    return {
      kingWen: kw,
      value,
      zh,
      pinyin,
      en,
      upper,
      lower,
      imageName,
      theme: { zh: tz, en: te },
      lines: linesOf(value),
      unicode: String.fromCodePoint(UNICODE_BASE + kw - 1),
    };
  });
}

export const HEXAGRAMS: Hexagram[] = buildHexagrams();
export const BY_VALUE: Hexagram[] = (() => {
  const arr = new Array<Hexagram>(N_STATES);
  for (const h of HEXAGRAMS) arr[h.value] = h;
  return arr;
})();
export const BY_KING_WEN: Record<number, Hexagram> = Object.fromEntries(HEXAGRAMS.map((h) => [h.kingWen, h]));

export function hexagram(value: number): Hexagram {
  const h = BY_VALUE[value & 63];
  if (!h) throw new Error(`No hexagram for value ${value}`);
  return h;
}

export { TRIGRAMS, TRIGRAM_BY_VALUE };

/* ───────── Search ───────── */
export function searchHexagrams(q: string): Hexagram[] {
  const s = q.trim().toLowerCase();
  if (!s) return HEXAGRAMS;
  const n = Number(s);
  if (Number.isInteger(n) && n >= 1 && n <= 64) return [BY_KING_WEN[n]];
  const strip = (x: string) => x.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const ss = strip(s);
  return HEXAGRAMS.filter(
    (h) =>
      h.zh.includes(q.trim()) ||
      h.imageName.includes(q.trim()) ||
      strip(h.pinyin).replace(/\s/g, "").includes(ss.replace(/\s/g, "")) ||
      h.en.toLowerCase().includes(s) ||
      toBinary(h.value) === s,
  );
}

/* ───────── Hypercube Q6 ───────── */
export function neighbors(value: number): number[] {
  return Array.from({ length: N_LINES }, (_, i) => value ^ (1 << i));
}

/** All undirected edges (a < b) of Q6: 64 × 6 / 2 = 192. */
export function hypercubeEdges(): [number, number][] {
  const edges: [number, number][] = [];
  for (let v = 0; v < N_STATES; v++) for (const u of neighbors(v)) if (v < u) edges.push([v, u]);
  return edges;
}

/** Breadth-first search shortest path (list of states from `from` to `to`, inclusive). */
export function shortestPath(from: number, to: number): number[] {
  if (from === to) return [from];
  const prev = new Array<number>(N_STATES).fill(-1);
  const seen = new Array<boolean>(N_STATES).fill(false);
  const queue = [from];
  seen[from] = true;
  while (queue.length) {
    const v = queue.shift()!;
    // deterministic order: flip lowest line first
    for (const u of neighbors(v)) {
      if (seen[u]) continue;
      seen[u] = true;
      prev[u] = v;
      if (u === to) {
        const path = [to];
        let c = to;
        while (prev[c] !== -1) {
          c = prev[c];
          path.push(c);
        }
        return path.reverse();
      }
      queue.push(u);
    }
  }
  return [];
}

/* ───────── Traditional three-coin procedure (simulation) ─────────
   Each line: three coins, heads = 3, tails = 2. Sum ∈ {6,7,8,9}.
   6 = old yin (changing), 7 = young yang, 8 = young yin, 9 = old yang (changing).
   P(6)=1/8, P(7)=3/8, P(8)=3/8, P(9)=1/8. */
export interface CastResult {
  sums: number[]; // bottom → top
  original: number;
  changing: number[]; // 1-based lines
  transformed: number;
}

export function castCoins(rng: () => number): CastResult {
  const sums: number[] = [];
  for (let i = 0; i < N_LINES; i++) {
    let s = 0;
    for (let c = 0; c < 3; c++) s += rng() < 0.5 ? 3 : 2;
    sums.push(s);
  }
  const lines = sums.map((s) => (s === 7 || s === 9 ? 1 : 0)) as (0 | 1)[];
  const original = valueFromLines(lines);
  const changing = sums.map((s, i) => (s === 6 || s === 9 ? i + 1 : 0)).filter(Boolean);
  return { sums, original, changing, transformed: applyChanges(original, changing) };
}

/* ───────── 2-D layouts of Q6 ───────── */
export interface Pt {
  x: number;
  y: number;
}

/** Layered layout: column = Hamming weight (number of yang lines). */
export function layeredLayout(width: number, height: number, pad = 30): Pt[] {
  const pts: Pt[] = new Array(N_STATES);
  const layers: number[][] = Array.from({ length: 7 }, () => []);
  for (let v = 0; v < N_STATES; v++) layers[popcount(v)].push(v);
  layers.forEach((layer, k) => {
    // order within layer by value for determinism
    layer.sort((a, b) => a - b);
    const x = pad + (k * (width - 2 * pad)) / 6;
    layer.forEach((v, i) => {
      const y = layer.length === 1 ? height / 2 : pad + (i * (height - 2 * pad)) / (layer.length - 1);
      pts[v] = { x, y };
    });
  });
  return pts;
}

/**
 * Linear projection R^6 → R^2: each bit i contributes a vector of length r_i
 * at angle θ_i. Angles and lengths are chosen so that all 64 vertices project
 * to distinct points (verified in tests).
 */
export const PROJ_ANGLES = [0, 1, 2, 3, 4, 5].map((i) => (Math.PI / 6) * i + 0.21);
export const PROJ_LENGTHS = [1, 0.86, 0.74, 0.64, 0.55, 0.47];

export function projectionLayout(width: number, height: number, pad = 30): Pt[] {
  const raw: Pt[] = [];
  for (let v = 0; v < N_STATES; v++) {
    let x = 0;
    let y = 0;
    for (let i = 0; i < N_LINES; i++) {
      const s = (v >> i) & 1 ? 1 : -1;
      x += s * PROJ_LENGTHS[i] * Math.cos(PROJ_ANGLES[i]);
      y += s * PROJ_LENGTHS[i] * Math.sin(PROJ_ANGLES[i]);
    }
    raw.push({ x, y });
  }
  const xs = raw.map((p) => p.x);
  const ys = raw.map((p) => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const sc = Math.min((width - 2 * pad) / (maxX - minX), (height - 2 * pad) / (maxY - minY));
  const ox = (width - sc * (maxX - minX)) / 2;
  const oy = (height - sc * (maxY - minY)) / 2;
  return raw.map((p) => ({ x: ox + (p.x - minX) * sc, y: oy + (maxY - p.y) * sc }));
}
