/**
 * Wu Xing Dynamics — a bounded, ILLUSTRATIVE dynamical system on the
 * traditional five-element signed directed graph.
 *
 * Traditional relations (传统规则):
 *   Generating 相生: Wood → Fire → Earth → Metal → Water → Wood       (i → i+1 mod 5)
 *   Overcoming 相克: Wood → Earth → Water → Fire → Metal → Wood       (i → i+2 mod 5)
 *
 * Mathematical model (数学模型) — this is a modelling choice made for this lab,
 * not a traditional formula and not a measurement of any physical quantity:
 *
 *   dx_i/dt =  r·x_i·(1 − x_i)                 growth (logistic, self-limiting)
 *            − δ·x_i                           decay
 *            + α·x_{m(i)}·(1 − x_i)            generating influence from mother m(i) = i−1
 *            − β·x_{c(i)}·x_i                  overcoming influence from controller c(i) = i−2
 *            + u_i(t)·(1 − x_i)                external input (≥ 0)
 *            − d_i(t)·x_i                      external drain (≥ 0)
 *
 * Invariance: every positive term carries a factor (1 − x_i) and every negative
 * term carries a factor x_i, so the closed box [0, 1]^5 is forward-invariant for
 * the exact flow. Numerically we integrate with classical RK4 and additionally
 * clamp to [0, 1] (clamp events are counted and reported).
 */
import { clamp } from "@/lib/statistics/stats";
import { eigenvalues, numericJacobian, type Complex, type Matrix } from "@/lib/math/linalg";

export const ELEMENTS = [
  { id: "wood", zh: "木", en: "Wood" },
  { id: "fire", zh: "火", en: "Fire" },
  { id: "earth", zh: "土", en: "Earth" },
  { id: "metal", zh: "金", en: "Metal" },
  { id: "water", zh: "水", en: "Water" },
] as const;

export type ElementIndex = 0 | 1 | 2 | 3 | 4;
export type Vec5 = [number, number, number, number, number];

export const generates = (i: number) => (i + 1) % 5;
export const overcomes = (i: number) => (i + 2) % 5;
export const motherOf = (i: number) => (i + 4) % 5;
export const controllerOf = (i: number) => (i + 3) % 5;

export const GENERATING_EDGES: [number, number][] = [0, 1, 2, 3, 4].map((i) => [i, generates(i)]);
export const OVERCOMING_EDGES: [number, number][] = [0, 1, 2, 3, 4].map((i) => [i, overcomes(i)]);

export interface Shock {
  element: number;
  start: number;
  end: number;
  magnitude: number;
  kind: "surge" | "drain";
}

export interface WuxingParams {
  growth: number; // r
  reinforcement: number; // α
  inhibition: number; // β
  decay: number; // δ
  input: Vec5; // constant u_i ≥ 0
  shock: Shock | null;
  dt: number;
}

export const DEFAULT_PARAMS: WuxingParams = {
  growth: 0.2,
  reinforcement: 0.6,
  inhibition: 0.6,
  decay: 0.3,
  input: [0, 0, 0, 0, 0],
  shock: null,
  dt: 0.05,
};

export function inputsAt(p: WuxingParams, t: number): { u: number[]; d: number[] } {
  const u = p.input.map((x) => Math.max(0, x));
  const d = [0, 0, 0, 0, 0];
  const s = p.shock;
  if (s && t >= s.start && t < s.end) {
    if (s.kind === "surge") u[s.element] += Math.max(0, s.magnitude);
    else d[s.element] += Math.max(0, s.magnitude);
  }
  return { u, d };
}

/** Right-hand side f(x, t). */
export function derivative(x: readonly number[], t: number, p: WuxingParams): number[] {
  const { u, d } = inputsAt(p, t);
  const out = new Array<number>(5);
  for (let i = 0; i < 5; i++) {
    const xi = x[i];
    out[i] =
      p.growth * xi * (1 - xi) -
      p.decay * xi +
      p.reinforcement * x[motherOf(i)] * (1 - xi) -
      p.inhibition * x[controllerOf(i)] * xi +
      u[i] * (1 - xi) -
      d[i] * xi;
  }
  return out;
}

