import { describe, it, expect } from "vitest";
import { importCSV, extractSeries, interpolate, qualitySummary, syntheticDemoCSV, parseCSV } from "@/lib/engines/civilization/validation";
import { recurrence, synthetic, embed } from "@/lib/engines/civilization/recurrence";
import { describe as stats, acf, pearson, spacing, dtw, periodogram } from "@/lib/engines/civilization/statistics";
import { runBranches, INTERVENTIONS, seedSensitivity } from "@/lib/engines/civilization/counterfactual";
import { defaultConfig, simulate } from "@/lib/engines/civilization/dynamics";
import { STATE_KEYS } from "@/lib/engines/civilization/types";
import { runEvolution, EVOLUTION_MODELS, DEFAULT_EVOLUTION } from "@/lib/engines/civilization/evolution";

describe("CSV import", () => {
  it("parses quoted fields and the long schema; empty values become null", () => {
    expect(parseCSV('a,"b,c","d""e"\n1,2,3')).toEqual([["a", "b,c", 'd"e'], ["1", "2", "3"]]);
    const r = importCSV("entityId,entityName,year,variable,value,unit,sourceId\nX,Ex,1800,v,1.5,u,s\nX,Ex,1810,v,,u,s");
    expect(r.format).toBe("long");
    expect(r.errors).toEqual([]);
    expect(r.observations[1].value).toBeNull();
  });
  it("reports invalid rows and unknown headers", () => {
    const r = importCSV("entityId,entityName,year,variable,value,unit,sourceId\nX,Ex,18x0,v,1,u,s\nX,Ex,1800,v,abc,u,s");
    expect(r.errors.length).toBe(2);
    expect(importCSV("foo,bar\n1,2").format).toBe("unknown");
  });
  it("converts wide (Entity, Code, Year, indicator) files to long form", () => {
    const r = importCSV("Entity,Code,Year,GDP per capita\nLand,LND,1900,100\nLand,LND,1910,");
    expect(r.format).toBe("wide");
    expect(r.observations).toHaveLength(2);
    expect(r.observations[1].value).toBeNull();
  });
  it("interpolation is marked and never extrapolates; irregular spacing is detected", () => {
    const pts = extractSeries(importCSV("entityId,entityName,year,variable,value,unit,sourceId\nA,A,1,v,0,u,s\nA,A,2,v,,u,s\nA,A,4,v,3,u,s\nA,A,5,v,,u,s").observations, "A", "v");
    const ip = interpolate(pts);
    expect(ip[1]).toMatchObject({ value: 1, interpolated: true });
    expect(ip[3].value).toBeNull();
    expect(qualitySummary(pts).regular).toBe(false);
    expect(spacing([1, 2, 4]).regular).toBe(false);
    expect(spacing([1, 2, 3]).regular).toBe(true);
  });
  it("the synthetic demo is labelled synthetic in every row", () => {
    const r = importCSV(syntheticDemoCSV());
    expect(r.errors).toEqual([]);
    expect(r.observations.every((o) => o.sourceId === "synthetic-demo" && o.entityName.startsWith("Synthetic"))).toBe(true);
  });
});

describe("statistics", () => {
  it("descriptives with missing values", () => {
    const d = stats([1, 2, 3, 4, null]);
    expect(d).toMatchObject({ n: 4, missing: 1, mean: 2.5, median: 2.5, min: 1, max: 4 });
    expect(d.variance).toBeCloseTo(5 / 3, 12);
  });
  it("constant series: ACF and Pearson return null with a reason", () => {
    expect(acf([2, 2, 2, 2], 2).reason).toBe("constant");
    expect(pearson([1, 1, 1], [1, 2, 3]).r).toBeNull();
    expect(pearson([1, 2, 3, 4], [2, 4, 6, 8]).r).toBeCloseTo(1, 12);
  });
  it("DTW of identical series is 0; periodogram peaks at the true period", () => {
    const x = synthetic("periodic", 120, 1, 30);
    expect(dtw(x, x)).toBe(0);
    const pg = periodogram(x);
    const peak = pg.reduce((a, b) => (b.power > a.power ? b : a));
    expect(peak.period).toBeCloseTo(30, 0);
  });
});

