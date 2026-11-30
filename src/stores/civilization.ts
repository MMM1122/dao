"use client";
/**
 * Shared Civilization Runtime state (in memory only — reset on full reload).
 * Every sub-laboratory edits the SAME SimConfig, so changes to stakeholders, governance,
 * power weights, AI parameters or information access feed the one integrated simulation.
 * Imported CSV datasets are kept in memory only and never sent anywhere.
 */
import { create } from "zustand";
import { useMemo } from "react";
import { defaultConfig, cloneConfig, simulate, SCENARIOS, type SimConfig, type Intervention } from "@/lib/engines/civilization/dynamics";
import type { ImportResult } from "@/lib/engines/civilization/validation";

export interface Dataset extends ImportResult { fileName: string }

interface CivState {
  config: SimConfig;
  scenarioId: string;
  cursor: number;
  dataset: Dataset | null;
  branches: Intervention[];
  setConfig: (fn: (c: SimConfig) => SimConfig) => void;
  applyScenario: (id: string) => void;
  replaceConfig: (c: SimConfig) => void;
  reset: () => void;
  setCursor: (n: number) => void;
  setDataset: (d: Dataset | null) => void;
  setBranches: (b: Intervention[]) => void;
}

export const useCiv = create<CivState>()((set) => ({
  config: defaultConfig(),
  scenarioId: "balanced",
  cursor: 0,
  dataset: null,
  branches: [],
  setConfig: (fn) => set((s) => ({ config: fn(cloneConfig(s.config)), scenarioId: s.scenarioId.endsWith("*") ? s.scenarioId : `${s.scenarioId}*` })),
  applyScenario: (id) => {
    const sc = SCENARIOS.find((x) => x.id === id) ?? SCENARIOS[0];
    set((s) => ({ config: sc.apply({ ...defaultConfig(), seed: s.config.seed, steps: s.config.steps }), scenarioId: sc.id, cursor: 0 }));
  },
  replaceConfig: (c) => set({ config: cloneConfig(c), scenarioId: "imported", cursor: 0 }),
  reset: () => set({ config: defaultConfig(), scenarioId: "balanced", cursor: 0, branches: [] }),
  setCursor: (n) => set({ cursor: n }),
  setDataset: (d) => set({ dataset: d }),
  setBranches: (b) => set({ branches: b }),
}));

/** The integrated trajectory for the current shared configuration (memoized). */
export function useTrajectory() {
  const config = useCiv((s) => s.config);
  return useMemo(() => simulate(config), [config]);
}
