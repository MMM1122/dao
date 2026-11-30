"use client";

import { create } from "zustand";
import { buildChart, DEMO_INPUT, type ZiweiInput, type BuildResult } from "@/lib/engines/ziwei";

/**
 * In-memory ONLY (no persist middleware): birth input is never written to
 * localStorage automatically. Shared between the Zi Wei Compiler and Life Runtime
 * for the current tab session.
 */
interface ZiweiState {
  input: ZiweiInput;
  result: BuildResult | null;
  isDemo: boolean;
  setInput: (i: ZiweiInput) => void;
  compile: (i?: ZiweiInput, isDemo?: boolean) => BuildResult;
  loadDemo: () => BuildResult;
}

export const useZiwei = create<ZiweiState>()((set, get) => ({
  input: DEMO_INPUT,
  result: null,
  isDemo: true,
  setInput: (input) => set({ input }),
  compile: (i, isDemo = false) => {
    const input = i ?? get().input;
    const result = buildChart(input);
    set({ input, result, isDemo });
    return result;
  },
  loadDemo: () => {
    const result = buildChart(DEMO_INPUT);
    set({ input: DEMO_INPUT, result, isDemo: true });
    return result;
  },
}));
