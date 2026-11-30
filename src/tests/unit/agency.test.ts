import { describe, it, expect } from "vitest";
import {
  DEFAULT_ENV, INITIAL_STATE, STATE_KEYS, FIXED_ACTIONS, simulate, parallelLives, counterfactual, monteCarlo,
  generateEnv, transition, normalizeAction, MAX_RUNS, type StrategyId,
} from "@/lib/engines/agency";
import { percentile, median, mean, sd, histogram } from "@/lib/statistics/stats";
import { mulberry32, deriveSeed } from "@/lib/random/prng";

const opts = { seed: 42, steps: 50, env: DEFAULT_ENV };
const ALL: StrategyId[] = ["explorer", "optimizer", "riskTaker", "stability", "adaptive", "learner", "custom"];

describe("Agency — reproducibility", () => {
  it("identical seed produces identical results", () => {
    for (const id of ALL) expect(simulate(id, opts)).toEqual(simulate(id, opts));
  });
  it("different seeds produce different environments", () => {
    expect(generateEnv(1, 30, DEFAULT_ENV)).not.toEqual(generateEnv(2, 30, DEFAULT_ENV));
  });
  it("PRNG is deterministic and in [0,1)", () => {
    const a = mulberry32(7), b = mulberry32(7);
    for (let i = 0; i < 1000; i++) {
      const x = a();
      expect(x).toBe(b());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
    expect(deriveSeed(1, "a")).not.toBe(deriveSeed(1, "b"));
  });
});

describe("Agency — shared exogenous shocks", () => {
  it("comparable agents receive identical environment series", () => {
    const lives = parallelLives(ALL, opts);
    const ref = JSON.stringify(lives[0].env);
    lives.forEach((l) => expect(JSON.stringify(l.env)).toBe(ref));
    expect(lives[0].env).toEqual(generateEnv(opts.seed, opts.steps, opts.env));
  });

  it("the learner's internal randomness does not alter the environment", () => {
    const a = simulate("learner", { ...opts, learner: { epsilon: 0, alpha: 0.2 } });
    const b = simulate("learner", { ...opts, learner: { epsilon: 1, alpha: 0.2 } });
    expect(a.env).toEqual(b.env);
  });
});

describe("Agency — bounds and constraints", () => {
  it("state variables remain within [0, 100] under extreme environments", () => {
    const harsh = { opportunity: 0.05, support: 0, volatility: 1, constraints: 1, shockRate: 0.4, shockSize: 30 };
    const lush = { opportunity: 1, support: 1, volatility: 0, constraints: 0, shockRate: 0, shockSize: 0 };
    for (const env of [harsh, lush, DEFAULT_ENV])
      for (const id of ALL) {
        const tr = simulate(id, { seed: 9, steps: 100, env, customAction: { learning: 1, rest: 1, adapt: 1, explore: 1, risk: 1, allocation: 1 } });
        for (const s of tr.states) for (const k of STATE_KEYS) {
          expect(Number.isFinite(s[k])).toBe(true);
          expect(s[k]).toBeGreaterThanOrEqual(0);
          expect(s[k]).toBeLessThanOrEqual(100);
        }
      }
  });

  it("respects the resource constraint on learning", () => {
    const env = generateEnv(3, 1, DEFAULT_ENV)[0];
    const broke = { ...INITIAL_STATE, resources: 1 };
    const { info } = transition(broke, env, { ...FIXED_ACTIONS.explorer, learning: 1, rest: 0, adapt: 0 }, DEFAULT_ENV);
    expect(info.learningCost).toBeLessThanOrEqual(1 + 1e-12);
    expect(info.learningScale).toBeLessThan(1);
  });

  it("normalises the time budget so learning + rest + practice ≤ 1", () => {
    const a = normalizeAction({ learning: 1, rest: 1, adapt: 1, explore: 2, risk: -1, allocation: 0.5 });
    expect(a.learning + a.rest + a.adapt).toBeCloseTo(1);
    expect(a.explore).toBe(1);
    expect(a.risk).toBe(0);
  });

  it("more effort is not always better: maximal work lowers wellbeing", () => {
    const env = generateEnv(5, 1, DEFAULT_ENV)[0];
    const grind = transition(INITIAL_STATE, env, { learning: 0.3, rest: 0, adapt: 0, explore: 0, risk: 0, allocation: 0 }, DEFAULT_ENV).next;
    const balanced = transition(INITIAL_STATE, env, { learning: 0.2, rest: 0.3, adapt: 0.1, explore: 0, risk: 0, allocation: 0 }, DEFAULT_ENV).next;
    expect(grind.wellbeing).toBeLessThan(balanced.wellbeing);
  });
});

describe("Agency — counterfactuals", () => {
  it("preserves external randomness and the pre-intervention prefix", () => {
    const k = 12;
    const { baseline, alternative } = counterfactual("optimizer", opts, { fromStep: k, mode: "onward", action: FIXED_ACTIONS.stability });
    expect(alternative.env).toEqual(baseline.env);
    for (let i = 0; i <= k; i++) expect(alternative.states[i]).toEqual(baseline.states[i]);
    expect(alternative.states[k + 1]).not.toEqual(baseline.states[k + 1]);
  });
  it("single-step overrides only change the action at that step", () => {
    const { baseline, alternative } = counterfactual("explorer", opts, { fromStep: 5, mode: "single", action: FIXED_ACTIONS.riskTaker });
    alternative.actions.forEach((a, i) => (i === 5 ? expect(a).not.toEqual(baseline.actions[i]) : expect(a).toEqual(baseline.actions[i])));
  });
});

describe("Agency — Monte Carlo & statistics", () => {
  it("caps the number of runs and returns one final state per run", () => {
    const mc = monteCarlo(["stability"], 1, 25, { steps: 10, env: DEFAULT_ENV });
    expect(mc.byStrategy.stability.finals).toHaveLength(25);
    expect(monteCarlo(["stability"], 1, 10 ** 9, { steps: 1, env: DEFAULT_ENV }).runs).toBe(MAX_RUNS);
  });

  it("percentiles use linear interpolation (type 7)", () => {
    const xs = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    expect(percentile(xs, 0)).toBe(1);
    expect(percentile(xs, 100)).toBe(10);
    expect(percentile(xs, 50)).toBeCloseTo(5.5);
    expect(percentile(xs, 10)).toBeCloseTo(1.9);
    expect(percentile(xs, 90)).toBeCloseTo(9.1);
    expect(percentile([3, 1, 2], 50)).toBe(2);
    expect(median([5])).toBe(5);
    expect(Number.isNaN(percentile([], 50))).toBe(true);
  });

  it("mean, sd and histogram are correct", () => {
    expect(mean([2, 4, 6])).toBe(4);
    expect(sd([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(2.138, 3);
    const h = histogram([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 5, 0, 10);
    expect(h.map((b) => b.count)).toEqual([2, 2, 2, 2, 2]);
  });
});
