/**
 * Counterfactual civilization engine.
 *
 * Guarantees (tested):
 *  • every branch starts from identical initial conditions and configuration;
 *  • every branch consumes the SAME pre-generated exogenous series (raw draws), so an
 *    intervention can never shift unrelated random events;
 *  • history before the intervention step is identical across branches;
 *  • identical seed + intervention → identical alternative trajectory.
 * Synthetic counterfactuals show what THIS MODEL implies under its assumptions;
 * they do not establish what would have happened in any actual history.
 */
import { simulate, generateExogenous, cloneConfig, type SimConfig, type Intervention, type Trajectory } from "./dynamics";
import { STATE_KEYS, type StateKey } from "./types";
import { quantileSorted } from "./statistics";

export interface BranchResult {
  baseline: Trajectory;
  branches: { intervention: Intervention; trajectory: Trajectory; divergenceStep: number | null; finalDiff: Record<StateKey, number>; resourceChange: number[] }[];
}

/** First step whose state differs (|Δ| > 1e-12) between two trajectories; null if never. */
export function divergenceStep(a: Trajectory, b: Trajectory): number | null {
  const n = Math.min(a.states.length, b.states.length);
  for (let t = 0; t < n; t++) if (STATE_KEYS.some((k) => Math.abs(a.states[t][k] - b.states[t][k]) > 1e-12)) return t;
  return null;
}

export function runBranches(config: SimConfig, interventions: Intervention[]): BranchResult {
  const exo = generateExogenous(config.seed, Math.max(1, Math.floor(config.steps)));
  const baseline = simulate(config, [], exo);
  const branches = interventions.map((iv) => {
    const trajectory = simulate(config, [iv], exo);
    const a = baseline.states[baseline.states.length - 1];
    const b = trajectory.states[trajectory.states.length - 1];
    const finalDiff = Object.fromEntries(STATE_KEYS.map((k) => [k, b[k] - a[k]])) as Record<StateKey, number>;
    const ra = baseline.ticks[baseline.ticks.length - 1]?.stakeholderResources ?? [];
    const rb = trajectory.ticks[trajectory.ticks.length - 1]?.stakeholderResources ?? [];
    return { intervention: iv, trajectory, divergenceStep: divergenceStep(baseline, trajectory), finalDiff, resourceChange: rb.map((v, i) => v - (ra[i] ?? 0)) };
  });
  return { baseline, branches };
}

/** Distribution over seeds of (branch − baseline) for the final or mean value of `key`. */
export function seedSensitivity(config: SimConfig, iv: Intervention, key: StateKey, runs: number, stat: "final" | "mean" = "final") {
  const diffs: number[] = [];
  for (let r = 0; r < Math.min(Math.max(1, runs), 60); r++) {
    const c = { ...config, seed: (config.seed + r * 7919) >>> 0 };
    const { baseline, branches } = runBranches(c, [iv]);
    const v = (tr: Trajectory) => {
      const xs = tr.states.slice(iv.fromStep + 1).map((s) => s[key]);
      return stat === "final" ? xs[xs.length - 1] : xs.reduce((a, b) => a + b, 0) / Math.max(xs.length, 1);
    };
    diffs.push(v(branches[0].trajectory) - v(baseline));
  }
  const s = diffs.slice().sort((a, b) => a - b);
  const mean = diffs.reduce((a, b) => a + b, 0) / diffs.length;
  return { diffs, mean, p05: quantileSorted(s, 5), p50: quantileSorted(s, 50), p95: quantileSorted(s, 95), positive: diffs.filter((d) => d > 1e-9).length, negative: diffs.filter((d) => d < -1e-9).length, runs: diffs.length };
}

/* ───────── Intervention templates ───────── */
export interface InterventionTemplate {
  id: string;
  zh: string;
  en: string;
  build: (step: number, base: SimConfig) => Intervention;
}

const withMin = (base: SimConfig, key: keyof SimConfig["governance"]["minShare"], v: number) => ({
  constraintsEnabled: true,
  minShare: { ...base.governance.minShare, [key]: Math.max(base.governance.minShare[key], v) },
  maxShare: { ...base.governance.maxShare, [key]: Math.max(base.governance.maxShare[key], v) },
});

