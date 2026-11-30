/** Descriptive statistics used across labs. All functions are pure. */

export function mean(xs: readonly number[]): number {
  if (xs.length === 0) return NaN;
  let s = 0;
  for (const x of xs) s += x;
  return s / xs.length;
}

/** Sample standard deviation (n − 1). Returns NaN for n < 2. */
export function sd(xs: readonly number[]): number {
  if (xs.length < 2) return NaN;
  const m = mean(xs);
  let s = 0;
  for (const x of xs) s += (x - m) ** 2;
  return Math.sqrt(s / (xs.length - 1));
}

/**
 * Percentile with linear interpolation between closest ranks
 * (the "type 7" definition used by R and NumPy's default). p in [0, 100].
 */
export function percentile(xs: readonly number[], p: number): number {
  if (xs.length === 0) return NaN;
  const a = xs.slice().sort((x, y) => x - y);
  if (p <= 0) return a[0];
  if (p >= 100) return a[a.length - 1];
  const h = (a.length - 1) * (p / 100);
  const lo = Math.floor(h);
  const hi = Math.ceil(h);
  return a[lo] + (h - lo) * (a[hi] - a[lo]);
}

export function median(xs: readonly number[]): number {
  return percentile(xs, 50);
}

export interface Bin {
  x0: number;
  x1: number;
  mid: number;
  count: number;
}

/** Equal-width histogram over [lo, hi]. */
export function histogram(xs: readonly number[], bins: number, lo?: number, hi?: number): Bin[] {
  const min = lo ?? Math.min(...xs);
  const max = hi ?? Math.max(...xs);
  const width = max > min ? (max - min) / bins : 1;
  const out: Bin[] = Array.from({ length: bins }, (_, i) => ({
    x0: min + i * width,
    x1: min + (i + 1) * width,
    mid: min + (i + 0.5) * width,
    count: 0,
  }));
  for (const x of xs) {
    if (!Number.isFinite(x)) continue;
    let i = Math.floor((x - min) / width);
    if (i >= bins) i = bins - 1;
    if (i < 0) i = 0;
    out[i].count++;
  }
  return out;
}

export function summarize(xs: readonly number[]) {
  return {
    n: xs.length,
    mean: mean(xs),
    sd: sd(xs),
    median: median(xs),
    p10: percentile(xs, 10),
    p25: percentile(xs, 25),
    p75: percentile(xs, 75),
    p90: percentile(xs, 90),
    min: xs.length ? Math.min(...xs) : NaN,
    max: xs.length ? Math.max(...xs) : NaN,
  };
}

export const clamp = (x: number, lo: number, hi: number) => (x < lo ? lo : x > hi ? hi : x);

export function fmt(x: number, d = 2): string {
  return Number.isFinite(x) ? x.toFixed(d) : "—";
}
