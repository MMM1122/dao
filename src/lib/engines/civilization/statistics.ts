/**
 * Statistics for Civilization Runtime. Pure functions; `null` marks missing values.
 * Nothing here performs significance testing.
 */
import { mulberry32, normal } from "./random";

export type MaybeNum = number | null | undefined;
const isNum = (x: MaybeNum): x is number => typeof x === "number" && Number.isFinite(x);

export interface Descriptives {
  n: number; missing: number; mean: number | null; median: number | null; variance: number | null; sd: number | null;
  min: number | null; max: number | null; p05: number | null; p25: number | null; p75: number | null; p95: number | null;
}

/** Type-7 (linear interpolation) percentile of a sorted array, p ∈ [0, 100]. */
export function quantileSorted(sorted: readonly number[], p: number): number {
  if (!sorted.length) return NaN;
  const h = (sorted.length - 1) * (p / 100);
  const lo = Math.floor(h);
  const hi = Math.ceil(h);
  return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]);
}

export function describe(xs: readonly MaybeNum[]): Descriptives {
  const v = xs.filter(isNum);
  const missing = xs.length - v.length;
  if (!v.length) return { n: 0, missing, mean: null, median: null, variance: null, sd: null, min: null, max: null, p05: null, p25: null, p75: null, p95: null };
  const s = v.slice().sort((a, b) => a - b);
  const m = v.reduce((a, b) => a + b, 0) / v.length;
  const variance = v.length > 1 ? v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1) : null; // sample variance (n − 1)
  return {
    n: v.length, missing, mean: m, median: quantileSorted(s, 50), variance, sd: variance === null ? null : Math.sqrt(variance),
    min: s[0], max: s[s.length - 1], p05: quantileSorted(s, 5), p25: quantileSorted(s, 25), p75: quantileSorted(s, 75), p95: quantileSorted(s, 95),
  };
}

/** Pearson correlation over pairwise-complete observations. null if n < 3 or a variance is zero. */
export function pearson(a: readonly MaybeNum[], b: readonly MaybeNum[]): { r: number | null; n: number; reason?: string } {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (isNum(a[i]) && isNum(b[i])) { xs.push(a[i] as number); ys.push(b[i] as number); }
  const n = xs.length;
  if (n < 3) return { r: null, n, reason: "n<3" };
  const mx = xs.reduce((p, c) => p + c, 0) / n;
  const my = ys.reduce((p, c) => p + c, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
  if (sxx === 0 || syy === 0) return { r: null, n, reason: "zero-variance" };
  return { r: sxy / Math.sqrt(sxx * syy), n };
}

/**
 * Biased sample autocorrelation r(k) = Σ (x_t − x̄)(x_{t+k} − x̄) / Σ (x_t − x̄)².
 * Missing values: pairs with a missing element are skipped. Constant series → null.
 * Only meaningful for EQUALLY SPACED observations — callers must check spacing.
 */
export function acf(xs: readonly MaybeNum[], maxLag: number): { values: (number | null)[]; reason?: string } {
  const v = xs.filter(isNum);
  if (v.length < 3) return { values: [], reason: "n<3" };
  const m = v.reduce((a, b) => a + b, 0) / v.length;
  const denom = v.reduce((a, b) => a + (b - m) ** 2, 0);
  if (denom === 0) return { values: [], reason: "constant" };
  const out: (number | null)[] = [];
  for (let k = 0; k <= Math.min(maxLag, xs.length - 2); k++) {
    let s = 0, pairs = 0;
    for (let t = 0; t + k < xs.length; t++) if (isNum(xs[t]) && isNum(xs[t + k])) { s += ((xs[t] as number) - m) * ((xs[t + k] as number) - m); pairs++; }
    out.push(pairs ? s / denom : null);
  }
  return { values: out };
}

/** Are the sample times equally spaced (within tolerance)? */
export function spacing(times: readonly number[]): { regular: boolean; step: number | null; gaps: number[] } {
  if (times.length < 2) return { regular: true, step: null, gaps: [] };
  const gaps = times.slice(1).map((t, i) => t - times[i]);
  const step = gaps[0];
  return { regular: gaps.every((g) => Math.abs(g - step) < 1e-9), step, gaps };
}

export function zscore(xs: readonly number[]): { z: number[]; constant: boolean } {
  const m = xs.reduce((a, b) => a + b, 0) / Math.max(xs.length, 1);
  const s = Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(xs.length - 1, 1));
  if (!(s > 0)) return { z: xs.map(() => 0), constant: true };
  return { z: xs.map((x) => (x - m) / s), constant: false };
}

