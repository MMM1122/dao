/**
 * Wu Xing Civilization Network — an ORIGINAL CREATIVE ABSTRACTION.
 *
 * Mapping (not traditional historical science):
 *   木 Wood → Innovation, 火 Fire → Expansion, 土 Earth → Institutions,
 *   金 Metal → Constraints, 水 Water → Knowledge
 *
 * Only the two cycles are traditional:
 *   generating  i → i+1 (mod 5):  Wood → Fire → Earth → Metal → Water → Wood
 *   overcoming  i → i+2 (mod 5):  Wood → Earth → Water → Fire → Metal → Wood
 *
 * Model (delay-differential, integrated with forward Euler, step h):
 *   dx_i/dt = r·x_i(1 − x_i) − δ·x_i
 *           + α·x_{i−1}(t − τ)·(1 − x_i)        delayed generating influence
 *           − β·x_{i−2}(t − τ)·x_i              delayed overcoming influence
 *           + u_i·(1 − x_i)                     external input
 * Values are clipped to [0, 1] after each step (counted and reported).
 */
import { generates, overcomes, motherOf, controllerOf } from "@/lib/engines/wuxing";

export { generates, overcomes, motherOf, controllerOf };

export const CIV_NODES = [
  { id: "innovation", element: "木", elementEn: "Wood", zh: "创新", en: "Innovation" },
  { id: "expansion", element: "火", elementEn: "Fire", zh: "扩张", en: "Expansion" },
  { id: "institutions", element: "土", elementEn: "Earth", zh: "制度", en: "Institutions" },
  { id: "constraints", element: "金", elementEn: "Metal", zh: "约束", en: "Constraints" },
  { id: "knowledge", element: "水", elementEn: "Water", zh: "知识", en: "Knowledge" },
] as const;

export interface NetworkParams {
  growth: number; // r ∈ [0, 1]
  reinforcement: number; // α ∈ [0, 3]
  inhibition: number; // β ∈ [0, 3]
  decay: number; // δ ∈ [0, 1.5]
  delay: number; // τ ∈ [0, 10] time units
  input: [number, number, number, number, number]; // u_i ∈ [0, 1]
  h: number; // Euler step
}

export const DEFAULT_NETWORK: NetworkParams = { growth: 0.2, reinforcement: 0.8, inhibition: 0.9, decay: 0.3, delay: 0, input: [0, 0, 0, 0, 0], h: 0.05 };

export const GENERATING: [number, number][] = [0, 1, 2, 3, 4].map((i) => [i, generates(i)]);
export const OVERCOMING: [number, number][] = [0, 1, 2, 3, 4].map((i) => [i, overcomes(i)]);

/** Signed interaction matrix: W[i][j] = direct effect of node j on node i. */
export function signedMatrix(p: NetworkParams): number[][] {
  const W = Array.from({ length: 5 }, () => new Array(5).fill(0));
  for (let i = 0; i < 5; i++) {
    W[i][motherOf(i)] += p.reinforcement;
    W[i][controllerOf(i)] -= p.inhibition;
    W[i][i] += p.growth - p.decay;
  }
  return W;
}

export interface NetworkRun {
  t: number[];
  x: number[][]; // x[step][node]
  clipped: number;
  /** per-edge instantaneous flow at the last step: generating and overcoming magnitudes */
  flows: { generating: number[]; overcoming: number[] };
}

export function simulateNetwork(x0: number[], p: NetworkParams, steps: number): NetworkRun {
  const h = p.h;
  const lag = Math.round(p.delay / h);
  const xs: number[][] = [x0.slice()];
  const ts: number[] = [0];
  let clipped = 0;
  let flows = { generating: [0, 0, 0, 0, 0], overcoming: [0, 0, 0, 0, 0] };
  for (let s = 0; s < steps; s++) {
    const x = xs[xs.length - 1];
    const xd = xs[Math.max(0, xs.length - 1 - lag)]; // delayed state (history before t=0 is x0)
    const gen = [0, 1, 2, 3, 4].map((i) => p.reinforcement * xd[motherOf(i)] * (1 - x[i]));
    const ov = [0, 1, 2, 3, 4].map((i) => p.inhibition * xd[controllerOf(i)] * x[i]);
    const next = x.map((xi, i) => {
      const d = p.growth * xi * (1 - xi) - p.decay * xi + gen[i] - ov[i] + p.input[i] * (1 - xi);
      let v = xi + h * d;
      if (!Number.isFinite(v)) v = xi;
      const c = v < 0 ? 0 : v > 1 ? 1 : v;
      if (c !== v) clipped++;
      return c;
    });
    flows = { generating: gen, overcoming: ov };
    xs.push(next);
    ts.push(+((s + 1) * h).toFixed(10));
  }
  return { t: ts, x: xs, clipped, flows };
}

export const NETWORK_PRESETS: { id: string; zh: string; en: string; x0: number[]; params: Partial<NetworkParams> }[] = [
  { id: "baseline", zh: "基线", en: "Baseline", x0: [0.5, 0.5, 0.5, 0.5, 0.5], params: {} },
  { id: "delayed", zh: "延迟反馈", en: "Delayed feedback", x0: [0.6, 0.3, 0.5, 0.4, 0.5], params: { delay: 4, inhibition: 1.6 } },
  { id: "runaway", zh: "强正反馈", en: "Strong reinforcement", x0: [0.4, 0.3, 0.4, 0.3, 0.4], params: { reinforcement: 2.2, inhibition: 0.3 } },
  { id: "suppression", zh: "强抑制", en: "Strong inhibition", x0: [0.7, 0.2, 0.6, 0.3, 0.5], params: { inhibition: 2.6, reinforcement: 0.5, growth: 0.35, decay: 0.1 } },
];

/**
 * Descriptive classification of the LAST third of a run (this model only):
 * "equilibrium" if every node's range < tol; "oscillation" if any node keeps a range ≥ tol
 * and crosses its own mean at least 4 times; otherwise "transient / drifting".
 */
export function classifyRun(run: NetworkRun, tol = 1e-3): { kind: "equilibrium" | "oscillation" | "drifting"; amplitude: number[] } {
  const start = Math.floor((run.x.length * 2) / 3);
  const tail = run.x.slice(start);
  const amplitude = [0, 1, 2, 3, 4].map((i) => { const v = tail.map((r) => r[i]); return Math.max(...v) - Math.min(...v); });
  if (amplitude.every((a) => a < tol)) return { kind: "equilibrium", amplitude };
  const crossings = [0, 1, 2, 3, 4].map((i) => {
    const v = tail.map((r) => r[i]);
    const m = v.reduce((a, b) => a + b, 0) / v.length;
    let c = 0;
    for (let k = 1; k < v.length; k++) if ((v[k - 1] - m) * (v[k] - m) < 0) c++;
    return c;
  });
  return { kind: amplitude.some((a, i) => a >= tol && crossings[i] >= 4) ? "oscillation" : "drifting", amplitude };
}

/** Sensitivity: max tail amplitude as one parameter is swept (same initial conditions). */
export function sweep(x0: number[], p: NetworkParams, key: "reinforcement" | "inhibition" | "decay" | "delay", values: number[], steps: number) {
  return values.map((v) => {
    const run = simulateNetwork(x0, { ...p, [key]: v }, steps);
    const c = classifyRun(run);
    return { value: v, amplitude: Math.max(...c.amplitude), kind: c.kind };
  });
}
