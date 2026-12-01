/// <reference lib="webworker" />
/**
 * Monte Carlo worker: runs the integrated simulation for many seeds off the main thread.
 * Receives { id, config, runs, key }; posts { id, type: "progress", done, total } and
 * finally { id, type: "result", runs }. Pure computation — no network access, no storage.
 */
import { monteCarloRun, MAX_MC_RUNS, type SimConfig, type MCRun } from "./dynamics";
import type { StateKey } from "./types";

interface Job { id: number; config: SimConfig; runs: number; key: StateKey }
let current = 0;

self.onmessage = (e: MessageEvent<Job>) => {
  const { id, config, runs, key } = e.data;
  current = id;
  const n = Math.min(Math.max(1, Math.round(runs)), MAX_MC_RUNS);
  const out: MCRun[] = [];
  let r = 0;
  const chunk = () => {
    if (current !== id) return; // superseded by a newer job
    const end = Math.min(n, r + 4);
    for (; r < end; r++) out.push(monteCarloRun(config, r, key));
    (self as unknown as Worker).postMessage({ id, type: "progress", done: r, total: n });
    if (r < n) setTimeout(chunk, 0);
    else (self as unknown as Worker).postMessage({ id, type: "result", runs: out });
  };
  chunk();
};
