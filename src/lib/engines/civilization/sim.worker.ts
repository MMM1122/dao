/// <reference lib="webworker" />
/**
 * Simulation worker: executes jobs from jobs.ts off the main thread, yielding between
 * chunks so a newer job supersedes an older one. Pure computation — no network, no storage.
 */
import { runJob, type Job } from "./jobs";

let current = 0;
const post = (m: unknown) => (self as unknown as Worker).postMessage(m);

self.onmessage = (e: MessageEvent<{ id: number; job: Job }>) => {
  const { id, job } = e.data;
  current = id;
  const gen = runJob(job);
  const step = () => {
    if (current !== id) return;
    const t0 = performance.now();
    let r = gen.next();
    while (!r.done && performance.now() - t0 < 40) { post({ id, type: "progress", ...r.value }); r = gen.next(); }
    if (r.done) post({ id, type: "result", result: r.value });
    else { post({ id, type: "progress", ...r.value }); setTimeout(step, 0); }
  };
  try { step(); } catch (err) { post({ id, type: "error", message: String(err) }); }
};
