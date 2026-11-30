/**
 * Power Distribution — five separately tracked dimensions, a user-weighted
 * aggregate ("effective influence"), concentration metrics, and an explicit,
 * switchable power-accumulation feedback model.
 *
 * Representation: each power dimension is stored per stakeholder as a raw
 * nonnegative score and normalized ACROSS stakeholders into shares
 * (each dimension sums to 1). Aggregation weights are user assumptions.
 */
import { shares, hhi, hhiNormalized, weightedGini } from "./statistics";
import { POWER_DIMS, POLICY_KEYS, type PowerDim, type PowerVector, type Stakeholder, type FeedbackSwitches, type PolicyKey } from "./types";

export type PowerWeights = Record<PowerDim, number>;
export const DEFAULT_POWER_WEIGHTS: PowerWeights = { economicPower: 1, institutionalPower: 1, technologicalPower: 1, narrativePower: 1, agendaSettingPower: 1 };

export interface Normalized {
  n: number;
  pop: number[];
  res: number[];
  dims: Record<PowerDim, number[]>;
  prefs: number[][]; // [stakeholder][policyKey index], each row sums to 1
  warnings: string[];
}

export function normalizeStakeholders(sh: readonly Stakeholder[]): Normalized {
  const warnings: string[] = [];
  const popRaw = sh.map((s) => s.populationShare);
  const popSum = popRaw.reduce((a, b) => a + Math.max(0, b), 0);
  if (sh.length && Math.abs(popSum - 1) > 1e-6) warnings.push(`population shares sum to ${popSum.toFixed(3)}; normalized to 1`);
  const pop = shares(popRaw);
  if (pop.fallback && sh.length) warnings.push("all population shares are zero; equal shares used");
  const res = shares(sh.map((s) => s.resources));
  const dims = {} as Record<PowerDim, number[]>;
  for (const d of POWER_DIMS) {
    const r = shares(sh.map((s) => s.power[d]));
    if (r.fallback && sh.length) warnings.push(`${d}: all zero; equal shares used`);
    dims[d] = r.s;
  }
  const prefs = sh.map((s) => {
    const r = shares(POLICY_KEYS.map((k) => s.preferences[k] ?? 0));
    if (r.fallback) warnings.push(`${s.name}: no positive preferences; uniform preferences used`);
    return r.s;
  });
  return { n: sh.length, pop: pop.s, res: res.s, dims, prefs, warnings };
}

/**
 * effectiveInfluence_i = Σ_d w_d · share_{i,d} / Σ_d w_d.
 * Because every dimension's shares sum to 1, influence shares also sum to 1.
 * All-zero weights → equal weights (flagged).
 */
export function effectiveInfluence(dims: Record<PowerDim, number[]>, w: PowerWeights): { influence: number[]; weightsUsed: PowerWeights; fallback: boolean } {
  const ws = shares(POWER_DIMS.map((d) => w[d]));
  const used = Object.fromEntries(POWER_DIMS.map((d, i) => [d, ws.s[i]])) as PowerWeights;
  const n = dims[POWER_DIMS[0]].length;
  const influence = Array.from({ length: n }, (_, i) => POWER_DIMS.reduce((a, d) => a + used[d] * dims[d][i], 0));
  return { influence, weightsUsed: used, fallback: ws.fallback };
}

export interface PowerMetrics {
  rows: { id: string; name: string; populationShare: number; resourceShare: number; influenceShare: number; influenceToPopulation: number | null; dims: Record<PowerDim, number> }[];
  largestInfluenceShare: number;
  hhiInfluence: number;
  hhiInfluenceNormalized: number;
  hhiResources: number;
  dimHHI: Record<PowerDim, number>;
  giniResourcesPerCapita: number | null;
  giniInfluencePerCapita: number | null;
  warnings: string[];
}

