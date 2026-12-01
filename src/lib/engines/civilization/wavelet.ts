/**
 * Continuous wavelet transform with a Morlet wavelet (ω₀ = 6), following
 * Torrence & Compo (1998), "A Practical Guide to Wavelet Analysis", BAMS 79(1), 61–78.
 *
 *   ψ₀(η) = π^{-1/4} e^{iω₀η} e^{-η²/2}
 *   W_n(s) = Σ_{n'} x_{n'} · ψ₀*((n' − n)·δt / s) · √(δt / s)
 *   scales s_j = s₀ · 2^{j·δj},  s₀ = 2δt;   Fourier period λ = 4πs / (ω₀ + √(2 + ω₀²)) ≈ 1.033 s
 *   cone of influence at n: λ-equivalent of √2·s reaching the nearest edge (edge effects beyond it)
 * Power is |W|² / σ² (normalized by the series variance). The series is mean-removed and implicitly
 * zero-padded, which is why values outside the cone of influence are unreliable.
 * Descriptive only: no red-noise significance test is performed here.
 */
export const OMEGA0 = 6;
const FOURIER_FACTOR = (4 * Math.PI) / (OMEGA0 + Math.sqrt(2 + OMEGA0 * OMEGA0));

export interface WaveletResult {
  periods: number[]; // per scale, in time units of dt
  scales: number[];
  power: number[][]; // [scale][time], normalized by variance
  coi: number[]; // per time: largest period not affected by edges
  global: number[]; // time-averaged power per scale (all times)
  peakPeriod: number | null;
  constant: boolean;
}

export function morletCWT(xs: readonly number[], opts: { dt?: number; dj?: number; maxPeriod?: number } = {}): WaveletResult {
  const n = xs.length;
  const dt = opts.dt ?? 1;
  const dj = opts.dj ?? 0.125;
  const mean = xs.reduce((a, b) => a + b, 0) / Math.max(1, n);
  const x = xs.map((v) => v - mean);
  const variance = x.reduce((a, b) => a + b * b, 0) / Math.max(1, n);
  const s0 = 2 * dt;
  const J = Math.max(0, Math.floor(Math.log2((n * dt) / s0) / dj));
  const scales = Array.from({ length: J + 1 }, (_, j) => s0 * Math.pow(2, j * dj)).filter((s) => !opts.maxPeriod || s * FOURIER_FACTOR <= opts.maxPeriod);
  const periods = scales.map((s) => s * FOURIER_FACTOR);
  // e-folding time of the Morlet power at scale s is √2·s, so a point at distance d from the edge is
  // affected for s > d/√2, i.e. periods > (FOURIER_FACTOR/√2)·d (Torrence & Compo 1998, Table 1).
  const coi = Array.from({ length: n }, (_, i) => (FOURIER_FACTOR / Math.SQRT2) * dt * Math.min(i + 1, n - i));
  if (!(variance > 0) || n < 4) return { periods, scales, power: scales.map(() => new Array(n).fill(0)), coi, global: scales.map(() => 0), peakPeriod: null, constant: true };
  const norm = Math.pow(Math.PI, -0.25);
  const power = scales.map((s) => {
    const half = Math.ceil((4 * s) / dt); // |η| ≤ 4 holds > 99.9 % of the Gaussian envelope
    const row = new Array<number>(n);
    const amp = norm * Math.sqrt(dt / s);
    // kernel depends only on the offset k − i: precompute once per scale
    const kc = new Float64Array(2 * half + 1), ks = new Float64Array(2 * half + 1);
    for (let o = -half; o <= half; o++) {
      const eta = (o * dt) / s, g = Math.exp(-0.5 * eta * eta);
      kc[o + half] = g * Math.cos(OMEGA0 * eta);
      ks[o + half] = -g * Math.sin(OMEGA0 * eta); // complex conjugate of ψ
    }
    for (let i = 0; i < n; i++) {
      let re = 0, im = 0;
      for (let k = Math.max(0, i - half); k <= Math.min(n - 1, i + half); k++) { const o = k - i + half; re += x[k] * kc[o]; im += x[k] * ks[o]; }
      row[i] = (amp * amp * (re * re + im * im)) / variance;
    }
    return row;
  });
  const global = power.map((row) => row.reduce((a, b) => a + b, 0) / n);
  let peak = -1;
  global.forEach((g, j) => { if (peak < 0 || g > global[peak]) peak = j; });
  return { periods, scales, power, coi, global, peakPeriod: peak >= 0 ? periods[peak] : null, constant: false };
}

