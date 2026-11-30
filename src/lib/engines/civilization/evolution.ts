/**
 * Conceptual models of historical change (Module A) and the civilization-memory
 * comparison (circle / spiral / regression / branching). These are DIDACTIC
 * mathematical sketches of competing ideas about history — not fitted models.
 * None assumes inevitable progress: growth can be zero or negative, and loss
 * events, stagnation and recovery are all representable.
 */
import { mulberry32, normal, deriveSeed } from "./random";

export type EvolutionModel = "linear" | "cyclical" | "spiral" | "branching";
export const EVOLUTION_MODELS: EvolutionModel[] = ["linear", "cyclical", "spiral", "branching"];

export interface EvolutionParams {
  steps: number; // 20–600
  x0: number; // initial level
  trend: number; // per-step drift (may be negative)
  amplitude: number; // cycle amplitude
  period: number; // cycle period (steps)
  noise: number; // noise s.d.
  retention: number; // [0,1] share of gains retained through each cycle trough (spiral)
  societies: number; // branching: 2–6
  exchange: number; // branching: knowledge exchange rate [0, 0.2]
  lossProbability: number; // branching: per-step probability of a knowledge-loss event
  lossSize: number; // fraction lost in a loss event
  seed: number;
}

export const DEFAULT_EVOLUTION: EvolutionParams = { steps: 200, x0: 0.2, trend: 0.002, amplitude: 0.15, period: 40, noise: 0.01, retention: 0.8, societies: 4, exchange: 0.03, lossProbability: 0.01, lossSize: 0.3, seed: 7 };

export interface EvolutionResult {
  t: number[];
  series: { id: string; label: string; values: number[] }[];
  polar?: { r: number; theta: number }[];
  events: { t: number; series: string; kind: string }[];
}

export function runEvolution(model: EvolutionModel, p: EvolutionParams): EvolutionResult {
  const n = Math.max(10, Math.min(600, Math.round(p.steps)));
  const rng = mulberry32(deriveSeed(p.seed, `evo-${model}`));
  const t = Array.from({ length: n + 1 }, (_, i) => i);
  const events: EvolutionResult["events"] = [];
  const w = (2 * Math.PI) / Math.max(2, p.period);
  if (model === "linear") {
    // x_{t+1} = x_t + trend + ε
    const v = [p.x0];
    for (let i = 1; i <= n; i++) v.push(v[i - 1] + p.trend + p.noise * normal(rng));
    return { t, series: [{ id: "x", label: "level", values: v }], events };
  }
  if (model === "cyclical") {
    // x_t = x0 + A·sin(ωt) + ε  (no cumulative change)
    return { t, series: [{ id: "x", label: "level", values: t.map((i) => p.x0 + p.amplitude * Math.sin(w * i) + p.noise * normal(rng)) }], events };
  }
  if (model === "spiral") {
    // cumulative component K_t: gains during each upswing, a share (1 − retention) of them lost at each trough
    // x_t = K_t + A·sin(ωt) + ε ;  polar view: θ = ωt, r = K_t
    const K = [p.x0];
    for (let i = 1; i <= n; i++) {
      let k = K[i - 1] + p.trend;
      const prevPhase = Math.floor((w * (i - 1) + Math.PI / 2) / (2 * Math.PI));
      const phase = Math.floor((w * i + Math.PI / 2) / (2 * Math.PI));
      if (phase !== prevPhase) {
        const gained = k - K[Math.max(0, i - Math.round(p.period))];
        k -= (1 - p.retention) * Math.max(0, gained);
        events.push({ t: i, series: "x", kind: "trough: partial loss" });
      }
      K.push(k);
    }
    const values = K.map((k, i) => k + p.amplitude * Math.sin(w * i) + p.noise * normal(rng));
    return { t, series: [{ id: "x", label: "level", values }, { id: "k", label: "cumulative component", values: K }], polar: K.map((k, i) => ({ r: k, theta: w * i })), events };
  }
  // branching / network: logistic growth with heterogeneous rates, knowledge exchange, loss events, recovery
  const m = Math.max(2, Math.min(6, Math.round(p.societies)));
  const rates = Array.from({ length: m }, () => Math.max(-0.01, p.trend * 10 * (0.5 + rng())));
  const X: number[][] = Array.from({ length: m }, () => [Math.max(0.01, p.x0 * (0.8 + 0.4 * rng()))]);
  for (let i = 1; i <= n; i++) {
    const prev = X.map((s) => s[i - 1]);
    for (let j = 0; j < m; j++) {
      const others = prev.reduce((a, v, q) => a + (q === j ? 0 : v - prev[j]), 0) / (m - 1);
      let x = prev[j] + rates[j] * prev[j] * (1 - prev[j]) + p.exchange * others + p.noise * normal(rng);
      if (rng() < p.lossProbability) { x *= 1 - p.lossSize; events.push({ t: i, series: `s${j}`, kind: "knowledge loss" }); }
      X[j].push(Math.max(0, Math.min(1, x)));
    }
  }
  return { t, series: X.map((v, j) => ({ id: `s${j}`, label: `society ${String.fromCharCode(65 + j)}`, values: v })), events };
}

