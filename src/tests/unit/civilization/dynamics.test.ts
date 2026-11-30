import { describe, it, expect } from "vitest";
import { simulate, defaultConfig, SCENARIOS, PIPELINE, regeneration, generateExogenous, shockFor, derivedInitial, DEFAULT_ENV, cloneConfig } from "@/lib/engines/civilization/dynamics";
import { STATE_KEYS, POLICY_KEYS } from "@/lib/engines/civilization/types";

describe("integrated dynamics", () => {
  it("is reproducible for an identical seed and differs for another seed", () => {
    const a = simulate(defaultConfig());
    const b = simulate(defaultConfig());
    expect(a.states).toEqual(b.states);
    const c = simulate({ ...defaultConfig(), seed: 99 });
    expect(c.states).not.toEqual(a.states);
  });

  it("keeps every state finite and within [0,1] for all presets", () => {
    for (const sc of SCENARIOS) {
      const tr = simulate(sc.apply(defaultConfig()));
      expect(tr.error).toBeUndefined();
      for (const s of tr.states) for (const k of STATE_KEYS) {
        expect(Number.isFinite(s[k])).toBe(true);
        expect(s[k]).toBeGreaterThanOrEqual(0);
        expect(s[k]).toBeLessThanOrEqual(1);
      }
    }
  });

  it("implements logistic resource regeneration r·R·(1 − R/K) + 0.002", () => {
    const env = { ...DEFAULT_ENV, resourceRegeneration: 0.1, resourceCapacity: 0.8 };
    expect(regeneration(0.4, env)).toBeCloseTo(0.1 * 0.4 * 0.5 + 0.002, 12);
    expect(regeneration(0.8, env)).toBeCloseTo(0.002, 12);
    expect(regeneration(0.4, env)).toBeGreaterThan(regeneration(0.2, env));
  });

  it("conserves the budget: allocations sum to last tick's public revenue", () => {
    const tr = simulate(defaultConfig());
    tr.ticks.forEach((tk, t) => {
      const sum = POLICY_KEYS.reduce((a, k) => a + tk.amounts[k], 0);
      expect(sum).toBeCloseTo(tk.budget, 10);
      const expected = t === 0 ? tr.config.distribution.taxRate * tr.states[0].economicOutput : tr.ticks[t - 1].aiEconomy.publicRevenue;
      expect(tk.budget).toBeCloseTo(expected, 12);
      for (const k of POLICY_KEYS) expect(tk.amounts[k]).toBeGreaterThanOrEqual(0);
    });
  });

  it("accounts for all output: revenue + labour income + capital income = output", () => {
    const tr = simulate(defaultConfig());
    for (const tk of tr.ticks) {
      const e = tk.aiEconomy;
      expect(e.publicRevenue + e.laborIncome + e.capitalIncome).toBeCloseTo(e.totalOutput, 12);
    }
  });

  it("follows the documented 12-stage update order in every tick log", () => {
    const tr = simulate({ ...defaultConfig(), steps: 20 });
    for (const tk of tr.ticks) {
      const stages = tk.log.map((l) => l.stage);
      const order = stages.map((s) => PIPELINE.indexOf(s));
      // stages appear in nondecreasing pipeline order except INFO, which is reported after its inputs are known
      expect(stages[0]).toBe("ENV");
      expect(stages[stages.length - 1]).toBe("NEXT");
      expect(new Set(stages)).toEqual(new Set(PIPELINE));
      expect(order.indexOf(PIPELINE.indexOf("PRODUCE"))).toBeLessThan(order.indexOf(PIPELINE.indexOf("DISTRIB")));
      expect(order.indexOf(PIPELINE.indexOf("SOCIAL"))).toBeLessThan(order.indexOf(PIPELINE.indexOf("POWERUP")));
    }
  });

  it("applies shocks only when the pre-generated draw falls below the shock probability", () => {
    const exo = generateExogenous(5, 500);
    const env = { ...DEFAULT_ENV, environmentalVolatility: 1, externalShockMagnitude: 0.5 };
    for (const x of exo) {
      const s = shockFor(x, env);
      if (x.shockU < 0.1) expect(s).toBeCloseTo(0.5 * (0.5 + x.shockSize), 12);
      else expect(s).toBe(0);
    }
    const calm = { ...env, externalShockMagnitude: 0 };
    expect(exo.every((x) => shockFor(x, calm) === 0)).toBe(true);
  });

  it("derives inequality and concentration at t=0 from the stakeholder configuration", () => {
    const c = defaultConfig();
    const d = derivedInitial(c);
    const tr = simulate(c);
    expect(tr.states[0].inequality).toBeCloseTo(d.inequality, 12);
    expect(d.inequality).toBeGreaterThan(0);
    expect(d.inequality).toBeLessThan(1);
  });

  it("halts with an explicit error (no silent budget change) when constraints are infeasible", () => {
    const c = cloneConfig(defaultConfig());
    c.governance.constraintsEnabled = true;
    c.governance.minShare.innovationInvestment = 0.7;
    c.governance.minShare.educationInvestment = 0.5;
    const tr = simulate(c);
    expect(tr.error).toMatch(/infeasible/);
    expect(tr.haltedAt).toBe(0);
    expect(tr.ticks.length).toBe(0);
  });
});
