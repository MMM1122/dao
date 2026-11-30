/**
 * Free Will Sandbox — an abstract agent model.
 *
 *   S(t+1) = F(S(t), E(t), A(t), noise(t))
 *
 * All variables are ABSTRACT simulation quantities on [0, 100]. They are not
 * measurements of people and nothing here is derived from astrology. Weights are
 * illustrative modelling choices, documented below and in docs/MATH.md.
 *
 * Design principles:
 *  • Time budget: learning + rest + adaptation practice + work = 1 (opportunity cost).
 *  • Diminishing returns: gains scale with (1 − level).
 *  • Overwork (busy share above 0.6) costs wellbeing quadratically; low wellbeing lowers effectiveness.
 *  • Learning costs resources; if resources are short, learning is scaled down (hard constraint).
 *  • Exploration has a higher-variance payoff than exploitation; risk scales both mean and variance.
 *  • Exogenous randomness E(t) is pre-generated from the seed and SHARED by every agent.
 *  • Agent-internal randomness (ε-greedy) uses an independent derived stream.
 */
import { mulberry32, normal, deriveSeed, hashSeed, type RNG } from "@/lib/random/prng";
import { clamp, summarize } from "@/lib/statistics/stats";

export interface AgentState {
  knowledge: number;
  resources: number;
  wellbeing: number;
  relationships: number;
  adaptability: number;
}
export const STATE_KEYS: (keyof AgentState)[] = ["knowledge", "resources", "wellbeing", "relationships", "adaptability"];

export interface Action {
  learning: number; // share of time on learning
  rest: number; // share of time on recovery / rest / social
  adapt: number; // share of time practising adaptability
  explore: number; // 0 = exploit known options, 1 = explore new ones
  risk: number; // risk tolerance 0..1
  allocation: number; // share of resources placed in a risky investment
}
export const ACTION_KEYS: (keyof Action)[] = ["learning", "rest", "adapt", "explore", "risk", "allocation"];

export interface EnvParams {
  opportunity: number; // base opportunity 0..1
  support: number; // environmental support 0..1
  volatility: number; // economic volatility 0..1
  constraints: number; // external constraints 0..1
  shockRate: number; // probability of a random shock per step
  shockSize: number; // typical shock magnitude (resource units)
}

export const DEFAULT_ENV: EnvParams = {
  opportunity: 0.6,
  support: 0.5,
  volatility: 0.4,
  constraints: 0.2,
  shockRate: 0.08,
  shockSize: 12,
};

export const INITIAL_STATE: AgentState = { knowledge: 50, resources: 50, wellbeing: 50, relationships: 50, adaptability: 50 };

export interface EnvStep {
  t: number;
  opportunity: number;
  market: number; // standard normal draw
  shock: number; // ≤ 0
  discovery: number; // U(0,1)
}

/** Pre-generate the exogenous environment. Exactly four draws per step (plus fixed phase), regardless of branches. */
export function generateEnv(seed: number, steps: number, p: EnvParams): EnvStep[] {
  const rng = mulberry32(deriveSeed(seed, "environment"));
  const phase = rng() * Math.PI * 2;
  const out: EnvStep[] = [];
  for (let t = 0; t < steps; t++) {
    const n1 = normal(rng);
    const market = normal(rng);
    const u = rng();
    const mag = rng();
    const discovery = rng();
    out.push({
      t,
      opportunity: clamp(p.opportunity + 0.15 * Math.sin((2 * Math.PI * t) / 20 + phase) + 0.1 * p.volatility * n1, 0.05, 1),
      market,
      shock: u < p.shockRate ? -p.shockSize * (0.5 + mag) : 0,
      discovery,
    });
  }
  return out;
}

export function normalizeAction(a: Action): Action {
  const c = (x: number) => clamp(Number.isFinite(x) ? x : 0, 0, 1);
  let learning = c(a.learning), rest = c(a.rest), adapt = c(a.adapt);
  const sum = learning + rest + adapt;
  if (sum > 1) {
    learning /= sum;
    rest /= sum;
    adapt /= sum;
  }
  return { learning, rest, adapt, explore: c(a.explore), risk: c(a.risk), allocation: c(a.allocation) };
}

export interface StepInfo {
  income: number;
  investmentReturn: number;
  learningCost: number;
  learningScale: number;
  shockLoss: number;
  work: number;
}

