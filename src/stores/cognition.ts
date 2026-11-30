"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { Session } from "@/lib/engines/cognition";

interface CognitionState {
  sessions: Session[];
  record: (s: Session) => void;
  remove: (id: string) => void;
  clear: () => void;
}

/** Demonstration responses — stored only in this browser, never uploaded. */
export const useCognition = create<CognitionState>()(
  persist(
    (set) => ({
      sessions: [],
      record: (s) => set((st) => ({ sessions: [...st.sessions, s] })),
      remove: (id) => set((st) => ({ sessions: st.sessions.filter((x) => x.id !== id) })),
      clear: () => set({ sessions: [] }),
    }),
    { name: "undefined.cognition.v1", storage: createJSONStorage(() => localStorage), skipHydration: true },
  ),
);
