"use client";

import { create } from "zustand";
import type { ChartScope } from "@/lib/engines/ziwei/adapter";

/**
 * UI state for the Zi Wei V2 workspace. IN-MEMORY ONLY (no persist):
 * selected dates, logs and highlights are never written to localStorage.
 * Visibility state never touches calculation results.
 */
export type LayerId =
  | "natalNames" | "natalMajor" | "natalAux" | "natalMalefic" | "natalMisc" | "natalMutagen"
  | "decadalNames" | "decadalMutagen" | "decadalTransit"
  | "yearlyNames" | "yearlyMutagen" | "yearlyTransit"
  | "age" | "monthly" | "sanfang" | "brightness" | "stemBranch";

export const LAYER_IDS: LayerId[] = [
  "natalNames", "natalMajor", "natalAux", "natalMalefic", "natalMisc", "natalMutagen",
  "decadalNames", "decadalMutagen", "decadalTransit",
  "yearlyNames", "yearlyMutagen", "yearlyTransit",
  "age", "monthly", "sanfang", "brightness", "stemBranch",
];

export type PresetId = "beginner" | "traditional" | "natalOnly" | "decadal" | "yearly" | "mutagen" | "debug";

const on = (...ids: LayerId[]): Record<LayerId, boolean> => Object.fromEntries(LAYER_IDS.map((id) => [id, ids.includes(id)])) as Record<LayerId, boolean>;

export const PRESETS: Record<PresetId, { layers: Record<LayerId, boolean>; scope: ChartScope }> = {
  beginner: { layers: on("natalNames", "natalMajor", "natalMutagen", "sanfang"), scope: "natal" },
  traditional: { layers: on("natalNames", "natalMajor", "natalAux", "natalMalefic", "natalMutagen", "brightness", "stemBranch", "sanfang"), scope: "natal" },
  natalOnly: { layers: on("natalNames", "natalMajor", "natalAux", "natalMalefic", "natalMisc", "natalMutagen", "brightness", "stemBranch"), scope: "natal" },
  decadal: { layers: on("natalNames", "natalMajor", "natalMutagen", "decadalNames", "decadalMutagen", "decadalTransit", "sanfang", "stemBranch"), scope: "decadal" },
  yearly: { layers: on("natalNames", "natalMajor", "natalMutagen", "decadalNames", "decadalMutagen", "yearlyNames", "yearlyMutagen", "yearlyTransit", "sanfang"), scope: "yearly" },
  mutagen: { layers: on("natalNames", "natalMajor", "natalAux", "natalMutagen", "decadalMutagen", "yearlyMutagen", "age", "monthly"), scope: "yearly" },
  debug: { layers: on(...LAYER_IDS), scope: "yearly" },
};

export type ViewMode = "traditional" | "overlay" | "architecture" | "learning";
export type LabelMode = "active" | "natal+active" | "all";

export interface LogEvent {
  id: number;
  ts: string;
  type: "INIT" | "CONFIG" | "DATE" | "TICK" | "MAP" | "MUTAGEN" | "DIFF" | "RENDER" | "ERROR";
  scope: ChartScope | "all";
  input: Record<string, unknown>;
  output: string;
  error?: string;
}

export interface Highlight {
  positionIds: string[];
  starIds: string[];
  label: string;
}

interface WorkspaceState {
  date: string | null;
  timeIndex: number;
  activeScope: ChartScope;
  viewMode: ViewMode;
  labelMode: LabelMode;
  layers: Record<LayerId, boolean>;
  preset: PresetId | "custom";
  overlayOpacity: number;
  selected: string | null; // position id
  selectedStar: string | null; // star id
  highlight: Highlight | null;
  compareA: string | null;
  compareB: string | null;
  logs: LogEvent[];
  setDate: (d: string) => void;
  setTimeIndex: (i: number) => void;
  setScope: (s: ChartScope) => void;
  setViewMode: (v: ViewMode) => void;
  setLabelMode: (m: LabelMode) => void;
  toggleLayer: (id: LayerId) => void;
  applyPreset: (p: PresetId) => void;
  setOpacity: (o: number) => void;
  select: (pid: string | null) => void;
  selectStar: (sid: string | null) => void;
  setHighlight: (h: Highlight | null) => void;
  setCompare: (which: "A" | "B", d: string | null) => void;
  log: (e: Omit<LogEvent, "id" | "ts">) => void;
  clearLogs: () => void;
}

let logSeq = 0;

export const useZiweiWorkspace = create<WorkspaceState>()((set) => ({
  date: null,
  timeIndex: 6,
  activeScope: "natal",
  viewMode: "traditional",
  labelMode: "natal+active",
  layers: PRESETS.beginner.layers,
  preset: "beginner",
  overlayOpacity: 0.7,
  selected: null,
  selectedStar: null,
  highlight: null,
  compareA: null,
  compareB: null,
  logs: [],
  setDate: (date) => set({ date }),
  setTimeIndex: (timeIndex) => set({ timeIndex }),
  setScope: (activeScope) => set({ activeScope }),
  setViewMode: (viewMode) => set({ viewMode }),
  setLabelMode: (labelMode) => set({ labelMode }),
  toggleLayer: (id) => set((s) => ({ layers: { ...s.layers, [id]: !s.layers[id] }, preset: "custom" })),
  applyPreset: (p) => set({ layers: { ...PRESETS[p].layers }, preset: p, activeScope: PRESETS[p].scope }),
  setOpacity: (overlayOpacity) => set({ overlayOpacity }),
  select: (selected) => set({ selected, selectedStar: null }),
  selectStar: (selectedStar) => set({ selectedStar }),
  setHighlight: (highlight) => set({ highlight }),
  setCompare: (which, d) => set(which === "A" ? { compareA: d } : { compareB: d }),
  log: (e) => set((s) => ({ logs: [...s.logs.slice(-299), { ...e, id: ++logSeq, ts: new Date().toISOString() }] })),
  clearLogs: () => set({ logs: [] }),
}));