export function euclidean(a: readonly number[], b: readonly number[]): number {
  let s = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) s += (a[i] - b[i]) ** 2;
  return Math.sqrt(s);
}

/** Dynamic time warping distance with |a_i − b_j| cost; optional Sakoe–Chiba window. */
export function dtw(a: readonly number[], b: readonly number[], window?: number): number {
  const n = a.length, m = b.length;
  if (!n || !m) return NaN;
  const w = window === undefined ? Math.max(n, m) : Math.max(window, Math.abs(n - m));
  const D = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(Infinity));
  D[0][0] = 0;
  for (let i = 1; i <= n; i++)
    for (let j = Math.max(1, i - w); j <= Math.min(m, i + w); j++)
      D[i][j] = Math.abs(a[i - 1] - b[j - 1]) + Math.min(D[i - 1][j], D[i][j - 1], D[i - 1][j - 1]);
  return D[n][m];
}

/** Periodogram I(f_k) = |Σ x_t e^{−2πi k t / n}|² / n for k = 1..⌊n/2⌋ (mean removed). */
export function periodogram(xs: readonly number[]): { freq: number; period: number; power: number }[] {
  const n = xs.length;
  const m = xs.reduce((a, b) => a + b, 0) / Math.max(n, 1);
  const out: { freq: number; period: number; power: number }[] = [];
  for (let k = 1; k <= Math.floor(n / 2); k++) {
    let re = 0, im = 0;
    for (let t = 0; t < n; t++) { const ang = (-2 * Math.PI * k * t) / n; re += (xs[t] - m) * Math.cos(ang); im += (xs[t] - m) * Math.sin(ang); }
    out.push({ freq: k / n, period: n / k, power: (re * re + im * im) / n });
  }
  return out;
}

/** AR(1) surrogate with the same mean, variance and lag-1 autocorrelation as xs. */
export function ar1Surrogate(xs: readonly number[], seed: number): number[] {
  const n = xs.length;
  const m = xs.reduce((a, b) => a + b, 0) / n;
  const v = xs.reduce((a, b) => a + (b - m) ** 2, 0) / n;
  const r1 = acf(xs, 1).values[1] ?? 0;
  const phi = Math.max(-0.99, Math.min(0.99, r1 ?? 0));
  const rng = mulberry32(seed);
  const out = new Array<number>(n);
  let x = normal(rng);
  for (let t = 0; t < n; t++) { out[t] = m + Math.sqrt(v) * x; x = phi * x + Math.sqrt(1 - phi * phi) * normal(rng); }
  return out;
}

/* ───────── Concentration ───────── */
/** Normalize nonnegative values to shares. All-zero input → equal shares (flagged). */
export function shares(xs: readonly number[]): { s: number[]; fallback: boolean } {
  const v = xs.map((x) => (Number.isFinite(x) && x > 0 ? x : 0));
  const tot = v.reduce((a, b) => a + b, 0);
  if (!(tot > 0)) return { s: v.map(() => 1 / Math.max(v.length, 1)), fallback: true };
  return { s: v.map((x) => x / tot), fallback: false };
}

/** Herfindahl–Hirschman index Σ s_i² of shares (range 1/n … 1). */
export const hhi = (s: readonly number[]) => s.reduce((a, b) => a + b * b, 0);

/** HHI rescaled to [0, 1]: (HHI − 1/n) / (1 − 1/n); 0 for n ≤ 1. */
export function hhiNormalized(s: readonly number[]): number {
  const n = s.length;
  if (n <= 1) return 0;
  return Math.max(0, Math.min(1, (hhi(s) - 1 / n) / (1 - 1 / n)));
}