/* ───────── Significance against a red-noise (AR(1)) background (P1) ───────── */

/** ln Γ(x), Lanczos approximation (g = 7, n = 9). */
function lnGamma(x: number): number {
  const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lnGamma(1 - x);
  x -= 1;
  let a = c[0];
  const t = x + 7.5;
  for (let i = 1; i < 9; i++) a += c[i] / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}

/** Regularized lower incomplete gamma P(a, x) (series for x < a + 1, continued fraction otherwise). */
export function gammaP(a: number, x: number): number {
  if (x <= 0) return 0;
  const gln = lnGamma(a);
  if (x < a + 1) {
    let sum = 1 / a, del = sum, ap = a;
    for (let n = 0; n < 500; n++) { ap += 1; del *= x / ap; sum += del; if (Math.abs(del) < Math.abs(sum) * 1e-14) break; }
    return sum * Math.exp(-x + a * Math.log(x) - gln);
  }
  let b = x + 1 - a, c = 1e300, d = 1 / b, h = d;
  for (let i = 1; i < 500; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300;
    c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300;
    d = 1 / d;
    const del = d * c; h *= del;
    if (Math.abs(del - 1) < 1e-14) break;
  }
  return 1 - Math.exp(-x + a * Math.log(x) - gln) * h;
}

/** Quantile of the χ² distribution with ν (possibly non-integer) degrees of freedom, by bisection on P(ν/2, x/2). */
export function chi2Quantile(p: number, nu: number): number {
  let lo = 0, hi = Math.max(10, nu * 10);
  while (gammaP(nu / 2, hi / 2) < p) hi *= 2;
  for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (gammaP(nu / 2, mid / 2) < p) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

export interface WaveletSignificance {
  alpha: number; // lag-1 autocorrelation used for the red-noise background
  background: number[]; // theoretical red-noise spectrum per scale (variance-normalized)
  localThreshold: number[]; // 95 % level for |W|²/σ² at each scale (χ²₂/2 · background)
  globalThreshold: number[]; // 95 % level for the time-averaged spectrum (χ²_ν/ν · background)
  significant: boolean[][]; // [scale][time] local power ≥ threshold
}

/**
 * Torrence & Compo (1998) §4: AR(1) background P_k = (1 − α²) / (1 + α² − 2α·cos(2π·δt/λ)), with α the
 * lag-1 autocorrelation. Local test: |W|²/σ² ≥ P·χ²₂(0.95)/2. Global (time-averaged) test with
 * ν = 2·√(1 + (n·δt / (γ·s))²), γ = 2.32 for the Morlet wavelet. These are pointwise tests: with many
 * points, about 5 % of them exceed the level by chance even for pure red noise.
 */
export function waveletSignificance(xs: readonly number[], res: WaveletResult, opts: { dt?: number; level?: number } = {}): WaveletSignificance {
  const dt = opts.dt ?? 1, level = opts.level ?? 0.95;
  const n = xs.length;
  const m = xs.reduce((a, b) => a + b, 0) / Math.max(1, n);
  let num = 0, den = 0;
  for (let t = 0; t < n; t++) { den += (xs[t] - m) ** 2; if (t + 1 < n) num += (xs[t] - m) * (xs[t + 1] - m); }
  const alpha = den > 0 ? Math.max(-0.99, Math.min(0.99, num / den)) : 0;
  const background = res.periods.map((p) => (1 - alpha * alpha) / (1 + alpha * alpha - 2 * alpha * Math.cos((2 * Math.PI * dt) / p)));
  const q2 = chi2Quantile(level, 2);
  const localThreshold = background.map((b) => (b * q2) / 2);
  const globalThreshold = res.scales.map((s, j) => { const nu = 2 * Math.sqrt(1 + ((n * dt) / (2.32 * s)) ** 2); return (background[j] * chi2Quantile(level, nu)) / nu; });
  const significant = res.power.map((row, j) => row.map((v) => v >= localThreshold[j]));
  return { alpha, background, localThreshold, globalThreshold, significant };
}
