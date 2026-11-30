import { describe, it, expect } from "vitest";
import { generateNetwork, diffuse, centrality, runAgenda, DEFAULT_AGENDA_ACTORS, NETWORK_TYPES } from "@/lib/engines/civilization/information";
import { aiStep, DEFAULT_AI } from "@/lib/engines/civilization/aiEconomy";

const base = { n: 30, connectivity: 0.5, accessibility: 0.7, channelConcentration: 0.3, attention: 0.7, seed: 3 };

describe("information network", () => {
  it("builds symmetric graphs without self-loops or duplicate edges", () => {
    for (const type of NETWORK_TYPES) {
      const net = generateNetwork({ ...base, type });
      const keys = new Set(net.edges.map(([a, b]) => `${a}-${b}`));
      expect(keys.size).toBe(net.edges.length);
      net.edges.forEach(([a, b]) => { expect(a).not.toBe(b); expect(net.adj[a]).toContain(b); expect(net.adj[b]).toContain(a); });
    }
    const star = generateNetwork({ ...base, type: "star", connectivity: 0 });
    expect(star.adj[0].length).toBe(29);
    const c = centrality(star);
    expect(c.betweenness[0]).toBeCloseTo(1, 9);
    expect(c.degree[0]).toBeCloseTo(1, 9);
  });
  it("propagates deterministically with identical seeds", () => {
    const net = generateNetwork({ ...base, type: "modular" });
    const p = { sources: [0, 5], rounds: 8, repetition: 2, verificationCost: 0.2, seed: 9 };
    expect(diffuse(net, p)).toEqual(diffuse(net, p));
  });
  it("never reaches disconnected nodes", () => {
    const net = generateNetwork({ ...base, type: "random", connectivity: 0, n: 40 });
    const isolated = net.adj.map((a, i) => (a.length === 0 ? i : -1)).filter((i) => i > 0);
    const r = diffuse(net, { sources: [0], rounds: 20, repetition: 5, verificationCost: 0, seed: 1 });
    for (const i of isolated) expect(r.informedAt[i]).toBeNull();
    expect(r.unreached.length).toBeGreaterThanOrEqual(isolated.length);
  });
  it("agenda: only visible top options reach the decision stage, and the winner is among them", () => {
    const r = runAgenda(DEFAULT_AGENDA_ACTORS, "agendaPower", 3, 2, "population");
    expect(r.visible.filter(Boolean).length).toBe(3);
    expect(r.decision.filter(Boolean).length).toBe(2);
    r.decision.forEach((d, k) => { if (d) expect(r.visible[k]).toBe(true); });
    expect(r.decision[r.selected]).toBe(true);
    // equal voting weights with unequal agenda access: the most supported topic can be excluded
    const eq = runAgenda(DEFAULT_AGENDA_ACTORS, "equalAccess", 3, 2, "population");
    expect(eq.decision[eq.mostSupported] || !r.decision[r.mostSupported]).toBe(true);
  });
});

describe("AI economy", () => {
  const inp = { prevAdoption: 0, prevNewTasks: 0, prevEmployment: 1, tech: DEFAULT_AI, funding: 1, availableResources: 1, educationIntensity: 0.5, knowledge: 0.5, workingTimeReduction: 0 };
  it("adoption is constrained by funding and cannot spend more than available", () => {
    const none = aiStep({ ...inp, funding: 0 });
    expect(none.adoption).toBe(0);
    const some = aiStep({ ...inp, funding: 0.001 });
    expect(some.adoptionCost).toBeLessThanOrEqual(0.001 + 1e-15);
    expect(some.unspentFunding).toBeGreaterThanOrEqual(0);
  });
  it("energy shortfalls scale effective adoption down", () => {
    const r = aiStep({ ...inp, prevAdoption: 0.5, availableResources: 0 });
    expect(r.energyUsed).toBe(0);
    expect(r.effectiveAdoption).toBe(0);
  });
  it("transition costs are nonnegative and zero when employment matches demand", () => {
    const r = aiStep({ ...inp, prevAdoption: 0.6, prevEmployment: 0.5 });
    expect(r.transitionCosts).toBeGreaterThanOrEqual(0);
    const matched = aiStep({ ...inp, tech: { ...DEFAULT_AI, capability: 0 } });
    expect(matched.transitionCosts).toBe(0);
    expect(r.laborShare).toBeGreaterThan(0);
    expect(r.aiCapitalFraction).toBeGreaterThanOrEqual(0);
    expect(r.aiCapitalFraction).toBeLessThan(1);
  });
});