/** The transition function F. Pure and bounded. */
export function transition(s: AgentState, e: EnvStep, aIn: Action, p: EnvParams): { next: AgentState; info: StepInfo } {
  const a = normalizeAction(aIn);
  const k = s.knowledge / 100, w = s.wellbeing / 100, rel = s.relationships / 100, ad = s.adaptability / 100;
  const work = Math.max(0, 1 - a.learning - a.rest - a.adapt);
  const energy = 0.4 + 0.6 * w;
  const eff = energy * (1 - 0.5 * p.constraints);

  // Resource constraint on learning
  const wantedCost = 3 * a.learning;
  const learningScale = wantedCost > 0 ? Math.min(1, s.resources / wantedCost) : 1;
  const learningCost = wantedCost * learningScale;
  const L = a.learning * learningScale;

  // Knowledge: diminishing returns + forgetting
  const dK = 100 * (0.25 * L * eff * (1 - k) * (0.6 + 0.4 * p.support)) - 1.0 * k;

  // Income: exploit vs explore
  const exploreHit = e.discovery < 0.25 + 0.5 * k ? 1.6 : 0.2;
  const income = 14 * work * eff * e.opportunity * ((1 - a.explore) * (0.5 + 0.7 * k) + a.explore * exploreHit);
  const living = 2.5;
  const invested = a.allocation * s.resources;
  const investmentReturn = invested * (0.004 + a.risk * (0.008 + 0.25 * p.volatility * e.market));

  // Shock: exposure depends on risk-taking; adaptability and relationships buffer it
  const mag = Math.abs(e.shock);
  const rawLoss = mag * (0.3 + 1.2 * a.risk * a.allocation) * (1 - 0.5 * ad);
  let dR = income + investmentReturn - living - learningCost;
  const shockLoss = Math.min(rawLoss, Math.max(0, s.resources + dR));
  dR -= shockLoss;

  const busy = work + L + a.adapt;
  const strain = 0.1 * Math.max(0, busy - 0.6) ** 2 * (1 + p.constraints);
  const financialStress = s.resources + dR < 10 ? 3 : 0;
  const shockW = mag * 0.5 * (1 - ad) * (1 - 0.5 * rel);
  const dW = 100 * (0.25 * a.rest * (1 - w) - 0.01 * w - strain + 0.02 * (rel - 0.5)) - shockW - financialStress;

  const dRel = 100 * (0.08 * a.rest * (1 - rel) * (0.5 + 0.5 * p.support) + 0.03 * a.explore * (1 - rel) - 0.015 * rel);
  const adversity = mag > 0 && w > 0.3 ? 2 * (1 - ad) : 0;
  const dA = 100 * (0.1 * a.adapt * (1 - ad) + 0.04 * a.explore * (1 - ad) - 0.01 * ad) + adversity;

  const b = (x: number) => clamp(Number.isFinite(x) ? x : 0, 0, 100);
  return {
    next: {
      knowledge: b(s.knowledge + dK),
      resources: b(s.resources + dR),
      wellbeing: b(s.wellbeing + dW),
      relationships: b(s.relationships + dRel),
      adaptability: b(s.adaptability + dA),
    },
    info: { income, investmentReturn, learningCost, learningScale, shockLoss, work },
  };
}

/** Equal-weight composite index. An arbitrary summary — not a measure of a good life. */
export const composite = (s: AgentState) => (s.knowledge + s.resources + s.wellbeing + s.relationships + s.adaptability) / 5;

/* ───────── Strategies ───────── */
export type StrategyId = "explorer" | "optimizer" | "riskTaker" | "stability" | "adaptive" | "learner" | "custom";

export const FIXED_ACTIONS: Record<"explorer" | "optimizer" | "riskTaker" | "stability", Action> = {
  explorer: { learning: 0.25, rest: 0.2, adapt: 0.15, explore: 0.8, risk: 0.5, allocation: 0.3 },
  optimizer: { learning: 0.15, rest: 0.1, adapt: 0.05, explore: 0.1, risk: 0.4, allocation: 0.5 },
  riskTaker: { learning: 0.1, rest: 0.15, adapt: 0.05, explore: 0.5, risk: 1, allocation: 0.8 },
  stability: { learning: 0.1, rest: 0.3, adapt: 0.1, explore: 0.15, risk: 0.1, allocation: 0.15 },
};

