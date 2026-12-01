"use client";

import { useEffect, useRef, useState } from "react";
import { monteCarlo, type SimConfig, type MCRun } from "@/lib/engines/civilization/dynamics";
import type { StateKey } from "@/lib/engines/civilization/types";

interface State { key: string; runs: MCRun[]; done: number; total: number; mode: "worker" | "main thread" }

/**
 * Runs Monte Carlo in a Web Worker (results identical to the main-thread function,
 * same seeds), falling back to the main thread if workers are unavailable or fail.
 */
export function useMonteCarlo(config: SimConfig, runs: number, key: StateKey) {
  const reqKey = JSON.stringify([config, runs, key]);
  const [state, setState] = useState<State>({ key: "", runs: [], done: 0, total: runs, mode: "worker" });
  const workerRef = useRef<Worker | null>(null);
  const failedRef = useRef(false);
  const jobRef = useRef(0);

  useEffect(() => () => workerRef.current?.terminate(), []);

  useEffect(() => {
    const id = ++jobRef.current;
    const runMain = () => window.setTimeout(() => {
      if (id !== jobRef.current) return;
      const res = monteCarlo(config, runs, key);
      setState({ key: reqKey, runs: res, done: res.length, total: res.length, mode: "main thread" });
    }, 0);
    if (failedRef.current || typeof Worker === "undefined") { const h = runMain(); return () => window.clearTimeout(h); }
    try {
      if (!workerRef.current) {
        workerRef.current = new Worker(new URL("../../lib/engines/civilization/mc.worker.ts", import.meta.url), { type: "module" });
      }
      const w = workerRef.current;
      w.onmessage = (e: MessageEvent<{ id: number; type: "progress" | "result"; done?: number; total?: number; runs?: MCRun[] }>) => {
        if (e.data.id !== jobRef.current) return;
        if (e.data.type === "progress") setState((s) => ({ ...s, done: e.data.done ?? 0, total: e.data.total ?? s.total, mode: "worker" }));
        else setState({ key: reqKey, runs: e.data.runs ?? [], done: e.data.runs?.length ?? 0, total: e.data.runs?.length ?? 0, mode: "worker" });
      };
      w.onerror = () => { failedRef.current = true; w.terminate(); workerRef.current = null; runMain(); };
      w.postMessage({ id, config, runs, key });
    } catch {
      failedRef.current = true;
      const h = runMain();
      return () => window.clearTimeout(h);
    }
  }, [reqKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const running = state.key !== reqKey;
  return { runs: state.key ? state.runs : [], running, done: state.done, total: state.total, mode: state.mode, stale: running && !!state.key };
}
