/**
 * Governance evaluation — maps a trajectory to ten objective scores on [0, 1].
 * Defining social welfare is a NORMATIVE choice: these definitions are explicit,
 * the weights are chosen by the user, and no single score is "the best society".
 */
import { normalizeStakeholders } from "./power";
import { policyAlignment, type Objective } from "./governance";
import { POLICY_KEYS } from "./types";
import type { Trajectory } from "./dynamics";

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const c01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

export const OBJECTIVE_DEFINITIONS: Record<Objective, string> = {
  output: "mean economicOutput over the run",
  sustainability: "min(1, final availableResources / initial availableResources)",
  wellbeing: "mean publicWellbeing (model index, not a measurement)",
  equality: "1 − mean inequality (Gini of per-capita stakeholder resources)",
  innovation: "mean innovation",
  institutions: "mean institutionalCapacity",
  participation: "mean representation alignment 1 − ½Σ|w_i − pop_i| between decision weights and population shares",
  knowledgeAccess: "mean knowledge accessibility",
  efficiency: "1 − ½·(n_eff − 1)/(n − 1), n_eff = 1/Σw_i² (assumption: more effective decision-makers → slower decisions)",
  resilience: "1 − maximum drawdown of economicOutput",
};

export function objectives(tr: Trajectory): Record<Objective, number> {
  const S = tr.states;
  const N = normalizeStakeholders(tr.config.stakeholders);
  const n = Math.max(2, N.n);
  let peak = 0, dd = 0;
  for (const s of S) { peak = Math.max(peak, s.economicOutput); if (peak > 0) dd = Math.max(dd, (peak - s.economicOutput) / peak); }
  const r0 = S[0].availableResources;
  return {
    output: mean(S.map((s) => s.economicOutput)),
    sustainability: r0 > 0 ? c01(S[S.length - 1].availableResources / r0) : 0,
    wellbeing: mean(S.map((s) => s.publicWellbeing)),
    equality: 1 - mean(S.map((s) => s.inequality)),
    innovation: mean(S.map((s) => s.innovation)),
    institutions: mean(S.map((s) => s.institutionalCapacity)),
    participation: mean(tr.ticks.map((tk) => 1 - 0.5 * tk.weights.reduce((a, w, i) => a + Math.abs(w - N.pop[i]), 0))),
    knowledgeAccess: mean(tr.ticks.map((tk) => tk.knowledgeAccess)),
    efficiency: mean(tr.ticks.map((tk) => { const ne = 1 / tk.weights.reduce((a, w) => a + w * w, 0); return c01(1 - (0.5 * (ne - 1)) / (n - 1)); })),
    resilience: 1 - dd,
  };
}

/** Mean policy alignment of each stakeholder with the realized allocations. */
export function stakeholderUtility(tr: Trajectory): number[] {
  const N = normalizeStakeholders(tr.config.stakeholders);
  if (!tr.ticks.length) return N.prefs.map(() => 0);
  const acc = N.prefs.map(() => 0);
  for (const tk of tr.ticks) policyAlignment(N.prefs, POLICY_KEYS.map((k) => tk.policy[k])).forEach((v, i) => (acc[i] += v));
  return acc.map((v) => v / tr.ticks.length);
}
