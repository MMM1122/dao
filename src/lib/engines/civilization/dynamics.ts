/**
 * Integrated Civilization Dynamics — one explicit, documented discrete-time model.
 *
 *   S(t+1) = F( S(t), Environment(t), Policy(t), Power(t), Information(t), Technology(t), Noise(t) )
 *
 * Policy(t) is not an input knob: it is produced each tick by the collective decision
 * mechanism from stakeholder preferences, decision weights and agenda access.
 *
 * Update order (one tick). Every stage reads S(t) (the previous state) plus quantities
 * computed by EARLIER stages of the same tick; no state variable reads another's t+1
 * value, so there are no circular dependencies inside a tick.
 *   1 ENV     environment & exogenous draws (pre-generated, config-independent)
 *   2 INFO    knowledge accessibility & effective knowledge
 *   3 POWER   stakeholder shares & effective influence (from previous power vectors)
 *   4 AGENDA  options that reach the decision stage
 *   5 DECIDE  decision weights → allocation shares (= Policy(t))
 *   6 BUDGET  budget = public revenue collected last tick; amounts = shares × budget
 *   7 PRODUCE AI adoption, resource consumption, production
 *   8 DISTRIB labour / capital / dividend / transfer flows to stakeholders
 *   9 SOCIAL  institutions (delayed), knowledge, trust, pressure, wellbeing, …
 *  10 POWERUP power-accumulation feedback (switchable)
 *  11 RECORD  events & clipping report
 *  12 NEXT
 * All state variables are dimensionless indices clipped to [0, 1]; clip events are counted.
 */
import { mulberry32, normal, deriveSeed } from "./random";
import { shares, hhiNormalized, weightedGini } from "./statistics";
import {
  STATE_KEYS, POLICY_KEYS, POWER_DIMS,
  type CivilizationState, type Environment, type Stakeholder, type GovernanceConfig, type FeedbackSwitches, type AITechnology,
  type DistributionConfig, type InformationCoupling, type Exogenous, type PolicyKey, type PowerDim, type StateKey, type AIEconomyState,
} from "./types";
import { normalizeStakeholders, effectiveInfluence, updatePowerShares, withPower, DEFAULT_STAKEHOLDERS, DEFAULT_POWER_WEIGHTS, type PowerWeights } from "./power";
import { decisionWeights, agendaFilter, allocate, nashBargain } from "./governance";
import { aiStep, DEFAULT_AI, type AIStepResult } from "./aiEconomy";
import { generateNetwork, diffuse } from "./information";

export const INSTITUTIONAL_DELAY = 3;
export const SPEND_HALF_SATURATION = 0.02; // e = s / (s + H): diminishing returns to spending
export const STAKEHOLDER_DEPRECIATION = 0.05;
/** Saving rate rises with relative per-capita resources: s_i = 0.05 + 0.5·ρ^γ/(ρ^γ + 1), ρ = pc_i / mean pc, γ = SAVING_CURVATURE. */
export const SAVING_CURVATURE = 1.5;
export function savingRate(pc: number, meanPc: number): number {
  if (!(meanPc > 0)) return 0.3;
  const r = Math.pow(Math.max(pc, 0) / meanPc, SAVING_CURVATURE);
  return 0.05 + (0.5 * r) / (r + 1);
}
export const RETAINED_INVESTMENT = 0.1;
export const MAX_STEPS = 600;
export const PIPELINE = ["ENV", "INFO", "POWER", "AGENDA", "DECIDE", "BUDGET", "PRODUCE", "DISTRIB", "SOCIAL", "POWERUP", "RECORD", "NEXT"] as const;
export type Stage = (typeof PIPELINE)[number];

const c01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const intensity = (spend: number) => (spend > 0 ? spend / (spend + SPEND_HALF_SATURATION) : 0);

export interface SimConfig {
  seed: number;
  steps: number;
  initial: CivilizationState;
  env: Environment;
  stakeholders: Stakeholder[];
  powerWeights: PowerWeights;
  governance: GovernanceConfig;
  feedback: FeedbackSwitches;
  ai: AITechnology;
  distribution: DistributionConfig;
  information: InformationCoupling;
}

