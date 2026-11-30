/**
 * Recurrence analysis.
 *   R(i, j) = 1 if ‖X_i − X_j‖₂ ≤ ε, else 0
 * X_i are (optionally z-scored) state vectors, optionally delay-embedded:
 *   X_i = (x_i, x_{i+τ}, …, x_{i+(m−1)τ}) for every variable.
 * The matrix is symmetric with a unit main diagonal by construction.
 * Recurrence rate RR = (Σ_{i≠j} R_ij) / (N² − N).  Determinism DET = share of recurrent
 * off-diagonal points lying on diagonal lines of length ≥ ℓ_min.
 */
import { mulberry32, normal, deriveSeed } from "./random";
import { zscore } from "./statistics";

export const MAX_RECURRENCE_N = 600;

export interface RecurrenceOptions { epsilon: number; dim: number; lag: number; normalize: boolean; lmin?: number }

export interface RecurrenceResult {
  N: number;
  matrix: Uint8Array; // row-major N×N
  rate: number;
  determinism: number | null;
  embedded: number[][];
  warnings: string[];
}

/** series: one array per variable (all same length, no missing values). */
export function embed(series: number[][], dim: number, lag: number): number[][] {
  const T = series[0]?.length ?? 0;
  const m = Math.max(1, Math.round(dim)), tau = Math.max(1, Math.round(lag));
  const N = T - (m - 1) * tau;
  const out: number[][] = [];
  for (let i = 0; i < N; i++) {
    const v: number[] = [];
    for (const s of series) for (let k = 0; k < m; k++) v.push(s[i + k * tau]);
    out.push(v);
  }
  return out;
}

export function recurrence(series: number[][], o: RecurrenceOptions): RecurrenceResult {
  const warnings: string[] = [];
  if (!series.length || !series[0].length) return { N: 0, matrix: new Uint8Array(0), rate: 0, determinism: null, embedded: [], warnings: ["empty input"] };
  if (series.some((s) => s.some((v) => !Number.isFinite(v)))) throw new Error("recurrence input contains missing or non-finite values");
  const prepared = o.normalize ? series.map((s, i) => { const z = zscore(s); if (z.constant) warnings.push(`variable ${i} is constant; z-score set to 0`); return z.z; }) : series;
  let X = embed(prepared, o.dim, o.lag);
  if (X.length > MAX_RECURRENCE_N) { warnings.push(`truncated to the last ${MAX_RECURRENCE_N} embedded points`); X = X.slice(X.length - MAX_RECURRENCE_N); }
  const N = X.length;
  if (N < 2) return { N, matrix: new Uint8Array(N * N).fill(1), rate: 0, determinism: null, embedded: X, warnings: [...warnings, "fewer than 2 embedded points"] };
  const eps2 = o.epsilon * o.epsilon;
  const M = new Uint8Array(N * N);
  let rec = 0;
  for (let i = 0; i < N; i++) {
    M[i * N + i] = 1;
    for (let j = i + 1; j < N; j++) {
      let s = 0;
      for (let k = 0; k < X[i].length; k++) { const d = X[i][k] - X[j][k]; s += d * d; }
      if (s <= eps2) { M[i * N + j] = 1; M[j * N + i] = 1; rec += 2; }
    }
  }
  const lmin = o.lmin ?? 2;
  let onLines = 0;
  for (let off = 1; off < N; off++) {
    let run = 0;
    for (let i = 0; i + off < N; i++) {
      if (M[i * N + i + off]) run++;
      else { if (run >= lmin) onLines += run; run = 0; }
    }
    if (run >= lmin) onLines += run;
  }
  return { N, matrix: M, rate: rec / (N * N - N), determinism: rec > 0 ? (2 * onLines) / rec : null, embedded: X, warnings };
}

/** ε chosen so that approximately `targetRate` of off-diagonal pairs recur (distance quantile). */
export function epsilonForRate(series: number[][], o: Omit<RecurrenceOptions, "epsilon">, targetRate: number): number {
  const prepared = o.normalize ? series.map((s) => zscore(s).z) : series;
  const X = embed(prepared, o.dim, o.lag).slice(-MAX_RECURRENCE_N);
  const ds: number[] = [];
  const stride = Math.max(1, Math.floor(X.length / 200));
  for (let i = 0; i < X.length; i += stride) for (let j = i + 1; j < X.length; j += stride) {
    let s = 0;
    for (let k = 0; k < X[i].length; k++) s += (X[i][k] - X[j][k]) ** 2;
    ds.push(Math.sqrt(s));
  }
  if (!ds.length) return 0;
  ds.sort((a, b) => a - b);
  return ds[Math.min(ds.length - 1, Math.floor(targetRate * ds.length))];
}

/* ───────── Synthetic examples (clearly labelled as synthetic) ───────── */
export type SyntheticKind = "periodic" | "damped" | "drift" | "break" | "noise" | "ar1";
export const SYNTHETIC_KINDS: SyntheticKind[] = ["periodic", "damped", "drift", "break", "noise", "ar1"];
export const SYNTHETIC_LABELS: Record<SyntheticKind, { zh: string; en: string }> = {
  periodic: { zh: "固定周期振荡", en: "Fixed-period oscillation" },
  damped: { zh: "阻尼振荡", en: "Damped oscillation" },
  drift: { zh: "振荡 + 长期漂移", en: "Oscillation with long-term drift" },
  break: { zh: "结构断裂", en: "Structural break" },
  noise: { zh: "白噪声", en: "Random noise" },
  ar1: { zh: "自相关随机过程 AR(1)", en: "Autocorrelated random process AR(1)" },
};

export function synthetic(kind: SyntheticKind, n: number, seed: number, period = 30): number[] {
  const rng = mulberry32(deriveSeed(seed, `syn-${kind}`));
  const w = (2 * Math.PI) / period;
  const e = () => 0.05 * normal(rng);
  switch (kind) {
    case "periodic": return Array.from({ length: n }, (_, t) => Math.sin(w * t) + e());
    case "damped": return Array.from({ length: n }, (_, t) => Math.exp(-t / (n / 3)) * Math.sin(w * t) + e());
    case "drift": return Array.from({ length: n }, (_, t) => Math.sin(w * t) + (3 * t) / n + e());
    case "break": return Array.from({ length: n }, (_, t) => (t < n / 2 ? Math.sin(w * t) : 0.4 * Math.sin(2.3 * w * t) + 1.5) + e());
    case "noise": return Array.from({ length: n }, () => normal(rng));
    case "ar1": { let x = 0; return Array.from({ length: n }, () => (x = 0.95 * x + normal(rng) * 0.3)); }
  }
}