export function powerMetrics(sh: readonly Stakeholder[], w: PowerWeights): PowerMetrics {
  const N = normalizeStakeholders(sh);
  const { influence, fallback } = effectiveInfluence(N.dims, w);
  const warnings = N.warnings.slice();
  if (fallback) warnings.push("all aggregation weights are zero; equal weights used");
  const rows = sh.map((s, i) => ({
    id: s.id, name: s.name, populationShare: N.pop[i], resourceShare: N.res[i], influenceShare: influence[i],
    influenceToPopulation: N.pop[i] > 0 ? influence[i] / N.pop[i] : null,
    dims: Object.fromEntries(POWER_DIMS.map((d) => [d, N.dims[d][i]])) as Record<PowerDim, number>,
  }));
  const perCapRes = N.res.map((r, i) => (N.pop[i] > 0 ? r / N.pop[i] : 0));
  const perCapInf = influence.map((r, i) => (N.pop[i] > 0 ? r / N.pop[i] : 0));
  return {
    rows,
    largestInfluenceShare: influence.length ? Math.max(...influence) : 0,
    hhiInfluence: hhi(influence),
    hhiInfluenceNormalized: hhiNormalized(influence),
    hhiResources: hhi(N.res),
    dimHHI: Object.fromEntries(POWER_DIMS.map((d) => [d, hhi(N.dims[d])])) as Record<PowerDim, number>,
    giniResourcesPerCapita: weightedGini(perCapRes, N.pop),
    giniInfluencePerCapita: weightedGini(perCapInf, N.pop),
    warnings,
  };
}

/* ───────── Power accumulation feedback ───────── */
export const POWER_RATES = {
  resourceToPower: 0.15, // speed at which economic power tracks resource shares
  technologyToPower: 0.15, // speed at which technological power tracks AI-ownership shares
  narrativeToAgenda: 0.1, // speed at which agenda power tracks narrative power
  competition: 0.03, // pull of every dimension toward equal shares
  transparency: 0.15, // × information-spending intensity: narrative power → population shares
  participation: 0.1, // × mean participation capacity: institutional power → population shares
  oversight: 0.15, // × oversight intensity: institutional & agenda power → population shares
};

export interface PowerContext {
  resourceShares: number[];
  aiOwnershipShares: number[];
  popShares: number[];
  participation: number[]; // participationCapacity per stakeholder
  infoIntensity: number; // [0,1)
  oversightIntensity: number; // [0,1)
}

const mix = (a: number[], b: number[], r: number) => a.map((x, i) => (1 - r) * x + r * b[i]);

/**
 * One power-update step. Inputs and outputs are per-dimension SHARE vectors;
 * each operation is a convex combination of share vectors, so every dimension
 * still sums to 1 afterwards. Disabled switches skip their operation entirely.
 */
export function updatePowerShares(dims: Record<PowerDim, number[]>, ctx: PowerContext, sw: FeedbackSwitches): { dims: Record<PowerDim, number[]>; applied: string[] } {
  const n = ctx.popShares.length;
  const eq = new Array(n).fill(1 / Math.max(n, 1));
  const out = { ...dims } as Record<PowerDim, number[]>;
  const applied: string[] = [];
  if (sw.resourceToPower) { out.economicPower = mix(out.economicPower, ctx.resourceShares, POWER_RATES.resourceToPower); applied.push("resourceToPower"); }
  if (sw.technologyToPower) { out.technologicalPower = mix(out.technologicalPower, ctx.aiOwnershipShares, POWER_RATES.technologyToPower); applied.push("technologyToPower"); }
  if (sw.narrativeToAgenda) { out.agendaSettingPower = mix(out.agendaSettingPower, dims.narrativePower, POWER_RATES.narrativeToAgenda); applied.push("narrativeToAgenda"); }
  if (sw.transparency && ctx.infoIntensity > 0) { out.narrativePower = mix(out.narrativePower, ctx.popShares, POWER_RATES.transparency * ctx.infoIntensity); applied.push("transparency"); }
  if (sw.participation) {
    const partShares = shares(ctx.popShares.map((p, i) => p * ctx.participation[i])).s;
    const meanPart = ctx.participation.reduce((a, b, i) => a + b * ctx.popShares[i], 0);
    out.institutionalPower = mix(out.institutionalPower, partShares, POWER_RATES.participation * meanPart);
    applied.push("participation");
  }
  if (sw.oversight && ctx.oversightIntensity > 0) {
    const r = POWER_RATES.oversight * ctx.oversightIntensity;
    out.institutionalPower = mix(out.institutionalPower, ctx.popShares, r);
    out.agendaSettingPower = mix(out.agendaSettingPower, ctx.popShares, r);
    applied.push("oversight");
  }
  if (sw.competition) { for (const d of POWER_DIMS) out[d] = mix(out[d], eq, POWER_RATES.competition); applied.push("competition"); }
  return { dims: out, applied };
}