export interface Intervention {
  id: string;
  label: string;
  fromStep: number;
  env?: Partial<Environment>;
  ai?: Partial<AITechnology>;
  distribution?: Partial<DistributionConfig>;
  governance?: Partial<GovernanceConfig>;
  powerWeights?: Partial<PowerWeights>;
  feedback?: Partial<FeedbackSwitches>;
  information?: Partial<InformationCoupling>;
  /** One-off edit applied to every stakeholder at fromStep (additive, clipped to [0,1]). */
  stakeholderAdd?: Partial<Record<"participationCapacity" | "informationAccess", number>>;
  /** One-off redistribution of a power dimension at fromStep: shares ← (1−amount)·shares + amount·target. */
  powerMix?: { dim: PowerDim; toward: "population" | "equal"; amount: number }[];
}

/** Raw draws only — what they MEAN depends on the environment at each step, so interventions never change the draws. */
export function generateExogenous(seed: number, steps: number): Exogenous[] {
  const rng = mulberry32(deriveSeed(seed, "civilization-exogenous-v2"));
  return Array.from({ length: steps }, (_, t) => ({ t, climateZ: normal(rng), shockU: rng(), shockSize: rng() }));
}

export function shockFor(x: Exogenous, env: Environment): number {
  const p = 0.02 + 0.08 * env.environmentalVolatility;
  return x.shockU < p ? env.externalShockMagnitude * (0.5 + x.shockSize) : 0;
}

/** Logistic regeneration with a small floor: r·R·(1 − R/K) + 0.002. */
export function regeneration(R: number, env: Environment): number {
  return env.resourceRegeneration * R * (1 - R / Math.max(env.resourceCapacity, 1e-6)) + 0.002;
}

/**
 * Three state variables are NOT free initial conditions: they are computed from the
 * stakeholder configuration (inequality = population-weighted Gini of per-capita
 * resources; power / information concentration = normalized HHI of influence / narrative power).
 */
export function derivedInitial(config: SimConfig): Pick<CivilizationState, "inequality" | "powerConcentration" | "informationConcentration"> {
  const N = normalizeStakeholders(config.stakeholders);
  const pc = N.res.map((r, i) => (N.pop[i] > 0 ? r / N.pop[i] : 0));
  return {
    inequality: weightedGini(pc, N.pop) ?? config.initial.inequality,
    powerConcentration: hhiNormalized(effectiveInfluence(N.dims, config.powerWeights).influence),
    informationConcentration: hhiNormalized(N.dims.narrativePower),
  };
}

export interface LogEvent { stage: Stage; text: string }

export interface TickRecord {
  t: number;
  shock: number;
  climateZ: number;
  knowledgeAccess: number;
  effectiveKnowledge: number;
  infoCoverage?: number;
  exposureDiversity?: number;
  weights: number[];
  influence: number[];
  available: boolean[];
  visibility: number[];
  unrepresented: number;
  budget: number;
  policy: Record<PolicyKey, number>;
  amounts: Record<PolicyKey, number>;
  intensities: Record<PolicyKey, number>;
  consumption: number;
  shortage: number;
  regeneration: number;
  ai: AIStepResult;
  aiEconomy: AIEconomyState;
  incomes: number[];
  transfers: number[];
  stakeholderResources: number[];
  stakeholderInfluence: number[];
  powerDims: Record<PowerDim, number[]>;
  feedbackApplied: string[];
  clipped: StateKey[];
  log: LogEvent[];
}

export interface Trajectory {
  config: SimConfig;
  states: CivilizationState[];
  ticks: TickRecord[];
  exogenous: Exogenous[];
  clipCounts: Record<StateKey, number>;
  error?: string;
  haltedAt?: number;
  stakeholderNames: string[];
}

function effectiveConfig(base: SimConfig, interventions: readonly Intervention[], t: number) {
  let env = base.env, ai = base.ai, distribution = base.distribution, governance = base.governance, powerWeights = base.powerWeights, feedback = base.feedback, information = base.information;
  for (const iv of interventions) if (t >= iv.fromStep) {
    if (iv.env) env = { ...env, ...iv.env };
    if (iv.ai) ai = { ...ai, ...iv.ai };
    if (iv.distribution) distribution = { ...distribution, ...iv.distribution };
    if (iv.governance) governance = { ...governance, ...iv.governance };
    if (iv.powerWeights) powerWeights = { ...powerWeights, ...iv.powerWeights };
    if (iv.feedback) feedback = { ...feedback, ...iv.feedback };
    if (iv.information) information = { ...information, ...iv.information };
  }
  return { env, ai, distribution, governance, powerWeights, feedback, information };
}

const f3 = (x: number) => x.toFixed(3);

