"use client";

import { useEffect, useRef, useState } from "react";
import { runJobSync, type Job, type JobResult } from "@/lib/engines/civilization/jobs";

export type JobMode = "worker" | "main thread";
interface State<R> { key: string; result: R | null; done: number; total: number; mode: JobMode }

// One worker shared by every view; falls back to the main thread if workers are unavailable or fail.
let shared: Worker | null = null;
let failed = false;
let nextId = 0;
let nextChannel = 0;
const listeners = new Map<number, (m: { type: string; done?: number; total?: number; result?: unknown; message?: string }) => void>();

function getWorker(): Worker | null {
  if (failed || typeof Worker === "undefined") return null;
  if (shared) return shared;
  try {
    shared = new Worker(new URL("../../lib/engines/civilization/sim.worker.ts", import.meta.url), { type: "module" });
    shared.onmessage = (e) => listeners.get(e.data.id)?.(e.data);
    shared.onerror = () => { failed = true; shared?.terminate(); shared = null; for (const l of listeners.values()) l({ type: "error", message: "worker failed" }); };
    return shared;
  } catch { failed = true; return null; }
}

/**
 * Run a heavy simulation job (see jobs.ts) in the shared Web Worker. Results are identical in both
 * modes (same pure functions, same seeds). `job = null` skips work. The previous result stays visible
 * (marked stale) while a new one is computed.
 */
export function useSimJob<J extends Job>(job: J | null) {
  const reqKey = job ? JSON.stringify(job) : "";
  const [state, setState] = useState<State<JobResult<J>>>({ key: "", result: null, done: 0, total: 0, mode: "worker" });
  const jobRef = useRef(job);
  const [channel] = useState(() => ++nextChannel); // one supersede channel per hook instance
  useEffect(() => { jobRef.current = job; });

  useEffect(() => {
    const j = jobRef.current;
    if (!j) return;
    const id = ++nextId;
    let cancelled = false;
    const runMain = () => window.setTimeout(() => {
      if (cancelled) return;
      const result = runJobSync(j);
      setState({ key: reqKey, result, done: 1, total: 1, mode: "main thread" });
    }, 0);
    const w = getWorker();
    if (!w) { const h = runMain(); return () => { cancelled = true; window.clearTimeout(h); }; }
    listeners.set(id, (m) => {
      if (cancelled) return;
      if (m.type === "progress") setState((s) => ({ ...s, done: m.done ?? 0, total: m.total ?? 0, mode: "worker" }));
      else if (m.type === "result") { setState({ key: reqKey, result: m.result as JobResult<J>, done: m.total ?? 1, total: m.total ?? 1, mode: "worker" }); listeners.delete(id); }
      else { listeners.delete(id); runMain(); }
    });
    w.postMessage({ id, channel, job: j });
    return () => { cancelled = true; listeners.delete(id); };
  }, [reqKey, channel]);

  const running = !!job && state.key !== reqKey;
  return { result: state.result, running, stale: running && state.result !== null, done: state.done, total: state.total, mode: state.mode };
}
