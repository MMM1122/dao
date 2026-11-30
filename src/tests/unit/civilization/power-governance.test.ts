import { describe, it, expect } from "vitest";
import { normalizeStakeholders, effectiveInfluence, powerMetrics, updatePowerShares, DEFAULT_STAKEHOLDERS, DEFAULT_POWER_WEIGHTS } from "@/lib/engines/civilization/power";
import { decisionWeights, allocate, agendaFilter, pluralityVote, consensusOptions, paretoFront, weightedScore, WEIGHT_TEMPLATES, OBJECTIVES } from "@/lib/engines/civilization/governance";
import { hhi, hhiNormalized, weightedGini, shares } from "@/lib/engines/civilization/statistics";
import { POWER_DIMS } from "@/lib/engines/civilization/types";
import { DEFAULT_FEEDBACK } from "@/lib/engines/civilization/dynamics";

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe("power", () => {
  it("normalizes population shares, power dimensions and preferences", () => {
    const N = normalizeStakeholders(DEFAULT_STAKEHOLDERS);
    expect(sum(N.pop)).toBeCloseTo(1, 12);
    for (const d of POWER_DIMS) expect(sum(N.dims[d])).toBeCloseTo(1, 12);
    for (const row of N.prefs) expect(sum(row)).toBeCloseTo(1, 12);
    expect(N.warnings).toEqual([]);
  });
  it("influence shares sum to 1 and zero weights fall back to equal weights", () => {
    const N = normalizeStakeholders(DEFAULT_STAKEHOLDERS);
    expect(sum(effectiveInfluence(N.dims, DEFAULT_POWER_WEIGHTS).influence)).toBeCloseTo(1, 12);
    const z = effectiveInfluence(N.dims, { economicPower: 0, institutionalPower: 0, technologicalPower: 0, narrativePower: 0, agendaSettingPower: 0 });
    expect(z.fallback).toBe(true);
    expect(sum(z.influence)).toBeCloseTo(1, 12);
    const only = effectiveInfluence(N.dims, { economicPower: 1, institutionalPower: 0, technologicalPower: 0, narrativePower: 0, agendaSettingPower: 0 });
    only.influence.forEach((v, i) => expect(v).toBeCloseTo(N.dims.economicPower[i], 12));
  });
  it("computes concentration metrics correctly", () => {
    expect(hhi([0.5, 0.5])).toBeCloseTo(0.5);
    expect(hhiNormalized([0.25, 0.25, 0.25, 0.25])).toBeCloseTo(0);
    expect(hhiNormalized([1, 0, 0, 0])).toBeCloseTo(1);
    expect(weightedGini([1, 1, 1], [1, 2, 3])).toBeCloseTo(0);
    // two equal-sized groups, one holds everything → G = 0.5
    expect(weightedGini([0, 2], [1, 1])).toBeCloseTo(0.5);
    expect(weightedGini([-1, 2], [1, 1])).toBeNull();
    expect(shares([0, 0]).fallback).toBe(true);
    const m = powerMetrics(DEFAULT_STAKEHOLDERS, DEFAULT_POWER_WEIGHTS);
    expect(sum(m.rows.map((r) => r.resourceShare))).toBeCloseTo(1, 12);
    expect(m.largestInfluenceShare).toBe(Math.max(...m.rows.map((r) => r.influenceShare)));
    const w = m.rows.find((r) => r.id === "workers")!;
    expect(w.influenceToPopulation).toBeCloseTo(w.influenceShare / w.populationShare, 12);
  });
  it("power feedback preserves share vectors and disabled switches do nothing", () => {
    const N = normalizeStakeholders(DEFAULT_STAKEHOLDERS);
    const ctx = { resourceShares: N.res, aiOwnershipShares: N.pop, popShares: N.pop, participation: DEFAULT_STAKEHOLDERS.map((s) => s.participationCapacity), infoIntensity: 0.5, oversightIntensity: 0.5 };
    const up = updatePowerShares(N.dims, ctx, DEFAULT_FEEDBACK);
    for (const d of POWER_DIMS) expect(sum(up.dims[d])).toBeCloseTo(1, 12);
    const off = Object.fromEntries(Object.keys(DEFAULT_FEEDBACK).map((k) => [k, false])) as unknown as typeof DEFAULT_FEEDBACK;
    const none = updatePowerShares(N.dims, ctx, off);
    expect(none.applied).toEqual([]);
    expect(none.dims).toEqual(N.dims);
  });
});