/** Decomposition of each term for the inspector. */
export function terms(x: readonly number[], t: number, p: WuxingParams) {
  const { u, d } = inputsAt(p, t);
  return [0, 1, 2, 3, 4].map((i) => ({
    growth: p.growth * x[i] * (1 - x[i]),
    decay: -p.decay * x[i],
    generating: p.reinforcement * x[motherOf(i)] * (1 - x[i]),
    overcoming: -p.inhibition * x[controllerOf(i)] * x[i],
    external: u[i] * (1 - x[i]) - d[i] * x[i],
  }));
}

export interface StepResult {
  x: Vec5;
  clamped: number;
  repaired: number;
}

/** One classical Runge–Kutta (RK4) step, followed by bounding to [0, 1]. */
export function rk4Step(x: readonly number[], t: number, p: WuxingParams): StepResult {
  const h = p.dt;
  const k1 = derivative(x, t, p);
  const x2 = x.map((v, i) => v + (h / 2) * k1[i]);
  const k2 = derivative(x2, t + h / 2, p);
  const x3 = x.map((v, i) => v + (h / 2) * k2[i]);
  const k3 = derivative(x3, t + h / 2, p);
  const x4 = x.map((v, i) => v + h * k3[i]);
  const k4 = derivative(x4, t + h, p);
  let clamped = 0;
  let repaired = 0;
  const next = x.map((v, i) => {
    let n = v + (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
    if (!Number.isFinite(n)) {
      repaired++;
      n = v;
    }
    const c = clamp(n, 0, 1);
    if (c !== n) clamped++;
    return c;
  }) as Vec5;
  return { x: next, clamped, repaired };
}

export interface Sample {
  t: number;
  x: Vec5;
}

export function simulate(x0: Vec5, p: WuxingParams, steps: number, t0 = 0): { samples: Sample[]; clamped: number; repaired: number } {
  const samples: Sample[] = [{ t: t0, x: x0.slice() as Vec5 }];
  let x = x0.slice() as Vec5;
  let t = t0;
  let clamped = 0;
  let repaired = 0;
  for (let s = 0; s < steps; s++) {
    const r = rk4Step(x, t, p);
    x = r.x;
    t += p.dt;
    clamped += r.clamped;
    repaired += r.repaired;
    samples.push({ t, x: x.slice() as Vec5 });
  }
  return { samples, clamped, repaired };
}

/** Signed interaction matrix W: W[i][j] is the direct effect of j on i in the graph. */
export function interactionMatrix(p: WuxingParams): Matrix {
  const W: Matrix = Array.from({ length: 5 }, () => new Array(5).fill(0));
  for (let i = 0; i < 5; i++) {
    W[i][motherOf(i)] += p.reinforcement;
    W[i][controllerOf(i)] -= p.inhibition;
    W[i][i] += p.growth - p.decay;
  }
  return W;
}

export interface Stability {
  speed: number; // ‖f(x)‖
  jacobian: Matrix;
  eigen: Complex[];
  maxRe: number;
  equilibrium: Vec5 | null;
  eqEigen: Complex[] | null;
  eqMaxRe: number | null;
  classification: "stable-node" | "stable-focus" | "unstable" | "no-equilibrium-found";
}

/**
 * Stability indicators for the DEFINED model (external shock ignored, constant
 * input kept). We integrate the autonomous system forward to look for a fixed
 * point and linearise there.
 */
export function stability(x: readonly number[], p: WuxingParams): Stability {
  const auto: WuxingParams = { ...p, shock: null };
  const f = (v: number[]) => derivative(v, 0, auto);
  const fx = f(x.slice());
  const speed = Math.hypot(...fx);
  const J = numericJacobian(f, x.slice());
  const eig = eigenvalues(J);
  const maxRe = Math.max(...eig.map((e) => e.re));

  // search for an equilibrium
  let v = x.slice() as Vec5;
  const sp = { ...auto, dt: 0.05 };
  for (let i = 0; i < 6000; i++) v = rk4Step(v, 0, sp).x;
  const res = Math.hypot(...f(v));
  let equilibrium: Vec5 | null = null;
  let eqEigen: Complex[] | null = null;
  let eqMaxRe: number | null = null;
  let classification: Stability["classification"] = "no-equilibrium-found";
  if (res < 1e-6) {
    equilibrium = v;
    eqEigen = eigenvalues(numericJacobian(f, v));
    eqMaxRe = Math.max(...eqEigen.map((e) => e.re));
    const complex = eqEigen.some((e) => Math.abs(e.im) > 1e-6);
    classification = eqMaxRe < 0 ? (complex ? "stable-focus" : "stable-node") : "unstable";
  }
  return { speed, jacobian: J, eigen: eig, maxRe, equilibrium, eqEigen, eqMaxRe, classification };
}

/** Count sign changes of the first difference — a crude oscillation indicator. */
export function oscillationIndex(series: readonly number[]): number {
  let changes = 0;
  let prev = 0;
  for (let i = 1; i < series.length; i++) {
    const d = series[i] - series[i - 1];
    if (Math.abs(d) < 1e-7) continue;
    const s = Math.sign(d);
    if (prev !== 0 && s !== prev) changes++;
    prev = s;
  }
  return changes;
}

/* ───────── Presets ───────── */
export interface Preset {
  id: string;
  zh: string;
  en: string;
  x0: Vec5;
  params: Partial<WuxingParams>;
  note: { zh: string; en: string };
}

export const PRESETS: Preset[] = [
  {
    id: "balanced",
    zh: "均衡系统",
    en: "Balanced System",
    x0: [0.5, 0.5, 0.5, 0.5, 0.5],
    params: { growth: 0.2, reinforcement: 0.6, inhibition: 0.6, decay: 0.3, shock: null, input: [0, 0, 0, 0, 0] },
    note: { zh: "生克强度相等，系统迅速趋向对称平衡。", en: "Equal reinforcement and inhibition; the system settles to a symmetric equilibrium." },
  },
  {
    id: "reinforce",
    zh: "强相生",
    en: "High Reinforcement",
    x0: [0.6, 0.3, 0.5, 0.2, 0.4],
    params: { growth: 0.2, reinforcement: 1.6, inhibition: 0.3, decay: 0.3, shock: null, input: [0, 0, 0, 0, 0] },
    note: { zh: "正反馈主导：各要素被推向高位饱和。", en: "Positive feedback dominates: levels saturate high." },
  },
  {
    id: "inhibit",
    zh: "强相克",
    en: "High Inhibition",
    x0: [0.7, 0.2, 0.6, 0.3, 0.5],
    params: { growth: 0.35, reinforcement: 0.5, inhibition: 2.6, decay: 0.1, shock: null, input: [0, 0, 0, 0, 0] },
    note: { zh: "负反馈环路占优：出现阻尼振荡，平衡点更低。", en: "Negative feedback loops dominate: damped oscillation toward a lower equilibrium." },
  },
  {
    id: "shock",
    zh: "外部冲击",
    en: "External Shock",
    x0: [0.5, 0.5, 0.5, 0.5, 0.5],
    params: {
      growth: 0.2, reinforcement: 0.6, inhibition: 0.9, decay: 0.3, input: [0, 0, 0, 0, 0],
      shock: { element: 1, start: 5, end: 7, magnitude: 3, kind: "surge" },
    },
    note: { zh: "t∈[5,7) 对火施加外部输入，观察扰动如何沿生克边传播并衰减。", en: "A surge into Fire during t∈[5,7); watch the perturbation propagate along edges and decay." },
  },
  {
    id: "recovery",
    zh: "恢复",
    en: "Recovery",
    x0: [0.02, 0.6, 0.6, 0.6, 0.6],
    params: { growth: 0.3, reinforcement: 0.7, inhibition: 0.5, decay: 0.25, shock: null, input: [0, 0, 0, 0, 0] },
    note: { zh: "木初始接近零；在水的相生支持下逐渐恢复。", en: "Wood starts near zero and recovers through generating support from Water." },
  },
];