export const STRATEGIES: { id: StrategyId; zh: string; en: string; desc: { zh: string; en: string } }[] = [
  { id: "explorer", zh: "探索者", en: "Explorer", desc: { zh: "高探索、适度学习与风险。", en: "High exploration, moderate learning and risk." } },
  { id: "optimizer", zh: "优化者", en: "Optimizer", desc: { zh: "深耕已知选项，工作时间多、休息少。", en: "Exploits known options; long work hours, little rest." } },
  { id: "riskTaker", zh: "冒险者", en: "Risk Taker", desc: { zh: "高风险、高投资比例。", en: "High risk tolerance and large risky allocation." } },
  { id: "stability", zh: "求稳者", en: "Stability Seeker", desc: { zh: "低风险、重休息与关系。", en: "Low risk; prioritises rest and relationships." } },
  { id: "adaptive", zh: "自适应规则", en: "Adaptive Rule", desc: { zh: "根据自身状态切换（固定的条件规则）。", en: "Switches based on own state (a fixed conditional rule)." } },
  { id: "learner", zh: "学习型（ε-贪心）", en: "Adaptive Learner (ε-greedy)", desc: { zh: "从模拟反馈中学习选择哪种策略。", en: "Learns which strategy to use from simulated feedback." } },
  { id: "custom", zh: "自定义策略", en: "Custom Policy", desc: { zh: "使用你设定的行动参数。", en: "Uses the action sliders you set." } },
];

export function adaptiveRule(s: AgentState): Action {
  const a: Action = { learning: 0.2, rest: 0.2, adapt: 0.1, explore: 0.4, risk: 0.4, allocation: 0.3 };
  if (s.knowledge < 35) a.learning = 0.3;
  if (s.wellbeing < 40) { a.rest = 0.4; a.learning = 0.1; }
  if (s.resources < 25) { a.learning = 0.05; a.explore = 0.1; a.allocation = 0.1; a.risk = 0.2; }
  return a;
}

export const LEARNER_ARMS = ["explorer", "optimizer", "riskTaker", "stability"] as const;
export type Arm = (typeof LEARNER_ARMS)[number];

export interface LearnerConfig {
  epsilon: number;
  alpha: number; // step size for value update
}
export const DEFAULT_LEARNER: LearnerConfig = { epsilon: 0.15, alpha: 0.2 };

/* ───────── Simulation ───────── */
export interface Override {
  fromStep: number;
  mode: "single" | "onward";
  action: Action;
}

export interface SimOptions {
  seed: number;
  steps: number;
  env: EnvParams;
  initial?: AgentState;
  customAction?: Action;
  learner?: LearnerConfig;
  override?: Override | null;
  /** reuse a pre-generated environment (must match seed/steps/env) */
  envSeries?: EnvStep[];
}

export interface Trajectory {
  strategy: StrategyId;
  states: AgentState[]; // length steps + 1
  actions: Action[];
  arms: (Arm | null)[];
  q: Record<Arm, number>[];
  info: StepInfo[];
  env: EnvStep[];
  utility: number[];
}

