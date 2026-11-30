"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export type ModuleId = "iching" | "wuxing" | "ziwei" | "runtime" | "agency" | "cognition" | "civilization" | "reflection";

export interface NotebookEntry {
  id: string;
  title: string;
  timestamp: string; // ISO
  module: ModuleId;
  configuration: unknown;
  observations: string;
  tags: string[];
}

interface NotebookState {
  entries: NotebookEntry[];
  add: (e: Omit<NotebookEntry, "id" | "timestamp"> & { timestamp?: string }) => string;
  update: (id: string, patch: Partial<Omit<NotebookEntry, "id">>) => void;
  remove: (id: string) => void;
  clear: () => void;
}

export function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

/** Notebook lives only in this browser's localStorage. */
export const useNotebook = create<NotebookState>()(
  persist(
    (set) => ({
      entries: [],
      add: (e) => {
        const id = uid();
        set((s) => ({
          entries: [{ ...e, id, timestamp: e.timestamp ?? new Date().toISOString() }, ...s.entries],
        }));
        return id;
      },
      update: (id, patch) =>
        set((s) => ({ entries: s.entries.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),
      remove: (id) => set((s) => ({ entries: s.entries.filter((x) => x.id !== id) })),
      clear: () => set({ entries: [] }),
    }),
    {
      name: "undefined.notebook.v1",
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
    },
  ),
);