describe("governance", () => {
  const prefs = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const all = [true, true, true];
  it("equal, population and resource weights allocate correctly and conserve budget", () => {
    const eq = allocate(prefs, [1, 1, 1], all, 9);
    eq.amounts.forEach((v) => expect(v).toBeCloseTo(3, 12));
    const pop = allocate(prefs, [0.5, 0.3, 0.2], all, 10);
    expect(pop.amounts.map((v) => +v.toFixed(10))).toEqual([5, 3, 2]);
    expect(sum(pop.amounts)).toBeCloseTo(10, 12);
    const ws = decisionWeights(DEFAULT_STAKEHOLDERS, "equal", DEFAULT_POWER_WEIGHTS, { population: 1, expertise: 0, authority: 0, resources: 0, participation: 0 }).weights;
    ws.forEach((w) => expect(w).toBeCloseTo(1 / 7, 12));
    const N = normalizeStakeholders(DEFAULT_STAKEHOLDERS);
    expect(decisionWeights(DEFAULT_STAKEHOLDERS, "population", DEFAULT_POWER_WEIGHTS, { population: 1, expertise: 0, authority: 0, resources: 0, participation: 0 }).weights).toEqual(N.pop);
    expect(decisionWeights(DEFAULT_STAKEHOLDERS, "resource", DEFAULT_POWER_WEIGHTS, { population: 1, expertise: 0, authority: 0, resources: 0, participation: 0 }).weights).toEqual(N.res);
  });
  it("normalizes each stakeholder's preferences before weighting", () => {
    const r = allocate([[10, 10], [0, 1]], [1, 1], [true, true], 1);
    expect(r.shares[0]).toBeCloseTo(0.25);
    expect(r.shares[1]).toBeCloseTo(0.75);
  });
  it("respects min/max constraints and reports infeasible constraints", () => {
    const r = allocate(prefs, [0.8, 0.1, 0.1], all, 1, { min: [0, 0.2, 0.2], max: [0.5, 1, 1] });
    expect(r.ok).toBe(true);
    expect(sum(r.shares)).toBeCloseTo(1, 9);
    expect(r.shares[0]).toBeLessThanOrEqual(0.5 + 1e-9);
    expect(r.shares[1]).toBeGreaterThanOrEqual(0.2 - 1e-9);
    const bad = allocate(prefs, [1, 1, 1], all, 1, { min: [0.5, 0.5, 0.5], max: [1, 1, 1] });
    expect(bad.ok).toBe(false);
    expect(bad.error).toMatch(/infeasible/);
    expect(sum(bad.amounts)).toBe(0);
    const bad2 = allocate(prefs, [1, 1, 1], all, 1, { min: [0, 0, 0], max: [0.2, 0.2, 0.2] });
    expect(bad2.ok).toBe(false);
  });
  it("agenda filtering removes options and measures unrepresented preferences", () => {
    const ag = agendaFilter(prefs, [0.9, 0.1, 0], 2);
    expect(ag.available).toEqual([true, true, false]);
    const r = allocate(prefs, [1 / 3, 1 / 3, 1 / 3], ag.available, 1, undefined, [1 / 3, 1 / 3, 1 / 3]);
    expect(r.shares[2]).toBe(0);
    expect(r.unrepresented).toBeCloseTo(1 / 3, 12);
  });
  it("distinguishes voting from allocation", () => {
    const p = [[0.6, 0.4], [0.6, 0.4], [0, 1]];
    const alloc = allocate(p, [1, 1, 1], [true, true], 1);
    const vote = pluralityVote(p, [1, 1, 1], [true, true]);
    expect(vote.winner).toBe(0); // majority's top choice wins the vote
    expect(alloc.shares[1]).toBeGreaterThan(alloc.shares[0]); // but the weighted allocation favours option 1
    expect(consensusOptions(p, [true, true], 0.5)).toEqual([1]);
  });
  it("evaluation: weighted scores and Pareto front", () => {
    const a = Object.fromEntries(OBJECTIVES.map((o) => [o, 0.5])) as Record<(typeof OBJECTIVES)[number], number>;
    const b = { ...a, output: 0.9 };
    const c = { ...a, output: 0.4 };
    expect(paretoFront([a, b, c], OBJECTIVES)).toEqual([false, true, false]);
    expect(weightedScore(a, WEIGHT_TEMPLATES[0].w)).toBeCloseTo(0.5, 12);
  });
});