/**
 * Population-weighted Gini of per-capita values x_i with weights p_i:
 *   G = Σ_i Σ_j w_i w_j |x_i − x_j| / (2 μ),  w_i = p_i / Σ p,  μ = Σ w_i x_i.
 * Requires x ≥ 0 and μ > 0; otherwise null.
 */
export function weightedGini(x: readonly number[], p: readonly number[]): number | null {
  const P = p.reduce((a, b) => a + b, 0);
  if (!(P > 0) || x.some((v) => v < 0 || !Number.isFinite(v))) return null;
  const w = p.map((v) => v / P);
  const mu = x.reduce((a, v, i) => a + v * w[i], 0);
  if (!(mu > 0)) return null;
  let s = 0;
  for (let i = 0; i < x.length; i++) for (let j = 0; j < x.length; j++) s += w[i] * w[j] * Math.abs(x[i] - x[j]);
  return s / (2 * mu);
}

/* ───────── Change-point detection (P1) ───────── */
export interface ChangePointResult {
  changes: number[]; // index of the first point of each new segment (sorted)
  segments: { start: number; end: number; mean: number }[]; // end exclusive
  sigma: number; // robust noise scale used for the penalty
  penalty: number;
}

/**
 * Binary segmentation for shifts in the MEAN (Gaussian squared-error cost).
 * A split of segment [a, b) at k is accepted when the reduction in cost
 *   C(a,b) − C(a,k) − C(k,b)  >  β · σ̂² · ln n
 * σ̂ = median|x_{t+1} − x_t| / (0.6745·√2)  (robust to the shifts themselves).
 * Each segment must contain ≥ minSize points. Descriptive only: no p-values;
 * assumes ordered observations, not equal spacing; trends appear as several small shifts.
 */
export function changePoints(xs: readonly number[], opts: { minSize?: number; beta?: number; maxChanges?: number } = {}): ChangePointResult {
  const n = xs.length;
  const minSize = Math.max(2, Math.round(opts.minSize ?? 5));
  const beta = opts.beta ?? 2;
  const maxChanges = opts.maxChanges ?? 10;
  const S1 = new Float64Array(n + 1), S2 = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) { S1[i + 1] = S1[i] + xs[i]; S2[i + 1] = S2[i] + xs[i] * xs[i]; }
  const cost = (a: number, b: number) => { const m = b - a; if (m <= 0) return 0; const s = S1[b] - S1[a]; return S2[b] - S2[a] - (s * s) / m; };
  const diffs = xs.slice(1).map((x, i) => Math.abs(x - xs[i])).sort((p, q) => p - q);
  const med = diffs.length ? quantileSorted(diffs, 50) : 0;
  let sigma = med / (0.6745 * Math.SQRT2);
  if (!(sigma > 0)) { const d = describe(xs); sigma = d.sd && d.sd > 0 ? d.sd : 1e-12; }
  const penalty = beta * sigma * sigma * Math.log(Math.max(n, 2));
  const changes: number[] = [];
  const queue: [number, number][] = [[0, n]];
  while (queue.length && changes.length < maxChanges) {
    let best = { gain: 0, k: -1, seg: -1 };
    queue.forEach(([a, b], qi) => {
      if (b - a < 2 * minSize) return;
      const whole = cost(a, b);
      for (let k = a + minSize; k <= b - minSize; k++) {
        const g = whole - cost(a, k) - cost(k, b);
        if (g > best.gain) best = { gain: g, k, seg: qi };
      }
    });
    if (best.k < 0 || best.gain <= penalty) break;
    const [a, b] = queue.splice(best.seg, 1)[0];
    changes.push(best.k);
    queue.push([a, best.k], [best.k, b]);
  }
  changes.sort((p, q) => p - q);
  const bounds = [0, ...changes, n];
  const segments = bounds.slice(1).map((end, i) => ({ start: bounds[i], end, mean: (S1[end] - S1[bounds[i]]) / Math.max(1, end - bounds[i]) }));
  return { changes, segments, sigma, penalty };
}