export function simulate(strategy: StrategyId, o: SimOptions): Trajectory {
  const env = o.envSeries ?? generateEnv(o.seed, o.steps, o.env);
  const agentRng: RNG = mulberry32(deriveSeed(o.seed, `agent:${strategy}`));
  const lc = o.learner ?? DEFAULT_LEARNER;
  let s: AgentState = { ...(o.initial ?? INITIAL_STATE) };
  const states: AgentState[] = [s];
  const actions: Action[] = [];
  const arms: (Arm | null)[] = [];
  const qs: Record<Arm, number>[] = [];
  const infos: StepInfo[] = [];
  const utility: number[] = [composite(s)];
  const q: Record<Arm, number> = { explorer: 0, optimizer: 0, riskTaker: 0, stability: 0 };

  for (let t = 0; t < o.steps; t++) {
    let arm: Arm | null = null;
    let a: Action;
    // agent-internal random draws happen every step for the learner (keeps stream aligned under overrides)
    const explore = strategy === "learner" ? agentRng() : 1;
    const pickR = strategy === "learner" ? agentRng() : 0;
    switch (strategy) {
      case "explorer":
      case "optimizer":
      case "riskTaker":
      case "stability":
        a = FIXED_ACTIONS[strategy];
        break;
      case "adaptive":
        a = adaptiveRule(s);
        break;
      case "custom":
        a = o.customAction ?? FIXED_ACTIONS.stability;
        break;
      case "learner": {
        if (explore < lc.epsilon) arm = LEARNER_ARMS[Math.floor(pickR * LEARNER_ARMS.length)];
        else arm = LEARNER_ARMS.reduce((best, x) => (q[x] > q[best] ? x : best), LEARNER_ARMS[0]);
        a = FIXED_ACTIONS[arm];
        break;
      }
    }
    const ov = o.override;
    if (ov && (ov.mode === "single" ? t === ov.fromStep : t >= ov.fromStep)) {
      a = ov.action;
      arm = null;
    }
    const { next, info } = transition(s, env[t], a, o.env);
    if (strategy === "learner" && arm) {
      const reward = composite(next) - composite(s);
      q[arm] += lc.alpha * (reward - q[arm]);
    }
    s = next;
    states.push(s);
    actions.push(normalizeAction(a));
    arms.push(arm);
    qs.push({ ...q });
    infos.push(info);
    utility.push(composite(s));
  }
  return { strategy, states, actions, arms, q: qs, info: infos, env, utility };
}

/** Run several strategies on the SAME environment series. */
export function parallelLives(strategies: StrategyId[], o: SimOptions): Trajectory[] {
  const env = o.envSeries ?? generateEnv(o.seed, o.steps, o.env);
  return strategies.map((id) => simulate(id, { ...o, envSeries: env }));
}

/** Baseline vs. counterfactual with identical external randomness. */
export function counterfactual(strategy: StrategyId, o: SimOptions, override: Override) {
  const env = o.envSeries ?? generateEnv(o.seed, o.steps, o.env);
  const baseline = simulate(strategy, { ...o, envSeries: env, override: null });
  const alternative = simulate(strategy, { ...o, envSeries: env, override });
  return { baseline, alternative, env };
}

/* ───────── Monte Carlo ───────── */
export const MAX_RUNS = 2000;

export interface MCResult {
  runs: number;
  steps: number;
  byStrategy: Record<string, { finals: AgentState[]; composite: number[]; summary: ReturnType<typeof summarize>; perVar: Record<keyof AgentState, ReturnType<typeof summarize>> }>;
}

export function monteCarlo(strategies: StrategyId[], baseSeed: number, runs: number, o: Omit<SimOptions, "seed" | "envSeries">): MCResult {
  const n = Math.max(1, Math.min(MAX_RUNS, Math.floor(runs)));
  const finals: Record<string, AgentState[]> = Object.fromEntries(strategies.map((s) => [s, []]));
  for (let r = 0; r < n; r++) {
    const seed = hashSeed(`${baseSeed}:${r}`);
    const env = generateEnv(seed, o.steps, o.env);
    for (const id of strategies) {
      const tr = simulate(id, { ...o, seed, envSeries: env });
      finals[id].push(tr.states[tr.states.length - 1]);
    }
  }
  const byStrategy: MCResult["byStrategy"] = {};
  for (const id of strategies) {
    const comp = finals[id].map(composite);
    byStrategy[id] = {
      finals: finals[id],
      composite: comp,
      summary: summarize(comp),
      perVar: Object.fromEntries(STATE_KEYS.map((k) => [k, summarize(finals[id].map((s) => s[k]))])) as Record<keyof AgentState, ReturnType<typeof summarize>>,
    };
  }
  return { runs: n, steps: o.steps, byStrategy };
}

/** Sensitivity of mean final composite to one environment parameter. */
export function sensitivity(
  strategies: StrategyId[],
  param: keyof EnvParams,
  values: number[],
  baseSeed: number,
  runs: number,
  o: Omit<SimOptions, "seed" | "envSeries">,
) {
  return values.map((v) => {
    const mc = monteCarlo(strategies, baseSeed, runs, { ...o, env: { ...o.env, [param]: v } });
    return { value: v, ...Object.fromEntries(strategies.map((s) => [s, mc.byStrategy[s].summary.mean])) } as { value: number } & Record<string, number>;
  });
}
