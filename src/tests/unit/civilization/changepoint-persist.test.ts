import { describe, it, expect } from "vitest";
import { changePoints } from "@/lib/engines/civilization/statistics";
import { synthetic } from "@/lib/engines/civilization/recurrence";
import { mulberry32, normal } from "@/lib/engines/civilization/random";
import { normalizeConfig } from "@/stores/civilization";
import { defaultConfig } from "@/lib/engines/civilization/dynamics";

describe("change-point detection", () => {
  it("finds a single mean shift at the right index", () => {
    const rng = mulberry32(1);
    const x = Array.from({ length: 120 }, (_, t) => (t < 70 ? 0 : 2) + 0.3 * normal(rng));
    const r = changePoints(x);
    expect(r.changes).toHaveLength(1);
    expect(Math.abs(r.changes[0] - 70)).toBeLessThanOrEqual(2);
    expect(r.segments[0].mean).toBeCloseTo(0, 0);
    expect(r.segments[1].mean).toBeCloseTo(2, 0);
  });
  it("finds two shifts and respects the minimum segment size", () => {
    const x = Array.from({ length: 90 }, (_, t) => (t < 30 ? 1 : t < 60 ? 3 : 1.5));
    const r = changePoints(x, { minSize: 5 });
    expect(r.changes).toEqual([30, 60]);
    for (const s of r.segments) expect(s.end - s.start).toBeGreaterThanOrEqual(5);
  });
  it("reports no change for white noise and for a constant series", () => {
    expect(changePoints(synthetic("noise", 200, 4)).changes).toEqual([]);
    expect(changePoints(new Array(50).fill(2)).changes).toEqual([]);
    expect(changePoints([1, 2]).changes).toEqual([]);
  });
});

describe("persisted configuration", () => {
  it("accepts a valid config, fills missing fields and rejects non-configs", () => {
    const c = defaultConfig();
    expect(normalizeConfig(c)).toEqual(c);
    const partial = JSON.parse(JSON.stringify(c));
    delete partial.env.technologicalOpportunity;
    delete partial.feedback;
    const n = normalizeConfig(partial)!;
    expect(n.env.technologicalOpportunity).toBe(c.env.technologicalOpportunity);
    expect(n.feedback).toEqual(c.feedback);
    expect(normalizeConfig(null)).toBeNull();
    expect(normalizeConfig({ seed: "x" })).toBeNull();
    expect(normalizeConfig({ seed: 1, stakeholders: [] })).toBeNull();
  });
});

import { nashBargain } from "@/lib/engines/civilization/governance";
import { simulate, cloneConfig } from "@/lib/engines/civilization/dynamics";
import { POLICY_KEYS } from "@/lib/engines/civilization/types";

describe("Nash bargaining", () => {
  it("matches the analytic asymmetric solution for opposed preferences", () => {
    const r = nashBargain([[1, 0], [0, 1]], [0.75, 0.25], [true, true]);
    expect(r.ok).toBe(true);
    expect(r.shares[0]).toBeCloseTo(0.75, 4);
    expect(r.kktGap).toBeLessThan(1e-6);
    const sym = nashBargain([[1, 0], [0, 1]], [1, 1], [true, true]);
    expect(sym.shares[0]).toBeCloseTo(0.5, 4);
  });
  it("keeps shares on the simplex of available options, every gain ≥ 0, and reports indifferent parties", () => {
    const r = nashBargain([[3, 1, 2], [1, 1, 1], [0, 2, 5]], [0.2, 0.3, 0.5], [true, true, false]);
    expect(r.shares[2]).toBe(0);
    expect(r.shares.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    expect(r.excluded).toEqual([1]);
    r.gains.forEach((g) => expect(g).toBeGreaterThanOrEqual(-1e-12));
  });
  it("runs inside the integrated simulation, conserving the budget; constraints give an explicit error", () => {
    const c = cloneConfig(defaultConfig());
    c.steps = 40;
    c.governance.procedure = "bargaining";
    const tr = simulate(c);
    expect(tr.error).toBeUndefined();
    for (const tk of tr.ticks) expect(POLICY_KEYS.reduce((a, k) => a + tk.amounts[k], 0)).toBeCloseTo(tk.budget, 9);
    c.governance.constraintsEnabled = true;
    expect(simulate(c).error).toMatch(/not supported/);
  });
});
