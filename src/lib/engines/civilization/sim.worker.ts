/// <reference lib="webworker" />
/**
 * Simulation worker: executes jobs from jobs.ts off the main thread, yielding between chunks.
 * Each calling view has its own channel: a newer job on the same channel supersedes the older
 * one, while jobs on different channels run interleaved. Pure computation — no network, no storage.
 */
import { runJob, type Job } from "./jobs";

const latest = new Map<number, number>(); // channel → newest job id
const post = (m: unknown) => (self as unknown as Worker).postMessage(m);

self.onmessage = (e: MessageEvent<{ id: number; channel: number; job: Job }>) => {
  const { id, channel, job } = e.data;
  latest.set(channel, id);
  const gen = runJob(job);
  const step = () => {
    if (latest.get(channel) !== id) return;
    const t0 = performance.now();
    let r = gen.next();
    while (!r.done && performance.now() - t0 < 40) { post({ id, type: "progress", ...r.value }); r = gen.next(); }
    if (r.done) post({ id, type: "result", result: r.value });
    else { post({ id, type: "progress", ...r.value }); setTimeout(step, 0); }
  };
  try { step(); } catch (err) { post({ id, type: "error", message: String(err) }); }
};
