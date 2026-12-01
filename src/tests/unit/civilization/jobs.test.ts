import { describe, it, expect } from "vitest";
import { runJob, runJobSync } from "@/lib/engines/civilization/jobs";
import { defaultConfig, monteCarlo, simulate, cloneConfig } from "@/lib/engines/civilization/dynamics";
import { seedSensitivity, INTERVENTIONS } from "@/lib/engines/civilization/counterfactual";
import { objectives } from "@/lib/engines/civilization/evaluation";

const cfg = () => ({ ...defaultConfig(), steps: 60 });

describe("simulation jobs (worker and fallback share these)", () => {
  it("Monte Carlo job equals the direct function and reports progress", () => {
    const c = cfg();
    expect(runJobSync({ kind: "mc", config: c, runs: 6, key: "publicWellbeing" })).toEqual(monteCarlo(c, 6, "publicWellbeing"));
    const g = runJob({ kind: "mc", config: c, runs: 3, key: "inequality" });
    const seen: number[] = [];
    for (let r = g.next(); !r.done; r = g.next()) seen.push(r.value.done);
    expect(seen).toEqual([1, 2, 3]);
  });
  it("governance comparison returns five mechanisms with the same objectives as direct runs", () => {
    const c = cfg();
    const res = runJobSync({ kind: "govCompare", config: c });
    expect(res.map((r) => r.mechanism)).toEqual(["equal", "population", "resource", "influence", "hybrid"]);
    const d = cloneConfig(c); d.governance.mechanism = "resource";
    expect(res[2].objectives).toEqual(objectives(simulate(d)));
    expect(JSON.parse(JSON.stringify(res))).toEqual(res); // structured-clone friendly
  });
  it("seed-difference job is zero for identical societies", () => {
    const c = cfg();
    const r = runJobSync({ kind: "seedDiff", a: c, b: c, key: "inequality", runs: 4 });
    expect(r.diffs).toEqual([0, 0, 0, 0]);
    expect(r.runs).toBe(4);
  });
  it("counterfactual sensitivity job equals seedSensitivity (post-intervention mean)", () => {
    const c = cfg();
    const iv = INTERVENTIONS.find((x) => x.id === "gains")!.build(20, c);
    const job = runJobSync({ kind: "cfSensitivity", config: c, intervention: iv, key: "inequality", runs: 4 });
    const direct = seedSensitivity(c, iv, "inequality", 4, "mean");
    job.diffs.forEach((d, i) => expect(d).toBeCloseTo(direct.diffs[i], 12));
  });
});