describe("recurrence", () => {
  it("is symmetric with a unit diagonal and monotone in ε", () => {
    const x = synthetic("ar1", 120, 2);
    const a = recurrence([x], { epsilon: 0.3, dim: 2, lag: 2, normalize: true });
    const N = a.N;
    expect(N).toBe(118);
    for (let i = 0; i < N; i++) { expect(a.matrix[i * N + i]).toBe(1); for (let j = 0; j < N; j++) expect(a.matrix[i * N + j]).toBe(a.matrix[j * N + i]); }
    const b = recurrence([x], { epsilon: 0.6, dim: 2, lag: 2, normalize: true });
    expect(b.rate).toBeGreaterThanOrEqual(a.rate);
    expect(recurrence([x], { epsilon: 0, dim: 1, lag: 1, normalize: false }).rate).toBeLessThan(0.05);
  });
  it("handles constant series and rejects missing values", () => {
    const r = recurrence([[1, 1, 1, 1]], { epsilon: 0.1, dim: 1, lag: 1, normalize: true });
    expect(r.rate).toBe(1);
    expect(r.warnings.join()).toMatch(/constant/);
    expect(() => recurrence([[1, NaN, 2]], { epsilon: 0.1, dim: 1, lag: 1, normalize: false })).toThrow();
    expect(embed([[1, 2, 3, 4, 5]], 2, 2)).toEqual([[1, 3], [2, 4], [3, 5]]);
  });
});

describe("counterfactuals", () => {
  const cfg = { ...defaultConfig(), steps: 120 };
  it("branches share initial conditions, shocks and pre-intervention history", () => {
    const ivs = INTERVENTIONS.map((t) => t.build(60, cfg));
    const r = runBranches(cfg, ivs);
    for (const b of r.branches) {
      expect(b.trajectory.exogenous).toEqual(r.baseline.exogenous);
      expect(b.trajectory.states[0]).toEqual(r.baseline.states[0]);
      for (let t = 0; t <= 60; t++) expect(b.trajectory.states[t]).toEqual(r.baseline.states[t]);
      if (b.divergenceStep !== null) expect(b.divergenceStep).toBeGreaterThan(60);
      expect(b.trajectory.ticks[60].shock).toBe(r.baseline.ticks[60].shock);
    }
    expect(r.branches.some((b) => b.divergenceStep !== null)).toBe(true);
  });
  it("is reproducible and the intervention takes effect at the chosen step", () => {
    const iv = INTERVENTIONS.find((t) => t.id === "gains")!.build(40, cfg);
    const a = runBranches(cfg, [iv]).branches[0].trajectory;
    const b = simulate(cfg, [iv]);
    expect(a.states).toEqual(b.states);
    expect(a.ticks[39].aiEconomy).toEqual(simulate(cfg).ticks[39].aiEconomy);
    const s = seedSensitivity(cfg, iv, "inequality", 5);
    expect(s.runs).toBe(5);
    for (const k of STATE_KEYS) expect(Number.isFinite(runBranches(cfg, [iv]).branches[0].finalDiff[k])).toBe(true);
  });
});

describe("evolution models", () => {
  it("produce finite series and allow negative trends (no built-in progress)", () => {
    for (const m of EVOLUTION_MODELS) {
      const r = runEvolution(m, DEFAULT_EVOLUTION);
      r.series.forEach((s) => s.values.forEach((v) => expect(Number.isFinite(v)).toBe(true)));
    }
    const down = runEvolution("linear", { ...DEFAULT_EVOLUTION, trend: -0.01, noise: 0 });
    expect(down.series[0].values.at(-1)!).toBeLessThan(down.series[0].values[0]);
  });
});