/** Write normalized share vectors back into stakeholder power vectors. */
export function withPower(sh: readonly Stakeholder[], dims: Record<PowerDim, number[]>): Stakeholder[] {
  return sh.map((s, i) => ({ ...s, power: Object.fromEntries(POWER_DIMS.map((d) => [d, dims[d][i]])) as unknown as PowerVector }));
}

/* ───────── Default fictional stakeholders ───────── */
const pref = (v: number[]): Record<PolicyKey, number> => Object.fromEntries(POLICY_KEYS.map((k, i) => [k, v[i]])) as Record<PolicyKey, number>;
const pw = (e: number, i: number, t: number, n: number, a: number): PowerVector => ({ economicPower: e, institutionalPower: i, technologicalPower: t, narrativePower: n, agendaSettingPower: a });

// preference order: innovation, infrastructure, resourceMgmt, instAdaptation, redistribution, education, info access, oversight
export const DEFAULT_STAKEHOLDERS: Stakeholder[] = [
  { id: "gov", name: "政府与公共机构", nameEn: "Government & public institutions", populationShare: 0.05, resources: 0.15, power: pw(0.15, 0.5, 0.1, 0.15, 0.3), preferences: pref([2, 3, 2, 3, 1, 2, 1, 1]), informationAccess: 0.8, participationCapacity: 0.9, expertise: 0.6 },
  { id: "biz", name: "企业与资本所有者", nameEn: "Businesses & capital owners", populationShare: 0.05, resources: 0.3, power: pw(0.3, 0.12, 0.25, 0.15, 0.2), preferences: pref([4, 3, 1, 1, 0.5, 1, 0.5, 0.5]), informationAccess: 0.7, participationCapacity: 0.7, expertise: 0.5 },
  { id: "tech", name: "技术提供方", nameEn: "Technology providers", populationShare: 0.02, resources: 0.15, power: pw(0.15, 0.05, 0.45, 0.15, 0.1), preferences: pref([5, 2, 0.5, 1, 0.5, 1, 1, 0.5]), informationAccess: 0.9, participationCapacity: 0.6, expertise: 0.8 },
  { id: "research", name: "科研与教育机构", nameEn: "Research & education institutions", populationShare: 0.05, resources: 0.05, power: pw(0.05, 0.08, 0.15, 0.05, 0.07), preferences: pref([3, 1, 2, 1, 1, 4, 3, 1]), informationAccess: 0.85, participationCapacity: 0.6, expertise: 0.9 },
  { id: "workers", name: "劳动者与公民", nameEn: "Workers & citizens", populationShare: 0.75, resources: 0.25, power: pw(0.25, 0.15, 0.03, 0.05, 0.05), preferences: pref([1, 3, 2, 1, 4, 3, 2, 2]), informationAccess: 0.45, participationCapacity: 0.35, expertise: 0.4 },
  { id: "media", name: "媒体与文化组织", nameEn: "Media & cultural organizations", populationShare: 0.03, resources: 0.05, power: pw(0.05, 0.03, 0.05, 0.35, 0.2), preferences: pref([1, 1, 1, 1, 1, 1, 4, 2]), informationAccess: 0.9, participationCapacity: 0.7, expertise: 0.5 },
  { id: "civil", name: "公民社会组织", nameEn: "Civil society organizations", populationShare: 0.05, resources: 0.05, power: pw(0.05, 0.07, 0.02, 0.1, 0.08), preferences: pref([1, 2, 3, 2, 3, 2, 3, 4]), informationAccess: 0.65, participationCapacity: 0.8, expertise: 0.5 },
];
