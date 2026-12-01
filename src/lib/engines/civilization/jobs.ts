/**
 * Heavy, pure simulation jobs shared by the Web Worker (sim.worker.ts) and the main-thread
 * fallback. Each job is a generator that yields progress and returns a compact,
 * structured-clone-friendly result, so both execution modes produce identical results.
 */
import { simulate, cloneConfig, generateExogenous, monteCarloRun, mcSeed, MAX_MC_RUNS, type SimConfig, type Intervention, type MCRun } from "./dynamics";
import { runBranches } from "./counterfactual";
import { objectives, stakeholderUtility } from "./evaluation";
import { quantileSorted } from "./statistics";
import { MECHANISMS, POLICY_KEYS, type CivilizationState, type Mechanism, type PolicyKey, type StateKey } from "./types";
import type { Objective } from "./governance";

export type Job =
  | { kind: "mc"; config: SimConfig; runs: number; key: StateKey }
  | { kind: "govCompare"; config: SimConfig }
  | { kind: "seedDiff"; a: SimConfig; b: SimConfig; key: StateKey; runs: number }
  | { kind: "cfSensitivity"; config: SimConfig; intervention: Intervention; key: StateKey; runs: number };

export interface Progress { done: number; total: number }
export interface DiffSummary { diffs: number[]; mean: number; p05: number; p50: number; p95: number; positive: number; negative: number; runs: number }
export interface GovRun { mechanism: Mechanism; states: CivilizationState[]; policy0: Record<PolicyKey, number> | null; objectives: Record<Objective, number>; utility: number[]; error?: string }
export type JobResult<J extends Job> = J["kind"] extends "mc" ? MCRun[] : J["kind"] extends "govCompare" ? GovRun[] : DiffSummary;

const clampRuns = (n: number, max = MAX_MC_RUNS) => Math.min(Math.max(1, Math.round(n)), max);

function summarize(diffs: number[]): DiffSummary {
  const s = diffs.slice().sort((a, b) => a - b);
  return { diffs, mean: diffs.reduce((a, b) => a + b, 0) / Math.max(1, diffs.length), p05: quantileSorted(s, 5), p50: quantileSorted(s, 50), p95: quantileSorted(s, 95), positive: diffs.filter((d) => d > 1e-9).length, negative: diffs.filter((d) => d < -1e-9).length, runs: diffs.length };
}

const meanOf = (states: CivilizationState[], key: StateKey, from = 0) => { const xs = states.slice(from).map((s) => s[key]); return xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length); };

export function* runJob(job: Job): Generator<Progress, unknown, void> {
  switch (job.kind) {
    case "mc": {
      const n = clampRuns(job.runs);
      const out: MCRun[] = [];
      for (let r = 0; r < n; r++) { out.push(monteCarloRun(job.config, r, job.key)); yield { done: r + 1, total: n }; }
      return out;
    }
    case "govCompare": {
      const out: GovRun[] = [];
      for (let j = 0; j < MECHANISMS.length; j++) {
        const c = cloneConfig(job.config);
        c.governance.mechanism = MECHANISMS[j];
        const tr = simulate(c);
        out.push({ mechanism: MECHANISMS[j], states: tr.states, policy0: tr.ticks[0] ? { ...tr.ticks[0].policy } : null, objectives: objectives(tr), utility: stakeholderUtility(tr), error: tr.error });
        yield { done: j + 1, total: MECHANISMS.length };
      }
      return out;
    }
    case "seedDiff": {
      const n = clampRuns(job.runs, 60);
      const diffs: number[] = [];
      for (let r = 0; r < n; r++) {
        const seed = mcSeed(job.a.seed, r);
        const exo = generateExogenous(seed, Math.max(1, Math.floor(job.a.steps)));
        diffs.push(meanOf(simulate({ ...job.b, seed }, [], exo).states, job.key) - meanOf(simulate({ ...job.a, seed }, [], exo).states, job.key));
        yield { done: r + 1, total: n };
      }
      return summarize(diffs);
    }
    case "cfSensitivity": {
      const n = clampRuns(job.runs, 60);
      const diffs: number[] = [];
      for (let r = 0; r < n; r++) {
        const { baseline, branches } = runBranches({ ...job.config, seed: mcSeed(job.config.seed, r) }, [job.intervention]);
        const from = job.intervention.fromStep + 1;
        diffs.push(meanOf(branches[0].trajectory.states, job.key, from) - meanOf(baseline.states, job.key, from));
        yield { done: r + 1, total: n };
      }
      return summarize(diffs);
    }
  }
}

/** Run a job to completion on the current thread. */
export function runJobSync<J extends Job>(job: J): JobResult<J> {
  const g = runJob(job);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value as JobResult<J>;
}

export { POLICY_KEYS };
