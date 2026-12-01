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
  if (!(variance > 0) || n < 4) return { periods, power: scales.map(() => new Array(n).fill(0)), coi, global: scales.map(() => 0), peakPeriod: null, constant: true };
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
  return { periods, power, coi, global, peakPeriod: peak >= 0 ? periods[peak] : null, constant: false };
}
