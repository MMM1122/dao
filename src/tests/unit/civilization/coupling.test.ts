import { describe, it, expect } from "vitest";
import { simulate, defaultConfig, cloneConfig, type SimConfig } from "@/lib/engines/civilization/dynamics";
import { runBranches, INTERVENTIONS } from "@/lib/engines/civilization/counterfactual";
import { STATE_KEYS } from "@/lib/engines/civilization/types";

const coupled = (): SimConfig => { const c = cloneConfig(defaultConfig()); c.steps = 80; c.information.enabled = true; return c; };

describe("information-network coupling", () => {
  it("is off by default and then leaves the trajectory unchanged", () => {
    const c = defaultConfig();
    expect(c.information.enabled).toBe(false);
    const tr = simulate({ ...c, steps: 30 });
    expect(tr.ticks.every((t) => t.infoCoverage === undefined)).toBe(true);
  });
  it("records coverage each tick, stays bounded and is reproducible", () => {
    const a = simulate(coupled());
    const b = simulate(coupled());
    expect(a.states).toEqual(b.states);
    for (const tk of a.ticks) {
      expect(tk.infoCoverage).toBeGreaterThanOrEqual(0);
      expect(tk.infoCoverage).toBeLessThanOrEqual(1);
      expect(tk.log.find((l) => l.stage === "INFO")?.text).toContain("network coverage=");
    }
    for (const s of a.states) for (const k of STATE_KEYS) expect(Number.isFinite(s[k]) && s[k] >= 0 && s[k] <= 1).toBe(true);
  });
  it("changes knowledge access relative to the uncoupled model, through the documented term only", () => {
    const on = simulate(coupled());
    const off = simulate({ ...coupled(), information: { ...coupled().information, enabled: false } });
    expect(on.ticks[0].knowledgeAccess).not.toBe(off.ticks[0].knowledgeAccess);
    expect(on.exogenous).toEqual(off.exogenous); // diffusion never consumes the exogenous draws
  });
  it("disconnected networks reach fewer nodes than connected ones", () => {
    const sparse = simulate({ ...coupled(), information: { ...coupled().information, networkType: "random", connectivity: 0 } });
    const dense = simulate({ ...coupled(), information: { ...coupled().information, networkType: "random", connectivity: 1 } });
    const mean = (tr: typeof sparse) => tr.ticks.reduce((a, t) => a + (t.infoCoverage ?? 0), 0) / tr.ticks.length;
    expect(mean(sparse)).toBeLessThan(mean(dense));
  });
  it("keeps counterfactual guarantees when coupling is on", () => {
    const c = coupled();
    const r = runBranches(c, [INTERVENTIONS.find((x) => x.id === "information")!.build(40, c), { id: "net", label: "denser network", fromStep: 40, information: { connectivity: 1 } }]);
    for (const b of r.branches) for (let t = 0; t <= 40; t++) expect(b.trajectory.states[t]).toEqual(r.baseline.states[t]);
  });
});