/* ───────── Civilization memory ───────── */
export type MemoryMode = "circle" | "spiral" | "regression" | "branching";
export const MEMORY_MODES: MemoryMode[] = ["circle", "spiral", "regression", "branching"];

export interface MemoryParams { steps: number; period: number; education: number; archive: number; access: number; disruption: number; seed: number }
export const DEFAULT_MEMORY: MemoryParams = { steps: 240, period: 40, education: 0.5, archive: 0.5, access: 0.6, disruption: 0.5, seed: 11 };

/**
 * Knowledge stock K, preserved share, and ACCESSIBLE knowledge A = K·access.
 *   K_{t+1} = K_t + g·(1 − K_t) − d·K_t        within a cycle
 *   at each cycle boundary: K ← retain·K, retain depends on mode, archive and disruption
 * circle: retain ≈ low (knowledge mostly lost each cycle)
 * spiral: retain ≈ high (cumulative)
 * regression: a disruption sequence destroys stock AND access
 * branching: two decisions at mid-run — preserve archives vs not — produce divergent paths
 * Knowledge can exist without being accessible: access is tracked separately.
 */
export function runMemory(mode: MemoryMode, p: MemoryParams) {
  const n = Math.max(40, Math.min(600, Math.round(p.steps)));
  const rng = mulberry32(deriveSeed(p.seed, `mem-${mode}`));
  const g = 0.01 + 0.04 * p.education;
  const d = 0.004;
  const base = { circle: 0.15, spiral: 0.9, regression: 0.85, branching: 0.85 }[mode];
  const paths = mode === "branching" ? 2 : 1;
  const out = Array.from({ length: paths }, () => ({ K: [0.1], A: [0.1 * p.access], access: [p.access] }));
  for (let i = 1; i <= n; i++) {
    const boundary = i % Math.max(4, Math.round(p.period)) === 0;
    const noise = 0.005 * normal(rng);
    out.forEach((o, b) => {
      let K = o.K[i - 1] + g * (1 - o.K[i - 1]) - d * o.K[i - 1] + noise;
      let acc = o.access[i - 1];
      if (boundary) {
        let retain = base + (1 - base) * 0.5 * p.archive;
        if (mode === "regression" && i > n / 3) { retain *= 1 - 0.6 * p.disruption; acc *= 1 - 0.3 * p.disruption; }
        if (mode === "branching" && i > n / 2) retain = b === 0 ? Math.min(0.98, retain + 0.1) : retain * (1 - 0.5 * p.disruption);
        K *= retain;
      }
      if (mode === "regression" && i > n / 3) acc = Math.max(0.05, acc - 0.001 * p.disruption);
      else acc = acc + 0.01 * (p.access - acc);
      K = Math.max(0, Math.min(1, K));
      o.K.push(K); o.access.push(acc); o.A.push(K * acc);
    });
  }
  return { t: Array.from({ length: n + 1 }, (_, i) => i), paths: out };
}