export function simulate(config: SimConfig, interventions: readonly Intervention[] = [], exogenousIn?: Exogenous[]): Trajectory {
  const steps = Math.max(1, Math.min(MAX_STEPS, Math.floor(config.steps)));
  const exogenous = exogenousIn ?? generateExogenous(config.seed, steps);
  if (exogenous.length < steps) throw new Error("exogenous series shorter than steps");
  let sh: Stakeholder[] = config.stakeholders.map((s) => ({ ...s, power: { ...s.power }, preferences: { ...s.preferences } }));
  sh = withPower(sh, normalizeStakeholders(sh).dims); // power stored as shares from the start
  let S: CivilizationState = { ...config.initial, ...derivedInitial(config) };
  const states: CivilizationState[] = [S];
  const ticks: TickRecord[] = [];
  const clipCounts = Object.fromEntries(STATE_KEYS.map((k) => [k, 0])) as Record<StateKey, number>;
  const targets: number[] = [];
  let revenue = config.distribution.taxRate * S.economicOutput; // budget available at t=0
  let retained = 0;
  let adoption = 0, newTasks = 0, employment = 1;
  let lastBargain: number[] | null = null;
  let error: string | undefined;
  let haltedAt: number | undefined;

  for (let t = 0; t < steps; t++) {
    const log: LogEvent[] = [];
    const L = (stage: Stage, text: string) => log.push({ stage, text });
    const { env, ai, distribution, governance, powerWeights, feedback, information } = effectiveConfig(config, interventions, t);

    // 1 ENV
    for (const iv of interventions) if (iv.fromStep === t && iv.stakeholderAdd) {
      sh = sh.map((s) => ({ ...s, participationCapacity: c01(s.participationCapacity + (iv.stakeholderAdd?.participationCapacity ?? 0)), informationAccess: c01(s.informationAccess + (iv.stakeholderAdd?.informationAccess ?? 0)) }));
      L("ENV", `intervention "${iv.label}" edited stakeholders`);
    }
    for (const iv of interventions) if (iv.fromStep === t && iv.powerMix?.length) {
      const Nm = normalizeStakeholders(sh);
      const dims = { ...Nm.dims };
      for (const m of iv.powerMix) {
        const target = m.toward === "population" ? Nm.pop : Nm.pop.map(() => 1 / Nm.n);
        const a = Math.max(0, Math.min(1, m.amount));
        dims[m.dim] = dims[m.dim].map((v, i) => (1 - a) * v + a * target[i]);
      }
      sh = withPower(sh, dims);
      L("ENV", `intervention "${iv.label}" redistributed ${iv.powerMix.map((m) => m.dim).join(", ")}`);
    }
    const x = exogenous[t];
    const shock = shockFor(x, env);
    const shk = Math.min(1, shock);
    L("ENV", `climateZ=${f3(x.climateZ)} shock=${f3(shock)}${shock > 0 ? " (shock event)" : ""}`);

    // 3 POWER — reads previous power vectors only
    const N = normalizeStakeholders(sh);
    const { influence } = effectiveInfluence(N.dims, powerWeights);
    // 4 AGENDA, 5 DECIDE, 6 BUDGET
    const { weights } = decisionWeights(sh, governance.mechanism, powerWeights, governance.hybrid);
    const ag = governance.agendaEnabled ? agendaFilter(N.prefs, N.dims.agendaSettingPower, governance.agendaCapacity) : { visibility: POLICY_KEYS.map(() => 1), available: POLICY_KEYS.map(() => true) };
    const constraints = governance.constraintsEnabled ? { min: POLICY_KEYS.map((k) => governance.minShare[k] ?? 0), max: POLICY_KEYS.map((k) => governance.maxShare[k] ?? 1) } : undefined;
    const budget = revenue;
    const allocBase = allocate(N.prefs, weights, ag.available, budget, governance.procedure === "bargaining" ? undefined : constraints, N.pop);
    let alloc = allocBase;
    if (governance.procedure === "bargaining") {
      if (constraints) alloc = { ...allocBase, ok: false, error: "min/max share constraints are not supported by the bargaining procedure" };
      else {
        const nb = nashBargain(N.prefs, weights, ag.available, { init: lastBargain ?? undefined });
        if (nb.ok) lastBargain = nb.shares;
        alloc = nb.ok ? { ...allocBase, shares: nb.shares, amounts: nb.shares.map((v) => v * budget) } : { ...allocBase, ok: false, error: nb.error };
      }
    }
    // 2 INFO — uses this tick's information spending and S(t)
    const spendInfo = alloc.ok ? alloc.amounts[POLICY_KEYS.indexOf("informationAccessibility")] : 0;
    const meanInfoAccess = sh.reduce((a, x, i) => a + N.pop[i] * x.informationAccess, 0);
    // Optional network coupling: same graph every tick (fixed seed), node attributes follow the current state,
    // and each tick's diffusion uses its own seeded stream — the exogenous draws are never consumed here.
    let infoCoverage: number | undefined, exposureDiversity: number | undefined;
    if (information.enabled) {
      const net = generateNetwork({ type: information.networkType, n: information.nodes, connectivity: information.connectivity, accessibility: c01(meanInfoAccess + 0.3 * intensity(spendInfo)), channelConcentration: S.informationConcentration, attention: information.attention, seed: deriveSeed(config.seed, "coupled-network") });
      const deg = net.adj.map((a) => a.length);
      const order = deg.map((d, i) => [d, i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
      const sources = [order[0][1], order[order.length - 1][1]];
      const r = diffuse(net, { sources, rounds: information.rounds, repetition: 2, verificationCost: information.verificationCost, seed: deriveSeed(config.seed, `coupled-diffusion-${t}`) });
      infoCoverage = r.coverageByRound[r.coverageByRound.length - 1] ?? 0;
      exposureDiversity = r.exposureDiversity.reduce((a, b) => a + b, 0) / r.exposureDiversity.length;
    }
    const accessTerm = information.enabled ? (infoCoverage as number) : meanInfoAccess;
    const knowledgeAccess = c01(0.25 + 0.3 * intensity(spendInfo) + 0.2 * S.technologyAccessibility + 0.1 * (1 - S.informationConcentration) + 0.15 * accessTerm);
    const effectiveKnowledge = S.knowledgeStock * knowledgeAccess;
    L("INFO", `knowledgeAccess=${f3(knowledgeAccess)} effectiveKnowledge=${f3(effectiveKnowledge)}${information.enabled ? ` network coverage=${f3(infoCoverage as number)} exposureDiversity=${f3(exposureDiversity as number)}` : ""}`);
    L("POWER", `influence=[${influence.map(f3).join(", ")}] (weights ${POWER_DIMS.map((d) => f3(powerWeights[d])).join("/")})`);
    L("AGENDA", governance.agendaEnabled ? `${ag.available.filter(Boolean).length}/8 options reach decision stage; unrepresented preference mass=${f3(alloc.unrepresented)}` : "agenda filtering off: all 8 options available");
    if (!alloc.ok) {
      error = alloc.error;
      haltedAt = t;
      L("DECIDE", `ERROR ${alloc.error}; simulation halted, budget not reallocated`);
      break;
    }
    const policy = Object.fromEntries(POLICY_KEYS.map((k, i) => [k, alloc.shares[i]])) as Record<PolicyKey, number>;
    const amounts = Object.fromEntries(POLICY_KEYS.map((k, i) => [k, alloc.amounts[i]])) as Record<PolicyKey, number>;
    const e = Object.fromEntries(POLICY_KEYS.map((k) => [k, intensity(amounts[k])])) as Record<PolicyKey, number>;
    L("DECIDE", `mechanism=${governance.mechanism} procedure=${governance.procedure} weights=[${weights.map(f3).join(", ")}]`);
    L("BUDGET", `budget=${f3(budget)} (revenue collected at t−1); Σ allocations=${f3(alloc.amounts.reduce((a, b) => a + b, 0))}`);

    // 7 PRODUCE
    const funding = 0.5 * amounts.innovationInvestment + retained;
    const aiR = aiStep({ prevAdoption: adoption, prevNewTasks: newTasks, prevEmployment: employment, tech: ai, funding, availableResources: S.availableResources, educationIntensity: e.educationInvestment, knowledge: effectiveKnowledge, workingTimeReduction: distribution.workingTimeReduction });
    const baseDemand = (0.025 * S.population * (0.5 + 0.5 * S.economicOutput) * (1 - 0.5 * e.resourceManagement)) / (0.6 + 0.4 * effectiveKnowledge);
    const demand = baseDemand + aiR.energyUsed;
    const consumption = Math.min(demand, S.availableResources);
    const shortage = demand > 1e-12 ? (demand - consumption) / demand : 0;
    const regen = regeneration(S.availableResources, env);
    const laborInput = (0.4 + 0.6 * aiR.employment) * (1 - 0.5 * distribution.workingTimeReduction);
    const yRaw = 1.5 * Math.sqrt(Math.max(S.population, 0)) * Math.pow(Math.max(S.productiveCapacity, 0), 0.3) * (0.4 + 0.6 * effectiveKnowledge) * (1 + aiR.productivityBoost) * (1 - shortage) * laborInput;
    const output = (1 - Math.exp(-yRaw)) * (1 - 0.3 * shk);
    L("PRODUCE", `AI adoption=${f3(aiR.adoption)} (effective ${f3(aiR.effectiveAdoption)}, cost ${f3(aiR.adoptionCost)}); consumption=${f3(consumption)} shortage=${f3(shortage)} output=${f3(output)}`);

    // 8 DISTRIB — output = public revenue + labour income + capital income (distributed + retained)
    const publicRevenue = distribution.taxRate * output;
    const privateIncome = output - publicRevenue;
    const laborIncome = aiR.laborShare * privateIncome;
    const capitalIncome = privateIncome - laborIncome;
    const retainedNext = RETAINED_INVESTMENT * capitalIncome;
    const capDist = capitalIncome - retainedNext;
    const aiCap = aiR.aiCapitalFraction * capDist;
    const dividend = distribution.aiDividend * aiCap;
    const aiOwnerIncome = aiCap - dividend;
    const otherCap = capDist - aiCap;
    const conc = ai.ownershipConcentration;
    const aiOwn = N.dims.technologicalPower.map((tp, i) => conc * tp + (1 - conc) * N.pop[i]);
    const perCap = sh.map((s, i) => (N.pop[i] > 0 ? s.resources / N.pop[i] : 0));
    const meanPerCap = perCap.reduce((a, v, i) => a + v * N.pop[i], 0);
    const red = amounts.redistribution;
    const targeted = shares(perCap.map((v, i) => N.pop[i] * Math.max(0, meanPerCap - v)));
    const tw = distribution.transferMode === "universal" || targeted.fallback ? N.pop : targeted.s;
    const transfers = tw.map((w) => w * red);
    const incomes = sh.map((_, i) => N.pop[i] * (laborIncome + dividend) + N.res[i] * otherCap + aiOwn[i] * aiOwnerIncome);
    const saving = perCap.map((pc) => savingRate(pc, meanPerCap));
    const consumptionByGroup = incomes.map((y, i) => (1 - saving[i]) * (y + transfers[i]));
    sh = sh.map((s, i) => ({ ...s, resources: (1 - STAKEHOLDER_DEPRECIATION) * s.resources + saving[i] * (incomes[i] + transfers[i]) }));
    const household = laborIncome + dividend + red;
    const privateConsumption = consumptionByGroup.reduce((a, b) => a + b, 0);
    L("DISTRIB", `labour=${f3(laborIncome)} capital=${f3(capitalIncome)} (AI part ${f3(aiCap)}, dividend ${f3(dividend)}) revenue=${f3(publicRevenue)} transfers=${f3(red)}`);

    // 9 SOCIAL
    const N2 = normalizeStakeholders(sh);
    const perCap2 = N2.res.map((r, i) => (N2.pop[i] > 0 ? r / N2.pop[i] : 0));
    const gini = weightedGini(perCap2, N2.pop) ?? S.inequality;
    const capInvest = intensity(aiR.unspentFunding);
    const cb = feedback.coordinationBenefit;
    targets.push(c01(0.25 + 0.3 * S.economicOutput + 0.2 * e.institutionalAdaptation + 0.15 * e.oversightInvestment + 0.15 * S.socialTrust - 0.35 * S.socialPressure + (cb ? 0.1 * S.powerConcentration : 0)));
    const delayedTarget = targets[Math.max(0, targets.length - 1 - INSTITUTIONAL_DELAY)];
    const coordinationCost = 0.02 * S.institutionalCapacity * (cb ? 1 - S.powerConcentration : 1);
    const carrying = c01(0.15 + 0.4 * S.availableResources + 0.25 * S.productiveCapacity + 0.2 * effectiveKnowledge);
    const hIndex = privateConsumption / (privateConsumption + 0.15);
    const trustTarget = c01(0.3 + 0.3 * S.institutionalCapacity + 0.2 * e.oversightInvestment + (feedback.transparency ? 0.15 * (1 - S.informationConcentration) : 0) - 0.4 * S.inequality - 0.25 * S.powerConcentration * (1 - e.oversightInvestment));
    const pressureTarget = c01(0.5 * S.inequality + 0.5 * shortage + 0.3 * (1 - aiR.employment) + 0.25 * (1 - S.socialTrust) - 0.3 * S.institutionalCapacity + 0.4 * shock);
    const wellbeingTarget = c01(0.3 * hIndex + 0.2 * e.publicInfrastructure + 0.15 * (1 - S.inequality) + 0.15 * aiR.employment + 0.33 * distribution.workingTimeReduction + 0.1 * (1 - S.socialPressure));
    const accessTarget = c01(0.15 + 0.35 * e.informationAccessibility + 0.3 * (1 - conc) * aiR.effectiveAdoption + 0.2 * S.productiveCapacity);
    const innovationTarget = e.innovationInvestment * (0.4 + 0.6 * effectiveKnowledge) * (0.5 + 0.5 * S.institutionalCapacity) * (0.5 + 0.5 * env.technologicalOpportunity) * (feedback.competition ? 1 - 0.3 * S.powerConcentration : 1);
    const raw: CivilizationState = {
      population: S.population + 0.04 * S.population * (1 - S.population / Math.max(carrying, 1e-6)) * (1 - shortage) - 0.06 * shortage * S.population - 0.02 * S.socialPressure * S.population - 0.05 * shk * S.population,
      availableResources: S.availableResources + regen - consumption + 0.03 * env.environmentalVolatility * x.climateZ * S.availableResources - 0.3 * shk * S.availableResources,
      productiveCapacity: S.productiveCapacity + 0.12 * (0.5 * e.publicInfrastructure + 0.3 * S.innovation + 0.2 * capInvest) * (1 - S.productiveCapacity) - 0.04 * S.productiveCapacity - 0.08 * shk * S.productiveCapacity,
      economicOutput: output,
      knowledgeStock: S.knowledgeStock + 0.06 * (0.5 * e.innovationInvestment + 0.5 * e.educationInvestment) * (1 - S.knowledgeStock) + env.knowledgeDiffusion * (1 - S.knowledgeStock) + 0.02 * aiR.effectiveAdoption * ai.knowledgeAccessibility * (1 - S.knowledgeStock) - 0.012 * S.knowledgeStock - 0.03 * S.socialPressure * S.knowledgeStock - 0.15 * shk * S.knowledgeStock * (1 - 0.7 * S.institutionalCapacity),
      innovation: 0.6 * S.innovation + 0.4 * innovationTarget,
      institutionalCapacity: S.institutionalCapacity + (0.03 + 0.25 * e.institutionalAdaptation) * (delayedTarget - S.institutionalCapacity) - coordinationCost,
      inequality: gini,
      socialTrust: S.socialTrust + 0.1 * (trustTarget - S.socialTrust),
      socialPressure: S.socialPressure + 0.2 * (pressureTarget - S.socialPressure),
      publicWellbeing: S.publicWellbeing + 0.3 * (wellbeingTarget - S.publicWellbeing),
      powerConcentration: S.powerConcentration,
      informationConcentration: S.informationConcentration,
      technologyAccessibility: S.technologyAccessibility + 0.1 * (accessTarget - S.technologyAccessibility),
    };
    L("SOCIAL", `institutions target (lag ${INSTITUTIONAL_DELAY})=${f3(delayedTarget)}; gini=${f3(gini)} trust→${f3(trustTarget)} pressure→${f3(pressureTarget)} wellbeing→${f3(wellbeingTarget)}`);

    // 10 POWERUP
    const up = updatePowerShares(N.dims, { resourceShares: N2.res, aiOwnershipShares: aiOwn, popShares: N.pop, participation: sh.map((s) => s.participationCapacity), infoIntensity: e.informationAccessibility, oversightIntensity: e.oversightInvestment }, feedback);
    sh = withPower(sh, up.dims);
    const newInf = effectiveInfluence(up.dims, powerWeights).influence;
    raw.powerConcentration = hhiNormalized(newInf);
    raw.informationConcentration = hhiNormalized(up.dims.narrativePower);
    L("POWERUP", `feedback applied: ${up.applied.join(", ") || "none"}; concentration=${f3(raw.powerConcentration)} info=${f3(raw.informationConcentration)}`);

    // 11 RECORD
    const clipped: StateKey[] = [];
    const next = {} as CivilizationState;
    for (const k of STATE_KEYS) {
      let v = raw[k];
      if (!Number.isFinite(v)) { v = S[k]; clipped.push(k); }
      const c = c01(v);
      if (c !== v && !clipped.includes(k)) clipped.push(k);
      next[k] = c;
    }
    clipped.forEach((k) => clipCounts[k]++);
    const changed = STATE_KEYS.filter((k) => Math.abs(next[k] - S[k]) > 1e-6);
    L("RECORD", `changed ${changed.length}/14${clipped.length ? `; clipped: ${clipped.join(", ")}` : "; no clipping"}`);
    L("NEXT", `t → ${t + 1}`);

    ticks.push({
      t, shock, climateZ: x.climateZ, knowledgeAccess, effectiveKnowledge, infoCoverage, exposureDiversity, weights, influence, available: ag.available, visibility: ag.visibility, unrepresented: alloc.unrepresented,
      budget, policy, amounts, intensities: e, consumption, shortage, regeneration: regen, ai: aiR,
      aiEconomy: { laborDemand: aiR.laborDemand, laborIncome, capitalIncome, totalOutput: output, transitionCosts: aiR.transitionCosts, publicRevenue, householdResources: household, retrainingCapacity: aiR.retrainingCapacity, workingTime: 1 - distribution.workingTimeReduction },
      incomes, transfers, stakeholderResources: sh.map((s) => s.resources), stakeholderInfluence: newInf, powerDims: up.dims, feedbackApplied: up.applied, clipped, log,
    });

    // 12 NEXT
    S = next;
    states.push(S);
    revenue = publicRevenue;
    retained = retainedNext;
    adoption = aiR.adoption;
    newTasks = aiR.newTasks;
    employment = aiR.employment;
  }
  return { config, states, ticks, exogenous, clipCounts, error, haltedAt, stakeholderNames: config.stakeholders.map((s) => s.name) };
}

/* ───────── Defaults & scenario presets ───────── */
export const DEFAULT_INITIAL: CivilizationState = {
  population: 0.4, availableResources: 0.7, productiveCapacity: 0.4, economicOutput: 0.3, knowledgeStock: 0.3, innovation: 0.1, institutionalCapacity: 0.5,
  inequality: 0.3, socialTrust: 0.5, socialPressure: 0.2, publicWellbeing: 0.4, powerConcentration: 0.1, informationConcentration: 0.15, technologyAccessibility: 0.3,
};
export const DEFAULT_ENV: Environment = { resourceCapacity: 0.9, resourceRegeneration: 0.08, environmentalVolatility: 0.3, externalShockMagnitude: 0.3, knowledgeDiffusion: 0.005, technologicalOpportunity: 0.5 };
const fill = (v: number) => Object.fromEntries(POLICY_KEYS.map((k) => [k, v])) as Record<PolicyKey, number>;
export const DEFAULT_GOVERNANCE: GovernanceConfig = { mechanism: "population", procedure: "allocation", hybrid: { population: 1, expertise: 1, authority: 1, resources: 0, participation: 1 }, constraintsEnabled: false, minShare: fill(0), maxShare: fill(1), agendaEnabled: false, agendaCapacity: 5 };
export const DEFAULT_FEEDBACK: FeedbackSwitches = { resourceToPower: true, technologyToPower: true, narrativeToAgenda: true, competition: true, transparency: true, participation: true, oversight: true, coordinationBenefit: true };
export const DEFAULT_DISTRIBUTION: DistributionConfig = { taxRate: 0.2, aiDividend: 0, transferMode: "universal", workingTimeReduction: 0 };
export const DEFAULT_INFORMATION: InformationCoupling = { enabled: false, networkType: "modular", nodes: 40, connectivity: 0.5, rounds: 6, verificationCost: 0.2, attention: 0.7 };

export function cloneConfig(c: SimConfig): SimConfig {
  return {
    ...c, initial: { ...c.initial }, env: { ...c.env }, stakeholders: c.stakeholders.map((s) => ({ ...s, power: { ...s.power }, preferences: { ...s.preferences } })),
    powerWeights: { ...c.powerWeights }, governance: { ...c.governance, hybrid: { ...c.governance.hybrid }, minShare: { ...c.governance.minShare }, maxShare: { ...c.governance.maxShare } },
    feedback: { ...c.feedback }, ai: { ...c.ai }, distribution: { ...c.distribution }, information: { ...c.information },
  };
}

export function defaultConfig(): SimConfig {
  return cloneConfig({
    seed: 20261130, steps: 200, initial: DEFAULT_INITIAL, env: DEFAULT_ENV, stakeholders: DEFAULT_STAKEHOLDERS, powerWeights: DEFAULT_POWER_WEIGHTS,
    governance: DEFAULT_GOVERNANCE, feedback: DEFAULT_FEEDBACK, ai: DEFAULT_AI, distribution: DEFAULT_DISTRIBUTION, information: DEFAULT_INFORMATION,
  });
}

export interface ScenarioPreset { id: string; zh: string; en: string; note: { zh: string; en: string }; apply: (c: SimConfig) => SimConfig }
export const SCENARIOS: ScenarioPreset[] = [
  { id: "balanced", zh: "均衡发展", en: "Balanced Development", note: { zh: "默认参数。", en: "Default parameters." }, apply: (c) => c },
  { id: "expansion", zh: "快速扩张", en: "Rapid Expansion", note: { zh: "人口起点高、技术机会高；资源管理预算上限 3%。", en: "High starting population and opportunity; resource-management budget capped at 3%." }, apply: (c) => ({ ...c, initial: { ...c.initial, population: 0.6 }, env: { ...c.env, technologicalOpportunity: 0.8 }, governance: { ...c.governance, constraintsEnabled: true, maxShare: { ...c.governance.maxShare, resourceManagement: 0.03 } } }) },
  { id: "scarcity", zh: "资源稀缺", en: "Resource Scarcity", note: { zh: "资源容量与再生率低。", en: "Low resource capacity and regeneration." }, apply: (c) => ({ ...c, initial: { ...c.initial, availableResources: 0.35 }, env: { ...c.env, resourceCapacity: 0.45, resourceRegeneration: 0.04 } }) },
  { id: "rigidity", zh: "制度僵化", en: "Institutional Rigidity", note: { zh: "制度适应与监督预算上限 1%。", en: "Institutional adaptation and oversight budget capped at 1%." }, apply: (c) => ({ ...c, governance: { ...c.governance, constraintsEnabled: true, maxShare: { ...c.governance.maxShare, institutionalAdaptation: 0.01, oversightInvestment: 0.01 } } }) },
  { id: "innovation", zh: "高创新", en: "High Innovation", note: { zh: "创新预算下限 35%，技术机会高。", en: "Innovation budget floor of 35%, high technological opportunity." }, apply: (c) => ({ ...c, env: { ...c.env, technologicalOpportunity: 0.9, knowledgeDiffusion: 0.01 }, governance: { ...c.governance, constraintsEnabled: true, minShare: { ...c.governance.minShare, innovationInvestment: 0.35 } } }) },
  { id: "shock", zh: "外部冲击", en: "External Shock", note: { zh: "高波动、大冲击。", en: "High volatility and large shocks." }, apply: (c) => ({ ...c, env: { ...c.env, environmentalVolatility: 0.9, externalShockMagnitude: 0.7 } }) },
  { id: "recovery", zh: "适应性恢复", en: "Adaptive Recovery", note: { zh: "高压低资源起步；适应与再分配有预算下限。", en: "Starts stressed; budget floors on adaptation and redistribution." }, apply: (c) => ({ ...c, initial: { ...c.initial, availableResources: 0.35, socialPressure: 0.7, institutionalCapacity: 0.25, socialTrust: 0.25 }, governance: { ...c.governance, constraintsEnabled: true, minShare: { ...c.governance.minShare, institutionalAdaptation: 0.2, redistribution: 0.15 } } }) },
];

export const MAX_MC_RUNS = 100;
export const mcSeed = (base: number, r: number) => (base + r * 7919) >>> 0;
export interface MCRun { seed: number; final: number; mean: number }

/** One Monte Carlo run r (seed = base + r·7919). */
export function monteCarloRun(config: SimConfig, r: number, key: StateKey, interventions: Intervention[] = []): MCRun {
  const seed = mcSeed(config.seed, r);
  const tr = simulate({ ...config, seed }, interventions);
  const xs = tr.states.map((s) => s[key]);
  return { seed, final: xs[xs.length - 1], mean: xs.reduce((a, b) => a + b, 0) / xs.length };
}

/** Monte Carlo over seeds (same configuration); seeds = base + r·7919, at most MAX_MC_RUNS runs. */
export function monteCarlo(config: SimConfig, runs: number, key: StateKey, interventions: Intervention[] = []): MCRun[] {
  const n = Math.min(Math.max(1, Math.round(runs)), MAX_MC_RUNS);
  return Array.from({ length: n }, (_, r) => monteCarloRun(config, r, key, interventions));
}
