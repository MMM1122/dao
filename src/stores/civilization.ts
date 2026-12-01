"use client";
/**
 * Shared Civilization Runtime state.
 * Every sub-laboratory edits the SAME SimConfig, so changes to stakeholders, governance,
 * power weights, AI parameters or information access feed the one integrated simulation.
 *
 * Persistence: the (fictional, non-personal) configuration, scenario id and counterfactual
 * branches are saved in this browser's localStorage under "undefined.civilization.v1".
 * Imported CSV datasets and the playback cursor are NOT persisted — they stay in memory only.
 */
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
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

export const useCiv = create<CivState>()(persist((set) => ({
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
}), {
  name: "undefined.civilization.v1",
  version: 1,
  storage: createJSONStorage(() => localStorage),
  skipHydration: true,
  partialize: (s) => ({ config: s.config, scenarioId: s.scenarioId, branches: s.branches }),
  merge: (persisted, current) => {
    const p = (persisted ?? {}) as Partial<CivState>;
    const config = normalizeConfig(p.config);
    if (!config) return current;
    return { ...current, config, scenarioId: typeof p.scenarioId === "string" ? p.scenarioId : current.scenarioId, branches: Array.isArray(p.branches) ? p.branches : [] };
  },
}));

/**
 * Validate a stored / imported configuration and fill any fields missing from older
 * versions with defaults. Returns null when the shape is not a configuration at all.
 */
export function normalizeConfig(x: unknown): SimConfig | null {
  const c = x as Partial<SimConfig> | null | undefined;
  if (!c || typeof c !== "object" || typeof c.seed !== "number" || !Array.isArray(c.stakeholders) || c.stakeholders.length < 1) return null;
  const d = defaultConfig();
  const g = (c.governance ?? {}) as Partial<SimConfig["governance"]>;
  return cloneConfig({
    seed: c.seed >>> 0,
    steps: typeof c.steps === "number" ? c.steps : d.steps,
    initial: { ...d.initial, ...(c.initial ?? {}) },
    env: { ...d.env, ...(c.env ?? {}) },
    stakeholders: c.stakeholders.map((s, i) => ({ ...d.stakeholders[i % d.stakeholders.length], ...s, power: { ...d.stakeholders[i % d.stakeholders.length].power, ...(s.power ?? {}) }, preferences: { ...d.stakeholders[i % d.stakeholders.length].preferences, ...(s.preferences ?? {}) } })),
    powerWeights: { ...d.powerWeights, ...(c.powerWeights ?? {}) },
    governance: { ...d.governance, ...g, hybrid: { ...d.governance.hybrid, ...(g.hybrid ?? {}) }, minShare: { ...d.governance.minShare, ...(g.minShare ?? {}) }, maxShare: { ...d.governance.maxShare, ...(g.maxShare ?? {}) } },
    feedback: { ...d.feedback, ...(c.feedback ?? {}) },
    ai: { ...d.ai, ...(c.ai ?? {}) },
    distribution: { ...d.distribution, ...(c.distribution ?? {}) },
    information: { ...d.information, ...(c.information ?? {}) },
  });
}

/** The integrated trajectory for the current shared configuration (memoized). */
export function useTrajectory() {
  const config = useCiv((s) => s.config);
  return useMemo(() => simulate(config), [config]);
}