export const INTERVENTIONS: InterventionTemplate[] = [
  { id: "knowledge", zh: "提高知识可及性", en: "Improve knowledge accessibility", build: (t, b) => ({ id: "knowledge", label: "Improve knowledge accessibility", fromStep: t, ai: { knowledgeAccessibility: Math.max(b.ai.knowledgeAccessibility, 0.9) }, stakeholderAdd: { informationAccess: 0.2 }, env: { knowledgeDiffusion: Math.min(0.05, b.env.knowledgeDiffusion + 0.01) } }) },
  { id: "ownership", zh: "改变技术所有权", en: "Change technology ownership", build: (t, b) => ({ id: "ownership", label: "Change technology ownership", fromStep: t, ai: { ownershipConcentration: b.ai.ownershipConcentration > 0.5 ? 0.2 : 0.9 } }) },
  { id: "participation", zh: "提高公共参与", en: "Increase public participation", build: (t) => ({ id: "participation", label: "Increase public participation", fromStep: t, stakeholderAdd: { participationCapacity: 0.3 }, feedback: { participation: true } }) },
  { id: "weights", zh: "修改决策权重", en: "Modify decision weights", build: (t, b) => ({ id: "weights", label: "Modify decision weights", fromStep: t, governance: { mechanism: b.governance.mechanism === "population" ? "influence" : "population" } }) },
  { id: "information", zh: "改变信息分布", en: "Change information distribution", build: (t) => ({ id: "information", label: "Change information distribution", fromStep: t, powerMix: [{ dim: "narrativePower", toward: "population", amount: 0.5 }] }) },
  { id: "efficiency", zh: "提高资源效率", en: "Increase resource efficiency", build: (t, b) => ({ id: "efficiency", label: "Increase resource efficiency", fromStep: t, governance: withMin(b, "resourceManagement", 0.25) }) },
  { id: "oversight", zh: "引入更强监督", en: "Introduce stronger oversight", build: (t, b) => ({ id: "oversight", label: "Introduce stronger oversight", fromStep: t, governance: withMin(b, "oversightInvestment", 0.2), feedback: { oversight: true } }) },
  { id: "education", zh: "增加教育投入", en: "Increase education investment", build: (t, b) => ({ id: "education", label: "Increase education investment", fromStep: t, governance: withMin(b, "educationInvestment", 0.3) }) },
  { id: "gains", zh: "改变生产率收益分配", en: "Change distribution of productivity gains", build: (t, b) => ({ id: "gains", label: "Change distribution of productivity gains", fromStep: t, distribution: { aiDividend: b.distribution.aiDividend > 0.3 ? 0 : 0.6 } }) },
  { id: "agenda", zh: "修改议程选择机制", en: "Modify agenda-selection mechanism", build: (t, b) => ({ id: "agenda", label: "Modify agenda-selection mechanism", fromStep: t, governance: b.governance.agendaEnabled ? { agendaEnabled: false } : { agendaEnabled: true, agendaCapacity: 3 } }) },
];

/**
 * One-at-a-time attribution for a two-society comparison: starting from config A,
 * apply each factor of B alone (same seed and shocks) and report the change in `key`.
 * The sum of one-at-a-time effects need not equal the joint effect (interactions).
 */
export function oneAtATime(a: SimConfig, factors: { id: string; label: string; apply: (c: SimConfig) => SimConfig }[], key: StateKey) {
  const exo = generateExogenous(a.seed, Math.max(1, Math.floor(a.steps)));
  const mean = (tr: Trajectory) => tr.states.reduce((s, x) => s + x[key], 0) / tr.states.length;
  const base = mean(simulate(a, [], exo));
  const each = factors.map((f) => ({ id: f.id, label: f.label, effect: mean(simulate(f.apply(cloneConfig(a)), [], exo)) - base }));
  const joint = mean(simulate(factors.reduce((c, f) => f.apply(c), cloneConfig(a)), [], exo)) - base;
  return { base, each, joint, interaction: joint - each.reduce((s, x) => s + x.effect, 0) };
}
